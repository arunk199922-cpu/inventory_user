import React, { useCallback,useEffect,useMemo,useState } from "react";
import { ActivityIndicator,Alert,FlatList,Modal,RefreshControl,SafeAreaView,
  ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from "react-native";
import { getSalesUserProfile,getMyCounterProducts,recordCounterSale,
  getTodayReceivedQuantity } from "../services/productStockService";
import Header from "../header/header";
import SearchBar from "../components/SearchBar";
import {
  getAssignedTowers,
  getTowerKey,
} from "../services/locationService";

const ProductCard = ({ product, onRecordSale }) => {
  const [expanded, setExpanded] = useState(false);
  const [soldQuantity, setSoldQuantity] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const available = Number(product.availableQuantity || 0);
  const totalSales = Number(product.totalSalesQuantity || 0);

  const handleSubmit = async () => {
    const quantity = Number(soldQuantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      Alert.alert(
        "Invalid Quantity",
        "Please enter a valid sales quantity."
      );
      return;
    }

    if (quantity > available) {
      Alert.alert(
        "Insufficient Stock",
        `Only ${available} units are available.`
      );
      return;
    }

    try {
      setSubmitting(true);

      const success = await onRecordSale(product.id, quantity);

      if (success) {
        setSoldQuantity("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.productCard}>
      {/* PRODUCT HEADER */}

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

          <Text style={styles.expandText}>
            {expanded ? "Hide ▲" : "Details ▼"}
          </Text>
        </View>
      </TouchableOpacity>

      {/* STOCK SUMMARY */}

      <View style={styles.stockRow}>
        <View style={styles.stockBox}>
          <Text style={styles.availableLabel}>
            Available Quantity
          </Text>

          <Text style={styles.availableQuantity}>
            {available} {product.unit || "Units"}
          </Text>
        </View>

        <View style={styles.stockBox}>
          <Text style={styles.availableLabel}>
            Total Sales Quantity
          </Text>

          <Text style={styles.salesQuantity}>
            {totalSales} {product.unit || "Units"}
          </Text>
        </View>
      </View>

      {/* MANUAL SALES ENTRY */}

      <View style={styles.salesContainer}>
        <Text style={styles.salesLabel}>
          Enter Sales Quantity
        </Text>

        <View style={styles.salesInputRow}>
          <TextInput
            style={styles.salesInput}
            placeholder="Enter quantity sold"
            placeholderTextColor="#94A3B8"
            keyboardType="number-pad"
            value={soldQuantity}
            onChangeText={(value) =>
              setSoldQuantity(value.replace(/[^0-9]/g, ""))
            }
            editable={!submitting}
            maxLength={8}
          />

          <TouchableOpacity
            style={[
              styles.submitButton,
              (submitting || available <= 0) &&
              styles.disabledButton,
            ]}
            onPress={handleSubmit}
            disabled={submitting || available <= 0}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>
                Submit Sales
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* EXPANDED DETAILS */}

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

export default function ProductStock() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [todayReceived, setTodayReceived] = useState(0);
  const [user, setUser] = useState(null);
  const [selectedTowerKey, setSelectedTowerKey] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [selectedCounterId, setSelectedCounterId] = useState(null);
  const [dropdownType, setDropdownType] = useState(null);

  // ==========================================
  // LOAD PRODUCTS
  // ==========================================

  const loadProducts = useCallback(async (floorId, counterId) => {
    try {
      setError("");

      const [productsData, receivedQuantity] = await Promise.all([
        getMyCounterProducts(floorId, counterId),
        getTodayReceivedQuantity(floorId, counterId),
      ]);

      setProducts(productsData);
      setTodayReceived(receivedQuantity);
    } catch (err) {
      console.error("Product stock loading error:", err);
      setError(err.message || "Unable to load counter products.");
      throw err;
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        const profile = await getSalesUserProfile();

        setUser(profile);

        const firstLocation = profile.assignedLocations.find(
          (location) => location.counters.length > 0
        );

        if (!firstLocation) {
          throw new Error("No counters are assigned to you.");
        }

        const firstCounter = firstLocation.counters[0];

        setSelectedTowerKey(getTowerKey(firstLocation));
        setSelectedFloorId(firstLocation.floorId);
        setSelectedCounterId(firstCounter.id);

        await loadProducts(firstLocation.floorId, firstCounter.id);
      } catch (err) {
        console.error(err);
        setError(err.message || "Unable to load products.");
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [loadProducts]);

  const assignedLocations = user?.assignedLocations || [];
  const assignedTowers = getAssignedTowers(assignedLocations);
  const availableFloors = assignedLocations.filter(
    (location) => getTowerKey(location) === selectedTowerKey
  );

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
      Alert.alert("No Counters", "No counters are assigned to this floor.");
      return;
    }

    setSelectedTowerKey(getTowerKey(location));
    setSelectedFloorId(floorId);
    setSelectedCounterId(firstCounter.id);
    setSearch("");
    setProducts([]);
    setTodayReceived(0);
    setLoading(true);

    try {
      await loadProducts(floorId, firstCounter.id);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTowerChange = async (towerKey) => {
    const firstLocation = assignedLocations.find(
      (location) =>
        getTowerKey(location) === towerKey && location.counters?.length > 0
    );

    setSelectedTowerKey(towerKey);
    if (firstLocation) await handleFloorChange(firstLocation.floorId);
  };

  const handleCounterChange = async (counterId) => {
    setSelectedCounterId(counterId);
    setSearch("");
    setProducts([]);
    setTodayReceived(0);
    setLoading(true);

    try {
      await loadProducts(selectedFloorId, counterId);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // REFRESH PRODUCTS
  // ==========================================

  const handleRefresh = async () => {
    if (!selectedFloorId || !selectedCounterId) return;

    setRefreshing(true);

    try {
      await loadProducts(selectedFloorId, selectedCounterId);
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setRefreshing(false);
    }
  };

  // ==========================================
  // RECORD SALES
  // ==========================================

  const handleRecordSale = async (productId, quantity) => {
    try {
      await recordCounterSale(
        productId,
        quantity,
        selectedFloorId,
        selectedCounterId
      );

      await loadProducts(selectedFloorId, selectedCounterId);

      Alert.alert("Success", "Sales recorded successfully.");

      return true;
    } catch (err) {
      console.error("Sales recording error:", err);

      Alert.alert(
        "Sales Failed",
        err.message || "Unable to record sales."
      );

      return false;
    }
  };

  // ==========================================
  // SEARCH PRODUCTS
  // ==========================================

  const filteredProducts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) {
      return products;
    }

    return products.filter((product) => {
      const name = String(
        product.productName || ""
      ).toLowerCase();

      const csn = String(
        product.csnNumber || ""
      ).toLowerCase();
      const productId = String(
        product.productId || product.id || ""
      ).toLowerCase();

      return (
        name.includes(searchText) ||
        csn.includes(searchText) ||
        productId.includes(searchText)
      );
    });
  }, [products, search]);

  // ==========================================
  // SUMMARY CALCULATIONS
  // ==========================================

  const totalSalesQuantity = products.reduce(
    (total, product) =>
      total + Number(product.totalSalesQuantity || 0),
    0
  );

  const totalAvailableQuantity = products.reduce(
    (total, product) =>
      total + Number(product.availableQuantity || 0),
    0
  );

  // ==========================================
  // LOADING
  // ==========================================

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

  // ==========================================
  // ERROR
  // ==========================================

  if (error && products.length === 0) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorTitle}>
          Unable to Load Products
        </Text>

        <Text style={styles.errorText}>
          {error}
        </Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={handleRefresh}
        >
          <Text style={styles.retryText}>
            Try Again
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Products" />

      <View style={styles.header}>
        <Text style={styles.headerSubtitle}>
          Manage available stock and record daily sales
        </Text>
      </View>

      {/* TOWER, FLOOR, AND COUNTER SELECTION */}

      <View style={styles.locationCard}>
        <View style={[styles.dropdownColumn, styles.towerDropdownColumn]}>
          <Text style={styles.selectorLabel}>Tower</Text>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.dropdownButton}
            disabled={!assignedTowers.length}
            onPress={() => setDropdownType("tower")}
          >
            <Text numberOfLines={1} style={styles.dropdownValue}>
              {assignedTowers.find((tower) => tower.key === selectedTowerKey)
                ?.name || "Select tower"}
            </Text>
            <Text style={styles.dropdownArrow}>⌄</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dropdownRow}>
          <View style={styles.dropdownColumn}>
            <Text style={styles.selectorLabel}>Floor</Text>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.dropdownButton}
              disabled={!availableFloors.length}
              onPress={() => setDropdownType("floor")}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.dropdownValue,
                  !selectedLocation && styles.dropdownPlaceholder,
                ]}
              >
                {selectedLocation?.floorName || "Select floor"}
              </Text>
              <Text style={styles.dropdownArrow}>⌄</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.dropdownColumn}>
            <Text style={styles.selectorLabel}>Counter</Text>

            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.dropdownButton,
                !availableCounters.length && styles.dropdownDisabled,
              ]}
              disabled={!availableCounters.length}
              onPress={() => setDropdownType("counter")}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.dropdownValue,
                  !selectedCounterId && styles.dropdownPlaceholder,
                ]}
              >
                {availableCounters.find(
                  (counter) => counter.id === selectedCounterId
                )?.name || "Select counter"}
              </Text>
              <Text style={styles.dropdownArrow}>⌄</Text>
            </TouchableOpacity>
          </View>
        </View>

        {!selectedCounterId && (
          <Text style={styles.noLocationText}>
            No counter is assigned to this floor.
          </Text>
        )}
      </View>

      {/* SEARCH */}

      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search product name or CSN..."
        style={styles.searchBar}
      />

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
          <Text style={styles.availableSummary}>
            {totalAvailableQuantity}
          </Text>

          <Text style={styles.summaryLabel}>
            Available Quantity
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.salesSummary}>
            {totalSalesQuantity}
          </Text>

          <Text style={styles.summaryLabel}>
            Total Sales
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.receivedSummary}>
            {todayReceived}
          </Text>

          <Text style={styles.summaryLabel}>
            Items Received Today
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
          <ProductCard
            product={item}
            onRecordSale={handleRecordSale}
          />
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
              {search.trim() && products.length > 0
                ? "No Products Found"
                : "No Counter Stock"}
            </Text>

            <Text style={styles.emptySubtitle}>
              {search.trim() && products.length > 0
                ? "Try another product name or CSN number."
                : "No inventory has been assigned to your counter yet."}
            </Text>
          </View>
        }
      />

      <Modal
        visible={dropdownType !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownType(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setDropdownType(null)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.dropdownModal}
            onPress={() => {}}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {dropdownType === "tower"
                    ? "Select Tower"
                    : dropdownType === "floor" ? "Select Floor" : "Select Counter"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Choose your assigned location
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setDropdownType(null)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.dropdownOptions}
              keyboardShouldPersistTaps="handled"
            >
              {(dropdownType === "tower"
                ? assignedTowers
                : dropdownType === "floor"
                  ? availableFloors
                  : availableCounters
              ).map((item) => {
                const itemId = dropdownType === "tower"
                  ? item.key
                  : dropdownType === "floor" ? item.floorId : item.id;
                const itemName = dropdownType === "tower"
                  ? item.name
                  : dropdownType === "floor" ? item.floorName : item.name;
                const isSelected = dropdownType === "tower"
                  ? selectedTowerKey === itemId
                  : dropdownType === "floor"
                    ? selectedFloorId === itemId
                    : selectedCounterId === itemId;

                return (
                  <TouchableOpacity
                    key={itemId}
                    activeOpacity={0.75}
                    style={[
                      styles.dropdownOption,
                      isSelected && styles.dropdownOptionSelected,
                    ]}
                    onPress={() => {
                      const selectionType = dropdownType;
                      setDropdownType(null);

                      if (selectionType === "tower") {
                        handleTowerChange(itemId);
                      } else if (selectionType === "floor") {
                        handleFloorChange(itemId);
                      } else {
                        handleCounterChange(itemId);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        isSelected && styles.dropdownOptionTextSelected,
                      ]}
                    >
                      {itemName || "Unnamed"}
                    </Text>
                    {isSelected && (
                      <Text style={styles.selectedCheck}>✓</Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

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
    paddingTop: 12,
    paddingBottom: 12,
  },

  headerSubtitle: {
    color: "#64748B",
    fontSize: 13,
    lineHeight: 19,
  },

  searchBar: {
    marginHorizontal: 16,
  },

  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    marginTop: 15,
  },

  summaryCard: {
    width: "47.5%",
    margin: "1.25%",
    padding: 11,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  summaryNumber: {
    fontSize: 21,
    fontWeight: "700",
    color: "#2563EB",
  },

  availableSummary: {
    fontSize: 21,
    fontWeight: "700",
    color: "#15803D",
  },

  salesSummary: {
    fontSize: 21,
    fontWeight: "700",
    color: "#D97706",
  },

  summaryLabel: {
    color: "#64748B",
    fontSize: 10,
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
    alignItems: "center",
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

  expandText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 12,
  },

  stockRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
    gap: 10,
  },

  stockBox: {
    flex: 1,
    padding: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 8,
  },

  availableLabel: {
    fontSize: 11,
    color: "#64748B",
  },

  availableQuantity: {
    fontSize: 21,
    fontWeight: "700",
    color: "#15803D",
    marginTop: 5,
  },

  salesQuantity: {
    fontSize: 21,
    fontWeight: "700",
    color: "#D97706",
    marginTop: 5,
  },

  salesContainer: {
    marginTop: 18,
  },

  salesLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 8,
  },

  salesInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  salesInput: {
    flex: 1,
    height: 45,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    color: "#0F172A",
    fontSize: 14,
    backgroundColor: "#FFFFFF",
  },

  submitButton: {
    height: 45,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#2563EB",
    borderRadius: 8,
  },

  disabledButton: {
    backgroundColor: "#94A3B8",
  },

  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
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

  receivedSummary: {
    fontSize: 21,
    fontWeight: "700",
    color: "#7C3AED",
  },

  locationCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  dropdownRow: {
    flexDirection: "row",
    gap: 12,
  },

  dropdownColumn: {
    flex: 1,
  },

  towerDropdownColumn: {
    width: "100%",
  },

  selectorLabel: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },

  dropdownButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 12,
  },

  dropdownValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#253047",
    marginRight: 6,
  },

  dropdownPlaceholder: {
    color: "#94A3B8",
    fontWeight: "500",
  },

  dropdownArrow: {
    fontSize: 20,
    color: "#64748B",
    marginTop: -4,
  },

  dropdownDisabled: {
    opacity: 0.5,
  },

  noLocationText: {
    color: "#B45309",
    fontSize: 12,
    marginTop: 10,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 22,
  },

  dropdownModal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    maxHeight: "75%",
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#172033",
  },

  modalSubtitle: {
    fontSize: 12,
    color: "#8792A5",
    marginTop: 4,
  },

  modalCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCloseText: {
    fontSize: 16,
    color: "#64748B",
  },

  dropdownOptions: {
    maxHeight: 400,
  },

  dropdownOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
  },

  dropdownOptionSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },

  dropdownOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },

  dropdownOptionTextSelected: {
    color: "#1D4ED8",
    fontWeight: "800",
  },

  selectedCheck: {
    fontSize: 17,
    fontWeight: "800",
    color: "#2563EB",
  },

});
