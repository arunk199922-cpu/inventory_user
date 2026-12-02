
import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { getMyOrders } from "../services/myOrdersService";
import Header from "../header/header";
import SearchBar from "../components/SearchBar";

// ==========================================
// STATUS CONFIGURATION
// ==========================================

const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    color: "#B7791F",
    background: "#FEF3C7",
  },
  underReview: {
    label: "Under Review",
    color: "#2563EB",
    background: "#DBEAFE",
  },
  approved: {
    label: "Approved",
    color: "#15803D",
    background: "#DCFCE7",
  },
  partiallyApproved: {
    label: "Partially Approved",
    color: "#B45309",
    background: "#FEF3C7",
  },
  rejected: {
    label: "Rejected",
    color: "#DC2626",
    background: "#FEE2E2",
  },
  dispatched: {
    label: "Dispatched",
    color: "#7C3AED",
    background: "#EDE9FE",
  },
  partiallyDispatched: {
    label: "Partially Dispatched",
    color: "#B45309",
    background: "#FEF3C7",
  },
  partiallyReceived: {
    label: "Partially Received",
    color: "#0369A1",
    background: "#E0F2FE",
  },
  received: {
    label: "Received",
    color: "#15803D",
    background: "#DCFCE7",
  },
};

const getStatus = (status) => {
  return (
    STATUS_CONFIG[status] || {
      label: status || "Unknown",
      color: "#475569",
      background: "#E2E8F0",
    }
  );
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
// ORDER CARD
// ==========================================

const OrderCard = ({ order }) => {
  const [expanded, setExpanded] = useState(false);

  const status = getStatus(order.status);
  const items = Array.isArray(order.items) ? order.items : [];

  const totalRequested = items.reduce(
    (sum, item) =>
      sum + Number(item.requestedQuantity || 0),
    0
  );

  const totalApproved = items.reduce(
    (sum, item) =>
      sum + Number(item.approvedQuantity || 0),
    0
  );

  const totalDispatched = items.reduce(
    (sum, item) =>
      sum + Number(item.dispatchedQuantity || 0),
    0
  );

  const totalReceived = items.reduce(
    (sum, item) =>
      sum + Number(item.receivedQuantity || 0),
    0
  );

  return (
    <View style={styles.orderCard}>
      {/* ORDER HEADER */}

      <View style={styles.orderHeader}>
        <View style={styles.orderTitleContainer}>
          <Text style={styles.orderNumber}>
            Order #{order.orderNumber || order.id.slice(-8).toUpperCase()}
          </Text>

          <Text style={styles.orderDate}>
            {formatDate(order.createdAt)}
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
      </View>

      <View style={styles.divider} />

      {/* LOCATION */}

      <View style={styles.locationContainer}>
        <View style={styles.locationItem}>
          <Text style={styles.label}>Floor</Text>
          <Text style={styles.value}>
            {order.floorName || "N/A"}
          </Text>
        </View>

        <View style={styles.locationItem}>
          <Text style={styles.label}>Counter</Text>
          <Text style={styles.value}>
            {order.counterName || "N/A"}
          </Text>
        </View>
      </View>

      {/* QUANTITY SUMMARY */}

      <Text style={styles.sectionTitle}>
        Stock Summary
      </Text>

      <View style={styles.summaryContainer}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>
            {totalRequested}
          </Text>
          <Text style={styles.summaryLabel}>Requested</Text>
        </View>

        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>
            {totalApproved}
          </Text>
          <Text style={styles.summaryLabel}>Approved</Text>
        </View>

        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>
            {totalDispatched}
          </Text>
          <Text style={styles.summaryLabel}>Dispatched</Text>
        </View>

        <View style={styles.summaryItem}>
          <Text style={[styles.summaryNumber, styles.receivedNumber]}>
            {totalReceived}
          </Text>
          <Text style={styles.summaryLabel}>Received</Text>
        </View>
      </View>

      {/* EXPAND BUTTON */}

      <TouchableOpacity
        style={styles.detailsButton}
        activeOpacity={0.7}
        onPress={() => setExpanded(!expanded)}
      >
        <Text style={styles.detailsButtonText}>
          {expanded ? "Hide Order Details" : "View Order Details"}
        </Text>

        <Text style={styles.arrow}>
          {expanded ? "▲" : "▼"}
        </Text>
      </TouchableOpacity>

      {/* EXPANDED DETAILS */}

      {expanded && (
        <View style={styles.expandedContainer}>
          <Text style={styles.sectionTitle}>
            Product Details
          </Text>

          {items.map((item, index) => (
            <View
              key={item.productId || index}
              style={styles.productCard}
            >
              <Text style={styles.productName}>
                {item.productName || "Product"}
              </Text>

              <Text style={styles.productCSN}>
                CSN: {item.csnNumber || "N/A"}
              </Text>

              <View style={styles.productQuantityRow}>
                <Text style={styles.quantityText}>
                  Requested: {item.requestedQuantity || 0}
                </Text>

                <Text style={styles.quantityText}>
                  Approved: {item.approvedQuantity || 0}
                </Text>
              </View>

              <View style={styles.productQuantityRow}>
                <Text style={styles.quantityText}>
                  Dispatched: {item.dispatchedQuantity || 0}
                </Text>

                <Text style={styles.quantityText}>
                  Received: {item.receivedQuantity || 0}
                </Text>
              </View>

              <Text style={styles.unitText}>
                Unit: {item.unit || "Piece"}
              </Text>
            </View>
          ))}

          {/* ADMIN REMARKS */}

          {!!order.adminRemarks && (
            <View style={styles.remarksContainer}>
              <Text style={styles.remarksTitle}>
                Admin Remarks
              </Text>

              <Text style={styles.remarksText}>
                {order.adminRemarks}
              </Text>
            </View>
          )}

          {/* RECEIPT REMARKS */}

          {!!order.receiptRemarks && (
            <View style={styles.remarksContainer}>
              <Text style={styles.remarksTitle}>
                Receipt Remarks
              </Text>

              <Text style={styles.remarksText}>
                {order.receiptRemarks}
              </Text>
            </View>
          )}

          {order.lastDispatchedAt && (
            <Text style={styles.dateInfo}>
              Last dispatched: {formatDate(order.lastDispatchedAt)}
            </Text>
          )}

          {order.lastReceivedAt && (
            <Text style={styles.dateInfo}>
              Last received: {formatDate(order.lastReceivedAt)}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

// ==========================================
// MAIN MY ORDERS SCREEN
// ==========================================

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      setError("");

      const data = await getMyOrders();

      setOrders(data);
    } catch (err) {
      console.error("My orders loading error:", err);

      setError(err.message || "Unable to load your orders.");
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        await loadOrders();
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [loadOrders]);

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await loadOrders();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return orders;

    return orders.filter((order) => {
      const requestFields = [
        order.id,
        order.orderNumber,
        order.status,
        order.floorName,
        order.counterName,
        order.adminRemarks,
        order.receiptRemarks,
        order.remarks,
      ];
      const matchesOrder = requestFields.some((value) =>
        String(value || "").toLowerCase().includes(query)
      );
      const matchesProduct = (Array.isArray(order.items) ? order.items : [])
        .some((item) =>
          [item.productName, item.csnNumber, item.productId]
            .some((value) => String(value || "").toLowerCase().includes(query))
        );

      return matchesOrder || matchesProduct;
    });
  }, [orders, searchQuery]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>
          Loading your orders...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header title="My Orders" />

      {/* HEADER */}

      <View style={styles.header}>
        <Text style={styles.headerSubtitle}>
          Track your stock requests and deliveries
        </Text>
      </View>

      {/* ORDER COUNT */}

      <View style={styles.orderCountContainer}>
        <Text style={styles.orderCountText}>
          {searchQuery.trim() && orders.length > 0
            ? `Showing ${filteredOrders.length} of ${orders.length} orders`
            : `Total Orders: ${orders.length}`}
        </Text>
      </View>

      {orders.length > 0 && (
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search order, product, CSN, or location..."
          style={styles.searchBar}
        />
      )}

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRefresh}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <OrderCard order={item} />
          )}
          contentContainerStyle={
            filteredOrders.length === 0
              ? styles.emptyList
              : styles.listContent
          }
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
                {searchQuery.trim() && orders.length > 0
                  ? "No Matching Orders"
                  : "No Orders Found"}
              </Text>

              <Text style={styles.emptySubtitle}>
                {searchQuery.trim() && orders.length > 0
                  ? "Try another order number, product name, CSN, or location."
                  : "Your stock requests will appear here."}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F7FB",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F4F7FB",
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },

  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },

  headerSubtitle: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 19,
  },

  orderCountContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },

  searchBar: {
    marginHorizontal: 16,
    marginBottom: 10,
  },

  orderCountText: {
    color: "#475569",
    fontSize: 14,
    fontWeight: "600",
  },

  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },

  orderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  orderTitleContainer: {
    flex: 1,
    marginRight: 8,
  },

  orderNumber: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  orderDate: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },

  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: "48%",
  },

  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },

  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 14,
  },

  locationContainer: {
    flexDirection: "row",
    marginBottom: 16,
  },

  locationItem: {
    flex: 1,
  },

  label: {
    fontSize: 12,
    color: "#64748B",
  },

  value: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    marginTop: 5,
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 12,
  },

  summaryContainer: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    paddingVertical: 13,
  },

  summaryItem: {
    flex: 1,
    alignItems: "center",
  },

  summaryNumber: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2563EB",
  },

  receivedNumber: {
    color: "#15803D",
  },

  summaryLabel: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 4,
  },

  detailsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
  },

  detailsButtonText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 13,
  },

  arrow: {
    color: "#2563EB",
    marginLeft: 8,
    fontSize: 11,
  },

  expandedContainer: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 16,
  },

  productCard: {
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 9,
    marginBottom: 10,
  },

  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },

  productCSN: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 4,
  },

  productQuantityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },

  quantityText: {
    fontSize: 12,
    color: "#334155",
  },

  unitText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 8,
  },

  remarksContainer: {
    backgroundColor: "#FFF7ED",
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
  },

  remarksTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9A3412",
  },

  remarksText: {
    fontSize: 13,
    color: "#7C2D12",
    marginTop: 5,
  },

  dateInfo: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 10,
  },

  emptyList: {
    flexGrow: 1,
    justifyContent: "center",
  },

  emptyContainer: {
    alignItems: "center",
    paddingHorizontal: 25,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },

  emptySubtitle: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    marginTop: 8,
  },

  errorContainer: {
    alignItems: "center",
    padding: 25,
  },

  errorText: {
    color: "#DC2626",
    textAlign: "center",
    fontSize: 13,
  },

  retryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 15,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
