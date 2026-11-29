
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

  if (!user.counterId) {
    throw new Error("Your counter has not been assigned.");
  }

  // Query movements for this counter only.
  // These filters also satisfy the Firestore read rules.

  const movementsRef = collection(db, "stockMovements");

  const movementsQuery = query(
    movementsRef,
    where("locationType", "==", "counter"),
    where("counterId", "==", user.counterId)
  );

  const snapshot = await getDocs(movementsQuery);

  const movements = snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  // Sort newest first.
  movements.sort((a, b) => {
    const dateA = a.createdAt?.toMillis?.() || 0;
    const dateB = b.createdAt?.toMillis?.() || 0;

    return dateB - dateA;
  });

  return movements;
};
