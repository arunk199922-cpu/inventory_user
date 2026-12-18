
import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Modal,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";

import {
    getSalesUserProfile,
    getMyStockRequests,
} from "../services/stockRequestService";
import Header from "../header/header";
import SearchBar from "../components/SearchBar";
import {
    getAssignedTowers,
    getTowerKey,
} from "../services/locationService";

export default function RequestProducts() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [requests, setRequests] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedTowerKey, setSelectedTowerKey] = useState("");
    const [selectedFloorId, setSelectedFloorId] = useState("");
    const [selectedCounterId, setSelectedCounterId] = useState("");
    const [requestSearch, setRequestSearch] = useState("");
    const [dropdownType, setDropdownType] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let isActive = true;

        getSalesUserProfile()
            .then((userData) => {
                const firstLocation = userData.assignedLocations.find(
                    (location) => location.counters?.length > 0
                );

                if (!firstLocation) {
                    throw new Error("No counters are assigned to your account.");
                }

                if (!isActive) return;

                setUser(userData);
                setSelectedTowerKey(getTowerKey(firstLocation));
                setSelectedFloorId(firstLocation.floorId);
                setSelectedCounterId(firstLocation.counters[0].id);
                setError("");
            })
            .catch((loadError) => {
                console.error("SALES PORTAL ERROR:", loadError);
                if (isActive) {
                    setError(
                        loadError.message || "Failed to load sales portal."
                    );
                }
            })
            .finally(() => {
                if (isActive) {
                    setLoading(false);
                }
            });

        return () => {
            isActive = false;
        };
    }, [reloadKey]);

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setReloadKey((key) => key + 1);
    };

    useFocusEffect(
        useCallback(() => {
            let isFocused = true;

            const refreshRequests = async () => {
                try {
                    const requestData = await getMyStockRequests();
                    if (isFocused) {
                        setRequests(requestData);
                    }
                } catch (error) {
                    if (isFocused) {
                        Alert.alert(
                            "Unable to load requests",
                            error.message || "Please try again."
                        );
                    }
                }
            };

            refreshRequests();

            return () => {
                isFocused = false;
            };
        }, [])
    );

    const assignedLocations = user?.assignedLocations || [];
    const assignedTowers = getAssignedTowers(assignedLocations);
    const availableFloors = assignedLocations.filter(
        (location) => getTowerKey(location) === selectedTowerKey
    );

    const selectedLocation = assignedLocations.find(
        (location) => location.floorId === selectedFloorId
    );

    const availableCounters = selectedLocation?.counters || [];

    const handleFloorSelect = (floorId) => {
        const location = assignedLocations.find(
            (item) => item.floorId === floorId
        );
        const firstCounterId = location?.counters?.[0]?.id || "";

        if (location) setSelectedTowerKey(getTowerKey(location));
        setSelectedFloorId(floorId);
        setSelectedCounterId(firstCounterId);
    };

    const handleTowerSelect = (towerKey) => {
        const location = assignedLocations.find(
            (item) =>
                getTowerKey(item) === towerKey && item.counters?.length > 0
        );

        setSelectedTowerKey(towerKey);
        setSelectedFloorId(location?.floorId || "");
        setSelectedCounterId(location?.counters?.[0]?.id || "");
    };

    const handleCounterSelect = (counterId) => {
        setSelectedCounterId(counterId);
    };

    const openAvailableProducts = () => {
        if (!selectedFloorId || !selectedCounterId) {
            Alert.alert(
                "Select Location",
                "Please select a floor and counter first."
            );
            return;
        }

        const selectedCounter = availableCounters.find(
            (counter) => counter.id === selectedCounterId
        );

        router.push({
            pathname: "/available-products",
            params: {
                floorId: selectedFloorId,
                counterId: selectedCounterId,
                floorName: selectedLocation?.floorName || "Floor",
                counterName: selectedCounter?.name || "Counter",
            },
        });
    };

    const filteredRequests = useMemo(() => {
        const search = requestSearch.trim().toLowerCase();
        if (!search) return requests;

        return requests.filter((request) => {
            const requestFields = [
                request.id,
                request.status,
                request.floorName,
                request.counterName,
                request.remarks,
            ];
            const matchesRequest = requestFields.some((value) =>
                String(value || "").toLowerCase().includes(search)
            );
            const matchesProduct = (request.items || []).some((item) =>
                [item.productName, item.csnNumber, item.productId]
                    .some((value) => String(value || "").toLowerCase().includes(search))
            );

            return matchesRequest || matchesProduct;
        });
    }, [requests, requestSearch]);

    const getStatusStyle = (status) => {
        switch (status) {
            case "approved":
            case "dispatched":
            case "received":
                return styles.statusSuccess;

            case "rejected":
                return styles.statusRejected;

            case "partiallyApproved":
                return styles.statusPartial;

            default:
                return styles.statusPending;
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.center}>
                <ActivityIndicator size="large" color="#3156d3" />
                <Text style={styles.loadingText}>
                    Loading your inventory...
                </Text>
            </SafeAreaView>
        );
    }

    if (error && !user) {
        return (
            <SafeAreaView style={styles.center}>
                <Text style={styles.errorText}>{error}</Text>

                <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={handleRetry}
                >
                    <Text style={styles.primaryButtonText}>Retry</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <Header title="Request Products" showBack={true} />
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >

                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.subtitle}>
                        Request products for your assigned counter.
                    </Text>
                    {user?.name ? (
                        <Text style={styles.employeeContext}>
                            Signed in as {user.name}
                        </Text>
                    ) : null}
                </View>

                <View style={styles.profileCard}>
                    <View style={styles.selectorHeader}>
                        <View>
                            <Text style={styles.selectorTitle}>Stock Location</Text>
                            <Text style={styles.selectorSubtitle}>
                                Choose where you want to request stock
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

                    {!selectedCounterId && selectedFloorId ? (
                        <Text style={styles.noLocationText}>
                            No counter is assigned to this floor.
                        </Text>
                    ) : null}
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Create Stock Request</Text>
                    <Text style={styles.emptyText}>
                        Browse products and enter requested quantities on the next screen.
                    </Text>
                </View>

                <TouchableOpacity
                    style={[
                        styles.primaryButton,
                        (!selectedFloorId || !selectedCounterId) &&
                        styles.disabledButton,
                    ]}
                    onPress={openAvailableProducts}
                    disabled={!selectedFloorId || !selectedCounterId}
                >
                    <Text style={styles.primaryButtonText}>
                        View Available Products
                    </Text>
                </TouchableOpacity>

                {/* Previous Requests */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        My Stock Requests
                    </Text>

                    {requests.length > 0 && (
                        <SearchBar
                            value={requestSearch}
                            onChangeText={setRequestSearch}
                            placeholder="Search requests, products, or locations..."
                            style={styles.searchBar}
                        />
                    )}

                    {requests.length === 0 ? (
                        <Text style={styles.emptyText}>
                            You have not submitted any requests.
                        </Text>
                    ) : filteredRequests.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No requests match your search.
                        </Text>
                    ) : (
                        filteredRequests.map((request) => (
                            <View
                                key={request.id}
                                style={styles.requestCard}
                            >
                                <View style={styles.requestHeader}>
                                    <Text style={styles.requestId}>
                                        Request #{request.id.slice(0, 8)}
                                    </Text>

                                    <Text
                                        style={[
                                            styles.statusBadge,
                                            getStatusStyle(request.status),
                                        ]}
                                    >
                                        {request.status}
                                    </Text>
                                </View>

                                <Text style={styles.requestMeta}>
                                    Floor: {request.floorName}
                                </Text>

                                <Text style={styles.requestMeta}>
                                    Counter: {request.counterName}
                                </Text>

                                <Text style={styles.requestMeta}>
                                    Products: {request.items?.length || 0}
                                </Text>

                                <Text style={styles.requestMeta}>
                                    Date:{" "}
                                    {request.createdAt?.toDate
                                        ? request.createdAt
                                            .toDate()
                                            .toLocaleString("en-IN")
                                        : "Processing"}
                                </Text>

                                {request.remarks ? (
                                    <Text style={styles.requestRemarks}>
                                        Remarks: {request.remarks}
                                    </Text>
                                ) : null}
                            </View>
                        ))
                    )}
                </View>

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
                                    : dropdownType === "floor"
                                        ? item.floorName
                                        : item.name;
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
                                                handleTowerSelect(itemId);
                                            } else if (dropdownType === "floor") {
                                                handleFloorSelect(itemId);
                                            } else {
                                                handleCounterSelect(itemId);
                                            }
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.dropdownOptionText,
                                                isSelected &&
                                                styles.dropdownOptionTextSelected,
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
        backgroundColor: "#F4F7FB",
    },

    scrollContent: {
        padding: 18,
        paddingBottom: 40,
    },

    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
        backgroundColor: "#F4F7FB",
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
        marginTop: 6,
        fontSize: 14,
        color: "#7b8494",
    },

    employeeContext: {
        marginTop: 5,
        fontSize: 12,
        color: "#718096",
    },

    profileCard: {
        backgroundColor: "#ffffff",
        padding: 18,
        borderRadius: 18,
        marginBottom: 22,
        borderWidth: 1,
        borderColor: "#e8edf5",
    },

    section: {
        marginBottom: 22,
    },

    sectionTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#202938",
        marginBottom: 14,
    },

    primaryButton: {
        backgroundColor: "#3157D5",
        padding: 15,
        borderRadius: 8,
        alignItems: "center",
        marginBottom: 25,
    },

    primaryButtonText: {
        color: "#ffffff",
        fontWeight: "700",
        fontSize: 15,
    },

    disabledButton: {
        opacity: 0.6,
    },

    emptyText: {
        color: "#94a3b8",
        fontSize: 14,
        padding: 12,
    },

    requestCard: {
        backgroundColor: "#ffffff",
        padding: 16,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#e8ebf0",
        marginBottom: 12,
    },

    requestHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
        gap: 8,
    },

    requestId: {
        fontSize: 14,
        fontWeight: "700",
        color: "#202938",
    },

    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 15,
        overflow: "hidden",
        fontSize: 11,
        fontWeight: "700",
    },

    statusPending: {
        backgroundColor: "#fef3c7",
        color: "#92400e",
    },

    statusSuccess: {
        backgroundColor: "#dcfce7",
        color: "#166534",
    },

    statusRejected: {
        backgroundColor: "#fee2e2",
        color: "#991b1b",
    },

    statusPartial: {
        backgroundColor: "#dbeafe",
        color: "#1e40af",
    },

    requestMeta: {
        color: "#64748b",
        fontSize: 13,
        marginBottom: 6,
    },

    requestRemarks: {
        marginTop: 8,
        fontSize: 13,
        color: "#475569",
    },

    errorText: {
        color: "#b91c1c",
        textAlign: "center",
        marginBottom: 15,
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

    searchBar: {
        marginBottom: 15,
        fontWeight: "600",
    },
});
