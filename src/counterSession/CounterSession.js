
import React, { useEffect, useMemo, useState } from "react";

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
    Modal,
} from "react-native";
import SearchBar from "../components/SearchBar";

import {
    getCounterSessionProfile,
    getCounterSessionData,
    startCounterSession,
    closeCounterSession,
} from "../services/counterSessionService";
import {
    getAssignedTowers,
    getTowerKey,
} from "../services/locationService";

import Header from "../header/header";

function CustomDropdown({
    label,
    value,
    options,
    onSelect,
    placeholder,
    disabled = false,
}) {
    const [visible, setVisible] = useState(false);

    const selectedOption = options.find(
        (item) => item.value === value
    );

    return (
        <View style={styles.dropdownContainer}>
            <Text style={styles.label}>{label}</Text>

            <TouchableOpacity
                style={[
                    styles.dropdown,
                    disabled && styles.disabled,
                ]}
                onPress={() => setVisible(true)}
                disabled={disabled}
            >
                <Text style={styles.dropdownText}>
                    {selectedOption?.label || placeholder}
                </Text>

                <Text style={styles.dropdownArrow}>▼</Text>
            </TouchableOpacity>

            <Modal
                visible={visible}
                transparent
                animationType="fade"
                onRequestClose={() => setVisible(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setVisible(false)}
                >
                    <View style={styles.dropdownModal}>
                        <Text style={styles.dropdownTitle}>
                            {label}
                        </Text>

                        <ScrollView
                            style={{ maxHeight: 300 }}
                            keyboardShouldPersistTaps="handled"
                        >
                            {options.map((item) => (
                                <TouchableOpacity
                                    key={item.value}
                                    style={[
                                        styles.dropdownOption,
                                        value === item.value &&
                                        styles.dropdownOptionSelected,
                                    ]}
                                    onPress={() => {
                                        onSelect(item.value);
                                        setVisible(false);
                                    }}
                                >
                                    <Text
                                        style={[
                                            styles.dropdownOptionText,
                                            value === item.value &&
                                            styles.dropdownOptionSelectedText,
                                        ]}
                                    >
                                        {item.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <TouchableOpacity
                            style={styles.dropdownCancel}
                            onPress={() => setVisible(false)}
                        >
                            <Text style={styles.dropdownCancelText}>
                                Cancel
                            </Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
        </View>
    );
}

const formatPrice = (value) => {
    if (value === null || value === undefined || value === "") {
        return "Not available";
    }

    const price = Number(value);
    return Number.isFinite(price) ? `₹${price.toFixed(2)}` : "Not available";
};

export default function CounterSession() {
    const [profile, setProfile] = useState(null);
    const [selectedTowerKey, setSelectedTowerKey] = useState("");
    const [selectedFloorId, setSelectedFloorId] = useState("");
    const [selectedCounterId, setSelectedCounterId] = useState("");

    const [inventory, setInventory] = useState([]);
    const [session, setSession] = useState(null);
    const [closingQuantities, setClosingQuantities] = useState({});
    const [remarks, setRemarks] = useState("");
    const [stockSearch, setStockSearch] = useState("");
    const [showOpeningStock, setShowOpeningStock] = useState(false);

    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);

    const selectedLocation = useMemo(
        () =>
            profile?.assignedLocations?.find(
                (item) => item.floorId === selectedFloorId
            ),
        [profile, selectedFloorId]
    );

    const counters = selectedLocation?.counters || [];
    const assignedLocations = profile?.assignedLocations || [];
    const assignedTowers = getAssignedTowers(assignedLocations);
    const availableFloors = assignedLocations.filter(
        (location) => getTowerKey(location) === selectedTowerKey
    );
    const filteredInventory = useMemo(() => {
        const query = stockSearch.trim().toLowerCase();
        if (!query) return inventory;

        return inventory.filter((item) =>
            [item.productName, item.csnNumber, item.productId]
                .some((value) => String(value || "").toLowerCase().includes(query))
        );
    }, [inventory, stockSearch]);
    const filteredOpeningStock = useMemo(() => {
        const query = stockSearch.trim().toLowerCase();
        const openingStock = session?.openingStock || [];
        if (!query) return openingStock;

        return openingStock.filter((item) =>
            [item.productName, item.csnNumber, item.productId]
                .some((value) => String(value || "").toLowerCase().includes(query))
        );
    }, [session, stockSearch]);

    const loadData = async (
        floorId = selectedFloorId,
        counterId = selectedCounterId
    ) => {
        if (!floorId || !counterId) return;

        try {
            setLoading(true);

            const data = await getCounterSessionData(floorId, counterId);

            setProfile(data.profile);
            setInventory(data.inventory);
            setSession(data.session);

            const initialQuantities = {};

            data.inventory.forEach((item) => {
                initialQuantities[item.id] = String(
                    Number(item.availableQuantity || 0)
                );
            });

            setClosingQuantities(initialQuantities);
        } catch (error) {
            Alert.alert("Unable to load session", error.message);
        } finally {
            setLoading(false);
        }
    };


    useEffect(() => {
        const initialize = async () => {
            try {
                // Load the salesperson's assigned locations.
                const userProfile = await getCounterSessionProfile();

                setProfile(userProfile);

                const firstLocation = userProfile.assignedLocations?.[0];
                const firstCounter = firstLocation?.counters?.[0];

                if (!firstLocation || !firstCounter) {
                    throw new Error("No assigned floor or counter found.");
                }

                setSelectedFloorId(firstLocation.floorId);
                setSelectedTowerKey(getTowerKey(firstLocation));
                setSelectedCounterId(firstCounter.id);

                // Load inventory and session for the first assigned counter.
                await loadData(firstLocation.floorId, firstCounter.id);

            } catch (error) {
                console.log(
                    "Counter session initialization error:",
                    error.code,
                    error.message
                );

                Alert.alert("Unable to load session", error.message);

            } finally {
                setLoading(false);
            }
        };

        initialize();
    }, []);


    const handleFloorChange = async (floorId) => {
        const location = profile?.assignedLocations?.find(
            (item) => item.floorId === floorId
        );

        const firstCounter = location?.counters?.[0];

        if (location) setSelectedTowerKey(getTowerKey(location));
        setSelectedFloorId(floorId);
        setSelectedCounterId(firstCounter?.id || "");
        setSession(null);
        setInventory([]);
        setStockSearch("");

        if (firstCounter) {
            await loadData(floorId, firstCounter.id);
        }
    };

    const handleTowerChange = async (towerKey) => {
        const location = assignedLocations.find(
            (item) =>
                getTowerKey(item) === towerKey && item.counters?.length > 0
        );

        setSelectedTowerKey(towerKey);
        if (location) await handleFloorChange(location.floorId);
    };

    const handleCounterChange = async (counterId) => {
        setSelectedCounterId(counterId);
        setSession(null);
        setInventory([]);
        setStockSearch("");
        await loadData(selectedFloorId, counterId);
    };

    const handleStartSession = () => {
        Alert.alert(
            "Start Counter Session",
            "Do you want to take responsibility for this counter and its current stock?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Start Session",
                    onPress: async () => {
                        try {
                            setProcessing(true);

                            await startCounterSession(
                                selectedFloorId,
                                selectedCounterId
                            );

                            Alert.alert("Success", "Counter session started.");
                            await loadData();
                        } catch (error) {
                            Alert.alert("Unable to start session", error.message);
                        } finally {
                            setProcessing(false);
                        }
                    },
                },
            ]
        );
    };

    const handleCloseSession = () => {
        Alert.alert(
            "Confirm Closing Stock",
            "Confirm that you have physically counted the stock and are handing over this counter?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Confirm Handover",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setProcessing(true);

                            const result = await closeCounterSession(
                                selectedFloorId,
                                selectedCounterId,
                                closingQuantities,
                                remarks
                            );

                            const differences = result.closingStock.filter(
                                (item) => item.difference !== 0
                            ).length;

                            Alert.alert(
                                "Handover Completed",
                                `Session closed successfully. ${differences} product(s) had stock differences.`
                            );

                            setRemarks("");
                            await loadData();
                        } catch (error) {
                            console.log("HANDOVER ERROR CODE:", error.code);
                            console.log("HANDOVER ERROR MESSAGE:", error.message);
                            console.log("HANDOVER ERROR FULL:", error);

                            Alert.alert(
                                "Handover Failed",
                                error.message || "Missing or insufficient permissions."
                            );
                        } finally {
                            setProcessing(false);
                        }
                    },
                },
            ]
        );
    };

    const activeSession = session?.status === "active";
    const isMySession =
        activeSession &&
        session?.activeUserId === profile?.uid;

    const formatDate = (value) => {
        if (!value?.toDate) return "—";
        return value.toDate().toLocaleString("en-IN");
    };

    if (loading && !profile) {
        return (
            <SafeAreaView style={styles.center}>
                <ActivityIndicator size="large" color="#3156D3" />
                <Text style={styles.muted}>Loading counter session...</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <Header title="Counter Session" />

            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
            >
                <Text style={styles.subtitle}>
                    Select a tower, floor, and counter to review stock and manage your shift.
                </Text>

                <View style={styles.towerDropdown}>
                    <CustomDropdown
                        label="Select Tower"
                        value={selectedTowerKey}
                        placeholder="Choose Tower"
                        disabled={processing || !assignedTowers.length}
                        options={assignedTowers.map((tower) => ({
                            label: tower.name,
                            value: tower.key,
                        }))}
                        onSelect={handleTowerChange}
                    />
                </View>

                <View style={styles.selectionActionRow}>

                    <View style={styles.selectionDropdown}>
                        <CustomDropdown
                            label="Select Floor"
                            value={selectedFloorId}
                            placeholder="Choose Floor"
                            disabled={processing}
                            options={
                                availableFloors.map((location) => ({
                                    label: location.floorName,
                                    value: location.floorId,
                                })) || []
                            }
                            onSelect={handleFloorChange}
                        />
                    </View>

                    <View style={styles.selectionDropdown}>
                        <CustomDropdown
                            label="Select Counter"
                            value={selectedCounterId}
                            placeholder="Choose Counter"
                            disabled={processing || !counters.length}
                            options={counters.map((counter) => ({
                                label: counter.name || "Counter",
                                value: counter.id,
                            }))}
                            onSelect={handleCounterChange}
                        />
                    </View>

                </View>

                {/* Session Actions - Directly Below Dropdowns */}
                <View style={styles.topActionRow}>
                    {!activeSession && (
                        <TouchableOpacity
                            style={[
                                styles.topStartButton,
                                (processing || loading || !inventory.length) &&
                                styles.disabled,
                            ]}
                            onPress={handleStartSession}
                            disabled={processing || loading || !inventory.length}
                        >
                            {processing ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.topStartButtonText}>
                                    Start Counter Session
                                </Text>
                            )}
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={[
                            styles.topRefreshButton,
                            activeSession && { flex: 1 },
                            (processing || loading) && styles.disabled,
                        ]}
                        onPress={() => loadData()}
                        disabled={processing || loading}
                    >
                        <Text style={styles.topRefreshButtonText}>
                            ↻ Refresh
                        </Text>
                    </TouchableOpacity>
                </View>


                {loading ? (
                    <ActivityIndicator
                        size="large"
                        color="#3156D3"
                        style={styles.loader}
                    />
                ) : (
                    <>
                        {activeSession && !isMySession && (
                            <View style={styles.warningCard}>
                                <Text style={styles.warningTitle}>
                                    Counter Currently Occupied
                                </Text>
                                <Text style={styles.warningText}>
                                    Active salesperson: {session.activeUserName || "Another employee"}
                                </Text>
                                <Text style={styles.warningText}>
                                    Started: {formatDate(session.startedAt)}
                                </Text>
                            </View>
                        )}

                        {isMySession && (
                            <>
                                <View style={styles.activeCard}>
                                    <Text style={styles.activeTitle}>
                                        Your Session Is Active
                                    </Text>
                                    <Text style={styles.activeText}>
                                        Employee: {session.activeUserName}
                                    </Text>
                                    <Text style={styles.activeText}>
                                        Started: {formatDate(session.startedAt)}
                                    </Text>
                                    <Text style={styles.activeText}>
                                        Session ID: {session.activeSessionId}
                                    </Text>
                                </View>

                                {(session.openingStock?.length > 0 || inventory.length > 0) && (
                                    <SearchBar
                                        value={stockSearch}
                                        onChangeText={setStockSearch}
                                        placeholder="Search products by name or CSN..."
                                        style={styles.stockSearch}
                                    />
                                )}

                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityState={{ expanded: showOpeningStock }}
                                    style={styles.openingStockToggle}
                                    onPress={() =>
                                        setShowOpeningStock((visible) => !visible)
                                    }
                                >
                                    <Text
                                        style={[
                                            styles.sectionTitle,
                                            styles.openingStockToggleTitle,
                                        ]}
                                    >
                                        Opening Stock
                                    </Text>
                                    <Text style={styles.openingStockToggleAction}>
                                        {showOpeningStock ? "Hide details" : "View details"}{" "}
                                        {showOpeningStock ? "▲" : "▼"}
                                    </Text>
                                </TouchableOpacity>

                                {showOpeningStock && (
                                    <>
                                        {filteredOpeningStock.map((item) => {
                                            const price =
                                                item.price ??
                                                inventory.find(
                                                    (product) =>
                                                        product.productId === item.productId
                                                )?.price;

                                            return (
                                                <View
                                                    key={item.inventoryId}
                                                    style={styles.stockCard}
                                                >
                                                    <Text style={styles.productName}>
                                                        {item.productName}
                                                    </Text>
                                                    <Text style={styles.muted}>
                                                        CSN: {item.csnNumber || "N/A"}
                                                    </Text>
                                                    <Text style={styles.muted}>
                                                        Price: {formatPrice(price)}
                                                    </Text>
                                                    <Text style={styles.stockValue}>
                                                        Opening: {item.quantity} {item.unit}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                        {filteredOpeningStock.length === 0 && (
                                            <Text style={styles.helper}>
                                                {session.openingStock?.length
                                                    ? "No opening stock matches your search."
                                                    : "No opening stock was recorded for this session."}
                                            </Text>
                                        )}
                                    </>
                                )}

                                <Text style={styles.sectionTitle}>Physical Closing Stock</Text>
                                <Text style={styles.helper}>
                                    Count the actual quantity at the counter before handing over.
                                </Text>

                                {filteredInventory.map((item) => (
                                    <View key={item.id} style={styles.stockCard}>
                                        <View style={styles.productHeader}>
                                            <View style={styles.productInfo}>
                                                <Text style={styles.productName}>
                                                    {item.productName || "Unnamed Product"}
                                                </Text>
                                                <Text style={styles.muted}>
                                                    Price: {formatPrice(item.price)}
                                                </Text>
                                                <Text style={styles.muted}>
                                                    System quantity: {Number(item.availableQuantity || 0)}
                                                </Text>
                                            </View>

                                            <View style={styles.quantityInputWrap}>
                                                <Text style={styles.inputLabel}>Physical Count</Text>
                                                <TextInput
                                                    style={styles.quantityInput}
                                                    keyboardType="number-pad"
                                                    value={closingQuantities[item.id] ?? ""}
                                                    onChangeText={(value) =>
                                                        setClosingQuantities((previous) => ({
                                                            ...previous,
                                                            [item.id]: value.replace(/[^0-9]/g, ""),
                                                        }))
                                                    }
                                                    editable={!processing}
                                                />
                                            </View>
                                        </View>
                                    </View>
                                ))}
                                {inventory.length > 0 && filteredInventory.length === 0 && (
                                    <Text style={styles.helper}>No counter stock matches your search.</Text>
                                )}

                                <Text style={styles.label}>Handover Remarks</Text>
                                <TextInput
                                    style={styles.remarksInput}
                                    placeholder="Enter remarks about stock differences or handover"
                                    value={remarks}
                                    onChangeText={setRemarks}
                                    multiline
                                    editable={!processing}
                                />

                                <TouchableOpacity
                                    style={[styles.dangerButton, processing && styles.disabled]}
                                    onPress={handleCloseSession}
                                    disabled={processing}
                                >
                                    {processing ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.buttonText}>
                                            Confirm Closing Stock & Handover
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </>
                        )}

                        {!activeSession && (
                            <>
                                <View style={styles.infoCard}>
                                    <Text style={styles.infoTitle}>Counter Available</Text>
                                    <Text style={styles.infoText}>
                                        No active session exists. Review the current stock before starting.
                                    </Text>
                                </View>

                                {inventory.length > 0 && (
                                    <SearchBar
                                        value={stockSearch}
                                        onChangeText={setStockSearch}
                                        placeholder="Search products by name or CSN..."
                                        style={styles.stockSearch}
                                    />
                                )}

                                <Text style={styles.sectionTitle}>Current Counter Stock</Text>

                                {filteredInventory.map((item) => (
                                    <View key={item.id} style={styles.stockCard}>
                                        <Text style={styles.productName}>
                                            {item.productName || "Unnamed Product"}
                                        </Text>
                                        <Text style={styles.stockValue}>
                                            Available: {Number(item.availableQuantity || 0)}{" "}
                                            {item.unit || "Piece"}
                                        </Text>
                                        <Text style={styles.priceText}>
                                            Price: ₹{Number(item.price || 0).toFixed(2)}
                                        </Text>
                                    </View>
                                ))}
                                {inventory.length > 0 && filteredInventory.length === 0 && (
                                    <Text style={styles.helper}>No counter stock matches your search.</Text>
                                )}
                            </>
                        )}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F4F7FB",
    },
    content: {
        padding: 16,
        paddingBottom: 40,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    subtitle: {
        color: "#64748B",
        marginTop: 6,
        lineHeight: 20,
    },
    label: {
        fontWeight: "700",
        color: "#334155",
        marginBottom: 8,
        marginTop: 14,
    },
    selectorList: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    selector: {
        borderWidth: 1,
        borderColor: "#CBD5E1",
        backgroundColor: "#FFFFFF",
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        marginBottom: 6,
    },
    selectedSelector: {
        backgroundColor: "#3157D5",
        borderColor: "#3157D5",
    },
    selectorText: {
        color: "#334155",
        fontWeight: "600",
    },
    selectedText: {
        color: "#FFFFFF",
    },
    loader: {
        marginTop: 30,
    },
    activeCard: {
        backgroundColor: "#E8F7EF",
        borderColor: "#A7E2BE",
        borderWidth: 1,
        padding: 15,
        borderRadius: 12,
        marginTop: 20,
    },
    activeTitle: {
        color: "#137A43",
        fontSize: 17,
        fontWeight: "800",
        marginBottom: 8,
    },
    activeText: {
        color: "#276749",
        marginTop: 4,
    },
    warningCard: {
        backgroundColor: "#FFF4E5",
        borderColor: "#F5C77E",
        borderWidth: 1,
        padding: 15,
        borderRadius: 12,
        marginTop: 20,
    },
    warningTitle: {
        color: "#9A5700",
        fontWeight: "800",
        fontSize: 17,
        marginBottom: 8,
    },
    warningText: {
        color: "#854D0E",
        marginTop: 4,
    },
    infoCard: {
        backgroundColor: "#EFF6FF",
        borderColor: "#BFDBFE",
        borderWidth: 1,
        padding: 15,
        borderRadius: 12,
        marginTop: 20,
    },
    infoTitle: {
        color: "#1D4ED8",
        fontSize: 17,
        fontWeight: "800",
    },
    infoText: {
        color: "#1E40AF",
        marginTop: 6,
        lineHeight: 20,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: "800",
        color: "#172033",
        marginTop: 22,
        marginBottom: 10,
    },
    openingStockToggle: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 22,
        marginBottom: 10,
        padding: 12,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 10,
    },
    openingStockToggleTitle: {
        marginTop: 0,
        marginBottom: 0,
    },
    openingStockToggleAction: {
        color: "#3157D5",
        fontWeight: "700",
        fontSize: 13,
    },
    stockSearch: {
        marginTop: 16,
    },
    helper: {
        color: "#64748B",
        marginBottom: 10,
    },
    stockCard: {
        backgroundColor: "#FFFFFF",
        padding: 13,
        borderRadius: 11,
        marginBottom: 9,
        borderWidth: 1,
        borderColor: "#E2E8F0",
    },
    productHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
    },
    productInfo: {
        flex: 1,
    },
    productName: {
        fontSize: 15,
        fontWeight: "700",
        color: "#172033",
    },
    stockValue: {
        color: "#475569",
        marginTop: 6,
    },
    muted: {
        color: "#64748B",
        fontSize: 12,
        marginTop: 4,
    },
    quantityInputWrap: {
        width: 105,
    },
    inputLabel: {
        color: "#64748B",
        fontSize: 11,
        marginBottom: 5,
    },
    quantityInput: {
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 8,
        padding: 9,
        color: "#172033",
        textAlign: "center",
        fontWeight: "700",
    },
    remarksInput: {
        backgroundColor: "#FFFFFF",
        borderColor: "#CBD5E1",
        borderWidth: 1,
        borderRadius: 10,
        minHeight: 85,
        padding: 12,
        textAlignVertical: "top",
        color: "#172033",
    },
    primaryButton: {
        backgroundColor: "#3157D5",
        padding: 15,
        borderRadius: 10,
        alignItems: "center",
        marginTop: 20,
    },
    dangerButton: {
        backgroundColor: "#C0392B",
        padding: 15,
        borderRadius: 10,
        alignItems: "center",
        marginTop: 20,
    },
    disabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: "#FFFFFF",
        fontWeight: "800",
        textAlign: "center",
    },
    refreshButton: {
        alignItems: "center",
        padding: 14,
        marginTop: 8,
    },
    refreshText: {
        color: "#3156D3",
        fontWeight: "700",
    },
    dropdownContainer: {
        marginTop: 12,
    },

    dropdown: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 10,
        padding: 14,
    },

    dropdownText: {
        color: "#172033",
        fontWeight: "600",
        fontSize: 14,
    },

    dropdownArrow: {
        color: "#64748B",
        fontSize: 12,
    },

    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.45)",
        justifyContent: "center",
        padding: 25,
    },

    dropdownModal: {
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        padding: 16,
    },

    dropdownTitle: {
        fontSize: 17,
        fontWeight: "800",
        color: "#172033",
        marginBottom: 12,
    },

    dropdownOption: {
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: "#E2E8F0",
    },

    dropdownOptionSelected: {
        backgroundColor: "#EFF6FF",
    },

    dropdownOptionText: {
        color: "#334155",
        fontWeight: "600",
    },

    dropdownOptionSelectedText: {
        color: "#3157D5",
        fontWeight: "800",
    },

    dropdownCancel: {
        marginTop: 12,
        padding: 12,
        alignItems: "center",
    },

    dropdownCancelText: {
        color: "#DC2626",
        fontWeight: "700",
    },

    refreshButtonTop: {
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#3157D5",
        borderRadius: 10,
        padding: 12,
        alignItems: "center",
        marginTop: 12,
    },

    sessionActionCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#BFDBFE",
        padding: 15,
        marginTop: 15,
    },

    sessionActionTitle: {
        color: "#172033",
        fontSize: 16,
        fontWeight: "800",
    },


    topActionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 16,
        marginBottom: 5,
    },

    topStartButton: {
        flex: 2,
        backgroundColor: "#3157D5",
        paddingVertical: 15,
        paddingHorizontal: 10,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        minHeight: 50,
    },

    topStartButtonText: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "800",
        textAlign: "center",
    },

    topRefreshButton: {
        flex: 1,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#3157D5",
        paddingVertical: 15,
        paddingHorizontal: 10,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        minHeight: 50,
    },

    topRefreshButtonText: {
        color: "#3157D5",
        fontSize: 13,
        fontWeight: "800",
    },

    selectionActionRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 10,
        marginTop: 16,
        marginBottom: 5,
    },

    selectionDropdown: {
        flex: 1,
        minWidth: 0,
    },

    towerDropdown: {
        width: "100%",
    },

    selectionActionRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        width: "100%",
        gap: 10,
        marginTop: 5,
        marginBottom: 5,
    },

    selectionDropdown: {
        flex: 1,
        minWidth: 0,
    },

    dropdownContainer: {
        flex: 1,
        marginTop: 12,
    },

    dropdown: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 10,
        paddingVertical: 13,
        paddingHorizontal: 10,
        width: "100%",
    },

    priceText: {
        color: "#475569",
        marginTop: 6,
    },


});
