import React, { useEffect, useMemo, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
    createStockRequest,
    getSalesProducts,
} from "../services/stockRequestService";
import Header from "../header/header";
import SearchBar from "../components/SearchBar";

const getParamValue = (value) => {
    if (Array.isArray(value)) {
        return value[0] || "";
    }

    return typeof value === "string" ? value : "";
};

export default function AvailableProducts() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const floorId = getParamValue(params.floorId);
    const counterId = getParamValue(params.counterId);
    const floorName = getParamValue(params.floorName) || "Floor";
    const counterName = getParamValue(params.counterName) || "Counter";

    const [products, setProducts] = useState([]);
    const [quantities, setQuantities] = useState({});
    const [remarks, setRemarks] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const insets = useSafeAreaInsets();
    const locationError =
        !floorId || !counterId
            ? "Select an assigned floor and counter to view products."
            : "";

    useEffect(() => {
        if (locationError) return undefined;

        let isActive = true;

        getSalesProducts(floorId, counterId)
            .then((productData) => {
                if (isActive) {
                    setProducts(productData);
                    setError("");
                }
            })
            .catch((loadError) => {
                console.error("Available products error:", loadError);
                if (isActive) {
                    setProducts([]);
                    setError(
                        loadError.message || "Unable to load available products."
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
    }, [floorId, counterId, locationError, reloadKey]);

    const filteredProducts = useMemo(() => {
        const search = searchQuery.trim().toLowerCase();
        if (!search) return products;

        return products.filter((product) =>
            [product.productName, product.csnNumber, product.productId]
                .some((value) => String(value || "").toLowerCase().includes(search))
        );
    }, [products, searchQuery]);

    const selectedItems = useMemo(
        () =>
            products
                .filter((product) => Number(quantities[product.id] || 0) > 0)
                .map((product) => ({
                    productId: product.id,
                    productName: product.productName,
                    requestedQuantity: Number(quantities[product.id]),
                })),
        [products, quantities]
    );

    const handleQuantityChange = (productId, value) => {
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
                floorId,
                counterId,
            });

            setQuantities({});
            setRemarks("");
            Alert.alert(
                "Request submitted",
                `Your stock request was submitted successfully.\nRequest ID: ${requestId}`,
                [{ text: "Done", onPress: () => router.back() }]
            );
        } catch (submitError) {
            console.error("Stock request error:", submitError);
            Alert.alert(
                "Request failed",
                submitError.message || "Unable to submit stock request."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const renderProduct = ({ item }) => (
        <View style={styles.productCard}>
            <View style={styles.productInfo}>
                <Text style={styles.productName}>{item.productName}</Text>
                <Text style={styles.productMeta}>CSN: {item.csnNumber}</Text>
                <Text style={styles.productMeta}>
                    Price: ₹{Number(item.price || 0).toFixed(2)}
                </Text>
                <Text style={styles.stockText}>
                    Counter Stock: {item.counterStock} {item.unit}
                </Text>
            </View>

            <View style={styles.quantityContainer}>
                <Text style={styles.quantityLabel}>Request Qty</Text>
                <TextInput
                    style={styles.quantityInput}
                    value={quantities[item.id] || ""}
                    onChangeText={(value) => handleQuantityChange(item.id, value)}
                    placeholder="0"
                    keyboardType="decimal-pad"
                />
            </View>
        </View>
    );

    const listHeader = (
        <View>
            <View style={styles.locationCard}>
                <Text style={styles.locationTitle}>Request location</Text>
                <Text style={styles.locationText}>
                    {floorName} · {counterName}
                </Text>
            </View>

            <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search product name or CSN..."
                style={styles.searchBar}
            />

            <Text style={styles.sectionTitle}>
                Available Products ({filteredProducts.length})
            </Text>
        </View>
    );

    const listFooter = (
        <View style={styles.footer}>
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Remarks</Text>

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
        </View>
    );

    const loadError = locationError || error;

    return (
        <SafeAreaView
            style={styles.container}
            edges={["top"]}
        >
            <Header title="Available Products" showBack />
            {loadError ? (
                <View style={styles.center}>
                    <Text style={styles.errorText}>{loadError}</Text>
                    {!locationError && (
                        <TouchableOpacity
                            style={styles.primaryButton}
                            onPress={() => {
                                setError("");
                                setLoading(true);
                                setReloadKey((key) => key + 1);
                            }}
                        >
                            <Text style={styles.primaryButtonText}>Retry</Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color="#3156d3" />
                    <Text style={styles.loadingText}>Loading products...</Text>
                </View>
            ) : (
                <FlatList
                    data={filteredProducts}
                    extraData={quantities}
                    keyExtractor={(item) => item.id}
                    renderItem={renderProduct}
                    ListHeaderComponent={listHeader}
                    ListFooterComponent={listFooter}
                    ListEmptyComponent={
                        <Text style={styles.emptyText}>
                            {products.length > 0
                                ? "No products match your search."
                                : "No active products available."}
                        </Text>
                    }
                    contentContainerStyle={[
                        styles.listContent,
                        {
                            paddingBottom: 150 + insets.bottom,
                        },
                    ]}
                    keyboardShouldPersistTaps="handled"
                    initialNumToRender={12}
                    maxToRenderPerBatch={10}
                    windowSize={7}
                />
            )}
            {!loadError && !loading && (
                <View
                    style={[
                        styles.stickySubmitBar,
                        {
                            bottom: insets.bottom,
                        },
                    ]}
                >
                    <View style={styles.selectionInfo}>
                        <Text style={styles.selectionCount}>
                            {selectedItems.length} products selected
                        </Text>

                        <Text style={styles.selectionQuantity}>
                            Ready to submit your request
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.stickySubmitButton,
                            (submitting || selectedItems.length === 0) &&
                            styles.disabledButton,
                        ]}
                        onPress={handleSubmit}
                        disabled={submitting || selectedItems.length === 0}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#ffffff" />
                        ) : (
                            <Text style={styles.primaryButtonText}>
                                Submit Request
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F4F7FB",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    loadingText: {
        marginTop: 12,
        color: "#64748b",
    },
    errorText: {
        color: "#b91c1c",
        textAlign: "center",
        marginBottom: 15,
    },
    listContent: {
        padding: 18,
        paddingBottom: 150,
    },
    locationCard: {
        backgroundColor: "#ffffff",
        padding: 14,
        borderRadius: 10,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "#e8ebf0",
    },
    locationTitle: {
        color: "#64748b",
        fontSize: 12,
        fontWeight: "600",
    },
    locationText: {
        color: "#202938",
        fontSize: 15,
        fontWeight: "700",
        marginTop: 5,
    },
    searchBar: {
        marginBottom: 15,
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
    emptyText: {
        color: "#94a3b8",
        fontSize: 14,
        padding: 12,
    },
    footer: {
        paddingTop: 20,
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
    stickySubmitBar: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#ffffff",
        borderTopWidth: 1,
        borderTopColor: "#e5eaf2",
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
        elevation: 12,
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
    },

    selectionInfo: {
        flex: 1,
    },

    selectionCount: {
        color: "#202938",
        fontSize: 14,
        fontWeight: "700",
    },

    selectionQuantity: {
        color: "#64748b",
        fontSize: 12,
        marginTop: 3,
    },

    stickySubmitButton: {
        minWidth: 150,
        backgroundColor: "#3157D5",
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    stickySubmitBar: {
        position: "absolute",
        left: 0,
        right: 0,

        // Bottom position is dynamically set using safe-area insets.

        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",

        backgroundColor: "#ffffff",

        borderTopWidth: 1,
        borderTopColor: "#e5eaf2",

        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,

        elevation: 12,

        shadowColor: "#000000",
        shadowOffset: {
            width: 0,
            height: -3,
        },
        shadowOpacity: 0.08,
        shadowRadius: 8,
    },
});
