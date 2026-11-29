
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ==========================================
// 1. GET ACTIVE COUNTERS EXCEPT MY OWN
// ==========================================

export const getAvailableCounters = async () => {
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

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have permission.");
  }

  if (!user.counterId) {
    throw new Error("Your counter is not assigned.");
  }

  const countersQuery = query(
    collection(db, "counters"),
    where("isActive", "==", true)
  );

  const snapshot = await getDocs(countersQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .filter((counter) => counter.id !== user.counterId)
    .sort((a, b) =>
      a.counterName.localeCompare(b.counterName)
    );
};

// ==========================================
// 2. GET PRODUCTS AVAILABLE AT OTHER COUNTER
// ==========================================

export const getCounterProductsForTransfer = async (
  counterId
) => {
  if (!counterId) {
    throw new Error("Please select a counter.");
  }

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

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have permission.");
  }

  if (counterId === user.counterId) {
    throw new Error("Select another counter.");
  }

  const counterSnapshot = await getDoc(
    doc(db, "counters", counterId)
  );

  if (
    !counterSnapshot.exists() ||
    counterSnapshot.data().isActive !== true
  ) {
    throw new Error("Selected counter is unavailable.");
  }

  const inventoryQuery = query(
    collection(db, "inventory"),
    where("locationType", "==", "counter"),
    where("counterId", "==", counterId)
  );

  const snapshot = await getDocs(inventoryQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .filter(
      (item) => Number(item.availableQuantity || 0) > 0
    )
    .sort((a, b) =>
      String(a.productName || "").localeCompare(
        String(b.productName || "")
      )
    );
};

// ==========================================
// 3. TRANSFER COUNTER STOCK
// ==========================================

