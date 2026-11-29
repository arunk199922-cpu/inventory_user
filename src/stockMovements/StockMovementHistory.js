
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { getMyStockMovements } from "../services/stockMovementService";

// ==========================================
// MOVEMENT CONFIGURATION
// ==========================================

const MOVEMENT_CONFIG = {
  RECEIVE_IN: {
    label: "Stock Received",
    color: "#15803D",
    background: "#DCFCE7",
    sign: "+",
  },

  TRANSFER_IN: {
    label: "Transfer In",
    color: "#2563EB",
    background: "#DBEAFE",
    sign: "+",
  },

  TRANSFER_OUT: {
    label: "Transfer Out",
    color: "#DC2626",
    background: "#FEE2E2",
    sign: "-",
  },

  DISPATCH_OUT: {
    label: "Dispatched",
    color: "#7C3AED",
    background: "#EDE9FE",
    sign: "-",
  },

  ADJUSTMENT_IN: {
    label: "Stock Added",
    color: "#15803D",
    background: "#DCFCE7",
    sign: "+",
  },

  ADJUSTMENT_OUT: {
    label: "Stock Removed",
    color: "#DC2626",
    background: "#FEE2E2",
    sign: "-",
  },
};

const getMovementConfig = (type) =>
  MOVEMENT_CONFIG[type] || {
    label: type || "Stock Movement",
    color: "#475569",
    background: "#E2E8F0",
    sign: "",
  };

// ==========================================
// DATE FORMATTER
// ==========================================

