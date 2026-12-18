
import React, { useCallback, useEffect, useMemo, useState } from "react";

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
  Modal
} from "react-native";
import { useRouter } from "expo-router";
import SearchBar from "../components/SearchBar";

import {
  getSalesUserProfile,
  getMyDispatchedRequests,
  confirmStockReceipt,
} from "../services/receiveStockService";
import { getCounterSessionStatus } from "../services/counterSessionService";

import Header from "../header/header";
import {
  getAssignedTowers,
  getTowerKey,
} from "../services/locationService";

export default function ReceiveStock() {
  const router = useRouter();
  const [assignedLocations, setAssignedLocations] = useState([]);
  const [selectedTowerKey, setSelectedTowerKey] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [selectedCounterId, setSelectedCounterId] = useState("");
  const [requests, setRequests] = useState([]);
  const [sessionStatus, setSessionStatus] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [remarks, setRemarks] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [dropdownType, setDropdownType] = useState(null);

  const selectedLocation = useMemo(
    () => assignedLocations.find((location) => location.floorId === selectedFloorId),
    [assignedLocations, selectedFloorId]
  );

  const availableCounters = selectedLocation?.counters || [];
  const assignedTowers = getAssignedTowers(assignedLocations);
  const availableFloors = assignedLocations.filter(
    (location) => getTowerKey(location) === selectedTowerKey
  );
  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return requests;

    return requests.filter((request) => {
      const requestFields = [
        request.id,
        request.status,
        request.floorName,
        request.counterName,
        request.remarks,
      ];
      const matchesRequest = requestFields.some((value) =>
        String(value || "").toLowerCase().includes(query)
      );
      const matchesProduct = (request.items || []).some((item) =>
        [item.productName, item.csnNumber, item.productId]
          .some((value) => String(value || "").toLowerCase().includes(query))
      );

      return matchesRequest || matchesProduct;
    });
  }, [requests, searchQuery]);

  const loadRequests = useCallback(async (floorId, counterId) => {
    if (!floorId || !counterId) {
      setRequests([]);
      setSessionStatus(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [data, counterSessionStatus] = await Promise.all([
        getMyDispatchedRequests(floorId, counterId),
        getCounterSessionStatus(floorId, counterId),
      ]);
      setRequests(data);
      setSessionStatus(counterSessionStatus);

      const initialQuantities = {};
      data.forEach((request) => {
        (request.items || []).forEach((item, index) => {
          // The employee must enter the physically counted quantity.
          initialQuantities[`${request.id}_${index}`] = "0";
        });
      });
      setQuantities(initialQuantities);
    } catch (error) {
      console.error("Load dispatched requests error:", error);
      Alert.alert("Error", error.message || "Unable to load dispatched requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);

      const [profile, dispatchedRequests] = await Promise.all([
        getSalesUserProfile(),
        getMyDispatchedRequests(),
      ]);
      const locations = profile.assignedLocations || [];

      setAssignedLocations(locations);

      if (!locations.length) {
        setRequests([]);
        setSelectedTowerKey("");
        setSelectedFloorId("");
        setSelectedCounterId("");
        return;
      }

      const firstRequest = dispatchedRequests[0];
      const firstLocation =
        locations.find(
          (location) =>
            location.floorId === firstRequest?.floorId &&
            location.counters?.some(
              (counter) => counter.id === firstRequest?.counterId
            )
        ) || locations[0];
      const firstCounter =
        firstLocation.counters?.find(
          (counter) => counter.id === firstRequest?.counterId
        ) || firstLocation.counters?.[0];

      setSelectedFloorId(firstLocation.floorId || "");
      setSelectedTowerKey(getTowerKey(firstLocation));
      setSelectedCounterId(firstCounter?.id || "");

      if (firstLocation.floorId && firstCounter?.id) {
        await loadRequests(firstLocation.floorId, firstCounter.id);
      } else {
        setRequests([]);
      }
    } catch (error) {
      console.error("Load receive stock profile error:", error);

      Alert.alert(
        "Error",
        error.message || "Unable to load your assigned locations."
      );
    } finally {
      setLoading(false);
    }
  }, [loadRequests]);

  useEffect(() => {
    const initialize = async () => {
      await loadInitialData();
    };

    initialize();
  }, [loadInitialData]);

  const handleFloorChange = async (floorId) => {
    const location = assignedLocations.find((item) => item.floorId === floorId);
    const firstCounterId = location?.counters?.[0]?.id || "";
    if (location) setSelectedTowerKey(getTowerKey(location));
    setSelectedFloorId(floorId);
    setSelectedCounterId(firstCounterId);
    setRequests([]);
    setQuantities({});
    setSearchQuery("");
    if (floorId && firstCounterId) {
      await loadRequests(floorId, firstCounterId);
    }
  };

  const handleTowerChange = async (towerKey) => {
    const location = assignedLocations.find(
      (item) =>
        getTowerKey(item) === towerKey && item.counters?.length > 0
    );
    const floorId = location?.floorId || "";
    const counterId = location?.counters?.[0]?.id || "";

    setSelectedTowerKey(towerKey);
    setSelectedFloorId(floorId);
    setSelectedCounterId(counterId);
    setRequests([]);
    setQuantities({});
    setSearchQuery("");
    if (floorId && counterId) await loadRequests(floorId, counterId);
  };

  const handleCounterChange = async (counterId) => {
    setSelectedCounterId(counterId);
    setRequests([]);
    setQuantities({});
    setSearchQuery("");
    if (selectedFloorId && counterId) {
      await loadRequests(selectedFloorId, counterId);
    }
  };

  const handleQuantityChange = (requestId, index, value) => {
    if (value !== "" && !/^\d*$/.test(value)) {
      return;
    }

    setQuantities((previous) => ({
      ...previous,
      [`${requestId}_${index}`]: value,
    }));
  };


  const handleReceive = (request) => {
    if (!sessionStatus?.canReceive) {
      Alert.alert(
        "Counter session required",
        "Start an active session for this counter before confirming receipt."
      );
      return;
    }

    // Declare receivedItems before validating it.
    const receivedItems = (request.items || []).map(
      (item, index) => ({
        productId: item.productId,
        receivedQuantity: Number(
          quantities[`${request.id}_${index}`] ?? 0
        ),
      })
    );

    if (
      receivedItems.some(
        (item) =>
          !Number.isFinite(item.receivedQuantity) ||
          item.receivedQuantity < 0 ||
          !Number.isInteger(item.receivedQuantity)
      )
    ) {
      Alert.alert(
        "Invalid quantity",
        "Please enter valid whole-number quantities."
      );
      return;
    }

    const hasExceededDispatched = receivedItems.some(
      (receivedItem, index) => {
        const item = request.items[index];

        const dispatched = Number(
          item.dispatchedQuantity || 0
        );

        const alreadyReceived = Number(
          item.receivedQuantity || 0
        );

        const remaining = Math.max(
          0,
          dispatched - alreadyReceived
        );

        return receivedItem.receivedQuantity > remaining;
      }
    );

    if (hasExceededDispatched) {
      Alert.alert(
        "Invalid quantity",
        "Received quantity cannot be greater than the remaining dispatched quantity."
      );
      return;
    }

    if (
      !receivedItems.some(
        (item) => item.receivedQuantity > 0
      )
    ) {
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

              await loadRequests(
                selectedFloorId,
                selectedCounterId
              );
            } catch (error) {
              console.error(
                "Confirm receipt error:",
                error
              );

              Alert.alert(
                "Receipt Failed",
                error.message ||
                "Unable to confirm stock receipt."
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
          <Text style={styles.subtitle}>
            Confirm the products received at your assigned counter.
          </Text>

          <View style={styles.locationSelectorCard}>
            <View style={styles.selectorHeader}>
              <View>
                <Text style={styles.selectorTitle}>Stock Location</Text>
                <Text style={styles.selectorSubtitle}>
                  Choose where you are receiving stock
                </Text>
              </View>
              <View style={styles.locationIcon}>
                <Text style={styles.locationIconText}>⌖</Text>
              </View>
            </View>

            <View style={[styles.dropdownColumn, styles.towerDropdownColumn]}>
              <Text style={styles.selectorLabel}>Tower</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.dropdownButton}
                disabled={!assignedTowers.length}
                onPress={() => setDropdownType("tower")}
              >
                <Text numberOfLines={1} style={styles.dropdownValue}>
                  {assignedTowers.find(
                    (tower) => tower.key === selectedTowerKey
                  )?.name || "Select tower"}
                </Text>
                <Text style={styles.dropdownArrow}>⌄</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dropdownRow}>
              {/* Floor dropdown */}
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

              {/* Counter dropdown */}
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

          {sessionStatus && !sessionStatus.canReceive && (
            <View style={styles.sessionNotice}>
              <Text style={styles.sessionNoticeTitle}>
                Counter session required
              </Text>
              <Text style={styles.sessionNoticeText}>
                {sessionStatus.reason === "owned_by_other"
                  ? `This counter is currently assigned to ${sessionStatus.session?.activeUserName || "another salesperson"}.`
                  : sessionStatus.reason === "missing_session_id"
                    ? "The active counter session is incomplete. Refresh the session or contact your administrator."
                    : "Dispatched requests are shown below, but you must start a session for this counter before confirming receipt. Return here and tap Refresh Requests afterward."}
              </Text>
              {(sessionStatus.reason === "not_started" ||
                sessionStatus.reason === "not_active") && (
                  <TouchableOpacity
                    style={styles.sessionButton}
                    onPress={() => router.push("/counter-session")}
                  >
                    <Text style={styles.sessionButtonText}>
                      Manage Counter Session
                    </Text>
                  </TouchableOpacity>
                )}
            </View>
          )}

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => loadRequests(selectedFloorId, selectedCounterId)}
          >
            <Text style={styles.refreshText}>Refresh Requests</Text>
          </TouchableOpacity>
        </View>

        {requests.length > 0 && (
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search request, product, CSN, or location..."
            style={styles.searchBar}
          />
        )}

        {requests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              No dispatched stock available
            </Text>

            <Text style={styles.emptyText}>
              {selectedCounterId
                ? "There are no dispatched requests for this counter."
                : "No assigned counter is available. Please contact your administrator."}
            </Text>
          </View>
        ) : filteredRequests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matching requests</Text>
            <Text style={styles.emptyText}>
              Try a different request ID, product name, CSN, or location.
            </Text>
          </View>
        ) : (
          filteredRequests.map((request) => (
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
                  (processingId !== null ||
                    !sessionStatus?.canReceive) &&
                  styles.disabledButton,
                ]}
                onPress={() => handleReceive(request)}
                disabled={
                  processingId !== null || !sessionStatus?.canReceive
                }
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
            onPress={() => { }}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {dropdownType === "tower"
                    ? "Select Tower"
                    : dropdownType === "floor"
                      ? "Select Floor"
                      : "Select Counter"}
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
                      setDropdownType(null);

                      if (dropdownType === "tower") {
                        handleTowerChange(itemId);
                      } else if (dropdownType === "floor") {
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
    marginBottom: 18,
    paddingTop: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 20,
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
  optionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  locationOption: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: "#ffffff",
  },
  selectedLocationOption: {
    borderColor: "#3156d3",
    backgroundColor: "#e0e7ff",
  },
  locationOptionText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
  },
  selectedLocationOptionText: {
    color: "#3156d3",
  },
  sessionNotice: {
    backgroundColor: "#fff7ed",
    borderColor: "#fed7aa",
    borderWidth: 1,
    borderRadius: 10,
    padding: 13,
    marginTop: 12,
  },
  sessionNoticeTitle: {
    color: "#9a3412",
    fontSize: 14,
    fontWeight: "700",
  },
  sessionNoticeText: {
    color: "#7c2d12",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  sessionButton: {
    alignSelf: "flex-start",
    backgroundColor: "#c2410c",
    borderRadius: 7,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  sessionButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    padding: 25,
    borderRadius: 12,
    alignItems: "center",
  },
  searchBar: {
    marginBottom: 14,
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
  locationSelectorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e8edf5",
    padding: 16,
    marginTop: 16,
    marginBottom: 18,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },

  selectorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  selectorTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#172033",
  },

  selectorSubtitle: {
    fontSize: 12,
    color: "#8792a5",
    marginTop: 4,
  },

  locationIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#eef2ff",
    alignItems: "center",
    justifyContent: "center",
  },

  locationIconText: {
    fontSize: 24,
    color: "#4f46e5",
  },

  dropdownRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },

  dropdownColumn: {
    flex: 1,
  },
  towerDropdownColumn: {
    width: "100%",
    minWidth: 0,
  },

  selectorLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748b",
    marginBottom: 8,
  },

  dropdownButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#dfe5ef",
    borderRadius: 12,
    backgroundColor: "#f8fafc",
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
    color: "#94a3b8",
    fontWeight: "500",
  },

  dropdownArrow: {
    fontSize: 20,
    color: "#64748b",
    marginTop: -4,
  },

  dropdownDisabled: {
    opacity: 0.5,
  },

  noLocationText: {
    color: "#b45309",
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
    backgroundColor: "#ffffff",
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
    color: "#8792a5",
    marginTop: 4,
  },

  modalCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCloseText: {
    fontSize: 16,
    color: "#64748b",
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
    borderColor: "#edf1f7",
    marginBottom: 8,
    backgroundColor: "#ffffff",
  },

  dropdownOptionSelected: {
    backgroundColor: "#eef2ff",
    borderColor: "#c7d2fe",
  },

  dropdownOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },

  dropdownOptionTextSelected: {
    color: "#4338ca",
    fontWeight: "800",
  },

  selectedCheck: {
    fontSize: 17,
    fontWeight: "800",
    color: "#4f46e5",
  },
});
