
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
// 1. NORMALIZE ASSIGNED LOCATIONS
// ==========================================

const normalizeAssignedLocations = (userData = {}) => {
  if (
    Array.isArray(userData.assignedLocations) &&
    userData.assignedLocations.length
  ) {
    return userData.assignedLocations.map((location) => {
      const counters =
        Array.isArray(location.counters) && location.counters.length
          ? location.counters
          : (location.counterIds || []).map((id) => ({
              id,
              name: id,
            }));

      return {
        floorId: location.floorId || "",
        floorName: location.floorName || "",
        counters,
        counterIds: counters.map((counter) => counter.id),
      };
    });
  }

  if (userData.floorId && userData.counterId) {
    return [
      {
        floorId: userData.floorId,
        floorName: userData.floorName || "",
        counters: [
          {
            id: userData.counterId,
            name: userData.counterName || userData.counterId,
          },
        ],
        counterIds: [userData.counterId],
      },
    ];
  }

  return [];
};

// ==========================================
// 2. GET SALES USER PROFILE
// ==========================================

export const getSalesUserProfile = async () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  const userRef = doc(db, "users", currentUser.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    throw new Error("User profile not found.");
  }

  const userData = userSnapshot.data();

  if (userData.role !== "user") {
    throw new Error("Only sales users can receive stock.");
  }

  if (userData.isActive === false) {
    throw new Error(
      "Your account is inactive. Contact your administrator."
    );
  }

  const assignedLocations = normalizeAssignedLocations(userData);

  if (!assignedLocations.length) {
    throw new Error(
      "No floor or counter has been assigned to your account."
    );
  }

  return {
    uid: currentUser.uid,
    ...userData,
    assignedLocations,
  };
};

// ==========================================
// 3. VALIDATE COUNTER ASSIGNMENT
// ==========================================

const isCounterAssigned = (
  assignedLocations,
  floorId,
  counterId
) => {
  return assignedLocations.some(
    (location) =>
      location.floorId === floorId &&
      location.counterIds.includes(counterId)
  );
};

// ==========================================
// 4. VALIDATE ACTIVE SESSION
// ==========================================

const validateActiveSession = (sessionData, userId) => {
  if (!sessionData) {
    throw new Error(
      "No active counter session. Please start your counter session."
    );
  }

  if (sessionData.status !== "active") {
    throw new Error("This counter session is not active.");
  }

  if (sessionData.activeUserId !== userId) {
    throw new Error(
      "This counter is currently assigned to another salesperson."
    );
  }

  if (!sessionData.activeSessionId) {
    throw new Error(
      "Counter session ID is missing. Contact your administrator."
    );
  }

  return sessionData.activeSessionId;
};

// ==========================================
// 5. GET MY DISPATCHED REQUESTS
// ==========================================

export const getMyDispatchedRequests = async (
  floorId,
  counterId
) => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  if (Boolean(floorId) !== Boolean(counterId)) {
    throw new Error("Please select both a floor and a counter.");
  }

  const profile = await getSalesUserProfile();

  if (floorId && counterId &&
    !isCounterAssigned(
      profile.assignedLocations,
      floorId,
      counterId
    )
  ) {
    throw new Error(
      "You are not assigned to the selected counter."
    );
  }

  const requestsRef = collection(db, "orderRequests");

  const q = query(
    requestsRef,
    where("requestedBy", "==", currentUser.uid)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .filter(
      (request) =>
        isCounterAssigned(
          profile.assignedLocations,
          request.floorId,
          request.counterId
        ) &&
        (!floorId || request.floorId === floorId) &&
        (!counterId || request.counterId === counterId) &&
        [
          "dispatched",
          "partiallyDispatched",
          "partiallyReceived",
        ].includes(request.status)
    )
    .sort((a, b) => {
      const dateA =
        a.lastDispatchedAt?.toMillis?.() || 0;

      const dateB =
        b.lastDispatchedAt?.toMillis?.() || 0;

      return dateB - dateA;
    });
};

// ==========================================
// 6. CONFIRM STOCK RECEIPT
// ==========================================

