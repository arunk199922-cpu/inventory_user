
import {
    collection,
    doc,
    getDocs,
    query,
    where,
    runTransaction,
    serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ==========================================
// 1. GET MY DISPATCHED REQUESTS
// ==========================================
export const getMyDispatchedRequests = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
        throw new Error("Please log in.");
    }

    const requestsRef = collection(db, "orderRequests");

    // Query only the current employee's requests.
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
        .filter((request) =>
            [
                "dispatched",
                "partiallyDispatched",
                "partiallyReceived",
            ].includes(request.status)
        )
        .sort((a, b) => {
            const dateA = a.lastDispatchedAt?.toMillis?.() || 0;
            const dateB = b.lastDispatchedAt?.toMillis?.() || 0;
            return dateB - dateA;
        });
};

// ==========================================
// 2. CONFIRM STOCK RECEIPT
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

    if (!Array.isArray(receivedItems) || receivedItems.length === 0) {
        throw new Error("No received quantities provided.");
    }

    const requestRef = doc(db, "orderRequests", requestId);

    // Generate unique movement document IDs before transaction.
    const movementIds = receivedItems.map(
        () => doc(collection(db, "stockMovements")).id
    );

    await runTransaction(db, async (transaction) => {
        // Read the request first.
        const requestSnapshot = await transaction.get(requestRef);

        if (!requestSnapshot.exists()) {
            throw new Error("Stock request not found.");
        }

        const requestData = requestSnapshot.data();

        console.log("========== RECEIPT DEBUG ==========");

        console.log("Logged-in UID:", currentUser.uid);

        console.log("Request counterId:", requestData.counterId);
        console.log("Request floorId:", requestData.floorId);

        console.log("Request status:", requestData.status);

        console.log("===================================");

        if (requestData.requestedBy !== currentUser.uid) {
            throw new Error("You cannot receive another employee's request.");
        }

        const allowedStatuses = [
            "dispatched",
            "partiallyDispatched",
            "partiallyReceived",
        ];

        if (!allowedStatuses.includes(requestData.status)) {
            throw new Error("This request does not have stock ready for receipt.");
        }

        const requestItems = requestData.items || [];

        if (receivedItems.length !== requestItems.length) {
            throw new Error("Received products do not match the request.");
        }

        const updatedItems = [];
        const inventoryOperations = [];

        for (let index = 0; index < requestItems.length; index++) {
            const item = requestItems[index];
            const submitted = receivedItems[index];

            if (submitted.productId !== item.productId) {
                throw new Error("Invalid product in receipt details.");
            }

            const dispatched = Number(item.dispatchedQuantity || 0);
            const alreadyReceived = Number(item.receivedQuantity || 0);
            const quantity = Number(submitted.receivedQuantity);

            if (!Number.isFinite(quantity) || quantity < 0) {
                throw new Error(
                    `Invalid received quantity for ${item.productName}.`
                );
            }

            const remaining = dispatched - alreadyReceived;

            if (quantity > remaining) {
                throw new Error(
                    `You can receive only ${remaining} more ${item.unit || "units"} of ${item.productName}.`
                );
            }

            updatedItems.push({
                ...item,
                receivedQuantity: alreadyReceived + quantity,
            });

            if (quantity > 0) {
                inventoryOperations.push({
                    productId: item.productId,
                    productName: item.productName,
                    csnNumber: item.csnNumber || "",
                    unit: item.unit || "Piece",
                    quantity,
                    inventoryRef: doc(
                        db,
                        "inventory",
                        `counter_${requestData.counterId}_${item.productId}`
                    ),
                    movementId: movementIds[index],
                });
            }
        }

        if (inventoryOperations.length === 0) {
            throw new Error("Enter at least one received quantity.");
        }

        // Read all counter inventory documents before any writes.
        const inventorySnapshots = [];

        for (const operation of inventoryOperations) {
            console.log("Inventory document path:", operation.inventoryRef.path);
            console.log("Product ID:", operation.productId);
            console.log("Expected counter ID:", requestData.counterId);

            console.log("Reading inventory:", operation.inventoryRef.path);

            const snapshot = await transaction.get(operation.inventoryRef);

            console.log("Inventory document exists:", snapshot.exists());

            if (snapshot.exists()) {
                const data = snapshot.data();

                console.log("Inventory document data:", {
                    locationType: data.locationType,
                    counterId: data.counterId,
                    productId: data.productId,
                    availableQuantity: data.availableQuantity,
                });
            }



            inventorySnapshots.push({
                ...operation,
                snapshot,
            });
        }

        // Validate existing inventory ownership and document structure.
        for (const operation of inventorySnapshots) {
            if (!operation.snapshot.exists()) {
                continue;
            }

            const data = operation.snapshot.data();

            if (
                data.locationType !== "counter" ||
                data.counterId !== requestData.counterId ||
                data.productId !== operation.productId
            ) {
                throw new Error(
                    `Counter inventory does not match ${operation.productName}.`
                );
            }
        }


        // UPDATE COUNTER INVENTORY
        // ==========================================

        for (const operation of inventorySnapshots) {

            // Sales users cannot create new inventory documents.
            // Admin should create counter inventory beforehand.

            if (!operation.snapshot.exists()) {
                throw new Error(
                    `Counter inventory not found for ${operation.productName}. Please contact admin.`
                );
            }

            const currentData = operation.snapshot.data();

            const currentQuantity = Number(
                currentData.availableQuantity || 0
            );

            const newQuantity = currentQuantity + operation.quantity;

            // Update ONLY the two fields permitted by Firestore rules.
            transaction.update(operation.inventoryRef, {
                availableQuantity: newQuantity,
                updatedAt: serverTimestamp(),
            });
        }

        // Record receipt movements.
        for (const operation of inventoryOperations) {
            const movementRef = doc(
                db,
                "stockMovements",
                operation.movementId
            );

            transaction.set(movementRef, {
                requestId,
                productId: operation.productId,
                productName: operation.productName,
                csnNumber: operation.csnNumber,
                unit: operation.unit,

                movementType: "RECEIVE_IN",
                locationType: "counter",

                sourceType: "warehouse",
                destinationType: "counter",

                floorId: requestData.floorId,
                floorName: requestData.floorName || "",

                counterId: requestData.counterId,
                counterName: requestData.counterName || "",

                quantity: operation.quantity,

                performedBy: currentUser.uid,
                remarks: String(receiptRemarks).trim(),

                createdAt: serverTimestamp(),
            });
        }

        // Check whether all dispatched quantities have been received.
        const allReceived = updatedItems.every((item) => {
            const dispatched = Number(item.dispatchedQuantity || 0);
            const received = Number(item.receivedQuantity || 0);

            return received >= dispatched;
        });

        transaction.update(requestRef, {
            items: updatedItems,
            status: allReceived ? "received" : "partiallyReceived",
            receiptRemarks: String(receiptRemarks).trim(),
            lastReceivedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    });

    return true;
};
