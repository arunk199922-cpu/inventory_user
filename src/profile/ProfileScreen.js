import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { colors } from "../colour/colours";
import Header from "../header/header";
import LogoutButton from "../components/LogoutButton";
import { getSalesUserProfile } from "../services/productStockService";
import { auth } from "../../config/firebase";

const PROFILE_LINKS = [
  {
    title: "Stock overview",
    subtitle: "View totals for an assigned counter",
    icon: "grid-outline",
    route: "/dash-board",
  },
  {
    title: "Help & Support",
    subtitle: "Get help using the sales portal",
    icon: "help-circle-outline",
    route: "/help",
  },
];

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isActive = true;

    getSalesUserProfile()
      .then((data) => {
        if (isActive) setProfile(data);
      })
      .catch((loadError) => {
        console.error("Profile loading error:", loadError);
        if (isActive) {
          setError(loadError.message || "Unable to load your profile.");
        }
      })
      .finally(() => {
        if (isActive) setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setError("");

    getSalesUserProfile()
      .then(setProfile)
      .catch((loadError) => {
        console.error("Profile loading error:", loadError);
        setError(loadError.message || "Unable to load your profile.");
      })
      .finally(() => setLoading(false));
  };

  const assignedLocations = profile?.assignedLocations || [];
  const counterCount = assignedLocations.reduce(
    (total, location) => total + (location.counters?.length || 0),
    0
  );
  const name =
    profile?.name || auth.currentUser?.displayName || "Sales user";
  const email = profile?.email || auth.currentUser?.email || "No email available";
  const initial = name.trim().charAt(0).toUpperCase() || "U";

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Profile" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.identityCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>More</Text>
        <View style={styles.linkList}>
          {PROFILE_LINKS.map((item, index) => (
            <TouchableOpacity
              key={item.route}
              accessibilityRole="button"
              activeOpacity={0.75}
              style={[
                styles.linkRow,
                index === PROFILE_LINKS.length - 1 && styles.lastLinkRow,
              ]}
              onPress={() => router.push(item.route)}
            >
              <View style={styles.linkIcon}>
                <Ionicons name={item.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.linkText}>
                <Text style={styles.linkTitle}>{item.title}</Text>
                <Text style={styles.linkSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.muted}
              />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.logoutCard}>
          <Text style={styles.cardTitle}>Sign out</Text>
          <Text style={styles.logoutDescription}>
            Your session stays active when you close the app. Sign out here
            when you want to end it.
          </Text>
          <LogoutButton style={styles.logoutButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 18,
    paddingBottom: 32,
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
  },
  avatarText: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: "700",
  },
  identityText: {
    flex: 1,
  },
  name: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  email: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 13,
  },
  assignmentCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  assignmentSummary: {
    marginTop: 5,
    color: colors.muted,
    fontSize: 13,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 13,
  },
  locationText: {
    flex: 1,
    marginLeft: 9,
  },
  floorName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
  },
  counterNames: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 18,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
  },
  errorCard: {
    marginTop: 14,
    padding: 16,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.dangerSoft,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
  retryButton: {
    alignSelf: "flex-start",
    marginTop: 10,
  },
  retryText: {
    color: colors.primary,
    fontWeight: "700",
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 10,
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  linkList: {
    overflow: "hidden",
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkRow: {
    minHeight: 69,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lastLinkRow: {
    borderBottomWidth: 0,
  },
  linkIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  linkText: {
    flex: 1,
  },
  linkTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  linkSubtitle: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 12,
  },
  logoutCard: {
    marginTop: 20,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutDescription: {
    marginTop: 5,
    marginBottom: 13,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  logoutButton: {
    alignSelf: "flex-start",
  },
});
