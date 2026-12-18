import {
    collection,
    doc,
    documentId,
    getDoc,
    getDocs,
    query,
    where,
    runTransaction,
    serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";
import { getAvailableLocations } from "./locationService";

// ------------------------------------------
// Profile and assigned-location helpers
// ------------------------------------------

const getProfile = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) throw new Error("Please log in.");

    const snapshot = await getDoc(doc(db, "users", currentUser.uid));

    if (!snapshot.exists()) {
        throw new Error("Employee profile not found.");
    }

    const user = snapshot.data();

    console.log("COUNTER SESSION USER PROFILE:", {
        uid: currentUser.uid,
        role: user.role,
        isActive: user.isActive,
        assignedFloorIds: user.assignedFloorIds,
        assignedCounterIds: user.assignedCounterIds,
        assignedLocations: user.assignedLocations,
    });

    if (user.role !== "user" || user.isActive === false) {
        throw new Error("You do not have access to counter sessions.");
    }

    const assignedLocations = await getAvailableLocations();

    if (!assignedLocations.length) {
        throw new Error("No counter has been assigned to you.");
    }

    return {
        uid: currentUser.uid,
        name: user.name || "",
        assignedLocations,
    };
};

const validateAssignment = (profile, floorId, counterId) => {
    const location = profile.assignedLocations.find(
        (item) => item.floorId === floorId
    );

    const counter = location?.counters.find(
        (item) => item.id === counterId
    );

    if (!location || !counter) {
        throw new Error("You are not assigned to this counter.");
    }

    return { location, counter };
};

const getCounterInventory = async (counterId) => {
    const q = query(
        collection(db, "inventory"),
        where("locationType", "==", "counter"),
        where("counterId", "==", counterId)
    );

    const snapshot = await getDocs(q);
    const inventory = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
    }));
    const productIds = [...new Set(
        inventory.map((item) => item.productId).filter(Boolean)
    )];
    const productSnapshots = [];

    for (let index = 0; index < productIds.length; index += 30) {
        const productIdBatch = productIds.slice(index, index + 30);
        productSnapshots.push(
            getDocs(
                query(
                    collection(db, "products"),
                    where(documentId(), "in", productIdBatch)
                )
            )
        );
    }

    const productsById = new Map();
    (await Promise.all(productSnapshots)).forEach((products) => {
        products.docs.forEach((product) => {
            productsById.set(product.id, product.data());
        });
    });

    return inventory.map((item) => ({
        ...item,
        price:
            productsById.get(item.productId)?.price ??
            item.price ??
            null,
    }));
};

// ------------------------------------------
// Get counter session profile
// ------------------------------------------

export const getCounterSessionProfile = async () => {
    return await getProfile();
};

// ------------------------------------------
// Get counter session data
// ------------------------------------------

export const getCounterSessionData = async (floorId, counterId) => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
        throw new Error("Please log in again.");
    }

    if (!floorId || !counterId) {
        throw new Error("Please select a floor and counter.");
    }

    const profile = await getProfile();

    validateAssignment(profile, floorId, counterId);

    const sessionRef = doc(db, "counterSessions", counterId);
    const sessionSnap = await getDoc(sessionRef);

    const session = sessionSnap.exists()
        ? {
            id: sessionSnap.id,
            ...sessionSnap.data(),
        }
        : null;

    const inventory = await getCounterInventory(counterId);

    return {
        profile,
        user: profile,
        session,
        inventory,
        floorId,
        counterId,
    };
};

// ------------------------------------------
// Get counter session status
// ------------------------------------------

