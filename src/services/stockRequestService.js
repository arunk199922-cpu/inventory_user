
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

const productsCollection = collection(db, "products");
const inventoryCollection = collection(db, "inventory");
const requestsCollection = collection(db, "orderRequests");

// ==========================================
// HELPERS
// ==========================================

const getAssignedLocations = (userData) => {
  if (
    Array.isArray(userData.assignedLocations) &&
    userData.assignedLocations.length > 0
  ) {
    return userData.assignedLocations.map((location) => {
      const counters =
        Array.isArray(location.counters) && location.counters.length
          ? location.counters
          : (location.counterIds || []).map((id) => ({
            id,
            name: "Counter",
          }));

      return {
        floorId: location.floorId,
        floorName: location.floorName || "Floor",
        counterIds: counters.map((counter) => counter.id),
        counters,
      };
    });
  }

  if (userData.floorId && userData.counterId) {
    return [
      {
        floorId: userData.floorId,
        floorName: userData.floorName || "Floor",
        counterIds: [userData.counterId],
        counters: [
          {
            id: userData.counterId,
            name: userData.counterName || "Counter",
          },
        ],
      },
    ];
  }

  return [];
};

const findAssignedLocation = (user, floorId, counterId) => {
  const assignment = user.assignedLocations.find(
    (location) =>
      location.floorId === floorId &&
      location.counterIds.includes(counterId)
  );

  if (!assignment) {
    throw new Error(
      "This floor and counter are not assigned to your account."
    );
  }

  return assignment;
};

// ==========================================
// 1. GET LOGGED-IN SALES USER
// ==========================================

export const getSalesUserProfile = async () => {
  try {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error("Please log in.");
    }

    const userRef = doc(db, "users", currentUser.uid);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      throw new Error("Sales user profile not found.");
    }

    const userData = userSnapshot.data();

    if (userData.role !== "user") {
      throw new Error("This account is not a sales user.");
    }

    if (userData.isActive === false) {
      throw new Error("Your account is inactive. Contact the admin.");
    }

    const assignedLocations = getAssignedLocations(userData);

    if (assignedLocations.length === 0) {
      throw new Error(
        "No floors or counters have been assigned. Contact the admin."
      );
    }

    const validLocations = assignedLocations.filter(
      (location) =>
        location.floorId &&
        Array.isArray(location.counterIds) &&
        location.counterIds.length > 0
    );

    if (validLocations.length === 0) {
      throw new Error(
        "Your floor and counter assignments are incomplete."
      );
    }

    return {
      uid: currentUser.uid,
      ...userData,
      assignedLocations: validLocations,
    };
  } catch (error) {
    console.error("getSalesUserProfile error:", error);
    throw error;
  }
};

// ==========================================
// 2. GET PRODUCTS AND SELECTED COUNTER STOCK
// ==========================================

export const getSalesProducts = async (floorId, counterId) => {
  try {
    const user = await getSalesUserProfile();

    if (!floorId || !counterId) {
      throw new Error("Please select a floor and counter.");
    }

    const assignment = findAssignedLocation(
      user,
      floorId,
      counterId
    );

    // Verify counter still exists and belongs to the selected floor.
    const counterRef = doc(db, "counters", counterId);
    const counterSnapshot = await getDoc(counterRef);

    if (!counterSnapshot.exists()) {
      throw new Error("Selected counter no longer exists.");
    }

    const counterData = counterSnapshot.data();

    if (
      counterData.isActive !== true ||
      counterData.floorId !== floorId
    ) {
      throw new Error("Selected counter is inactive or invalid.");
    }

    // Fetch active products
    const productQuery = query(
      productsCollection,
      where("isActive", "==", true)
    );

    // Fetch stock only for the selected counter
    const inventoryQuery = query(
      inventoryCollection,
      where("locationType", "==", "counter"),
      where("counterId", "==", counterId)
    );

    const [productSnapshot, inventorySnapshot] =
      await Promise.all([
        getDocs(productQuery),
        getDocs(inventoryQuery),
      ]);

    const stockMap = {};

    inventorySnapshot.docs.forEach((item) => {
      const data = item.data();

      stockMap[data.productId] = Number(
        data.availableQuantity || 0
      );
    });

    return productSnapshot.docs.map((item) => {
      const product = {
        id: item.id,
        ...item.data(),
      };

      return {
        ...product,
        counterStock: stockMap[product.id] ?? 0,
        selectedFloorId: floorId,
        selectedCounterId: counterId,
        selectedFloorName: assignment.floorName || "",
        selectedCounterName:
          assignment.counters?.find(
            (counter) => counter.id === counterId
          )?.name || counterData.counterName || "",
      };
    });
  } catch (error) {
    console.error("getSalesProducts error:", error);
    throw error;
  }
};

// ==========================================
// 3. CREATE STOCK REQUEST
// ==========================================

export const createStockRequest = async ({
  items,
  remarks = "",
  floorId,
  counterId,
}) => {
  try {
    const user = await getSalesUserProfile();

    if (!floorId || !counterId) {
      throw new Error("Please select a floor and counter.");
    }

    const assignment = findAssignedLocation(
      user,
      floorId,
      counterId
    );

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Please add at least one product.");
    }

    const counterRef = doc(db, "counters", counterId);
    const counterSnapshot = await getDoc(counterRef);

    if (!counterSnapshot.exists()) {
      throw new Error("Selected counter no longer exists.");
    }

    const counterData = counterSnapshot.data();

    if (
      counterData.isActive !== true ||
      counterData.floorId !== floorId
    ) {
      throw new Error("Selected counter is inactive or invalid.");
    }

    const productIds = items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new Error(
        "A product can only be added once per request."
      );
    }

    const validatedItems = [];

    for (const item of items) {
      const quantity = Number(item.requestedQuantity);

      if (!item.productId) {
        throw new Error("Invalid product selected.");
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error(
          `Enter a valid quantity for ${item.productName || "the product"}.`
        );
      }

      const productRef = doc(db, "products", item.productId);
      const productSnapshot = await getDoc(productRef);

      if (!productSnapshot.exists()) {
        throw new Error(
          "One of the selected products no longer exists."
        );
      }

      const product = productSnapshot.data();

      if (product.isActive !== true) {
        throw new Error(`${product.productName} is inactive.`);
      }

      validatedItems.push({
        productId: item.productId,
        csnNumber: product.csnNumber,
        productName: product.productName,
        requestedQuantity: quantity,
        unit: product.unit || "Piece",
      });
    }

    const floorName = assignment.floorName || "";
    const counterName =
      assignment.counters?.find(
        (counter) => counter.id === counterId
      )?.name || counterData.counterName || "";

    const requestData = {
      requestedBy: user.uid,
      requestedByName: user.name || "",

      floorId,
      floorName,

      counterId,
      counterName,

      items: validatedItems,

      status: "pending",
      remarks: String(remarks).trim(),

      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const requestRef = await addDoc(
      requestsCollection,
      requestData
    );

    return requestRef.id;
  } catch (error) {
    console.error("createStockRequest error:", error);
    throw error;
  }
};

// ==========================================
// 4. GET MY STOCK REQUESTS
// ==========================================

export const getMyStockRequests = async () => {
  try {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error("Please log in.");
    }

    const requestsQuery = query(
      requestsCollection,
      where("requestedBy", "==", currentUser.uid)
    );

    const snapshot = await getDocs(requestsQuery);

    return snapshot.docs
      .map((item) => ({
        id: item.id,
        ...item.data(),
      }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;

        return dateB - dateA;
      });
  } catch (error) {
    console.error("getMyStockRequests error:", error);
    throw error;
  }
};
