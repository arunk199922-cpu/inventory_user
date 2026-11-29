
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
// GET PRODUCTS AVAILABLE AT MY COUNTER
// ==========================================

export const getMyCounterProducts = async () => {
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

  if (
    user.role !== "user" ||
    user.isActive === false
  ) {
    throw new Error("You do not have access to counter stock.");
  }

  if (!user.counterId) {
    throw new Error("Your counter has not been assigned.");
  }

  // Get only this employee's counter inventory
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
