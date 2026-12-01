
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ==========================================
// GET ASSIGNED LOCATIONS
// ==========================================

const getAssignedLocations = (user) => {
  if (
    Array.isArray(user.assignedLocations) &&
    user.assignedLocations.length > 0
  ) {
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

  // Backward compatibility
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
// GET SALES USER PROFILE
// ==========================================

export const getSalesUserProfile = async () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  const userRef = doc(db, "users", currentUser.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    throw new Error("Employee profile not found.");
  }

  const user = userSnapshot.data();

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have access to counter stock.");
  }

  const assignedLocations = getAssignedLocations(user);

  if (!assignedLocations.length) {
    throw new Error("No floor or counter has been assigned to you.");
  }

  return {
    uid: currentUser.uid,
    ...user,
    assignedLocations,
  };
};

// ==========================================
// VALIDATE SELECTED LOCATION
// ==========================================

const validateAssignedLocation = (user, floorId, counterId) => {
  if (!floorId || !counterId) {
    throw new Error("Please select a floor and counter.");
  }

  const location = user.assignedLocations.find(
    (item) => item.floorId === floorId
  );

  const counter = location?.counters.find(
    (item) => item.id === counterId
  );

  if (!location || !counter) {
    throw new Error(
      "You are not assigned to this floor and counter."
    );
  }

  return { location, counter };
};

// ==========================================
// GET PRODUCTS AVAILABLE AT SELECTED COUNTER
// ==========================================

export const getMyCounterProducts = async (floorId, counterId) => {
  const user = await getSalesUserProfile();

  const { location, counter } = validateAssignedLocation(
    user,
    floorId,
    counterId
  );

  const inventoryRef = collection(db, "inventory");

  const q = query(
    inventoryRef,
    where("locationType", "==", "counter"),
    where("counterId", "==", counterId)
  );

  const snapshot = await getDocs(q);

  const products = snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
    floorId,
    floorName: location.floorName,
    counterId,
    counterName: counter.name || "Counter",
  }));

  products.sort((a, b) =>
    String(a.productName || "").localeCompare(
      String(b.productName || "")
    )
  );

  return products;
};

// ==========================================
// VALIDATE ACTIVE COUNTER SESSION
// ==========================================

const validateActiveCounterSession = (
  sessionData,
  currentUserId
) => {
  if (!sessionData) {
    throw new Error(
      "No counter session found. Please start a counter session."
    );
  }

  if (sessionData.status !== "active") {
    throw new Error(
      "This counter session is not active. Please contact your administrator."
    );
  }

  if (sessionData.activeUserId !== currentUserId) {
    throw new Error(
      "This counter is currently assigned to another salesperson."
    );
  }

  if (!sessionData.activeSessionId) {
    throw new Error(
      "The active counter session ID is missing. Please contact your administrator."
    );
  }

  return sessionData.activeSessionId;
};

// ==========================================
// RECORD MANUAL PRODUCT SALES
// ==========================================

export const recordCounterSale = async (
  productId,
  soldQuantity,
  floorId,
  counterId
) => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  const quantity = Number(soldQuantity);

  if (
    !Number.isInteger(quantity) ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    throw new Error("Enter a valid sales quantity.");
  }

  const user = await getSalesUserProfile();

  const { location, counter } = validateAssignedLocation(
    user,
    floorId,
    counterId
  );

  // Preserve the inventory document ID supplied by Products.jsx.
  const inventoryDocRef = doc(db, "inventory", productId);

  // One current session-lock document per counter.
  const counterSessionRef = doc(
    db,
    "counterSessions",
    counterId
  );

  const salesDocRef = doc(collection(db, "sales"));

  await runTransaction(db, async (transaction) => {
    // Read all documents before performing transaction writes.
    const sessionSnapshot = await transaction.get(
      counterSessionRef
    );

    if (!sessionSnapshot.exists()) {
      throw new Error(
        "No active counter session found. Please start your counter session."
      );
    }

    const sessionData = sessionSnapshot.data();

    const sessionId = validateActiveCounterSession(
      sessionData,
      currentUser.uid
    );

    const inventorySnapshot = await transaction.get(
      inventoryDocRef
    );

    if (!inventorySnapshot.exists()) {
      throw new Error("Product inventory not found.");
    }

    const product = inventorySnapshot.data();

    if (
      product.locationType !== "counter" ||
      product.counterId !== counterId
    ) {
      throw new Error(
        "This product does not belong to the selected counter."
      );
    }

    if (
      product.floorId &&
      product.floorId !== floorId
    ) {
      throw new Error(
        "This product does not belong to the selected floor."
      );
    }

    const availableQuantity = Number(
      product.availableQuantity || 0
    );

    const totalSalesQuantity = Number(
      product.totalSalesQuantity || 0
    );

    if (quantity > availableQuantity) {
      throw new Error(
        `Only ${availableQuantity} units are available.`
      );
    }

    transaction.update(inventoryDocRef, {
      availableQuantity: availableQuantity - quantity,
      totalSalesQuantity: totalSalesQuantity + quantity,
      lastSaleId: salesDocRef.id,
      updatedAt: serverTimestamp(),
    });

    transaction.set(salesDocRef, {
      productId,
      productName: product.productName || "",
      csnNumber: product.csnNumber || "",
      soldQuantity: quantity,

      floorId,
      floorName: location.floorName || "",

      counterId,
      counterName: counter.name || "",

      locationType: "counter",

      soldBy: currentUser.uid,
      soldByName: user.name || "",

      // Link the sale to the active counter session.
      sessionId,

      createdAt: serverTimestamp(),
    });
  });

  return {
    success: true,
    message: "Sales recorded successfully.",
  };
};

// ==========================================
// GET TODAY'S RECEIVED QUANTITY
// ==========================================

export const getTodayReceivedQuantity = async (
  floorId,
  counterId
) => {
  const user = await getSalesUserProfile();

  validateAssignedLocation(user, floorId, counterId);

  const now = new Date();

  const startOfDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const startOfTomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );

  const q = query(
    collection(db, "stockMovements"),
    where("locationType", "==", "counter"),
    where("counterId", "==", counterId),
    where("movementType", "in", [
      "RECEIVE_IN",
      "COUNTER_TRANSFER_IN",
    ]),
    where("createdAt", ">=", Timestamp.fromDate(startOfDay)),
    where("createdAt", "<", Timestamp.fromDate(startOfTomorrow))
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.reduce(
    (total, movement) =>
      total + Number(movement.data().quantity || 0),
    0
  );
};