const formatDate = (timestamp) => {
  if (!timestamp) return "Date unavailable";

  let date;

  if (typeof timestamp.toDate === "function") {
    date = timestamp.toDate();
  } else if (timestamp.seconds) {
    date = new Date(timestamp.seconds * 1000);
  } else {
    date = new Date(timestamp);
  }

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ==========================================
// MOVEMENT CARD
// ==========================================

const MovementCard = ({ movement }) => {
  const config = getMovementConfig(movement.movementType);

  const quantity = Number(movement.quantity || 0);

  return (
    <View style={styles.movementCard}>
      <View style={styles.cardHeader}>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>
            {movement.productName || "Unknown Product"}
          </Text>

          <Text style={styles.csnText}>
            CSN: {movement.csnNumber || "N/A"}
          </Text>
        </View>

        <View
          style={[
            styles.movementBadge,
            { backgroundColor: config.background },
          ]}
        >
          <Text
            style={[
              styles.movementBadgeText,
              { color: config.color },
            ]}
          >
            {config.label}
          </Text>
        </View>
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.quantityRow}>
        <View>
          <Text style={styles.quantityLabel}>
            Movement Quantity
          </Text>

          <Text style={[styles.quantityValue, { color: config.color }]}>
            {config.sign}{quantity} {movement.unit || ""}
          </Text>
        </View>

        <View style={styles.dateContainer}>
          <Text style={styles.dateLabel}>Date & Time</Text>

          <Text style={styles.dateValue}>
            {formatDate(movement.createdAt)}
          </Text>
        </View>
      </View>

      <View style={styles.detailsContainer}>
        {!!movement.requestId && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Order Request</Text>

            <Text style={styles.detailValue}>
              {movement.requestId}
            </Text>
          </View>
        )}

        {!!movement.floorName && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Floor</Text>

            <Text style={styles.detailValue}>
              {movement.floorName}
            </Text>
          </View>
        )}

        {!!movement.counterName && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Counter</Text>

            <Text style={styles.detailValue}>
              {movement.counterName}
            </Text>
          </View>
        )}

        {!!movement.sourceType && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Source</Text>

            <Text style={styles.detailValue}>
              {movement.sourceType}
            </Text>
          </View>
        )}

        {!!movement.destinationType && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Destination</Text>

            <Text style={styles.detailValue}>
              {movement.destinationType}
            </Text>
          </View>
        )}

        {!!movement.performedBy && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Performed By</Text>

            <Text style={styles.detailValue}>
              {movement.performedBy === "system"
                ? "System"
                : movement.performedBy === "unknown"
                  ? "Unknown"
                  : movement.performedBy}
            </Text>
          </View>
        )}

        {!!movement.remarks && (
          <View style={styles.remarksContainer}>
            <Text style={styles.remarksLabel}>Remarks</Text>

            <Text style={styles.remarksText}>
              {movement.remarks}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const StockMovementsHeader = ({ onBack }) => (
  <View style={styles.header}>
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Go back to home"
      onPress={onBack}
      style={styles.backButton}
    >
      <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
    </TouchableOpacity>

    <View style={styles.headerText}>
      <Text style={styles.headerTitle}>Stock Movement History</Text>
      <Text style={styles.headerSubtitle}>
        Track stock changes at your counter
      </Text>
    </View>
  </View>
);

// ==========================================
// MAIN SCREEN
// ==========================================

export default function StockMovementHistory() {
  const router = useRouter();
  const handleBack = () => router.replace("/home");
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // ========================================
  // LOAD MOVEMENTS
  // ========================================

  const loadMovements = useCallback(async () => {
    try {
      setError("");

      const data = await getMyStockMovements();

      setMovements(data);
    } catch (err) {
      console.error("Stock movement history error:", err);

      setError(
        err.message || "Unable to load stock movements."
      );
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        await loadMovements();
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [loadMovements]);

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await loadMovements();
    } finally {
      setRefreshing(false);
    }
  };

  // ========================================
  // FILTER MOVEMENTS
  // ========================================

  const filteredMovements = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return movements.filter((movement) => {
      const matchesSearch =
        !searchText ||
        String(movement.productName || "")
          .toLowerCase()
          .includes(searchText) ||
        String(movement.csnNumber || "")
          .toLowerCase()
          .includes(searchText) ||
        String(movement.requestId || "")
          .toLowerCase()
          .includes(searchText);

      const matchesFilter =
        filter === "ALL" ||
        movement.movementType === filter;

      return matchesSearch && matchesFilter;
    });
  }, [movements, search, filter]);

  // ========================================
  // SUMMARY
  // ========================================

  const receivedCount = movements.filter(
    (item) => item.movementType === "RECEIVE_IN"
  ).length;

  const transferCount = movements.filter(
    (item) =>
      item.movementType === "TRANSFER_IN" ||
      item.movementType === "TRANSFER_OUT"
  ).length;

  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          backgroundColor="#1E40AF"
          barStyle="light-content"
        />
        <StockMovementsHeader onBack={handleBack} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>
            Loading stock movements...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ========================================
  // ERROR
  // ========================================

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          backgroundColor="#1E40AF"
          barStyle="light-content"
        />
        <StockMovementsHeader onBack={handleBack} />
        <View style={styles.centerContent}>
          <Text style={styles.errorTitle}>
            Unable to Load History
          </Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRefresh}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ========================================
  // SCREEN UI
  // ========================================

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor="#1E40AF"
        barStyle="light-content"
      />
      <StockMovementsHeader onBack={handleBack} />

      {/* SUMMARY */}

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>
            {movements.length}
          </Text>

          <Text style={styles.summaryLabel}>
            Total Movements
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={[styles.summaryNumber, styles.receivedNumber]}>
            {receivedCount}
          </Text>

          <Text style={styles.summaryLabel}>
            Stock Received
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={[styles.summaryNumber, styles.transferNumber]}>
            {transferCount}
          </Text>

          <Text style={styles.summaryLabel}>
            Transfers
          </Text>
        </View>
      </View>

      {/* SEARCH */}

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search product, CSN or order ID..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Text style={styles.clearButton}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* FILTERS */}

      <View style={styles.filterContainer}>
        <TouchableOpacity
          onPress={() => setFilter("ALL")}
          style={[
            styles.filterButton,
            filter === "ALL" && styles.activeFilter,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              filter === "ALL" && styles.activeFilterText,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilter("RECEIVE_IN")}
          style={[
            styles.filterButton,
            filter === "RECEIVE_IN" && styles.activeFilter,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              filter === "RECEIVE_IN" && styles.activeFilterText,
            ]}
          >
            Received
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilter("TRANSFER_IN")}
          style={[
            styles.filterButton,
            filter === "TRANSFER_IN" && styles.activeFilter,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              filter === "TRANSFER_IN" && styles.activeFilterText,
            ]}
          >
            Transfer In
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilter("TRANSFER_OUT")}
          style={[
            styles.filterButton,
            filter === "TRANSFER_OUT" && styles.activeFilter,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              filter === "TRANSFER_OUT" && styles.activeFilterText,
            ]}
          >
            Transfer Out
          </Text>
        </TouchableOpacity>
      </View>

      {/* MOVEMENT LIST */}

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          Movement Records
        </Text>

        <Text style={styles.resultCount}>
          {filteredMovements.length} records
        </Text>
      </View>

      <FlatList
        data={filteredMovements}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <MovementCard movement={item} />
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#2563EB"]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>
              No Movements Found
            </Text>

            <Text style={styles.emptySubtitle}>
              {search || filter !== "ALL"
                ? "Try changing your search or filter."
                : "Stock movement records will appear here when stock changes are recorded."}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    marginTop: StatusBar.currentHeight || 0,
  },

  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
    backgroundColor: "#F8FAFC",
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },

  errorText: {
    color: "#DC2626",
    marginTop: 10,
    textAlign: "center",
  },

  retryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 8,
    marginTop: 16,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#1E40AF",
  },

  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  headerText: {
    flex: 1,
    marginLeft: 8,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  headerSubtitle: {
    fontSize: 12,
    color: "#DBEAFE",
    marginTop: 5,
  },

  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    marginVertical: 12,
  },

  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 4,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  summaryNumber: {
    fontSize: 22,
    fontWeight: "700",
    color: "#2563EB",
  },

  receivedNumber: {
    color: "#15803D",
  },

  transferNumber: {
    color: "#7C3AED",
  },

  summaryLabel: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 5,
  },

  searchContainer: {
    marginHorizontal: 16,
    height: 46,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  searchInput: {
    flex: 1,
    fontSize: 12,
    color: "#0F172A",
  },

  clearButton: {
    color: "#64748B",
    fontSize: 16,
    padding: 5,
  },

  filterContainer: {
    flexDirection: "row",
    paddingHorizontal: 12,
    marginTop: 13,
    marginBottom: 8,
  },

  filterButton: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 20,
    marginHorizontal: 3,
  },

  activeFilter: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },

  filterText: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "600",
  },

  activeFilterText: {
    color: "#FFFFFF",
  },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    marginTop: 10,
    marginBottom: 10,
  },

  listTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  resultCount: {
    fontSize: 11,
    color: "#64748B",
  },

  listContent: {
    paddingHorizontal: 15,
    paddingBottom: 25,
    flexGrow: 1,
  },

  movementCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  productInfo: {
    flex: 1,
    marginRight: 8,
  },

  productName: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "700",
  },

  csnText: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 5,
  },

  movementBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  movementBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },

  cardDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 13,
  },

  quantityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  quantityLabel: {
    color: "#64748B",
    fontSize: 11,
  },

  quantityValue: {
    fontSize: 20,
    fontWeight: "700",
    marginTop: 5,
  },

  dateContainer: {
    alignItems: "flex-end",
    flex: 1,
    marginLeft: 8,
  },

  dateLabel: {
    color: "#64748B",
    fontSize: 11,
  },

  dateValue: {
    color: "#334155",
    fontSize: 10,
    marginTop: 5,
    textAlign: "right",
  },

  detailsContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    marginTop: 14,
    paddingTop: 9,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },

  detailLabel: {
    fontSize: 11,
    color: "#64748B",
  },

  detailValue: {
    fontSize: 11,
    fontWeight: "600",
    color: "#334155",
    maxWidth: "65%",
    textAlign: "right",
  },

  remarksContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 8,
  },

  remarksLabel: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "700",
  },

  remarksText: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },

  emptyContainer: {
    alignItems: "center",
    padding: 30,
  },

  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },

  emptySubtitle: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    marginTop: 8,
  },
});