export const getCounterSessionStatus = async (floorId, counterId) => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
        throw new Error("Please log in again.");
    }

    if (!floorId || !counterId) {
        throw new Error("Please select a floor and counter.");
    }

    const profile = await getProfile();

    validateAssignment(profile, floorId, counterId);

    const sessionSnapshot = await getDoc(
        doc(db, "counterSessions", counterId)
    );

    if (!sessionSnapshot.exists()) {
        return {
            session: null,
            canReceive: false,
            reason: "not_started",
        };
    }

    const session = {
        id: sessionSnapshot.id,
        ...sessionSnapshot.data(),
    };

    if (session.status !== "active") {
        return {
            session,
            canReceive: false,
            reason: "not_active",
        };
    }

    if (session.activeUserId !== currentUser.uid) {
        return {
            session,
            canReceive: false,
            reason: "owned_by_other",
        };
    }

    if (!session.activeSessionId) {
        return {
            session,
            canReceive: false,
            reason: "missing_session_id",
        };
    }

    return {
        session,
        canReceive: true,
        reason: null,
    };
};

// ------------------------------------------
// Start a counter session
// ------------------------------------------

export const startCounterSession = async (floorId, counterId) => {
    const currentUser = auth.currentUser;

    if (!currentUser) throw new Error("Please log in.");

    const profile = await getProfile();

    const { location, counter } = validateAssignment(
        profile,
        floorId,
        counterId
    );

    const inventory = await getCounterInventory(counterId);

    if (!inventory.length) {
        throw new Error("No inventory is available at this counter.");
    }

    const sessionRef = doc(db, "counterSessions", counterId);
    const historyRef = doc(collection(db, "counterSessionHistory"));

    const inventoryRefs = inventory.map((item) =>
        doc(db, "inventory", item.id)
    );

    await runTransaction(db, async (transaction) => {

        const sessionSnapshot = await transaction.get(sessionRef);

        const inventorySnapshots = [];

        for (const inventoryRef of inventoryRefs) {
            inventorySnapshots.push(await transaction.get(inventoryRef));
        }

        if (
            sessionSnapshot.exists() &&
            sessionSnapshot.data().status === "active"
        ) {
            const active = sessionSnapshot.data();

            if (active.activeUserId === currentUser.uid) {
                throw new Error(
                    "You already have an active session at this counter."
                );
            }

            throw new Error(
                `This counter is currently occupied by ${active.activeUserName || "another salesperson"
                }.`
            );
        }

        const openingStock = [];

        inventorySnapshots.forEach((snapshot, index) => {
            if (!snapshot.exists()) return;

            const data = snapshot.data();

            openingStock.push({
                inventoryId: inventory[index].id,
                productId: data.productId || "",
                productName: data.productName || "",
                csnNumber: data.csnNumber || "",
                price: inventory[index]?.price ?? null,
                unit: data.unit || "Piece",
                quantity: Number(data.availableQuantity || 0),
            });
        });

        const sessionData = {
            counterId,
            counterName: counter.name || "Counter",
            floorId,
            floorName: location.floorName || "Floor",

            status: "active",
            activeSessionId: historyRef.id,
            activeUserId: currentUser.uid,
            activeUserName: profile.name,

            openingStock,
            startedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };

        transaction.set(sessionRef, sessionData, {
            merge: true,
        });

        transaction.set(historyRef, {
            ...sessionData,
            sessionId: historyRef.id,
            closingStock: [],
            startedAt: serverTimestamp(),
            closedAt: null,
        });
    });

    return {
        success: true,
        sessionId: historyRef.id,
    };
};

// ------------------------------------------
// Close session and confirm physical stock
// ------------------------------------------

