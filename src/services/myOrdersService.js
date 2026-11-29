
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ==========================================
// GET MY ORDERS
// ==========================================

export const getMyOrders = async () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please log in to view your orders.");
  }

  const ordersRef = collection(db, "orderRequests");

  const q = query(
    ordersRef,
    where("requestedBy", "==", currentUser.uid)
  );

  const snapshot = await getDocs(q);

  const orders = snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));

  // Latest requests first.
  orders.sort((a, b) => {
    const dateA =
      a.createdAt?.toMillis?.() ||
      (a.createdAt?.seconds
        ? a.createdAt.seconds * 1000
        : 0);

    const dateB =
      b.createdAt?.toMillis?.() ||
      (b.createdAt?.seconds
        ? b.createdAt.seconds * 1000
        : 0);

    return dateB - dateA;
  });

  return orders;
};