export const transferCounterStock = async ({
  toCounterId,
  productId,
  quantity,
  remarks = "",
}) => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  const transferQuantity = Number(quantity);

  if (
    !Number.isSafeInteger(transferQuantity) ||
    transferQuantity <= 0
  ) {
    throw new Error("Enter a valid whole-number quantity.");
  }

  if (!toCounterId || !productId) {
    throw new Error("Counter and product are required.");
  }

  // Generate IDs before transaction.
  const transferId = doc(collection(db, "stockMovements")).id;
  const outMovementId = doc(collection(db, "stockMovements")).id;
  const inMovementId = doc(collection(db, "stockMovements")).id;

  const userRef = doc(db, "users", currentUser.uid);
  const destinationCounterRef = doc(db, "counters", toCounterId);
  const productRef = doc(db, "products", productId);

  let completedTransfer = null;

  await runTransaction(db, async (transaction) => {
    // READ PHASE: all reads must happen before writes.

    const userSnapshot = await transaction.get(userRef);

    if (!userSnapshot.exists()) {
      throw new Error("Employee profile not found.");
    }

    const user = userSnapshot.data();

    if (user.role !== "user" || user.isActive === false) {
      throw new Error("You do not have permission to transfer stock.");
    }

    const fromCounterId = user.counterId;

    if (!fromCounterId) {
      throw new Error("Your counter is not assigned.");
    }

    if (fromCounterId === toCounterId) {
      throw new Error("Source and destination cannot be the same.");
    }

    const sourceCounterRef = doc(
      db,
      "counters",
      fromCounterId
    );

    const sourceInventoryRef = doc(
      db,
      "inventory",
      `counter_${fromCounterId}_${productId}`
    );

    const destinationInventoryRef = doc(
      db,
      "inventory",
      `counter_${toCounterId}_${productId}`
    );

    const [
      sourceCounterSnapshot,
      destinationCounterSnapshot,
      productSnapshot,
      sourceInventorySnapshot,
      destinationInventorySnapshot,
    ] = await Promise.all([
      transaction.get(sourceCounterRef),
      transaction.get(destinationCounterRef),
      transaction.get(productRef),
      transaction.get(sourceInventoryRef),
      transaction.get(destinationInventoryRef),
    ]);

    if (
      !sourceCounterSnapshot.exists() ||
      sourceCounterSnapshot.data().isActive !== true
    ) {
      throw new Error("Your assigned counter is unavailable.");
    }

    if (
      !destinationCounterSnapshot.exists() ||
      destinationCounterSnapshot.data().isActive !== true
    ) {
      throw new Error("Destination counter is unavailable.");
    }

    if (!productSnapshot.exists() ||
        productSnapshot.data().isActive !== true) {
      throw new Error("Product is unavailable.");
    }

    if (!sourceInventorySnapshot.exists()) {
      throw new Error("Product not found at your counter.");
    }

    if (!destinationInventorySnapshot.exists()) {
      throw new Error(
        "Product inventory is not initialized at destination counter. Contact admin."
      );
    }

    const sourceData = sourceInventorySnapshot.data();
    const destinationData = destinationInventorySnapshot.data();
    const product = productSnapshot.data();

    // Validate inventory ownership.
    if (
      sourceData.locationType !== "counter" ||
      sourceData.counterId !== fromCounterId ||
      sourceData.productId !== productId
    ) {
      throw new Error("Invalid source inventory.");
    }

    if (
      destinationData.locationType !== "counter" ||
      destinationData.counterId !== toCounterId ||
      destinationData.productId !== productId
    ) {
      throw new Error("Invalid destination inventory.");
    }

    const availableSource = Number(
      sourceData.availableQuantity || 0
    );

    const availableDestination = Number(
      destinationData.availableQuantity || 0
    );

    if (
      !Number.isSafeInteger(availableSource) ||
      !Number.isSafeInteger(availableDestination) ||
      availableSource < 0 ||
      availableDestination < 0
    ) {
      throw new Error("Invalid inventory quantity.");
    }

    if (availableSource < transferQuantity) {
      throw new Error(
        `Only ${availableSource} units are available.`
      );
    }

    const newSourceQuantity =
      availableSource - transferQuantity;

    const newDestinationQuantity =
      availableDestination + transferQuantity;

    if (!Number.isSafeInteger(newDestinationQuantity)) {
      throw new Error("Destination stock quantity is too large.");
    }

    const productName =
      sourceData.productName || product.productName;

    const csnNumber =
      sourceData.csnNumber || product.csnNumber || "";

    const unit =
      sourceData.unit || product.unit || "Piece";

    const fromCounter = sourceCounterSnapshot.data();
    const toCounter = destinationCounterSnapshot.data();

    // WRITE PHASE: update both inventories.

    transaction.update(sourceInventoryRef, {
      availableQuantity: newSourceQuantity,
      updatedAt: serverTimestamp(),
    });

    transaction.update(destinationInventoryRef, {
      availableQuantity: newDestinationQuantity,
      updatedAt: serverTimestamp(),
    });

    // Record outgoing movement.

    transaction.set(
      doc(db, "stockMovements", outMovementId),
      {
        transferId,
        productId,
        productName,
        csnNumber,
        unit,
        movementType: "COUNTER_TRANSFER_OUT",
        locationType: "counter",
        sourceType: "counter",
        destinationType: "counter",
        counterId: fromCounterId,
        counterName: fromCounter.counterName,
        fromCounterId,
        fromCounterName: fromCounter.counterName,
        toCounterId,
        toCounterName: toCounter.counterName,
        quantity: transferQuantity,
        performedBy: currentUser.uid,
        remarks: String(remarks).trim(),
        createdAt: serverTimestamp(),
      }
    );

    // Record incoming movement.

    transaction.set(
      doc(db, "stockMovements", inMovementId),
      {
        transferId,
        productId,
        productName,
        csnNumber,
        unit,
        movementType: "COUNTER_TRANSFER_IN",
        locationType: "counter",
        sourceType: "counter",
        destinationType: "counter",
        counterId: toCounterId,
        counterName: toCounter.counterName,
        fromCounterId,
        fromCounterName: fromCounter.counterName,
        toCounterId,
        toCounterName: toCounter.counterName,
        quantity: transferQuantity,
        performedBy: currentUser.uid,
        remarks: String(remarks).trim(),
        createdAt: serverTimestamp(),
      }
    );

    completedTransfer = {
      transferId,
      productId,
      productName,
      quantity: transferQuantity,
      fromCounterId,
      fromCounterName: fromCounter.counterName,
      toCounterId,
      toCounterName: toCounter.counterName,
      sourceRemaining: newSourceQuantity,
      destinationRemaining: newDestinationQuantity,
    };
  });

  return completedTransfer;
};

// ==========================================
// 4. GET TRANSFER HISTORY FOR MY COUNTER
// ==========================================

export const getMyCounterTransferHistory = async () => {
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

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have permission.");
  }

  if (!user.counterId) {
    throw new Error("Your counter is not assigned.");
  }

  const movementsQuery = query(
    collection(db, "stockMovements"),
    where("locationType", "==", "counter"),
    where("counterId", "==", user.counterId)
  );

  const snapshot = await getDocs(movementsQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .filter((item) =>
      [
        "COUNTER_TRANSFER_IN",
        "COUNTER_TRANSFER_OUT",
      ].includes(item.movementType)
    )
    .sort((a, b) => {
      const dateA = a.createdAt?.toMillis?.() || 0;
      const dateB = b.createdAt?.toMillis?.() || 0;
      return dateB - dateA;
    });
};
