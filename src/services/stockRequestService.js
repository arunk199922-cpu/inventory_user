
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

const usersCollection = collection(db, "users");
const productsCollection = collection(db, "products");
const inventoryCollection = collection(db, "inventory");
const requestsCollection = collection(db, "orderRequests");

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

    if (!userData.floorId || !userData.counterId) {
      throw new Error(
        "Your floor and counter have not been assigned. Contact the admin."
      );
    }

    return {
      uid: currentUser.uid,
      ...userData,
    };
  } catch (error) {
    console.error("getSalesUserProfile error:", error);
    throw error;
  }
};

// ==========================================
// 2. GET PRODUCTS AND ASSIGNED COUNTER STOCK
// ==========================================
export const getSalesProducts = async () => {
  try {
    const user = await getSalesUserProfile();

    // Fetch active products
    const productQuery = query(
      productsCollection,
      where("isActive", "==", true)
    );

    // IMPORTANT:
    // Both conditions are required by Firestore security rules.
    const inventoryQuery = query(
      inventoryCollection,
      where("locationType", "==", "counter"),
      where("counterId", "==", user.counterId)
    );

    const [productSnapshot, inventorySnapshot] = await Promise.all([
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
}) => {
  try {
    const user = await getSalesUserProfile();

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Please add at least one product.");
    }

    const productIds = items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new Error("A product can only be added once per request.");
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
        throw new Error("One of the selected products no longer exists.");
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

    const requestData = {
      requestedBy: user.uid,
      requestedByName: user.name || "",

      floorId: user.floorId,
      floorName: user.floorName || "",

      counterId: user.counterId,
      counterName: user.counterName || "",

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
