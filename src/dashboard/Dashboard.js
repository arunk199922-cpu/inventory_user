import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { colors } from "../colour/colours";
import Header from "../header/header";
import { getSalesDashboardData } from "../services/dashboardService";
import {
  getAssignedTowers,
  getTowerKey,
} from "../services/locationService";

const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");

function MetricCard({ title, value, icon, color, route, onPress }) {
  return (
    <TouchableOpacity
      accessibilityRole={route ? "button" : undefined}
      activeOpacity={route ? 0.75 : 1}
      disabled={!route}
      onPress={() => route && onPress(route)}
      style={styles.metricCard}
    >
      <View style={[styles.metricIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={19} color={color} />
      </View>
      <Text style={styles.metricValue}>{formatNumber(value)}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedTowerKey, setSelectedTowerKey] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [selectedCounterId, setSelectedCounterId] = useState(null);

  const loadDashboard = useCallback(
    async (floorId = null, counterId = null) => {
      try {
        setError("");
        const data = await getSalesDashboardData(floorId, counterId);
        setDashboard(data);
        const selectedLocation = data.user.assignedLocations.find(
          (location) => location.floorId === data.user.floorId
        );
        setSelectedTowerKey(selectedLocation ? getTowerKey(selectedLocation) : "");
        setSelectedFloorId(data.user.floorId);
        setSelectedCounterId(data.user.counterId);
        return data;
      } catch (loadError) {
        console.error("Dashboard loading error:", loadError);
        setError(loadError.message || "Unable to load stock overview.");
        return null;
      }
    },
    []
  );

  useEffect(() => {
    let isActive = true;
    const initialize = async () => {
      await loadDashboard();
      if (isActive) setLoading(false);
    };

    initialize();
    return () => {
      isActive = false;
    };
  }, [loadDashboard]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadDashboard(selectedFloorId, selectedCounterId);
    } finally {
      setRefreshing(false);
    }
  };

  const handleFloorChange = async (floorId) => {
    const location = dashboard?.user?.assignedLocations?.find(
      (item) => item.floorId === floorId
    );
    const counter = location?.counters?.[0];

    if (!counter) {
      setError("No counters are assigned to this floor.");
      return;
    }

    await loadDashboard(floorId, counter.id);
  };

  const handleTowerChange = async (towerKey) => {
    const location = assignedLocations.find(
      (item) =>
        getTowerKey(item) === towerKey && item.counters?.length > 0
    );

    setSelectedTowerKey(towerKey);
    if (location) {
      await loadDashboard(location.floorId, location.counters[0].id);
    }
  };

  const handleCounterChange = async (counterId) => {
    await loadDashboard(selectedFloorId, counterId);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Stock Overview" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Loading your stock overview...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !dashboard) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Stock Overview" />
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={38} color={colors.danger} />
          <Text style={styles.errorTitle}>Overview unavailable</Text>
          <Text style={styles.errorMessage}>
            {error || "Unable to load stock overview."}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.retryButton}
            onPress={handleRefresh}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const user = dashboard.user || {};
  const summary = dashboard.summary || {};
  const assignedLocations = user.assignedLocations || [];
  const assignedTowers = getAssignedTowers(assignedLocations);
  const availableFloors = assignedLocations.filter(
    (location) => getTowerKey(location) === selectedTowerKey
  );
  const selectedLocation = assignedLocations.find(
    (location) => location.floorId === selectedFloorId
  );
  const availableCounters = selectedLocation?.counters || [];

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Stock Overview" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.intro}>
          <Text style={styles.title}>Your counter at a glance</Text>
          <Text style={styles.subtitle}>
            {selectedLocation?.towerName || "Tower A"} · {user.floorName || "Floor"} ·{" "}
            {user.counterName || "Counter"}
          </Text>
        </View>

        <View style={styles.locationCard}>
          <Text style={styles.sectionTitle}>Working location</Text>
          <Text style={styles.selectorLabel}>Tower</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectorList}
          >
            {assignedTowers.map((tower) => (
              <TouchableOpacity
                key={tower.key}
                accessibilityRole="button"
                style={[
                  styles.selector,
                  selectedTowerKey === tower.key && styles.selectedSelector,
                ]}
                onPress={() => handleTowerChange(tower.key)}
              >
                <Text
                  style={[
                    styles.selectorText,
                    selectedTowerKey === tower.key && styles.selectedText,
                  ]}
                >
                  {tower.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.selectorLabel}>Floor</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectorList}
          >
            {availableFloors.map((location) => (
              <TouchableOpacity
                key={location.floorId}
                accessibilityRole="button"
                style={[
                  styles.selector,
                  selectedFloorId === location.floorId && styles.selectedSelector,
                ]}
                onPress={() => handleFloorChange(location.floorId)}
              >
                <Text
                  style={[
                    styles.selectorText,
                    selectedFloorId === location.floorId && styles.selectedText,
                  ]}
                >
                  {location.floorName || "Floor"}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.selectorLabel}>Counter</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectorList}
          >
            {availableCounters.map((counter) => (
              <TouchableOpacity
                key={counter.id}
                accessibilityRole="button"
                style={[
                  styles.selector,
                  selectedCounterId === counter.id && styles.selectedSelector,
                ]}
                onPress={() => handleCounterChange(counter.id)}
              >
                <Text
                  style={[
                    styles.selectorText,
                    selectedCounterId === counter.id && styles.selectedText,
                  ]}
                >
                  {counter.name || "Counter"}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <Text style={styles.sectionTitle}>Stock summary</Text>
        <View style={styles.metricsGrid}>
          <MetricCard
            title="Products"
            value={summary.totalProducts}
            icon="cube-outline"
            color={colors.primary}
            route="/products"
            onPress={(route) => router.push(route)}
          />
          <MetricCard
            title="Available units"
            value={summary.totalAvailableQuantity}
            icon="checkmark-circle-outline"
            color={colors.success}
            route="/products"
            onPress={(route) => router.push(route)}
          />
          <MetricCard
            title="Low stock"
            value={summary.lowStockCount}
            icon="warning-outline"
            color={colors.warning}
            route="/products"
            onPress={(route) => router.push(route)}
          />
          <MetricCard
            title="Pending requests"
            value={summary.pendingOrdersCount}
            icon="time-outline"
            color="#7952C7"
            route="/my-orders"
            onPress={(route) => router.push(route)}
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.8}
          style={styles.receiptCard}
          onPress={() => router.push("/receive-stock")}
        >
          <View style={styles.receiptIcon}>
            <Ionicons name="download-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.receiptText}>
            <Text style={styles.receiptTitle}>Stock awaiting receipt</Text>
            <Text style={styles.receiptSubtitle}>
              {formatNumber(summary.awaitingReceiptCount)} orders ·{" "}
              {formatNumber(summary.totalAwaitingReceipt)} units remaining
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 18,
    paddingBottom: 30,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  muted: {
    marginTop: 12,
    color: colors.muted,
    fontSize: 13,
  },
  intro: {
    marginBottom: 17,
  },
  title: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 5,
    color: colors.muted,
    fontSize: 14,
  },
  locationCard: {
    padding: 15,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    marginBottom: 10,
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  selectorLabel: {
    marginTop: 5,
    marginBottom: 7,
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  selectorList: {
    paddingRight: 4,
  },
  selector: {
    marginRight: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectedSelector: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  selectorText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
  },
  selectedText: {
    color: colors.primary,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  metricCard: {
    width: "48.5%",
    minHeight: 125,
    marginBottom: 10,
    padding: 13,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  metricValue: {
    marginTop: 10,
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
  },
  metricTitle: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 12,
  },
  receiptCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  receiptIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  receiptText: {
    flex: 1,
  },
  receiptTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  receiptSubtitle: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 12,
  },
  errorTitle: {
    marginTop: 10,
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
  },
  errorMessage: {
    marginTop: 7,
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryText: {
    color: colors.white,
    fontWeight: "700",
  },
});
