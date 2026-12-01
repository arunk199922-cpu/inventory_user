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

export default function LogoutButton({ light = false, style }) {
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
      style={[styles.button, style]}
      onPress={handleLogout}
      disabled={loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          <Ionicons name="log-out-outline" size={20} color={color} />
          <Text style={[styles.label, { color }]}>Log out</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 4,
  },
});
