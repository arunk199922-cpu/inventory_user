
import React, { useCallback, useEffect, useState } from "react";

import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useRouter } from "expo-router";
import { getSalesDashboardData } from "../services/dashboardService";
import Header from "../header/header";

// ------------------------------------
// THEME
// ------------------------------------

const COLORS = {
  background: "#F4F7FB",
  white: "#FFFFFF",
  primary: "#3157D5",
  primaryLight: "#EAF0FF",
  text: "#17233C",
  secondary: "#718096",
  border: "#E8EDF5",
  green: "#159B69",
  greenLight: "#E7F7F0",
  orange: "#D97706",
  orangeLight: "#FFF4DF",
  purple: "#7952C7",
  purpleLight: "#F1ECFF",
  red: "#DC4545",
  redLight: "#FFF0F0",
  cyan: "#1686A8",
  cyanLight: "#E8F7FC",
};

const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    color: COLORS.orange,
    background: COLORS.orangeLight,
  },
  underReview: {
    label: "Under Review",
    color: COLORS.primary,
    background: COLORS.primaryLight,
  },
  approved: {
    label: "Approved",
    color: COLORS.green,
    background: COLORS.greenLight,
  },
  partiallyApproved: {
    label: "Partially Approved",
    color: COLORS.orange,
    background: COLORS.orangeLight,
  },
  rejected: {
    label: "Rejected",
    color: COLORS.red,
    background: COLORS.redLight,
  },
  dispatched: {
    label: "Dispatched",
    color: COLORS.purple,
    background: COLORS.purpleLight,
  },
  partiallyDispatched: {
    label: "Partially Dispatched",
    color: COLORS.orange,
    background: COLORS.orangeLight,
  },
  partiallyReceived: {
    label: "Partially Received",
    color: COLORS.cyan,
    background: COLORS.cyanLight,
  },
  received: {
    label: "Received",
    color: COLORS.green,
    background: COLORS.greenLight,
  },
};

const getStatus = (status) =>
  STATUS_CONFIG[status] || {
    label: status || "Unknown",
    color: COLORS.secondary,
    background: "#EDF0F5",
  };

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-IN");

// ------------------------------------
// SECTION TITLE
// ------------------------------------