export const confirmStockReceipt = async (
  requestId,
  receivedItems,
  receiptRemarks = ""
) => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  if (
    !Array.isArray(receivedItems) ||
    receivedItems.length === 0
  ) {
    throw new Error("No received quantities provided.");
  }

  const profile = await getSalesUserProfile();

  const requestRef = doc(db, "orderRequests", requestId);

  const movementIds = receivedItems.map(() =>
    doc(collection(db, "stockMovements")).id
  );

  await runTransaction(db, async (transaction) => {
    // READ REQUEST
    const requestSnapshot = await transaction.get(requestRef);

    if (!requestSnapshot.exists()) {
      throw new Error("Stock request not found.");
    }

    const requestData = requestSnapshot.data();

    if (requestData.requestedBy !== currentUser.uid) {
      throw new Error(
        "You cannot receive another employee's request."
      );
    }

    const floorId = requestData.floorId;
    const counterId = requestData.counterId;

    if (
      !isCounterAssigned(
        profile.assignedLocations,
        floorId,
        counterId
      )
    ) {
      throw new Error(
        "You are no longer assigned to this request's counter."
      );
    }

    // READ AND VALIDATE ACTIVE SESSION
    const sessionRef = doc(
      db,
      "counterSessions",
      counterId
    );

    const sessionSnapshot = await transaction.get(sessionRef);

    if (!sessionSnapshot.exists()) {
      throw new Error(
        "No active counter session. Start your session before receiving stock."
      );
    }

    const sessionId = validateActiveSession(
      sessionSnapshot.data(),
      currentUser.uid
    );

    const allowedStatuses = [
      "dispatched",
      "partiallyDispatched",
      "partiallyReceived",
    ];

    if (!allowedStatuses.includes(requestData.status)) {
      throw new Error(
        "This request does not have stock ready for receipt."
      );
    }

    const requestItems = requestData.items || [];

    if (receivedItems.length !== requestItems.length) {
      throw new Error(
        "Received products do not match the request."
      );
    }

    const updatedItems = [];
    const inventoryOperations = [];

    // VALIDATE QUANTITIES
    for (
      let index = 0;
      index < requestItems.length;
      index++
    ) {
      const item = requestItems[index];
      const submitted = receivedItems[index];

      if (submitted.productId !== item.productId) {
        throw new Error(
          "Invalid product in receipt details."
        );
      }

      const dispatched = Number(
        item.dispatchedQuantity || 0
      );

      const alreadyReceived = Number(
        item.receivedQuantity || 0
      );

      const quantity = Number(
        submitted.receivedQuantity
      );

      const remaining = Math.max(
        0,
        dispatched - alreadyReceived
      );

      if (
        !Number.isInteger(quantity) ||
        !Number.isFinite(quantity) ||
        quantity < 0
      ) {
        throw new Error(
          `Invalid received quantity for ${item.productName}.`
        );
      }

      if (quantity > remaining) {
        throw new Error(
          `You can receive only ${remaining} more ${
            item.unit || "units"
          } of ${item.productName}.`
        );
      }

      updatedItems.push({
        ...item,
        receivedQuantity: alreadyReceived + quantity,
      });

      if (quantity > 0) {
        inventoryOperations.push({
          itemIndex: index,
          productId: item.productId,
          productName: item.productName,
          csnNumber: item.csnNumber || "",
          unit: item.unit || "Piece",
          quantity,

          inventoryRef: doc(
            db,
            "inventory",
            `counter_${counterId}_${item.productId}`
          ),

          movementId: movementIds[index],
        });
      }
    }

    if (!inventoryOperations.length) {
      throw new Error(
        "Enter at least one received quantity."
      );
    }

    // READ ALL INVENTORY BEFORE WRITING
    const inventorySnapshots = [];

    for (const operation of inventoryOperations) {
      const snapshot = await transaction.get(
        operation.inventoryRef
      );

      if (!snapshot.exists()) {
        throw new Error(
          `Counter inventory not found for ${operation.productName}. Please contact admin.`
        );
      }

      const data = snapshot.data();

      if (
        data.locationType !== "counter" ||
        data.counterId !== counterId ||
        data.productId !== operation.productId
      ) {
        throw new Error(
          `Counter inventory does not match ${operation.productName}.`
        );
      }

      inventorySnapshots.push({
        ...operation,
        snapshot,
      });
    }

    // UPDATE COUNTER INVENTORY
    for (const operation of inventorySnapshots) {
      const currentData = operation.snapshot.data();

      const currentQuantity = Number(
        currentData.availableQuantity || 0
      );

      transaction.update(operation.inventoryRef, {
        availableQuantity:
          currentQuantity + operation.quantity,
        lastReceiptMovementId: operation.movementId,
        updatedAt: serverTimestamp(),
      });
    }

    // CREATE RECEIVE MOVEMENT RECORDS
    for (const operation of inventoryOperations) {
      const movementRef = doc(
        db,
        "stockMovements",
        operation.movementId
      );

      transaction.set(movementRef, {
        requestId,
        inventoryId: operation.inventoryRef.id,
        itemIndex: operation.itemIndex,

        productId: operation.productId,
        productName: operation.productName,
        csnNumber: operation.csnNumber,
        unit: operation.unit,

        movementType: "RECEIVE_IN",
        locationType: "counter",

        sourceType: "warehouse",
        destinationType: "counter",

        floorId,
        floorName: requestData.floorName || "",

        counterId,
        counterName: requestData.counterName || "",

        quantity: operation.quantity,

        performedBy: currentUser.uid,
        sessionId,

        remarks: String(receiptRemarks).trim(),

        createdAt: serverTimestamp(),
      });
    }

    // UPDATE REQUEST STATUS
    const allReceived = updatedItems.every((item) => {
      const dispatched = Number(
        item.dispatchedQuantity || 0
      );

      const received = Number(
        item.receivedQuantity || 0
      );

      return received >= dispatched;
    });

    transaction.update(requestRef, {
      items: updatedItems,

      status: allReceived
        ? "received"
        : "partiallyReceived",

      receiptRemarks: String(receiptRemarks).trim(),

      lastReceivedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return true;
};
