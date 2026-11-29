import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { checkForOTAUpdate } from "../src/services/otaUpdateService";
import { useEffect } from "react";

export default function RootLayout() {
  
  useEffect(() => {
    checkForOTAUpdate();
  }, []);

  return (
    <>
      <StatusBar style="dark" hidden={false} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}