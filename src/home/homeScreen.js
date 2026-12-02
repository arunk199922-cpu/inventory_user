
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "../../config/firebase";
import { colors } from "../colour/colours";

const HOME_ACTIONS = [
  {
    title: "Receive Stock",
    subtitle: "Confirm dispatched items",
    icon: "download-outline",
    route: "/receive-stock",
    color: "#2563EB",
    bg: "#EAF1FF",
  },
  {
    title: "Request Products",
    subtitle: "Request stock for a counter",
    icon: "add-circle-outline",
    route: "/request-products",
    color: "#08916C",
    bg: "#E5F7F0",
  },
  {
    title: "Product Stock",
    subtitle: "View and record counter sales",
    icon: "cube-outline",
    route: "/products",
    color: "#8B5CF6",
    bg: "#F1EBFF",
  },
  {
    title: "My Orders",
    subtitle: "Track stock requests",
    icon: "receipt-outline",
    route: "/my-orders",
    color: "#D97706",
    bg: "#FFF4E5",
  },
  {
    title: "Stock History",
    subtitle: "Review stock movements",
    icon: "stats-chart-outline",
    route: "/stock-movements",
    color: "#0891B2",
    bg: "#E5F6FA",
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isActive = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (isActive) {
          setUserName("");
          setLoading(false);
          router.replace("/login");
        }
        return;
      }

      try {
        const userSnapshot = await getDoc(doc(db, "users", user.uid));

        if (!isActive) return;

        setUserName(
          userSnapshot.exists()
            ? userSnapshot.data().name ||
                user.displayName ||
                user.email ||
                "User"
            : user.displayName || user.email || "User"
        );
      } catch (error) {
        console.error("Home profile loading error:", error);

        if (isActive) {
          setUserName(user.displayName || user.email || "User");
        }
      } finally {
        if (isActive) setLoading(false);
      }
    });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [router]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading workspace...</Text>
      </SafeAreaView>
    );
  }

  const firstName = userName.trim().split(/\s+/)[0] || "User";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#F5F7FC"
      />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandContainer}>
          <View style={styles.brandIcon}>
            <Ionicons
              name="layers-outline"
              size={22}
              color="#FFFFFF"
            />
          </View>

          <View>
            <Text style={styles.headerEyebrow}>INVENTORY MANAGEMENT</Text>
            <Text style={styles.headerTitle}>Sales Workspace</Text>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          activeOpacity={0.7}
          style={styles.profileButton}
          onPress={() => router.push("/profile")}
        >
          <Ionicons
            name="person-outline"
            size={21}
            color="#3157D5"
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Welcome */}
        <View style={styles.welcome}>
          <Text style={styles.welcomeGreeting}>WELCOME BACK</Text>

          <Text style={styles.welcomeTitle}>
            Hello, {firstName} 👋
          </Text>

          <Text style={styles.welcomeSubtitle}>
            Manage your counter operations and stock activities.
          </Text>
        </View>

        {/* Counter Session Highlight */}
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.88}
          style={styles.sessionCard}
          onPress={() => router.push("/counter-session")}
        >
          <View style={styles.sessionTopRow}>
            <View style={styles.sessionIcon}>
              <Ionicons
                name="lock-closed-outline"
                size={25}
                color="#FFFFFF"
              />
            </View>

            <View style={styles.sessionBadge}>
              <View style={styles.sessionDot} />
              <Text style={styles.sessionBadgeText}>SHIFT MANAGEMENT</Text>
            </View>
          </View>

          <Text style={styles.sessionTitle}>Counter Session</Text>

          <Text style={styles.sessionSubtitle}>
            Start your shift, manage opening stock, record closing
            quantities and hand over your counter.
          </Text>

          <View style={styles.sessionFooter}>
            <Text style={styles.sessionActionText}>
              Manage Counter
            </Text>

            <Ionicons
              name="arrow-forward-circle"
              size={25}
              color="#FFFFFF"
            />
          </View>
        </TouchableOpacity>

        {/* Section Heading */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Daily Activities</Text>
            <Text style={styles.sectionSubtitle}>
              Everything you need in one place
            </Text>
          </View>

          <View style={styles.taskCount}>
            <Text style={styles.taskCountText}>05</Text>
          </View>
        </View>

        {/* Action List */}
        <View style={styles.actionList}>
          {HOME_ACTIONS.map((action, index) => (
            <TouchableOpacity
              key={action.route}
              accessibilityRole="button"
              activeOpacity={0.7}
              style={[
                styles.actionRow,
                index === HOME_ACTIONS.length - 1 &&
                  styles.lastActionRow,
              ]}
              onPress={() => router.push(action.route)}
            >
              <View
                style={[
                  styles.actionIcon,
                  { backgroundColor: action.bg },
                ]}
              >
                <Ionicons
                  name={action.icon}
                  size={23}
                  color={action.color}
                />
              </View>

              <View style={styles.actionText}>
                <Text style={styles.actionTitle}>
                  {action.title}
                </Text>

                <Text style={styles.actionSubtitle}>
                  {action.subtitle}
                </Text>
              </View>

              <View style={styles.arrowContainer}>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color="#94A3B8"
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={15}
            color="#94A3B8"
          />
          <Text style={styles.footerText}>
            Inventory Management • Sales Workspace
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FC",
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F7FC",
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },

  // Header
  header: {
    minHeight: 76,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E9EDF5",
  },

  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
  },

  brandIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "#3157D5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  headerEyebrow: {
    color: "#8490A5",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },

  headerTitle: {
    marginTop: 3,
    color: "#172033",
    fontSize: 17,
    fontWeight: "800",
  },

  profileButton: {
    width: 43,
    height: 43,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#EDF2FF",
    borderWidth: 1,
    borderColor: "#E0E8FF",
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 35,
  },

  // Welcome
  welcome: {
    marginBottom: 22,
  },

  welcomeGreeting: {
    color: "#3157D5",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  welcomeTitle: {
    color: "#172033",
    fontSize: 27,
    fontWeight: "800",
    marginTop: 7,
  },

  welcomeSubtitle: {
    color: "#7B879A",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
  },

  // Counter Session Card
  sessionCard: {
    backgroundColor: "#3157D5",
    borderRadius: 19,
    padding: 19,
    marginBottom: 28,
    shadowColor: "#3157D5",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },

  sessionTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  sessionIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.17)",
    alignItems: "center",
    justifyContent: "center",
  },

  sessionBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
  },

  sessionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#7FF0B3",
    marginRight: 6,
  },

  sessionBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  sessionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },

  sessionSubtitle: {
    color: "#E0E8FF",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  sessionFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
    marginTop: 17,
    paddingTop: 13,
  },

  sessionActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },

  // Daily Activities
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  sectionTitle: {
    color: "#172033",
    fontSize: 18,
    fontWeight: "800",
  },

  sectionSubtitle: {
    color: "#94A0B2",
    fontSize: 11,
    marginTop: 4,
  },

  taskCount: {
    backgroundColor: "#E8EEFF",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },

  taskCountText: {
    color: "#3157D5",
    fontSize: 12,
    fontWeight: "800",
  },

  // Actions
  actionList: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E9EDF5",
    paddingHorizontal: 13,
    overflow: "hidden",
  },

  actionRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F7",
  },

  lastActionRow: {
    borderBottomWidth: 0,
  },

  actionIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  actionText: {
    flex: 1,
  },

  actionTitle: {
    color: "#253047",
    fontSize: 14,
    fontWeight: "700",
  },

  actionSubtitle: {
    color: "#94A0B2",
    fontSize: 11,
    marginTop: 5,
  },

  arrowContainer: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#F7F8FB",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
  },

  // Footer
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 25,
    gap: 7,
  },

  footerText: {
    color: "#94A0B2",
    fontSize: 10,
    fontWeight: "500",
  },
});
