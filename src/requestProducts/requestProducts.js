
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

    const loadData = async () => {
        try {
            setLoading(true);
            setError("");

            let userData;
            let productData;
            let requestData;

            try {
                userData = await getSalesUserProfile();
                console.log("USER PROFILE SUCCESS:", userData);
            } catch (error) {
                console.error("USER PROFILE FAILED:", error);
                throw error;
            }

            try {
                productData = await getSalesProducts();
                console.log("PRODUCTS SUCCESS:", productData);
            } catch (error) {
                console.error("PRODUCTS FAILED:", error);
                throw error;
            }

            try {
                requestData = await getMyStockRequests();
                console.log("REQUESTS SUCCESS:", requestData);
            } catch (error) {
                console.error("REQUESTS FAILED:", error);
                throw error;
            }

            setUser(userData);
            setProducts(productData);
            setRequests(requestData);

        } catch (error) {
            console.error("SALES PORTAL ERROR:", error);
            setError(error.message || "Failed to load sales portal.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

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
            });

            setQuantities({});
            setRemarks("");

            await loadData();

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
                            Floor: {user.floorName || "-"}
                        </Text>

                        <Text style={styles.profileText}>
                            Counter: {user.counterName || "-"}
                        </Text>
                    </View>
                )}

                {/* Product List */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>
                        Available Products
                    </Text>

                    {products.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No active products available.
                        </Text>
                    ) : (
                        products.map((product) => (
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
                                        Price: ₹{Number(product.price || 0).toFixed(2)}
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
                    disabled={submitting}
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
});
