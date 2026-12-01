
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
    getSalesUserProfile,
    getSalesProducts,
    createStockRequest,
    getMyStockRequests,
} from "../services/stockRequestService";
import Header from "../header/header";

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

    const handleFloorSelect = (floorId) => {
        setSelectedFloorId(floorId);
        setSelectedCounterId("");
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
                    <Text style={styles.title}>Request Stock</Text>

                    <Text style={styles.subtitle}>
                        Request products for your assigned counter.
                    </Text>
                </View>

                <View style={styles.profileCard}>
                    <Text style={styles.profileTitle}>
                        Select Your Working Location
                    </Text>

                    <Text style={styles.profileText}>
                        Floor: {selectedLocation?.floorName || "Not selected"}
                    </Text>

                    <Text style={styles.profileText}>
                        Counter:{" "}
                        {availableCounters.find(
                            (counter) => counter.id === selectedCounterId
                        )?.name || "Not selected"}
                    </Text>

                    <View style={styles.locationOptions}>
                        {assignedLocations.map((location) => (
                            <TouchableOpacity
                                key={location.floorId}
                                style={[
                                    styles.locationOption,
                                    selectedFloorId === location.floorId &&
                                    styles.locationOptionActive,
                                ]}
                                onPress={() => handleFloorSelect(location.floorId)}
                            >
                                <Text
                                    style={[
                                        styles.locationOptionText,
                                        selectedFloorId === location.floorId &&
                                        styles.locationOptionTextActive,
                                    ]}
                                >
                                    {location.floorName}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {selectedFloorId ? (
                        <>
                            <Text style={[styles.profileText, { marginTop: 16 }]}>
                                Select an assigned counter:
                            </Text>

                            <View style={styles.locationOptions}>
                                {availableCounters.map((counter) => (
                                    <TouchableOpacity
                                        key={counter.id}
                                        style={[
                                            styles.locationOption,
                                            selectedCounterId === counter.id &&
                                            styles.locationOptionActive,
                                        ]}
                                        onPress={() => handleCounterSelect(counter.id)}
                                    >
                                        <Text
                                            style={[
                                                styles.locationOptionText,
                                                selectedCounterId === counter.id &&
                                                styles.locationOptionTextActive,
                                            ]}
                                        >
                                            {counter.name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </>
                    ) : null}

                    {selectedCounterId ? (
                        <Text style={[styles.profileText, { marginTop: 12 }]}>
                            Selected: {selectedLocation?.floorName} ·{" "}
                            {availableCounters.find(
                                (counter) => counter.id === selectedCounterId
                            )?.name}
                        </Text>
                    ) : null}
                </View>

                {/* Employee Information */}
                {user && (
                    <View style={styles.profileCard}>
                        <Text style={styles.profileTitle}>
                            Employee Information
                        </Text>

                        <Text style={styles.profileText}>
                            Name: {user.name || "Sales Employee"}
                        </Text>

                        <Text style={styles.profileText}>
                            Floor: {selectedLocation?.floorName || "Not selected"}
                        </Text>

                        <Text style={styles.profileText}>
                            Counter:{" "}
                            {availableCounters.find(
                                (counter) => counter.id === selectedCounterId
                            )?.name || "Not selected"}
                        </Text>
                    </View>
                )}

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
                            <View style={styles.searchContainer}>
                                <Text style={styles.searchIcon}>⌕</Text>

                                <TextInput
                                    style={styles.searchInput}
                                    placeholder="Search product name or CSN..."
                                    placeholderTextColor="#94a3b8"
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                />

                                {searchQuery.length > 0 && (
                                    <TouchableOpacity
                                        onPress={() => setSearchQuery("")}
                                        style={styles.clearSearchButton}
                                    >
                                        <Text style={styles.clearSearchText}>✕</Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            {filteredProducts.length === 0 ? (
                                <Text style={styles.emptyText}>
                                    No products found for "{searchQuery}".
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

                    {requests.length === 0 ? (
                        <Text style={styles.emptyText}>
                            You have not submitted any requests.
                        </Text>
                    ) : (
                        requests.map((request) => (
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
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f5f6fa",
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
        marginTop: 6,
        fontSize: 14,
        color: "#7b8494",
    },

    profileCard: {
        backgroundColor: "#ffffff",
        padding: 18,
        borderRadius: 12,
        marginBottom: 22,
        borderWidth: 1,
        borderColor: "#e8ebf0",
    },

    profileTitle: {
        fontSize: 16,
        fontWeight: "700",
        marginBottom: 12,
        color: "#202938",
    },

    profileText: {
        fontSize: 14,
        color: "#475569",
        marginBottom: 7,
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
        backgroundColor: "#3156d3",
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

    locationOptions: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
        marginTop: 10,
    },

    locationOption: {
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#dce1e9",
        backgroundColor: "#ffffff",
    },

    locationOptionActive: {
        backgroundColor: "#3156d3",
        borderColor: "#3156d3",
    },

    locationOptionText: {
        fontSize: 13,
        color: "#475569",
        fontWeight: "600",
    },

    locationOptionTextActive: {
        color: "#ffffff",
    },

    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#ffffff",
        borderWidth: 1,
        borderColor: "#dce1e9",
        borderRadius: 10,
        height: 48,
        paddingHorizontal: 12,
        marginBottom: 15,
    },

    searchIcon: {
        fontSize: 25,
        color: "#64748b",
        marginRight: 10,
    },

    searchInput: {
        flex: 1,
        fontSize: 14,
        color: "#202938",
        paddingVertical: 0,
    },

    clearSearchButton: {
        padding: 6,
    },

    clearSearchText: {
        fontSize: 17,
        color: "#64748b",
        fontWeight: "600",
    },
});
