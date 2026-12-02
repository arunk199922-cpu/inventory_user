import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { auth } from "../../config/firebase";

export default function LogoutButton({ light = false, compact = false, style }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);

    try {
      await signOut(auth);
      router.replace("/login");
    } catch (error) {
      Alert.alert(
        "Logout failed",
        error.message || "Unable to log out. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const color = light ? "#fff" : "#222";

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Log out"
      style={[
        styles.button,
        compact && styles.compactButton,
        light && styles.lightButton,
        style,
      ]}
      onPress={handleLogout}
      disabled={loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          <Ionicons name="log-out-outline" size={20} color={color} />
          {!compact && <Text style={[styles.label, { color }]}>Log out</Text>}
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: "#F4F7FB",
    borderWidth: 1,
    borderColor: "#E8EDF5",
  },
  lightButton: {
    backgroundColor: "#FFFFFF20",
    borderColor: "#FFFFFF35",
  },
  compactButton: {
    width: 38,
    height: 38,
    justifyContent: "center",
    paddingHorizontal: 0,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 4,
  },
});