const SectionTitle = ({ title, action, onPress }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>

    {action ? (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        <Text style={styles.viewAll}>{action}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

// ------------------------------------
// SUMMARY CARD
// ------------------------------------

const SummaryCard = ({
  title,
  value,
  subtitle,
  icon,
  color,
  background,
  onPress,
}) => (
  <TouchableOpacity
    activeOpacity={0.85}
    onPress={onPress}
    style={styles.summaryCard}
  >
    <View style={styles.summaryTop}>
      <View style={[styles.summaryIcon, { backgroundColor: background }]}>
        <Text style={styles.summaryIconText}>{icon}</Text>
      </View>

      <Text style={[styles.summaryValue, { color }]}>
        {formatNumber(value)}
      </Text>
    </View>

    <Text style={styles.summaryTitle}>{title}</Text>
    <Text style={styles.summarySubtitle}>{subtitle}</Text>
  </TouchableOpacity>
);

// ------------------------------------
// QUICK ACTION
// ------------------------------------

const QuickAction = ({ icon, title, subtitle, color, onPress }) => (
  <TouchableOpacity
    activeOpacity={0.8}
    style={styles.actionCard}
    onPress={onPress}
  >
    <View style={[styles.actionIconBox, { backgroundColor: color + "15" }]}>
      <Text style={styles.actionIcon}>{icon}</Text>
    </View>

    <Text style={styles.actionTitle}>{title}</Text>
    <Text style={styles.actionSubtitle}>{subtitle}</Text>
  </TouchableOpacity>
);

// ------------------------------------
// EMPTY STATE
// ------------------------------------

const EmptyState = ({ icon, message }) => (
  <View style={styles.emptyCard}>
    <Text style={styles.emptyIcon}>{icon}</Text>
    <Text style={styles.emptyText}>{message}</Text>
  </View>
);

// ------------------------------------
// MAIN DASHBOARD
// ------------------------------------

export default function Dashboard() {
  const router = useRouter();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [selectedCounterId, setSelectedCounterId] = useState(null);


  // ----------------------------------
  // LOAD DASHBOARD DATA
  // ----------------------------------

  const loadDashboard = useCallback(
    async (floorId = null, counterId = null) => {
      try {
        setError("");

        const data = await getSalesDashboardData(floorId, counterId);

        setDashboard(data);

        // Keep the currently selected location in sync
        setSelectedFloorId(data.user.floorId);
        setSelectedCounterId(data.user.counterId);

        return data;
      } catch (err) {
        console.error("Dashboard loading error:", err);
        setError(err.message || "Unable to load dashboard.");
        return null;
      }
    },
    []
  );

  useEffect(() => {
    const initialize = async () => {
      try {
        await loadDashboard();
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [loadDashboard]);

  // ----------------------------------
  // REFRESH
  // ----------------------------------

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await loadDashboard(selectedFloorId, selectedCounterId);
    } finally {
      setRefreshing(false);
    }
  };

  // ----------------------------------
  // LOADING SCREEN
  // ----------------------------------

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <View style={styles.loadingIcon}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>

        <Text style={styles.loadingTitle}>Loading Dashboard</Text>
        <Text style={styles.loadingSubtitle}>
          Getting your latest inventory details...
        </Text>
      </SafeAreaView>
    );
  }

  // ----------------------------------
  // ERROR SCREEN
  // ----------------------------------

  if (error || !dashboard) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>

        <Text style={styles.errorTitle}>Dashboard unavailable</Text>

        <Text style={styles.errorText}>
          {error || "Unable to load dashboard data."}
        </Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={handleRefresh}
          activeOpacity={0.8}
        >
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const user = dashboard.user || {};
  const summary = dashboard.summary || {};
  const lowStockProducts = dashboard.lowStockProducts || [];
  const recentOrders = dashboard.recentOrders || [];

  const employeeName = user.name || "Employee";
  const initial = employeeName.charAt(0).toUpperCase();

  const assignedLocations = user.assignedLocations || [];

  const selectedLocation = assignedLocations.find(
    (location) => location.floorId === selectedFloorId
  );

  const availableCounters = selectedLocation?.counters || [];

  const handleFloorChange = async (floorId) => {
    const location = assignedLocations.find(
      (item) => item.floorId === floorId
    );

    const firstCounter = location?.counters?.[0];

    if (!firstCounter) {
      setError("No counters are assigned to this floor.");
      return;
    }

    await loadDashboard(floorId, firstCounter.id);
  };

  const handleCounterChange = async (counterId) => {
    await loadDashboard(selectedFloorId, counterId);
  };

  // ----------------------------------
  // DASHBOARD UI
  // ----------------------------------

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Dashboard" showBack={false} />


      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* HEADER */}

        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.welcomeText}>WELCOME BACK 👋</Text>

            <Text style={styles.employeeName}>{employeeName}</Text>

            <View style={styles.locationBadge}>
              <Text style={styles.locationIcon}>📍</Text>

              <Text style={styles.locationText}>
                {user.floorName || "Floor"} · {user.counterName || "Counter"}
              </Text>
            </View>
          </View>


          <View style={styles.headerActions}>
            {/* PROFILE ICON */}
            <View style={styles.profileIcon}>
              <Text style={styles.profileInitial}>{initial}</Text>
            </View>
          </View>

        </View>

        {/* FLOOR AND COUNTER SELECTION */}

        <View style={styles.locationSelectionCard}>
          <Text style={styles.locationSelectionTitle}>
            Select Your Working Location
          </Text>

          <Text style={styles.locationSelectionLabel}>
            Assigned Floors
          </Text>

          <View style={styles.selectionOptions}>
            {assignedLocations.map((location) => (
              <TouchableOpacity
                key={location.floorId}
                activeOpacity={0.8}
                style={[
                  styles.selectionOption,
                  selectedFloorId === location.floorId &&
                  styles.selectionOptionActive,
                ]}
                onPress={() => handleFloorChange(location.floorId)}
              >
                <Text
                  style={[
                    styles.selectionOptionText,
                    selectedFloorId === location.floorId &&
                    styles.selectionOptionTextActive,
                  ]}
                >
                  {location.floorName || "Floor"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.locationSelectionLabel}>
            Assigned Counters
          </Text>

          <View style={styles.selectionOptions}>
            {availableCounters.map((counter) => (
              <TouchableOpacity
                key={counter.id}
                activeOpacity={0.8}
                style={[
                  styles.selectionOption,
                  selectedCounterId === counter.id &&
                  styles.selectionOptionActive,
                ]}
                onPress={() => handleCounterChange(counter.id)}
              >
                <Text
                  style={[
                    styles.selectionOptionText,
                    selectedCounterId === counter.id &&
                    styles.selectionOptionTextActive,
                  ]}
                >
                  {counter.name || "Counter"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>


        {/* COUNTER SESSION */}

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.counterSessionCard}
          onPress={() => router.push("/counter-session")}
        >
          <View style={styles.counterSessionIcon}>
            <Text style={styles.counterSessionEmoji}>🔐</Text>
          </View>

          <View style={styles.counterSessionInfo}>
            <Text style={styles.counterSessionTitle}>
              Counter Session
            </Text>

            <Text style={styles.counterSessionSubtitle}>
              Start your shift, manage counter stock and complete handover.
            </Text>

            <Text style={styles.counterSessionAction}>
              Manage Counter Session →
            </Text>
          </View>

          <Text style={styles.counterSessionArrow}>›</Text>
        </TouchableOpacity>


        {/* STOCK OVERVIEW */}

        <View style={styles.sectionContainer}>
          <SectionTitle title="Stock Overview" />

          <View style={styles.summaryGrid}>
            <SummaryCard
              title="Products"
              value={summary.totalProducts}
              subtitle="Counter products"
              icon="📦"
              color={COLORS.primary}
              background={COLORS.primaryLight}
              onPress={() => router.push("/products")}
            />

            <SummaryCard
              title="Available Stock"
              value={summary.totalAvailableQuantity}
              subtitle="Total units"
              icon="✅"
              color={COLORS.green}
              background={COLORS.greenLight}
              onPress={() => router.push("/products")}
            />

            <SummaryCard
              title="Low Stock"
              value={summary.lowStockCount}
              subtitle="Need attention"
              icon="⚠️"
              color={COLORS.orange}
              background={COLORS.orangeLight}
              onPress={() => router.push("/products")}
            />

            <SummaryCard
              title="Pending Requests"
              value={summary.pendingOrdersCount}
              subtitle="Awaiting action"
              icon="🕒"
              color={COLORS.purple}
              background={COLORS.purpleLight}
              onPress={() => router.push("/my-orders")}
            />
          </View>
        </View>

        {/* STOCK AWAITING RECEIPT */}

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.receiveCard}
          onPress={() => router.push("/receive-stock")}
        >
          <View style={styles.receiveIconBox}>
            <Text style={styles.receiveIcon}>📥</Text>
          </View>

          <View style={styles.receiveInfo}>
            <Text style={styles.receiveTitle}>
              Stock Awaiting Receipt
            </Text>

            <Text style={styles.receiveSubtitle}>
              {formatNumber(summary.awaitingReceiptCount)} orders ·{" "}
              {formatNumber(summary.totalAwaitingReceipt)} units remaining
            </Text>

            <Text style={styles.receiveAction}>Confirm stock receipt →</Text>
          </View>

          <Text style={styles.receiveArrow}>›</Text>
        </TouchableOpacity>

        {/* QUICK ACTIONS */}

        <View style={styles.sectionContainer}>
          <SectionTitle title="Quick Actions" />

          <View style={styles.actionGrid}>
            <QuickAction
              icon="➕"
              title="Request Stock"
              subtitle="Create a request"
              color={COLORS.primary}
              onPress={() => router.push("/request-products")}
            />

            <QuickAction
              icon="📋"
              title="My Orders"
              subtitle="Track your requests"
              color={COLORS.purple}
              onPress={() => router.push("/my-orders")}
            />

            <QuickAction
              icon="📥"
              title="Receive Stock"
              subtitle="Confirm delivery"
              color={COLORS.green}
              onPress={() => router.push("/receive-stock")}
            />

            <QuickAction
              icon="🛍️"
              title="View Products"
              subtitle="Check available stock"
              color={COLORS.orange}
              onPress={() => router.push("/products")}
            />

            <QuickAction
              icon="📊"
              title="Stock History"
              subtitle="View stock movements"
              color={COLORS.cyan}
              onPress={() => router.push("/stock-movements")}
            />
          </View>
        </View>

        {/* LOW STOCK ALERTS */}

        <View style={styles.sectionContainer}>
          <SectionTitle
            title="Low Stock Alerts"
            action="View All"
            onPress={() => router.push("/products")}
          />

          {lowStockProducts.length === 0 ? (
            <EmptyState
              icon="✅"
              message="Great! All products have sufficient stock."
            />
          ) : (
            lowStockProducts.slice(0, 5).map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                style={styles.lowStockCard}
                onPress={() => router.push("/products")}
              >
                <View style={styles.productIconBox}>
                  <Text style={styles.productIcon}>📦</Text>
                </View>

                <View style={styles.productInfo}>
                  <Text style={styles.productName} numberOfLines={1}>
                    {item.productName || "Unnamed Product"}
                  </Text>

                  <Text style={styles.productCSN}>
                    CSN: {item.csnNumber || "N/A"}
                  </Text>

                  <Text style={styles.stockLimit}>
                    Low stock limit: {formatNumber(item.lowStockLimit)}
                  </Text>
                </View>

                <View style={styles.stockInfo}>
                  <Text style={styles.stockQuantity}>
                    {formatNumber(item.availableQuantity)}
                  </Text>

                  <Text style={styles.stockUnit}>
                    {item.unit || "Units"}
                  </Text>

                  <View style={styles.lowBadge}>
                    <Text style={styles.lowBadgeText}>LOW STOCK</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* RECENT ORDERS */}

        <View style={styles.sectionContainer}>
          <SectionTitle
            title="Recent Orders"
            action="View All"
            onPress={() => router.push("/my-orders")}
          />

          {recentOrders.length === 0 ? (
            <EmptyState
              icon="📋"
              message="You haven't placed any stock requests yet."
            />
          ) : (
            recentOrders.map((order) => {
              const status = getStatus(order.status);

              const totalItems = (order.items || []).reduce(
                (sum, item) =>
                  sum + Number(item.requestedQuantity || 0),
                0
              );

              const orderNumber =
                order.orderNumber ||
                String(order.id || "").slice(-8).toUpperCase();

              return (
                <TouchableOpacity
                  key={order.id}
                  style={styles.orderCard}
                  activeOpacity={0.8}
                  onPress={() => router.push("/my-orders")}
                >
                  <View style={styles.orderIconBox}>
                    <Text style={styles.orderIcon}>📦</Text>
                  </View>

                  <View style={styles.orderInfo}>
                    <Text style={styles.orderTitle}>
                      Order #{orderNumber}
                    </Text>

                    <Text style={styles.orderSubtitle}>
                      {formatNumber(totalItems)} units requested
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: status.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: status.color },
                      ]}
                    >
                      {status.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* FOOTER */}

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>
            Inventory Stock Management
          </Text>

          <Text style={styles.footerSubtitle}>
            Manage your stock. Stay organized.
          </Text>
        </View>
      </ScrollView>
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

  scrollContent: {
    paddingBottom: 35,
  },

  // Loading

  loadingIcon: {
    width: 75,
    height: 75,
    borderRadius: 24,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },

  loadingTitle: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },

  loadingSubtitle: {
    marginTop: 7,
    fontSize: 13,
    color: COLORS.secondary,
    textAlign: "center",
  },

  // Error

  errorIcon: {
    fontSize: 40,
    marginBottom: 15,
  },

  errorTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: COLORS.text,
  },

  errorText: {
    color: COLORS.red,
    marginTop: 10,
    textAlign: "center",
    lineHeight: 21,
  },

  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 30,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 22,
  },

  retryText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 14,
  },

  // Header

  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerContent: {
    flex: 1,
    marginRight: 12,
  },

  welcomeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: COLORS.primary,
  },

  employeeName: {
    fontSize: 26,
    fontWeight: "900",
    color: COLORS.text,
    marginTop: 7,
  },

  locationBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.white,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  locationIcon: {
    fontSize: 12,
    marginRight: 5,
  },

  locationText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.secondary,
  },

  profileIcon: {
    width: 55,
    height: 55,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },

  profileInitial: {
    fontSize: 23,
    fontWeight: "900",
    color: COLORS.white,
  },

  // Sections

  sectionContainer: {
    marginTop: 8,
    marginBottom: 18,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.text,
  },

  viewAll: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "800",
  },

  // Summary

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 13,
  },

  summaryCard: {
    width: "47.5%",
    margin: "1.25%",
    padding: 15,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 135,
    elevation: 2,
  },

  summaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },

  summaryIconText: {
    fontSize: 20,
  },

  summaryValue: {
    fontSize: 23,
    fontWeight: "900",
  },

  summaryTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 13,
  },

  summarySubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 5,
  },

  // Receive stock

  receiveCard: {
    marginHorizontal: 17,
    marginTop: 2,
    marginBottom: 23,
    padding: 17,
    borderRadius: 19,
    backgroundColor: "#172F70",
    flexDirection: "row",
    alignItems: "center",
    elevation: 4,
  },

  receiveIconBox: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: "#FFFFFF25",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  receiveIcon: {
    fontSize: 23,
  },

  receiveInfo: {
    flex: 1,
  },

  receiveTitle: {
    color: COLORS.white,
    fontWeight: "900",
    fontSize: 15,
  },

  receiveSubtitle: {
    color: "#D6E1FF",
    fontSize: 11,
    marginTop: 6,
  },

  receiveAction: {
    color: "#AFC7FF",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 9,
  },

  receiveArrow: {
    fontSize: 30,
    color: COLORS.white,
    marginLeft: 8,
  },

  // Quick actions

  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 13,
  },

  actionCard: {
    width: "47.5%",
    margin: "1.25%",
    padding: 15,
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 125,
    elevation: 1,
  },

  actionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  actionIcon: {
    fontSize: 21,
  },

  actionTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 12,
  },

  actionSubtitle: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 5,
  },

  // Empty state

  emptyCard: {
    marginHorizontal: 17,
    padding: 24,
    backgroundColor: COLORS.white,
    borderRadius: 17,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  emptyIcon: {
    fontSize: 28,
  },

  emptyText: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 9,
    textAlign: "center",
    lineHeight: 19,
  },

  // Low stock

  lowStockCard: {
    marginHorizontal: 17,
    marginBottom: 10,
    padding: 13,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F5E6CA",
    flexDirection: "row",
    alignItems: "center",
  },

  productIconBox: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.orangeLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  productIcon: {
    fontSize: 20,
  },

  productInfo: {
    flex: 1,
    marginRight: 5,
  },

  productName: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  productCSN: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 4,
  },

  stockLimit: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 4,
  },

  stockInfo: {
    alignItems: "flex-end",
  },

  stockQuantity: {
    color: COLORS.red,
    fontSize: 17,
    fontWeight: "900",
  },

  stockUnit: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 2,
  },

  lowBadge: {
    backgroundColor: COLORS.redLight,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 5,
  },

  lowBadgeText: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "900",
  },

  // Recent orders

  orderCard: {
    marginHorizontal: 17,
    marginBottom: 10,
    padding: 13,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
  },

  orderIconBox: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  orderIcon: {
    fontSize: 20,
  },

  orderInfo: {
    flex: 1,
    marginRight: 8,
  },

  orderTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },

  orderSubtitle: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 5,
  },

  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    maxWidth: "45%",
  },

  statusText: {
    fontSize: 9,
    fontWeight: "900",
  },

  // Footer

  footer: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 12,
  },

  footerTitle: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: "800",
  },

  footerSubtitle: {
    color: "#A0AABC",
    fontSize: 10,
    marginTop: 5,
  },


  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  // Floor and counter selection

  locationSelectionCard: {
    marginHorizontal: 17,
    marginBottom: 20,
    padding: 16,
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  locationSelectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.text,
    marginBottom: 15,
  },

  locationSelectionLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.secondary,
    marginBottom: 9,
    marginTop: 5,
  },

  selectionOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },

  selectionOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  selectionOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  selectionOptionText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.secondary,
  },

  selectionOptionTextActive: {
    color: COLORS.white,
  },


  counterSessionCard: {
    marginHorizontal: 17,
    marginBottom: 22,
    padding: 17,
    borderRadius: 19,
    backgroundColor: "#172F70",
    flexDirection: "row",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },

  counterSessionIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: "#FFFFFF25",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  counterSessionEmoji: {
    fontSize: 23,
  },

  counterSessionInfo: {
    flex: 1,
  },

  counterSessionTitle: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15,
  },

  counterSessionSubtitle: {
    color: "#D6E1FF",
    fontSize: 11,
    marginTop: 6,
    lineHeight: 17,
  },

  counterSessionAction: {
    color: "#AFC7FF",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 9,
  },

  counterSessionArrow: {
    fontSize: 30,
    color: "#FFFFFF",
    marginLeft: 8,
  },


});
