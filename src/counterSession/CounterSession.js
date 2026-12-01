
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
} from "react-native";

import {
    getCounterSessionProfile,
    getCounterSessionData,
    startCounterSession,
    closeCounterSession,
} from "../services/counterSessionService";

import Header from "../header/header";

export default function CounterSession() {
    const [profile, setProfile] = useState(null);
    const [selectedFloorId, setSelectedFloorId] = useState("");
    const [selectedCounterId, setSelectedCounterId] = useState("");

    const [inventory, setInventory] = useState([]);
    const [session, setSession] = useState(null);
    const [closingQuantities, setClosingQuantities] = useState({});
    const [remarks, setRemarks] = useState("");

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

        setSelectedFloorId(floorId);
        setSelectedCounterId(firstCounter?.id || "");
        setSession(null);
        setInventory([]);

        if (firstCounter) {
            await loadData(floorId, firstCounter.id);
        }
    };

    const handleCounterChange = async (counterId) => {
        setSelectedCounterId(counterId);
        setSession(null);
        setInventory([]);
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
                <Text style={styles.heading}>Counter Session Management</Text>
                <Text style={styles.subtitle}>
                    Start your counter responsibility, verify stock and complete handover.
                </Text>

                <Text style={styles.label}>Select Floor</Text>

                <View style={styles.selectorList}>
                    {profile?.assignedLocations?.map((location) => (
                        <TouchableOpacity
                            key={location.floorId}
                            style={[
                                styles.selector,
                                selectedFloorId === location.floorId &&
                                styles.selectedSelector,
                            ]}
                            onPress={() => handleFloorChange(location.floorId)}
                            disabled={processing}
                        >
                            <Text
                                style={[
                                    styles.selectorText,
                                    selectedFloorId === location.floorId &&
                                    styles.selectedText,
                                ]}
                            >
                                {location.floorName}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={styles.label}>Select Counter</Text>

                <View style={styles.selectorList}>
                    {counters.map((counter) => (
                        <TouchableOpacity
                            key={counter.id}
                            style={[
                                styles.selector,
                                selectedCounterId === counter.id &&
                                styles.selectedSelector,
                            ]}
                            onPress={() => handleCounterChange(counter.id)}
                            disabled={processing}
                        >
                            <Text
                                style={[
                                    styles.selectorText,
                                    selectedCounterId === counter.id &&
                                    styles.selectedText,
                                ]}
                            >
                                {counter.name || "Counter"}
                            </Text>
                        </TouchableOpacity>
                    ))}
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

                                <Text style={styles.sectionTitle}>Opening Stock</Text>

                                {(session.openingStock || []).map((item) => (
                                    <View key={item.inventoryId} style={styles.stockCard}>
                                        <Text style={styles.productName}>
                                            {item.productName}
                                        </Text>
                                        <Text style={styles.stockValue}>
                                            Opening: {item.quantity} {item.unit}
                                        </Text>
                                    </View>
                                ))}

                                <Text style={styles.sectionTitle}>Physical Closing Stock</Text>
                                <Text style={styles.helper}>
                                    Count the actual quantity at the counter before handing over.
                                </Text>

                                {inventory.map((item) => (
                                    <View key={item.id} style={styles.stockCard}>
                                        <View style={styles.productHeader}>
                                            <View style={styles.productInfo}>
                                                <Text style={styles.productName}>
                                                    {item.productName || "Unnamed Product"}
                                                </Text>
                                                <Text style={styles.muted}>
                                                    CSN: {item.csnNumber || "N/A"}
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

                                <Text style={styles.sectionTitle}>Current Counter Stock</Text>

                                {inventory.map((item) => (
                                    <View key={item.id} style={styles.stockCard}>
                                        <Text style={styles.productName}>
                                            {item.productName || "Unnamed Product"}
                                        </Text>
                                        <Text style={styles.stockValue}>
                                            Available: {Number(item.availableQuantity || 0)}{" "}
                                            {item.unit || "Piece"}
                                        </Text>
                                    </View>
                                ))}

                                <TouchableOpacity
                                    style={[styles.primaryButton, processing && styles.disabled]}
                                    onPress={handleStartSession}
                                    disabled={processing || !inventory.length}
                                >
                                    {processing ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.buttonText}>Start Counter Session</Text>
                                    )}
                                </TouchableOpacity>
                            </>
                        )}

                        <TouchableOpacity
                            style={styles.refreshButton}
                            onPress={() => loadData()}
                            disabled={processing}
                        >
                            <Text style={styles.refreshText}>Refresh Session</Text>
                        </TouchableOpacity>
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F5F7FB",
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
    heading: {
        fontSize: 22,
        fontWeight: "800",
        color: "#172033",
    },
    subtitle: {
        color: "#64748B",
        marginTop: 6,
        marginBottom: 20,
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
        backgroundColor: "#3156D3",
        borderColor: "#3156D3",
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
        backgroundColor: "#3156D3",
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
});
