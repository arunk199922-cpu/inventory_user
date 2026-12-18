
import fs from "node:fs";
import {
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

const config = JSON.parse(fs.readFileSync(".firebaserc", "utf8"));
const projectId = config.projects.default;
const rules = fs.readFileSync("./firestore.rules", "utf8");

const uid = "f2UXnDyZEPdAhsIunygCrHNBat02";
const counterId = "kkBzyfg0j9gkK4LG4JYa";
const floorId = "BNTt5EXLmGVrfLsatr50";
const productId = "5RU7Z8yqqdTL6GjIoaw6";
const requestId = "hgZSiLeiJa5rLnyPsBx0";
const sessionId = "H4qHiKfhwsESsaUKZP3f";
const movementId = "TEST_RECEIPT_MOVEMENT_001";

const inventoryId = `counter_${counterId}_${productId}`;

const env = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: "127.0.0.1",
    port: 8080,
    rules,
  },
});

try {
  // Seed test documents with security rules disabled.
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await db.doc(`users/${uid}`).set({
      uid,
      role: "user",
      isActive: true,
      assignedCounterIds: [],
      assignedFloorIds: [],
      assignedLocations: [],
    });

    await db.doc(`floors/${floorId}`).set({
      floorName: "second floor",
      towerName: "Tower A",
      isActive: true,
    });

    await db.doc(`counters/${counterId}`).set({
      counterName: "counter 1",
      floorId,
      isActive: true,
    });

    await db.doc(`counterSessions/${counterId}`).set({
      status: "active",
      activeUserId: uid,
      activeUserName: "sales",
      activeSessionId: sessionId,
      floorId,
      counterId,
    });

    await db.doc(`inventory/${inventoryId}`).set({
      availableQuantity: 0,
      reservedQuantity: 0,
      locationType: "counter",
      counterId,
      counterName: "counter 1",
      floorId,
      floorName: "second floor",
      productId,
      productName: "testing item",
      csnNumber: "TS10",
      lowStockLimit: 10,
    });

    await db.doc(`orderRequests/${requestId}`).set({
      requestedBy: uid,
      adminId: "3d5c3gioFiMFkd8DHnxLFXzVb9D3",
      counterId,
      counterName: "counter 1",
      floorId,
      floorName: "second floor",
      status: "dispatched",
      items: [
        {
          productId,
          productName: "testing item",
          csnNumber: "TS10",
          unit: "Piece",
          requestedQuantity: 20,
          approvedQuantity: 20,
          dispatchedQuantity: 20,
        },
      ],
    });
  });

  // Run the receipt transaction as the actual sales user.
  const userContext = env.authenticatedContext(uid);
  const db = userContext.firestore();

  const requestRef = doc(db, "orderRequests", requestId);
  const inventoryRef = doc(db, "inventory", inventoryId);
  const sessionRef = doc(db, "counterSessions", counterId);
  const movementRef = doc(db, "stockMovements", movementId);

  console.log("Starting receipt transaction test...");

  await runTransaction(db, async (transaction) => {
    const requestSnap = await transaction.get(requestRef);
    const sessionSnap = await transaction.get(sessionRef);
    const inventorySnap = await transaction.get(inventoryRef);

    if (!requestSnap.exists()) throw new Error("Request not found");
    if (!sessionSnap.exists()) throw new Error("Session not found");
    if (!inventorySnap.exists()) throw new Error("Inventory not found");

    const requestData = requestSnap.data();
    const sessionData = sessionSnap.data();
    const inventoryData = inventorySnap.data();

    if (requestData.requestedBy !== uid) {
      throw new Error("Request owner mismatch");
    }

    if (
      sessionData.status !== "active" ||
      sessionData.activeUserId !== uid ||
      sessionData.activeSessionId !== sessionId
    ) {
      throw new Error("Active session validation failed");
    }

    const item = requestData.items[0];
    const receivedQuantity = 20;
    const oldReceived = item.receivedQuantity ?? 0;

    if (receivedQuantity > item.dispatchedQuantity - oldReceived) {
      throw new Error("Received quantity exceeds dispatched quantity");
    }

    const newItems = [...requestData.items];

    newItems[0] = {
      ...item,
      receivedQuantity: oldReceived + receivedQuantity,
    };

    transaction.update(inventoryRef, {
      availableQuantity:
        inventoryData.availableQuantity + receivedQuantity,
      lastReceiptMovementId: movementId,
      updatedAt: serverTimestamp(),
    });

    transaction.set(movementRef, {
      requestId,
      inventoryId,
      itemIndex: 0,
      productId,
      productName: "testing item",
      csnNumber: "TS10",
      unit: "Piece",
      movementType: "RECEIVE_IN",
      locationType: "counter",
      sourceType: "warehouse",
      destinationType: "counter",
      floorId,
      floorName: "second floor",
      counterId,
      counterName: "counter 1",
      quantity: receivedQuantity,
      performedBy: uid,
      sessionId,
      remarks: "",
      createdAt: serverTimestamp(),
    });

    transaction.update(requestRef, {
      items: newItems,
      status: "received",
      receiptRemarks: "",
      lastReceivedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  console.log("SUCCESS: Receipt transaction allowed by Firestore rules.");

  const result = await getDoc(inventoryRef);
  console.log("Final inventory quantity:", result.data().availableQuantity);

} catch (error) {
  console.error("RECEIPT RULE TEST FAILED");
  console.error("Error code:", error.code);
  console.error("Error message:", error.message);
  process.exitCode = 1;
} finally {
  await env.cleanup();
}
