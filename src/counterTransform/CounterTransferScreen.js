
import React, { useEffect, useMemo, useState } from "react";

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
} from "react-native";
import SearchBar from "../components/SearchBar";

import {
  getAvailableCounters,
  getCounterProductsForTransfer,
  transferCounterStock,
} from "../services/counterTransferService";

export default function CounterTransferScreen() {
  const [counters, setCounters] = useState([]);
  const [products, setProducts] = useState([]);
  const [counterSearch, setCounterSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");

  const [selectedCounter, setSelectedCounter] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [quantity, setQuantity] = useState("");
  const [remarks, setRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filteredCounters = useMemo(() => {
    const query = counterSearch.trim().toLowerCase();
    if (!query) return counters;

    return counters.filter((counter) =>
      [counter.counterName, counter.floorName, counter.id]
        .some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [counters, counterSearch]);

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    if (!query) return products;

    return products.filter((product) =>
      [product.productName, product.csnNumber, product.productId]
        .some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [products, productSearch]);

  useEffect(() => {
    loadCounters();
  }, []);

  const loadCounters = async () => {
    try {
      setLoading(true);

      const result = await getAvailableCounters();
      setCounters(result);
    } catch (error) {
      Alert.alert("Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCounterSelect = async (counter) => {
    try {
      setSelectedCounter(counter);
      setSelectedProduct(null);
      setQuantity("");
      setProducts([]);
      setProductSearch("");

      setLoadingProducts(true);

      const result = await getCounterProductsForTransfer(
        counter.id
      );

      setProducts(result);
    } catch (error) {
      Alert.alert("Error", error.message);
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleTransfer = async () => {
    if (!selectedCounter) {
      Alert.alert("Validation", "Please select a counter.");
      return;
    }

    if (!selectedProduct) {
      Alert.alert("Validation", "Please select a product.");
      return;
    }

    const transferQty = Number(quantity);

    if (
      !Number.isSafeInteger(transferQty) ||
      transferQty <= 0
    ) {
      Alert.alert(
        "Validation",
        "Enter a valid whole-number quantity."
      );
      return;
    }

    if (
      transferQty >
      Number(selectedProduct.availableQuantity || 0)
    ) {
      Alert.alert(
        "Insufficient Stock",
        `Only ${selectedProduct.availableQuantity} units are available.`
      );
      return;
    }

    Alert.alert(
      "Confirm Transfer",
      `Transfer ${transferQty} ${selectedProduct.unit || "units"} of ${selectedProduct.productName} from ${selectedCounter.counterName} to your counter?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Transfer",
          onPress: executeTransfer,
        },
      ]
    );
  };

  const executeTransfer = async () => {
    try {
      setSubmitting(true);

      const result = await transferCounterStock({
        toCounterId: selectedCounter.id,
        productId: selectedProduct.productId,
        quantity,
        remarks,
      });

      Alert.alert(
        "Transfer Successful",
        `${result.quantity} units of ${result.productName} transferred successfully.\n\nSource remaining: ${result.destinationRemaining} at ${result.toCounterName}.\nDestination remaining: ${result.sourceRemaining} at ${result.fromCounterName}.`
      );

      // Refresh available products.
      const updatedProducts =
        await getCounterProductsForTransfer(
          selectedCounter.id
        );

      setProducts(updatedProducts);
      setSelectedProduct(null);
      setQuantity("");
      setRemarks("");
    } catch (error) {
      Alert.alert("Transfer Failed", error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text>Loading counters...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>
        Counter Stock Transfer
      </Text>

      <Text style={styles.subtitle}>
        Select another counter to receive stock from.
      </Text>

      <Text style={styles.sectionTitle}>
        1. Select Source Counter
      </Text>

      {counters.length === 0 ? (
        <Text style={styles.empty}>
          No other active counters available.
        </Text>
      ) : (
        <>
          <SearchBar
            value={counterSearch}
            onChangeText={setCounterSearch}
            placeholder="Search counters or floors..."
            style={styles.searchBar}
          />
          {filteredCounters.length === 0 ? (
            <Text style={styles.empty}>No counters match your search.</Text>
          ) : filteredCounters.map((counter) => (
          <TouchableOpacity
            key={counter.id}
            style={[
              styles.counterCard,
              selectedCounter?.id === counter.id &&
                styles.selectedCard,
            ]}
            onPress={() => handleCounterSelect(counter)}
          >
            <View>
              <Text style={styles.cardTitle}>
                {counter.counterName}
              </Text>

              <Text style={styles.secondary}>
                {counter.floorName || "Floor"}
              </Text>
            </View>

            <Text style={styles.selectText}>
              {selectedCounter?.id === counter.id
                ? "Selected"
                : "Select"}
            </Text>
          </TouchableOpacity>
          ))}
        </>
      )}

      {selectedCounter && (
        <>
          <Text style={styles.sectionTitle}>
            2. Select Product
          </Text>

          {loadingProducts ? (
            <ActivityIndicator size="large" />
          ) : products.length === 0 ? (
            <Text style={styles.empty}>
              No available products at this counter.
            </Text>
          ) : (
            <>
              <SearchBar
                value={productSearch}
                onChangeText={setProductSearch}
                placeholder="Search product name or CSN..."
                style={styles.searchBar}
              />
              {filteredProducts.length === 0 ? (
                <Text style={styles.empty}>No products match your search.</Text>
              ) : filteredProducts.map((product) => (
                <TouchableOpacity
                  key={product.id}
                  style={[
                    styles.productCard,
                    selectedProduct?.id === product.id &&
                      styles.selectedCard,
                  ]}
                  onPress={() => {
                    setSelectedProduct(product);
                    setQuantity("");
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {product.productName}
                    </Text>

                    <Text style={styles.secondary}>
                      CSN: {product.csnNumber || "-"}
                    </Text>
                  </View>

                  <View style={styles.stockBox}>
                    <Text style={styles.stockNumber}>
                      {product.availableQuantity}
                    </Text>

                    <Text style={styles.secondary}>
                      Available
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}
        </>
      )}

      {selectedProduct && (
        <>
          <Text style={styles.sectionTitle}>
            3. Transfer Quantity
          </Text>

          <Text style={styles.label}>
            Available: {selectedProduct.availableQuantity}{" "}
            {selectedProduct.unit || "units"}
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Enter quantity"
            keyboardType="number-pad"
            value={quantity}
            onChangeText={(value) =>
              setQuantity(value.replace(/[^0-9]/g, ""))
            }
          />

          <Text style={styles.label}>
            Remarks (Optional)
          </Text>

          <TextInput
            style={[styles.input, styles.remarks]}
            placeholder="Enter transfer remarks"
            multiline
            value={remarks}
            onChangeText={setRemarks}
          />

          <TouchableOpacity
            style={[
              styles.transferButton,
              submitting && styles.disabledButton,
            ]}
            onPress={handleTransfer}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>
                Confirm Stock Transfer
              </Text>
            )}
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
    padding: 16,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  title: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#172033",
  },
  subtitle: {
    color: "#667085",
    marginTop: 6,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    marginTop: 22,
    marginBottom: 12,
    color: "#172033",
  },
  searchBar: {
    marginBottom: 12,
  },
  counterCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  productCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  selectedCard: {
    borderColor: "#2563EB",
    borderWidth: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#172033",
  },
  secondary: {
    color: "#667085",
    fontSize: 12,
    marginTop: 4,
  },
  selectText: {
    color: "#2563EB",
    fontWeight: "600",
  },
  stockBox: {
    alignItems: "flex-end",
  },
  stockNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#16A34A",
  },
  empty: {
    color: "#667085",
    padding: 16,
    backgroundColor: "#fff",
    borderRadius: 8,
  },
  label: {
    fontWeight: "600",
    marginBottom: 8,
    color: "#344054",
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: 8,
    padding: 13,
    marginBottom: 16,
    color: "#172033",
  },
  remarks: {
    minHeight: 75,
    textAlignVertical: "top",
  },
  transferButton: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
    marginBottom: 35,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