export const closeCounterSession = async (
    floorId,
    counterId,
    closingQuantities,
    remarks = ""
) => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
        throw new Error("Please log in.");
    }

    const profile = await getProfile();

    const { location } = validateAssignment(
        profile,
        floorId,
        counterId
    );

    const sessionRef = doc(db, "counterSessions", counterId);
    const sessionSnapshot = await getDoc(sessionRef);

    if (!sessionSnapshot.exists()) {
        throw new Error("No counter session found.");
    }

    const activeSession = sessionSnapshot.data();

    if (
        activeSession.status !== "active" ||
        activeSession.activeUserId !== currentUser.uid
    ) {
        throw new Error(
            "You do not own the active session for this counter."
        );
    }

    const inventory = await getCounterInventory(counterId);

    if (!inventory.length) {
        throw new Error("No counter inventory found.");
    }

    const historyRef = doc(
        db,
        "counterSessionHistory",
        activeSession.activeSessionId
    );

    const inventoryRefs = inventory.map((item) =>
        doc(db, "inventory", item.id)
    );

    const movementRefs = inventory.map(() =>
        doc(collection(db, "stockMovements"))
    );

    let finalClosingStock = [];

    console.log("========== HANDOVER DEBUG ==========");

    console.log("HANDOVER INITIAL DATA:", {
        floorId,
        counterId,
        sessionId: activeSession.activeSessionId,
        userId: currentUser.uid,
        inventoryCount: inventory.length,
        historyId: historyRef.id,
        closingQuantities,
    });

    console.log(
        "HANDOVER INVENTORY:",
        inventory.map((item) => ({
            id: item.id,
            productId: item.productId,
            productName: item.productName,
            locationType: item.locationType,
            floorId: item.floorId,
            counterId: item.counterId,
            availableQuantity: item.availableQuantity,
        }))
    );

    try {
        await runTransaction(db, async (transaction) => {

            // A fresh array is created for every transaction attempt.
            const closingStock = [];

            console.log("HANDOVER STAGE 1: TRANSACTION STARTED");

            // ------------------------------------------
            // READ ALL DOCUMENTS BEFORE WRITING
            // ------------------------------------------

            const latestSessionSnapshot = await transaction.get(
                sessionRef
            );

            const inventorySnapshots = [];

            for (const inventoryRef of inventoryRefs) {
                inventorySnapshots.push(
                    await transaction.get(inventoryRef)
                );
            }

            const historySnapshot = await transaction.get(historyRef);

            console.log("HANDOVER STAGE 2: DOCUMENTS READ", {
                sessionExists: latestSessionSnapshot.exists(),
                historyExists: historySnapshot.exists(),
                inventoryCount: inventorySnapshots.length,
            });

            if (!latestSessionSnapshot.exists()) {
                throw new Error("Counter session not found.");
            }

            const latestSession = latestSessionSnapshot.data();

            if (
                latestSession.status !== "active" ||
                latestSession.activeUserId !== currentUser.uid ||
                latestSession.activeSessionId !==
                activeSession.activeSessionId
            ) {
                throw new Error(
                    "Your counter session has changed. Refresh and try again."
                );
            }

            if (!historySnapshot.exists()) {
                throw new Error("Session history record not found.");
            }

            // ------------------------------------------
            // PREPARE CLOSING STOCK
            // ------------------------------------------

            const operations = [];

            inventorySnapshots.forEach((snapshot, index) => {

                if (!snapshot.exists()) {
                    throw new Error(
                        "An inventory record is missing. Contact admin."
                    );
                }

                const item = snapshot.data();
                const inventoryId = inventory[index].id;

                if (item.counterId !== counterId) {
                    throw new Error("Inventory counter mismatch.");
                }

                const rawQuantity = closingQuantities[inventoryId];

                if (
                    rawQuantity === undefined ||
                    rawQuantity === "" ||
                    !Number.isInteger(Number(rawQuantity)) ||
                    Number(rawQuantity) < 0
                ) {
                    throw new Error(
                        `Enter a valid physical closing quantity for ${item.productName || "a product"
                        }.`
                    );
                }

                const physicalQuantity = Number(rawQuantity);
                const systemQuantity = Number(
                    item.availableQuantity || 0
                );

                const difference = physicalQuantity - systemQuantity;

                const closingItem = {
                    inventoryId,
                    productId: item.productId || "",
                    productName: item.productName || "",
                    csnNumber: item.csnNumber || "",
                    price: inventory[index]?.price ?? null,
                    unit: item.unit || "Piece",
                    systemQuantity,
                    physicalQuantity,
                    difference,
                };

                closingStock.push(closingItem);

                operations.push({
                    inventoryRef: inventoryRefs[index],
                    movementRef: movementRefs[index],
                    item,
                    physicalQuantity,
                    difference,
                    closingItem,
                });
            });

            console.log("HANDOVER STAGE 3: OPERATIONS PREPARED", {
                operationCount: operations.length,
                closingStock,
            });

            // Capture this attempt's result.
            // Returned only after the transaction successfully commits.
            finalClosingStock = closingStock;

            // ------------------------------------------
            // UPDATE INVENTORY QUANTITIES
            // ------------------------------------------

            console.log("HANDOVER: INVENTORY WRITES READY");

            operations.forEach((operation) => {

                console.log("INVENTORY UPDATE DATA:", {
                    inventoryId: operation.inventoryRef.id,
                    locationType: operation.item.locationType,
                    floorId: operation.item.floorId,
                    counterId: operation.item.counterId,
                    oldQuantity: operation.item.availableQuantity,
                    newQuantity: operation.physicalQuantity,
                });

                transaction.update(operation.inventoryRef, {
                    availableQuantity: operation.physicalQuantity,
                    updatedAt: serverTimestamp(),
                });
            });

            // ------------------------------------------
            // CREATE STOCK MOVEMENT FOR DISCREPANCIES
            // ------------------------------------------

            operations.forEach((operation) => {

                if (operation.difference !== 0) {

                    const movementData = {
                        movementType: "CLOSING_ADJUSTMENT",
                        locationType: "counter",
                        sourceType: "counter",
                        destinationType: "counter",

                        floorId,
                        floorName: location.floorName || "",
                        counterId,

                        productId: operation.item.productId || "",
                        productName: operation.item.productName || "",
                        csnNumber: operation.item.csnNumber || "",

                        systemQuantity: Number(
                            operation.item.availableQuantity || 0
                        ),
                        physicalQuantity: operation.physicalQuantity,
                        quantity: Math.abs(operation.difference),
                        difference: operation.difference,

                        sessionId: activeSession.activeSessionId,
                        performedBy: currentUser.uid,
                        remarks: String(remarks).trim(),
                        createdAt: serverTimestamp(),
                    };

                    console.log(
                        "HANDOVER CLOSING MOVEMENT RULE CHECK:",
                        {
                            movementId: operation.movementRef.id,
                            ...movementData,
                        }
                    );

                    transaction.set(
                        operation.movementRef,
                        movementData
                    );
                }
            });

            // ------------------------------------------
            // UPDATE SESSION HISTORY
            // ------------------------------------------

            console.log("HANDOVER: HISTORY UPDATE READY", {
                historyId: historyRef.id,
                sessionId: activeSession.activeSessionId,
                status: "closed",
                closedBy: currentUser.uid,
                closingStockCount: closingStock.length,
            });

            transaction.update(historyRef, {
                status: "closed",
                closingStock,
                closingRemarks: String(remarks).trim(),
                closedBy: currentUser.uid,
                closedByName: profile.name,
                closedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            // ------------------------------------------
            // RELEASE COUNTER SESSION
            // ------------------------------------------

            console.log("HANDOVER: COUNTER SESSION UPDATE READY", {
                counterId,
                previousSessionId: latestSession.activeSessionId,
                lastClosedSessionId: activeSession.activeSessionId,
                lastClosedBy: currentUser.uid,
                newStatus: "closed",
            });

            transaction.update(sessionRef, {
                status: "closed",
                activeSessionId: null,
                activeUserId: null,
                activeUserName: null,

                lastClosedSessionId: activeSession.activeSessionId,
                lastClosingStock: closingStock,
                lastClosedBy: currentUser.uid,
                lastClosedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            console.log(
                "HANDOVER STAGE 4: ALL TRANSACTION WRITES QUEUED"
            );
        });

        // Transaction has successfully committed.
        console.log(
            "HANDOVER STAGE 5: TRANSACTION COMMITTED SUCCESSFULLY"
        );

        console.log("========== HANDOVER SUCCESS ==========");

        return {
            success: true,
            closingStock: finalClosingStock,
        };

    } catch (error) {

        console.error("========== HANDOVER FAILED ==========");

        console.error("HANDOVER ERROR CODE:", error.code);
        console.error("HANDOVER ERROR MESSAGE:", error.message);
        console.error("HANDOVER ERROR FULL:", error);

        throw error;
    }
};

