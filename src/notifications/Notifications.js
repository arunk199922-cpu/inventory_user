
import React, { useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useRouter } from "expo-router";

import {
  subscribeToMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  formatNotificationDate,
} from "../services/notificationService";
import SearchBar from "../components/SearchBar";

const COLORS = {
  background: "#F4F7FB",
  white: "#FFFFFF",
  primary: "#3157D5",
  text: "#17233C",
  secondary: "#718096",
  border: "#E8EDF5",
  green: "#159B69",
  orange: "#D97706",
  red: "#DC4545",
  purple: "#7952C7",
};

const TYPE_CONFIG = {
  approved: {
    icon: "✅",
    color: COLORS.green,
    background: "#E7F7F0",
  },
  partiallyApproved: {
    icon: "⚠️",
    color: COLORS.orange,
    background: "#FFF4DF",
  },
  rejected: {
    icon: "❌",
    color: COLORS.red,
    background: "#FFF0F0",
  },
  dispatched: {
    icon: "🚚",
    color: COLORS.purple,
    background: "#F1ECFF",
  },
  partiallyDispatched: {
    icon: "📦",
    color: COLORS.orange,
    background: "#FFF4DF",
  },
  updated: {
    icon: "🔔",
    color: COLORS.primary,
    background: "#EAF0FF",
  },
};

const getTypeConfig = (type) =>
  TYPE_CONFIG[type] || {
    icon: "🔔",
    color: COLORS.primary,
    background: "#EAF0FF",
  };

export default function Notifications() {
  const router = useRouter();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return notifications;

    return notifications.filter((notification) =>
      [
        notification.title,
        notification.message,
        notification.orderNumber,
        notification.type,
      ].some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [notifications, searchQuery]);

  // ----------------------------------
  // REAL-TIME LISTENER
  // ----------------------------------

  useEffect(() => {
    let unsubscribe;

    try {
      unsubscribe = subscribeToMyNotifications(
        ({ notifications: data, unreadCount: count }) => {
          setNotifications(data);
          setUnreadCount(count);
          setLoading(false);
          setError("");
        },
        (err) => {
          console.error("Notifications listener error:", err);
          setError(err.message || "Unable to load notifications.");
          setLoading(false);
        }
      );
    } catch (err) {
      setError(err.message || "Unable to load notifications.");
      setLoading(false);
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // ----------------------------------
  // MARK ONE AS READ
  // ----------------------------------

  const handleNotificationPress = async (item) => {
    try {
      if (!item.isRead) {
        await markNotificationAsRead(item.id);
      }

      // Open the order list.
      router.push("/my-orders");
    } catch (err) {
      console.error("Mark notification as read error:", err);
    }
  };

  // ----------------------------------
  // MARK ALL AS READ
  // ----------------------------------

  const handleMarkAllRead = async () => {
    try {
      setActionLoading(true);

      await markAllNotificationsAsRead(notifications);
    } catch (err) {
      console.error("Mark all notifications error:", err);
      setError(err.message || "Unable to update notifications.");
    } finally {
      setActionLoading(false);
    }
  };

  // ----------------------------------
  // NOTIFICATION ITEM
  // ----------------------------------

  const renderNotification = ({ item }) => {
    const config = getTypeConfig(item.type);

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.notificationCard,
          !item.isRead && styles.unreadCard,
        ]}
        onPress={() => handleNotificationPress(item)}
      >
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: config.background },
          ]}
        >
          <Text style={styles.notificationIcon}>
            {config.icon}
          </Text>
        </View>

        <View style={styles.notificationContent}>
          <View style={styles.titleRow}>
            <Text style={styles.notificationTitle} numberOfLines={2}>
              {item.title || "Inventory Update"}
            </Text>

            {!item.isRead && <View style={styles.unreadDot} />}
          </View>

          <Text style={styles.notificationMessage}>
            {item.message || "Your stock request has been updated."}
          </Text>

          {item.orderNumber ? (
            <Text style={styles.orderNumber}>
              Order #{item.orderNumber}
            </Text>
          ) : null}

          <Text style={styles.notificationDate}>
            {formatNotificationDate(item.createdAt)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  // ----------------------------------
  // LOADING
  // ----------------------------------

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading notifications...</Text>
      </SafeAreaView>
    );
  }

  // ----------------------------------
  // ERROR
  // ----------------------------------

  if (error && notifications.length === 0) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.emptyIcon}>⚠️</Text>
        <Text style={styles.emptyTitle}>Unable to load notifications</Text>
        <Text style={styles.emptyMessage}>{error}</Text>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ----------------------------------
  // MAIN UI
  // ----------------------------------

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSubtitle}>
            Stay updated with your stock requests
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>{unreadCount}</Text>
        </View>
      </View>

      <View style={styles.actionHeader}>
        <Text style={styles.sectionTitle}>
          Recent Updates
        </Text>

        {unreadCount > 0 ? (
          <TouchableOpacity
            onPress={handleMarkAllRead}
            disabled={actionLoading}
          >
            <Text style={styles.markAllText}>
              {actionLoading ? "Updating..." : "Mark all as read"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text style={styles.inlineError}>{error}</Text>
      ) : null}

      {notifications.length > 0 && (
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search notifications or order number..."
          style={styles.searchBar}
        />
      )}

      <FlatList
        data={filteredNotifications}
        keyExtractor={(item) => item.id}
        renderItem={renderNotification}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>
              {searchQuery.trim() && notifications.length > 0 ? "⌕" : "🔔"}
            </Text>
            <Text style={styles.emptyTitle}>
              {searchQuery.trim() && notifications.length > 0
                ? "No matching notifications"
                : "You're all caught up!"}
            </Text>
            <Text style={styles.emptyMessage}>
              {searchQuery.trim() && notifications.length > 0
                ? "Try a different title, message, or order number."
                : "You don't have any notifications yet. We'll let you know when your stock requests are updated."}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

// ------------------------------------
// STYLES
// ------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
    backgroundColor: COLORS.background,
  },

  loadingText: {
    color: COLORS.secondary,
    marginTop: 12,
    fontSize: 13,
  },

  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: COLORS.text,
    fontSize: 25,
    fontWeight: "900",
  },

  headerSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 6,
  },

  countBadge: {
    minWidth: 40,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  countText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "900",
  },

  actionHeader: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  searchBar: {
    marginHorizontal: 16,
    marginBottom: 10,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "900",
  },

  markAllText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
  },

  listContent: {
    paddingHorizontal: 15,
    paddingBottom: 30,
    flexGrow: 1,
  },

  notificationCard: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  unreadCard: {
    backgroundColor: "#F0F4FF",
    borderColor: "#D9E3FF",
  },

  iconContainer: {
    width: 45,
    height: 45,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  notificationIcon: {
    fontSize: 21,
  },

  notificationContent: {
    flex: 1,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  notificationTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "900",
    marginRight: 8,
  },

  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },

  notificationMessage: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },

  orderNumber: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    marginTop: 7,
  },

  notificationDate: {
    color: "#9AA5B5",
    fontSize: 10,
    marginTop: 8,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 35,
    paddingVertical: 70,
  },

  emptyIcon: {
    fontSize: 45,
    marginBottom: 15,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center",
  },

  emptyMessage: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 9,
  },

  inlineError: {
    color: COLORS.red,
    fontSize: 12,
    marginHorizontal: 20,
    marginBottom: 10,
  },

  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },

  backButtonText: {
    color: COLORS.white,
    fontWeight: "800",
  },
});
