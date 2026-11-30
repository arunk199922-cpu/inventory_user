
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
// GET PRODUCTS AVAILABLE AT MY COUNTER
// ==========================================

export const getMyCounterProducts = async () => {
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

  if (!user.counterId) {
    throw new Error("Your counter has not been assigned.");
  }

  const inventoryRef = collection(db, "inventory");

  const q = query(
    inventoryRef,
    where("locationType", "==", "counter"),
    where("counterId", "==", user.counterId)
  );

  const snapshot = await getDocs(q);

  const products = snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  products.sort((a, b) =>
    String(a.productName || "").localeCompare(
      String(b.productName || "")
    )
  );

  return products;
};

// ==========================================
// RECORD MANUAL PRODUCT SALES
// ==========================================

export const recordCounterSale = async (productId, soldQuantity) => {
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

  // Validate employee
  const userRef = doc(db, "users", currentUser.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    throw new Error("Employee profile not found.");
  }

  const user = userSnapshot.data();

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have permission to record sales.");
  }

  if (!user.counterId) {
    throw new Error("Your counter has not been assigned.");
  }

  // Inventory and sales references
  const inventoryDocRef = doc(db, "inventory", productId);
  const salesDocRef = doc(collection(db, "sales"));

  // Atomic inventory update
  await runTransaction(db, async (transaction) => {
    const inventorySnapshot = await transaction.get(inventoryDocRef);

    if (!inventorySnapshot.exists()) {
      throw new Error("Product inventory not found.");
    }

    const product = inventorySnapshot.data();

    // Verify product belongs to employee's counter
    if (
      product.locationType !== "counter" ||
      product.counterId !== user.counterId
    ) {
      throw new Error("This product does not belong to your counter.");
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

    const newAvailableQuantity = availableQuantity - quantity;
    const newTotalSalesQuantity = totalSalesQuantity + quantity;

    // Update inventory
    transaction.update(inventoryDocRef, {
      availableQuantity: newAvailableQuantity,
      totalSalesQuantity: newTotalSalesQuantity,
      lastSaleId: salesDocRef.id,
      updatedAt: serverTimestamp(),
    });

    // Create individual sales record
    transaction.set(salesDocRef, {
      productId,
      productName: product.productName || "",
      csnNumber: product.csnNumber || "",
      soldQuantity: quantity,
      counterId: user.counterId,
      locationType: "counter",
      soldBy: currentUser.uid,
      soldByName: user.name || "",
      createdAt: serverTimestamp(),
    });
  });

  return {
    success: true,
    message: "Sales recorded successfully.",
  };
};

export const getTodayReceivedQuantity = async () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  const userSnapshot = await getDoc(
    doc(db, "users", currentUser.uid)
  );

  if (!userSnapshot.exists()) {
    throw new Error("Employee profile not found.");
  }

  const user = userSnapshot.data();

  if (
    user.role !== "user" ||
    user.isActive === false ||
    !user.counterId
  ) {
    throw new Error("Counter access denied.");
  }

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
    where("counterId", "==", user.counterId),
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
