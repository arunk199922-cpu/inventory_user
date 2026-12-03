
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
// GET MY COUNTER STOCK MOVEMENTS
// ==========================================

export const getMyStockMovements = async () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in.");
  }

  // Get employee profile
  const userRef = doc(db, "users", currentUser.uid);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    throw new Error("Employee profile not found.");
  }

  const user = userSnapshot.data();

  if (user.role !== "user" || user.isActive === false) {
    throw new Error("You do not have access to stock movements.");
  }

  const assignedCounterIds = Array.isArray(user.assignedCounterIds)
    ? [...new Set(
        user.assignedCounterIds.filter(
          (counterId) =>
            typeof counterId === "string" && counterId.trim()
        )
      )]
    : [];

  if (!assignedCounterIds.length) {
    throw new Error("No counters have been assigned to your account.");
  }

  const movementsRef = collection(db, "stockMovements");

  const snapshots = await Promise.all(
    assignedCounterIds.map((counterId) =>
      getDocs(
        query(
          movementsRef,
          where("locationType", "==", "counter"),
          where("counterId", "==", counterId)
        )
      )
    )
  );

  const movements = snapshots.flatMap((snapshot) =>
    snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }))
  );

  // Sort newest first.
  movements.sort((a, b) => {
    const dateA = a.createdAt?.toMillis?.() || 0;
    const dateB = b.createdAt?.toMillis?.() || 0;

    return dateB - dateA;
  });

  return movements;
};
