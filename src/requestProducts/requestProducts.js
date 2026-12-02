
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

import {
    getSalesUserProfile,
    getSalesProducts,
    createStockRequest,
    getMyStockRequests,
} from "../services/stockRequestService";
import Header from "../header/header";
import SearchBar from "../components/SearchBar";

export default function RequestProducts() {
    const [user, setUser] = useState(null);
    const [products, setProducts] = useState([]);
    const [requests, setRequests] = useState([]);

    const [quantities, setQuantities] = useState({});
    const [remarks, setRemarks] = useState("");

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [selectedFloorId, setSelectedFloorId] = useState("");
    const [selectedCounterId, setSelectedCounterId] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [requestSearch, setRequestSearch] = useState("");
    const [dropdownType, setDropdownType] = useState(null);


    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            setError("");

            const [userData, requestData] = await Promise.all([
                getSalesUserProfile(),
                getMyStockRequests(),
            ]);

            setUser(userData);
            setRequests(requestData);

            const firstLocation = userData.assignedLocations.find(
                (location) => location.counters?.length > 0
            );

            if (!firstLocation) {
                throw new Error("No counters are assigned to your account.");
            }

            setSelectedFloorId(firstLocation.floorId);
            setSelectedCounterId(firstLocation.counters[0].id);
        } catch (error) {
            console.error("SALES PORTAL ERROR:", error);
            setError(error.message || "Failed to load sales portal.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let isActive = true;

        const loadProducts = async () => {
            if (!selectedFloorId || !selectedCounterId) {
                setProducts([]);
                return;
            }

            try {
                setLoading(true);
                setError("");

                const productData = await getSalesProducts(
                    selectedFloorId,
                    selectedCounterId
                );

                if (isActive) {
                    setProducts(productData);
                }
            } catch (error) {
                console.error("Selected counter products error:", error);

                if (isActive) {
                    setError(error.message || "Failed to load counter products.");
                    setProducts([]);
                }
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        };

        loadProducts();

        return () => {
            isActive = false;
        };
    }, [selectedFloorId, selectedCounterId]);

    const assignedLocations = user?.assignedLocations || [];

    const selectedLocation = assignedLocations.find(
        (location) => location.floorId === selectedFloorId
    );

    const availableCounters = selectedLocation?.counters || [];


    const filteredProducts = useMemo(() => {
        const search = searchQuery.trim().toLowerCase();

        if (!search) return products;

        return products.filter((product) => {
            const productName = product.productName?.toLowerCase() || "";
            const csnNumber = product.csnNumber?.toString().toLowerCase() || "";

            return (
                productName.includes(search) ||
                csnNumber.includes(search)
            );
        });
    }, [products, searchQuery]);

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

    const handleFloorSelect = (floorId) => {
        const location = assignedLocations.find(
            (item) => item.floorId === floorId
        );
        const firstCounterId = location?.counters?.[0]?.id || "";

        setSelectedFloorId(floorId);
        setSelectedCounterId(firstCounterId);
        setProducts([]);
        setQuantities({});
        setSearchQuery("");
    };

    const handleCounterSelect = (counterId) => {
        setSelectedCounterId(counterId);
        setProducts([]);
        setQuantities({});
        setSearchQuery("");
    };

    const selectedItems = useMemo(() => {
        return products
            .filter((product) => {
                const quantity = Number(quantities[product.id] || 0);
                return quantity > 0;
            })
            .map((product) => ({
                productId: product.id,
                productName: product.productName,
                requestedQuantity: Number(quantities[product.id]),
            }));
    }, [products, quantities]);

    const handleQuantityChange = (productId, value) => {
        // Allow only non-negative decimal quantities.
        if (value !== "" && !/^\d*\.?\d*$/.test(value)) {
            return;
        }

        setQuantities((previous) => ({
            ...previous,
            [productId]: value,
        }));
    };

    const handleSubmit = async () => {

        if (!selectedFloorId || !selectedCounterId) {
            Alert.alert(
                "Select Location",
                "Please select a floor and counter before requesting stock."
            );
            return;
        }

        if (selectedItems.length === 0) {
            Alert.alert(
                "No products selected",
                "Enter a quantity for at least one product."
            );
            return;
        }

        try {
            setSubmitting(true);

            const requestId = await createStockRequest({
                items: selectedItems,
                remarks,
                floorId: selectedFloorId,
                counterId: selectedCounterId,
            });

            setQuantities({});
            setRemarks("");

            const updatedRequests = await getMyStockRequests();
            setRequests(updatedRequests);

            Alert.alert(
                "Request submitted",
                `Your stock request was submitted successfully.\nRequest ID: ${requestId}`
            );
        } catch (err) {
            console.error("Stock request error:", err);

            Alert.alert(
                "Request failed",
                err.message || "Unable to submit stock request."
            );
        } finally {
            setSubmitting(false);
        }
    };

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
                    onPress={loadData}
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

                    <View style={styles.dropdownRow}>
                        <View style={styles.dropdownColumn}>
                            <Text style={styles.selectorLabel}>Floor</Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={styles.dropdownButton}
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

                {/* Product List */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        Available Products ({filteredProducts.length})
                    </Text>

                    {!selectedFloorId || !selectedCounterId ? (
                        <Text style={styles.emptyText}>
                            Please select a floor and counter to view products.
                        </Text>
                    ) : products.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No active products available.
                        </Text>
                    ) : (
                        <>
                            {/* Search Bar */}
                            <SearchBar
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search product name or CSN..."
                                style={styles.searchBar}
                            />

                            {filteredProducts.length === 0 ? (
                                <Text style={styles.emptyText}>
                                    No products found matching {searchQuery}.
                                </Text>
                            ) : (
                                filteredProducts.map((product) => (
                                    <View
                                        key={product.id}
                                        style={styles.productCard}
                                    >
                                        <View style={styles.productInfo}>
                                            <Text style={styles.productName}>
                                                {product.productName}
                                            </Text>

                                            <Text style={styles.productMeta}>
                                                CSN: {product.csnNumber}
                                            </Text>

                                            <Text style={styles.productMeta}>
                                                Price: ₹
                                                {Number(product.price || 0).toFixed(2)}
                                            </Text>

                                            <Text style={styles.stockText}>
                                                Counter Stock: {product.counterStock}{" "}
                                                {product.unit}
                                            </Text>
                                        </View>

                                        <View style={styles.quantityContainer}>
                                            <Text style={styles.quantityLabel}>
                                                Request Qty
                                            </Text>

                                            <TextInput
                                                style={styles.quantityInput}
                                                value={quantities[product.id] || ""}
                                                onChangeText={(value) =>
                                                    handleQuantityChange(product.id, value)
                                                }
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                            />
                                        </View>
                                    </View>
                                ))
                            )}
                        </>
                    )}
                </View>

                {/* Remarks */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        Remarks
                    </Text>

                    <TextInput
                        style={styles.remarksInput}
                        value={remarks}
                        onChangeText={setRemarks}
                        placeholder="Enter request reason or additional details"
                        multiline
                        numberOfLines={4}
                        textAlignVertical="top"
                    />
                </View>

                {/* Selected Products */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        Request Summary ({selectedItems.length} products)
                    </Text>

                    {selectedItems.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No products selected yet.
                        </Text>
                    ) : (
                        selectedItems.map((item) => {
                            const product = products.find(
                                (p) => p.id === item.productId
                            );

                            return (
                                <View
                                    key={item.productId}
                                    style={styles.summaryRow}
                                >
                                    <Text style={styles.summaryName}>
                                        {item.productName}
                                    </Text>

                                    <Text style={styles.summaryQuantity}>
                                        {item.requestedQuantity} {product?.unit}
                                    </Text>
                                </View>
                            );
                        })
                    )}
                </View>

                {/* Submit */}
                <TouchableOpacity
                    style={[
                        styles.primaryButton,
                        submitting && styles.disabledButton,
                    ]}
                    onPress={handleSubmit}
                    disabled={
                        submitting ||
                        !selectedFloorId ||
                        !selectedCounterId
                    }
                >
                    {submitting ? (
                        <ActivityIndicator color="#ffffff" />
                    ) : (
                        <Text style={styles.primaryButtonText}>
                            Submit Stock Request
                        </Text>
                    )}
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
                                    {dropdownType === "floor"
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
                            {(dropdownType === "floor"
                                ? assignedLocations
                                : availableCounters
                            ).map((item) => {
                                const itemId =
                                    dropdownType === "floor" ? item.floorId : item.id;
                                const itemName =
                                    dropdownType === "floor"
                                        ? item.floorName
                                        : item.name;
                                const isSelected =
                                    dropdownType === "floor"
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
                                            if (dropdownType === "floor") {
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

    productCard: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "#ffffff",
        padding: 15,
        borderRadius: 10,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#e8ebf0",
        gap: 10,
    },

    productInfo: {
        flex: 1,
    },

    productName: {
        fontSize: 15,
        fontWeight: "700",
        color: "#202938",
        marginBottom: 5,
    },

    productMeta: {
        fontSize: 12,
        color: "#7b8494",
        marginBottom: 4,
    },

    stockText: {
        fontSize: 13,
        color: "#15803d",
        fontWeight: "600",
        marginTop: 5,
    },

    quantityContainer: {
        width: 100,
    },

    quantityLabel: {
        fontSize: 11,
        color: "#64748b",
        marginBottom: 6,
    },

    quantityInput: {
        height: 42,
        borderWidth: 1,
        borderColor: "#dce1e9",
        borderRadius: 7,
        paddingHorizontal: 10,
        fontSize: 15,
        color: "#202938",
        backgroundColor: "#ffffff",
    },

    remarksInput: {
        backgroundColor: "#ffffff",
        borderWidth: 1,
        borderColor: "#dce1e9",
        borderRadius: 8,
        padding: 12,
        minHeight: 95,
        fontSize: 14,
        color: "#202938",
    },

    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 11,
        paddingHorizontal: 12,
        backgroundColor: "#ffffff",
        borderRadius: 7,
        marginBottom: 7,
    },

    summaryName: {
        color: "#394354",
        fontSize: 14,
        flex: 1,
    },

    summaryQuantity: {
        color: "#3156d3",
        fontWeight: "700",
        marginLeft: 10,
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
