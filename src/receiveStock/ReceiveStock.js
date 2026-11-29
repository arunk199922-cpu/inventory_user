
import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  getMyDispatchedRequests,
  confirmStockReceipt,
} from "../services/receiveStockService";

import Header from "../header/header";

export default function ReceiveStock() {
  const [requests, setRequests] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [remarks, setRemarks] = useState({});

  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const loadRequests = async () => {
    try {
      setLoading(true);

      const data = await getMyDispatchedRequests();

      setRequests(data);

      const initialQuantities = {};

      data.forEach((request) => {
        (request.items || []).forEach((item, index) => {
          const dispatched = Number(item.dispatchedQuantity || 0);
          const received = Number(item.receivedQuantity || 0);

          initialQuantities[`${request.id}_${index}`] = String(
            Math.max(0, dispatched - received)
          );
        });
      });

      setQuantities(initialQuantities);
    } catch (error) {
      console.error("Load dispatched requests error:", error);

      Alert.alert(
        "Error",
        error.message || "Unable to load dispatched requests."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleQuantityChange = (requestId, index, value) => {
    if (value !== "" && !/^\d*\.?\d*$/.test(value)) {
      return;
    }

    setQuantities((previous) => ({
      ...previous,
      [`${requestId}_${index}`]: value,
    }));
  };

  const handleReceive = (request) => {
    const receivedItems = (request.items || []).map((item, index) => ({
      productId: item.productId,
      receivedQuantity: Number(
        quantities[`${request.id}_${index}`] ?? 0
      ),
    }));

    const hasExceededDispatched = receivedItems.some((receivedItem, index) => {
      const item = request.items[index];

      const dispatched = Number(item.dispatchedQuantity || 0);
      const alreadyReceived = Number(item.receivedQuantity || 0);
      const remaining = Math.max(0, dispatched - alreadyReceived);

      return receivedItem.receivedQuantity > remaining;
    });

    if (hasExceededDispatched) {
      Alert.alert(
        "Invalid quantity",
        "Received quantity cannot be greater than the remaining dispatched quantity."
      );
      return;
    }

    if (
      receivedItems.some(
        (item) =>
          !Number.isFinite(item.receivedQuantity) ||
          item.receivedQuantity < 0
      )
    ) {
      Alert.alert("Invalid quantity", "Enter valid received quantities.");
      return;
    }

    if (!receivedItems.some((item) => item.receivedQuantity > 0)) {
      Alert.alert(
        "No quantity entered",
        "Enter at least one received quantity."
      );
      return;
    }

    Alert.alert(
      "Confirm Stock Receipt",
      "Are you sure the selected products have physically arrived at your counter?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm Receipt",
          onPress: async () => {
            try {
              setProcessingId(request.id);

              await confirmStockReceipt(
                request.id,
                receivedItems,
                remarks[request.id] || ""
              );

              Alert.alert(
                "Success",
                "Stock receipt confirmed. Counter inventory updated."
              );

              setRemarks((previous) => ({
                ...previous,
                [request.id]: "",
              }));

              await loadRequests();
            } catch (error) {
              console.error("Confirm receipt error:", error);

              Alert.alert(
                "Receipt Failed",
                error.message || "Unable to confirm stock receipt."
              );
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Processing";

    return timestamp.toDate().toLocaleString("en-IN");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#3156d3" />
        <Text style={styles.loadingText}>
          Loading dispatched stock...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Receive Stock" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Receive Stock</Text>

          <Text style={styles.subtitle}>
            Confirm the products received at your assigned counter.
          </Text>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={loadRequests}
          >
            <Text style={styles.refreshText}>Refresh Requests</Text>
          </TouchableOpacity>
        </View>

        {requests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              No dispatched stock available
            </Text>

            <Text style={styles.emptyText}>
              When the admin dispatches your stock request, it will appear here.
            </Text>
          </View>
        ) : (
          requests.map((request) => (
            <View style={styles.requestCard} key={request.id}>
              <View style={styles.requestHeader}>
                <View>
                  <Text style={styles.requestTitle}>
                    Request #{request.id.slice(0, 8)}
                  </Text>

                  <Text style={styles.requestDate}>
                    Last dispatch: {formatDate(request.lastDispatchedAt)}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.status,
                    request.status === "partiallyReceived"
                      ? styles.partialStatus
                      : styles.dispatchedStatus,
                  ]}
                >
                  {request.status}
                </Text>
              </View>

              <View style={styles.locationCard}>
                <Text style={styles.locationText}>
                  Floor: {request.floorName || "-"}
                </Text>

                <Text style={styles.locationText}>
                  Counter: {request.counterName || "-"}
                </Text>
              </View>

              <Text style={styles.sectionTitle}>
                Dispatched Products
              </Text>

              {(request.items || []).map((item, index) => {
                const dispatched = Number(item.dispatchedQuantity || 0);
                const received = Number(item.receivedQuantity || 0);
                const remaining = Math.max(0, dispatched - received);

                return (
                  <View
                    style={styles.productCard}
                    key={`${request.id}_${item.productId}`}
                  >
                    <Text style={styles.productName}>
                      {item.productName}
                    </Text>

                    <Text style={styles.productMeta}>
                      CSN: {item.csnNumber || "-"}
                    </Text>

                    <View style={styles.quantityInfo}>
                      <Text style={styles.quantityText}>
                        Dispatched: {dispatched} {item.unit}
                      </Text>

                      <Text style={styles.quantityText}>
                        Received: {received} {item.unit}
                      </Text>

                      <Text style={styles.remainingText}>
                        Remaining: {remaining} {item.unit}
                      </Text>
                    </View>

                    {remaining > 0 && (
                      <View style={styles.inputContainer}>
                        <Text style={styles.inputLabel}>
                          Received Now
                        </Text>

                        <TextInput
                          style={styles.quantityInput}
                          keyboardType="decimal-pad"
                          value={
                            quantities[`${request.id}_${index}`] ?? "0"
                          }
                          onChangeText={(value) =>
                            handleQuantityChange(
                              request.id,
                              index,
                              value
                            )
                          }
                          placeholder="0"
                        />
                      </View>
                    )}

                    {remaining === 0 && (
                      <Text style={styles.completedText}>
                        Fully received
                      </Text>
                    )}
                  </View>
                );
              })}

              <Text style={styles.remarksLabel}>
                Receipt Remarks
              </Text>

              <TextInput
                style={styles.remarksInput}
                value={remarks[request.id] || ""}
                onChangeText={(value) =>
                  setRemarks((previous) => ({
                    ...previous,
                    [request.id]: value,
                  }))
                }
                placeholder="Enter any missing or damaged stock details..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={[
                  styles.receiveButton,
                  processingId === request.id && styles.disabledButton,
                ]}
                onPress={() => handleReceive(request)}
                disabled={processingId === request.id}
              >
                {processingId === request.id ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.receiveButtonText}>
                    Confirm Received Stock
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f6fa",
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f6fa",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748b",
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    color: "#202938",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 7,
  },
  refreshButton: {
    alignSelf: "flex-start",
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 7,
    marginTop: 14,
  },
  refreshText: {
    color: "#3156d3",
    fontWeight: "600",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    padding: 25,
    borderRadius: 12,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#334155",
  },
  emptyText: {
    marginTop: 8,
    textAlign: "center",
    color: "#64748b",
    lineHeight: 21,
  },
  requestCard: {
    backgroundColor: "#ffffff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#e8ebf0",
  },
  requestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 15,
  },
  requestTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#202938",
  },
  requestDate: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 6,
  },
  status: {
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 15,
    overflow: "hidden",
  },
  dispatchedStatus: {
    backgroundColor: "#dcfce7",
    color: "#166534",
  },
  partialStatus: {
    backgroundColor: "#dbeafe",
    color: "#1e40af",
  },
  locationCard: {
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 8,
    marginBottom: 18,
  },
  locationText: {
    color: "#475569",
    fontSize: 13,
    marginBottom: 5,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#202938",
    marginBottom: 12,
  },
  productCard: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 9,
    padding: 13,
    marginBottom: 12,
  },
  productName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#202938",
  },
  productMeta: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 5,
  },
  quantityInfo: {
    marginTop: 10,
    gap: 5,
  },
  quantityText: {
    fontSize: 13,
    color: "#475569",
  },
  remainingText: {
    color: "#b45309",
    fontWeight: "700",
    fontSize: 13,
  },
  inputContainer: {
    marginTop: 13,
  },
  inputLabel: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 6,
  },
  quantityInput: {
    height: 43,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 7,
    paddingHorizontal: 11,
    color: "#202938",
    backgroundColor: "#ffffff",
  },
  completedText: {
    marginTop: 10,
    color: "#15803d",
    fontWeight: "700",
  },
  remarksLabel: {
    marginTop: 8,
    marginBottom: 7,
    color: "#334155",
    fontWeight: "600",
    fontSize: 13,
  },
  remarksInput: {
    minHeight: 75,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 11,
    color: "#202938",
    backgroundColor: "#ffffff",
  },
  receiveButton: {
    marginTop: 16,
    padding: 14,
    borderRadius: 8,
    backgroundColor: "#3156d3",
    alignItems: "center",
  },
  receiveButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.6,
  },
});
