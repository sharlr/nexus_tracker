// NEXUS RAJAN TRACKER PRO — Employee App entry point
// Features: setup password guard, boot restart, offline GPS queue purge
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { I18nextProvider } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "./src/i18n/index";
import AppNavigator from "./src/navigation/AppNavigator";
import SetupGuardScreen from "./src/screens/SetupGuardScreen";
import { purgeOldOfflineData } from "./src/services/offlineQueue";

// Register background tasks at module level (required by expo-task-manager)
import "./src/tasks/gpsTask";

export default function App() {
  const [setupDone, setSetupDone] = useState(null);

  useEffect(() => {
    (async () => {
      const lang = await AsyncStorage.getItem("nt_lang");
      if (lang) i18n.changeLanguage(lang);

      const authorized = await AsyncStorage.getItem("nt_setup_authorized");
      setSetupDone(authorized === "true");

      // Clean offline pings older than 3 days
      await purgeOldOfflineData();
    })();
  }, []);

  if (setupDone === null) return null;

  if (!setupDone) {
    return (
      <SetupGuardScreen onAuthorized={() => setSetupDone(true)} />
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nextProvider i18n={i18n}>
          <AppNavigator />
        </I18nextProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
