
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

import { getMyCounterProducts } from "../services/productStockService";
import Header from "../header/header";

// ==========================================
// PRODUCT CARD
// ==========================================

const ProductCard = ({ product }) => {
  const [expanded, setExpanded] = useState(false);

  const available = Number(product.availableQuantity || 0);
  const lowStockLimit = Number(product.lowStockLimit || 0);

  const isLowStock = available <= lowStockLimit;

  return (
    <View style={styles.productCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded(!expanded)}
      >
        <View style={styles.productHeader}>
          <View style={styles.productInfo}>
            <Text style={styles.productName}>
              {product.productName || "Unnamed Product"}
            </Text>

            <Text style={styles.csnText}>
              CSN: {product.csnNumber || "N/A"}
            </Text>
          </View>

          <View
            style={[
              styles.stockBadge,
              {
                backgroundColor: isLowStock
                  ? "#FEE2E2"
                  : "#DCFCE7",
              },
            ]}
          >
            <Text
              style={[
                styles.stockBadgeText,
                {
                  color: isLowStock
                    ? "#DC2626"
                    : "#15803D",
                },
              ]}
            >
              {isLowStock ? "Low Stock" : "In Stock"}
            </Text>
          </View>
        </View>

        <View style={styles.stockRow}>
          <View>
            <Text style={styles.availableLabel}>
              Available Quantity
            </Text>

            <Text
              style={[
                styles.availableQuantity,
                isLowStock && styles.lowStockQuantity,
              ]}
            >
              {available} {product.unit || "Units"}
            </Text>
          </View>

          <View style={styles.limitContainer}>
            <Text style={styles.limitLabel}>
              Low Stock Limit
            </Text>

            <Text style={styles.limitValue}>
              {lowStockLimit}
            </Text>
          </View>
        </View>

        <Text style={styles.expandText}>
          {expanded ? "Hide Details ▲" : "View Details ▼"}
        </Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Product Name</Text>
            <Text style={styles.detailValue}>
              {product.productName || "N/A"}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>CSN Number</Text>
            <Text style={styles.detailValue}>
              {product.csnNumber || "N/A"}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Floor</Text>
            <Text style={styles.detailValue}>
              {product.floorName || "N/A"}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Counter</Text>
            <Text style={styles.detailValue}>
              {product.counterName || "N/A"}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Reserved Quantity</Text>
            <Text style={styles.detailValue}>
              {Number(product.reservedQuantity || 0)}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Unit</Text>
            <Text style={styles.detailValue}>
              {product.unit || "Piece"}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

// ==========================================
// MAIN PRODUCT STOCK SCREEN
// ==========================================

export default function ProductStock() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      setError("");

      const data = await getMyCounterProducts();

      setProducts(data);
    } catch (err) {
      console.error("Product stock loading error:", err);

      setError(
        err.message || "Unable to load counter products."
      );
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        await loadProducts();
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [loadProducts]);

  const handleRefresh = async () => {
    setRefreshing(true);

    try {
      await loadProducts();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) {
      return products;
    }

    return products.filter((product) => {
      const name = String(product.productName || "").toLowerCase();
      const csn = String(product.csnNumber || "").toLowerCase();

      return (
        name.includes(searchText) ||
        csn.includes(searchText)
      );
    });
  }, [products, search]);

  const lowStockCount = products.filter((product) => {
    return (
      Number(product.availableQuantity || 0) <=
      Number(product.lowStockLimit || 0)
    );
  }).length;

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />

        <Text style={styles.loadingText}>
          Loading products...
        </Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorTitle}>
          Unable to Load Products
        </Text>

        <Text style={styles.errorText}>{error}</Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={handleRefresh}
        >
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Products" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          Product Stock
        </Text>

        <Text style={styles.headerSubtitle}>
          Check products available at your counter
        </Text>
      </View>

      {/* SEARCH */}

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>⌕</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search product name or CSN..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* SUMMARY */}

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>
            {products.length}
          </Text>

          <Text style={styles.summaryLabel}>
            Total Products
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text
            style={[
              styles.summaryNumber,
              styles.lowStockSummary,
            ]}
          >
            {lowStockCount}
          </Text>

          <Text style={styles.summaryLabel}>
            Low Stock
          </Text>
        </View>
      </View>

      {/* PRODUCT LIST */}

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          Available Products
        </Text>

        <Text style={styles.resultCount}>
          {filteredProducts.length} items
        </Text>
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ProductCard product={item} />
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
              {search ? "No Products Found" : "No Counter Stock"}
            </Text>

            <Text style={styles.emptySubtitle}>
              {search
                ? "Try another product name or CSN number."
                : "No inventory has been assigned to your counter yet."}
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
  },

  centerContainer: {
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 15,
  },

  headerTitle: {
    fontSize: 25,
    fontWeight: "700",
    color: "#0F172A",
  },

  headerSubtitle: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 5,
  },

  searchContainer: {
    marginHorizontal: 16,
    paddingHorizontal: 13,
    height: 48,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
  },

  searchIcon: {
    fontSize: 24,
    color: "#64748B",
    marginRight: 8,
  },

  searchInput: {
    flex: 1,
    color: "#0F172A",
    fontSize: 13,
  },

  clearText: {
    color: "#64748B",
    padding: 5,
    fontSize: 16,
  },

  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    marginTop: 15,
  },

  summaryCard: {
    flex: 1,
    marginHorizontal: 4,
    padding: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  summaryNumber: {
    fontSize: 23,
    fontWeight: "700",
    color: "#2563EB",
  },

  lowStockSummary: {
    color: "#DC2626",
  },

  summaryLabel: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },

  listHeader: {
    paddingHorizontal: 18,
    marginTop: 22,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  listTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },

  resultCount: {
    fontSize: 12,
    color: "#64748B",
  },

  listContent: {
    paddingHorizontal: 15,
    paddingBottom: 25,
    flexGrow: 1,
  },

  productCard: {
    padding: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },

  productHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  productInfo: {
    flex: 1,
    marginRight: 8,
  },

  productName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  csnText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 5,
  },

  stockBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  stockBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },

  stockRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 17,
  },

  availableLabel: {
    fontSize: 11,
    color: "#64748B",
  },

  availableQuantity: {
    fontSize: 21,
    fontWeight: "700",
    color: "#15803D",
    marginTop: 4,
  },

  lowStockQuantity: {
    color: "#DC2626",
  },

  limitContainer: {
    alignItems: "flex-end",
  },

  limitLabel: {
    fontSize: 11,
    color: "#64748B",
  },

  limitValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
    marginTop: 4,
  },

  expandText: {
    textAlign: "center",
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 12,
    marginTop: 15,
  },

  detailsContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    marginTop: 15,
    paddingTop: 12,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
  },

  detailLabel: {
    color: "#64748B",
    fontSize: 12,
  },

  detailValue: {
    color: "#0F172A",
    fontSize: 12,
    fontWeight: "600",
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
