
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

import { db, auth } from "../../config/firebase";

// ------------------------------------
// GET CURRENT USER
// ------------------------------------

const getCurrentUserId = () => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please login to continue.");
  }

  return currentUser.uid;
};

// ------------------------------------
// REAL-TIME NOTIFICATIONS
// ------------------------------------

export const subscribeToMyNotifications = (
  onData,
  onError = (error) => console.error("Notification error:", error)
) => {
  const uid = getCurrentUserId();

  const notificationsQuery = query(
    collection(db, "notifications"),
    where("recipientId", "==", uid),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    notificationsQuery,
    (snapshot) => {
      const notifications = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      const unreadCount = notifications.filter(
        (item) => item.isRead !== true
      ).length;

      onData({
        notifications,
        unreadCount,
      });
    },
    onError
  );
};

// ------------------------------------
// MARK ONE NOTIFICATION AS READ
// ------------------------------------

export const markNotificationAsRead = async (notificationId) => {
  const uid = getCurrentUserId();

  const notificationRef = doc(db, "notifications", notificationId);

  await updateDoc(notificationRef, {
    isRead: true,
    readAt: serverTimestamp(),
  });
};

// ------------------------------------
// MARK ALL NOTIFICATIONS AS READ
// ------------------------------------

export const markAllNotificationsAsRead = async (notifications) => {
  getCurrentUserId();

  const unreadNotifications = notifications.filter(
    (item) => item.isRead !== true
  );

  if (unreadNotifications.length === 0) {
    return;
  }

  const batch = writeBatch(db);

  unreadNotifications.forEach((item) => {
    const notificationRef = doc(db, "notifications", item.id);

    batch.update(notificationRef, {
      isRead: true,
      readAt: serverTimestamp(),
    });
  });

  await batch.commit();
};

// ------------------------------------
// FORMAT NOTIFICATION DATE
// ------------------------------------

export const formatNotificationDate = (timestamp) => {
  if (!timestamp) {
    return "Just now";
  }

  const date = timestamp?.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
