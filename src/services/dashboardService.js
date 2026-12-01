
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ==========================================
// NORMALIZE ASSIGNED LOCATIONS
// Supports both new multi-location assignments
// and old single floor/counter assignments.
// ==========================================

const getAssignedLocations = (user) => {
  if (Array.isArray(user.assignedLocations) && user.assignedLocations.length) {
    return user.assignedLocations.map((location) => ({
      floorId: location.floorId,
      floorName: location.floorName || "Floor",
      counters: Array.isArray(location.counters)
        ? location.counters
        : (location.counterIds || []).map((counterId) => ({
          id: counterId,
          name: "Counter",
        })),
    }));
  }

  // Backward compatibility for existing user documents
  if (user.floorId && user.counterId) {
    return [
      {
        floorId: user.floorId,
        floorName: user.floorName || "Floor",
        counters: [
          {
            id: user.counterId,
            name: user.counterName || "Counter",
          },
        ],
      },
    ];
  }

  return [];
};

// ==========================================
// GET SALES DASHBOARD DATA
// ==========================================

export const getSalesDashboardData = async (
  selectedFloorId = null,
  selectedCounterId = null
) => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  // 1. Get employee profile
  const userRef = doc(db, "users", currentUser.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    throw new Error("Employee profile not found.");
  }

  const user = userSnapshot.data();

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have access to the sales dashboard.");
  }

  // 2. Get assigned locations
  const assignedLocations = getAssignedLocations(user);

  if (!assignedLocations.length) {
    throw new Error("No floor or counter has been assigned to you.");
  }

  // Automatically select a location only when there is
  if (!selectedFloorId && !selectedCounterId) {
    const firstLocation = assignedLocations.find(
      (location) => location.counters.length > 0
    );

    if (!firstLocation) {
      throw new Error("No counters are assigned to you.");
    }

    selectedFloorId = firstLocation.floorId;
    selectedCounterId = firstLocation.counters[0].id;
  }

  if (!selectedFloorId || !selectedCounterId) {
    throw new Error("Please select both floor and counter.");
  }

  // 3. Validate selected floor/counter assignment
  const selectedLocation = assignedLocations.find(
    (location) => location.floorId === selectedFloorId
  );

  const selectedCounter = selectedLocation?.counters.find(
    (counter) => counter.id === selectedCounterId
  );

  if (!selectedLocation || !selectedCounter) {
    throw new Error("You are not assigned to this floor and counter.");
  }

  // 4. Get selected counter inventory
  const inventoryRef = collection(db, "inventory");

  const inventoryQuery = query(
    inventoryRef,
    where("locationType", "==", "counter"),
    where("counterId", "==", selectedCounterId)
  );

  const inventorySnapshot = await getDocs(inventoryQuery);

  const inventory = inventorySnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  // 5. Get employee's orders
  const ordersRef = collection(db, "orderRequests");

  const ordersQuery = query(
    ordersRef,
    where("requestedBy", "==", currentUser.uid)
  );

  const ordersSnapshot = await getDocs(ordersQuery);

  const allOrders = ordersSnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  // Show orders for the selected counter
  const orders = allOrders.filter(
    (order) =>
      order.counterId === selectedCounterId &&
      order.floorId === selectedFloorId
  );

  // Latest orders first
  orders.sort((a, b) => {
    const dateA = a.createdAt?.toMillis?.() || 0;
    const dateB = b.createdAt?.toMillis?.() || 0;

    return dateB - dateA;
  });

  // 6. Calculate stock summary
  const totalProducts = inventory.length;

  const totalAvailableQuantity = inventory.reduce(
    (sum, item) =>
      sum + Number(item.availableQuantity || 0),
    0
  );

  const lowStockProducts = inventory.filter((item) => {
    const available = Number(item.availableQuantity || 0);
    const limit = Number(item.lowStockLimit || 0);

    return available <= limit;
  });

  // 7. Pending requests
  const pendingStatuses = [
    "pending",
    "underReview",
    "approved",
    "partiallyApproved",
  ];

  const pendingOrders = orders.filter((order) =>
    pendingStatuses.includes(order.status)
  );

  // 8. Stock awaiting receipt
  const receiptStatuses = [
    "dispatched",
    "partiallyDispatched",
    "partiallyReceived",
  ];

  const awaitingReceiptOrders = orders.filter((order) => {
    if (!receiptStatuses.includes(order.status)) {
      return false;
    }

    return (order.items || []).some((item) => {
      const dispatched = Number(item.dispatchedQuantity || 0);
      const received = Number(item.receivedQuantity || 0);

      return dispatched > received;
    });
  });

  const totalAwaitingReceipt = awaitingReceiptOrders.reduce(
    (sum, order) =>
      sum +
      (order.items || []).reduce(
        (itemSum, item) =>
          itemSum +
          Math.max(
            0,
            Number(item.dispatchedQuantity || 0) -
            Number(item.receivedQuantity || 0)
          ),
        0
      ),
    0
  );

  return {
    user: {
      uid: currentUser.uid,
      name: user.name || "Employee",
      email: user.email || currentUser.email || "",

      // Selected location
      floorId: selectedFloorId,
      floorName: selectedLocation.floorName,
      counterId: selectedCounterId,
      counterName: selectedCounter.name || "Counter",

      // All locations assigned by admin
      assignedLocations,
    },

    inventory,

    summary: {
      totalProducts,
      totalAvailableQuantity,
      lowStockCount: lowStockProducts.length,
      pendingOrdersCount: pendingOrders.length,
      awaitingReceiptCount: awaitingReceiptOrders.length,
      totalAwaitingReceipt,
      totalOrders: orders.length,
    },

    lowStockProducts,
    pendingOrders,
    awaitingReceiptOrders,
    recentOrders: orders.slice(0, 5),
  };
};
