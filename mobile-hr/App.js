// Tracker — HR app (Expo / React Native): team status, alerts with phone notifications, journeys on the map
import "./src/tasks/alertWatcher"; // background task must be defined at startup
import React, { useEffect, useState, useCallback } from "react";
import { Text, StatusBar, AppState } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n from "./src/core/i18n";
import { C } from "./src/core/theme";
import { getConnection, setSessionExpiredHandler } from "./src/core/session";
import { getUnreadCount } from "./src/core/api";
import { checkAlerts } from "./src/tasks/alertWatcher";
import SetupGuardScreen from "./src/screens/SetupGuardScreen";
import SetupScreen from "./src/screens/SetupScreen";
import LoginScreen from "./src/screens/LoginScreen";
import HomeScreen from "./src/screens/HomeScreen";
import TeamScreen from "./src/screens/TeamScreen";
import EmployeeScreen from "./src/screens/EmployeeScreen";
import AlertsScreen from "./src/screens/AlertsScreen";
import JourneyScreen from "./src/screens/JourneyScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ICON = { Home: "🏠", Team: "👥", Journey: "🗺️", Alerts: "🔔", Profile: "👤" };
const header = { headerStyle: { backgroundColor: "#fff" }, headerTintColor: C.ink, headerTitleStyle: { fontWeight: "700" } };

function Tabs() {
  const { t } = useTranslation();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const refresh = () => getUnreadCount().then(r => setUnread(r.data.count)).catch(() => {});
    refresh();
    const i = setInterval(() => { refresh(); checkAlerts().catch(() => {}); }, 60000);
    const sub = AppState.addEventListener("change", s => s === "active" && refresh());
    return () => { clearInterval(i); sub.remove(); };
  }, []);
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      ...header,
      tabBarIcon: ({ focused }) => <Text style={{ fontSize: 19, opacity: focused ? 1 : 0.55 }}>{ICON[route.name]}</Text>,
      tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: "#8D99A6",
      tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 4 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
    })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t("Home"), headerShown: false }} />
      <Tab.Screen name="Team" component={TeamScreen} options={{ title: t("Team") }} />
      <Tab.Screen name="Journey" component={JourneyScreen} options={{ title: t("Journey") }} />
      <Tab.Screen name="Alerts" component={AlertsScreen} options={{ title: t("Alerts"), tabBarBadge: unread || undefined }} listeners={{ focus: () => setTimeout(() => getUnreadCount().then(r => setUnread(r.data.count)).catch(() => {}), 1500) }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t("Profile") }} />
    </Tab.Navigator>
  );
}

function Root({ start }) {
  const { t } = useTranslation();
  return (
    <Stack.Navigator initialRouteName={start} screenOptions={{ ...header, headerShown: false }}>
      <Stack.Screen name="Setup" component={SetupScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Main" component={Tabs} />
      <Stack.Screen name="Employee" component={EmployeeScreen} options={{ headerShown: true, title: t("Employee") }} />
    </Stack.Navigator>
  );
}

const navRef = React.createRef();

export default function App() {
  const [state, setState] = useState(null);

  const decide = useCallback(async () => {
    const lang = await AsyncStorage.getItem("nt_lang");
    if (lang) await i18n.changeLanguage(lang);
    if ((await AsyncStorage.getItem("nt_setup_authorized")) !== "true") return setState("guard");
    const { site, slug, token } = await getConnection();
    setState(!site || !slug ? "Setup" : !token ? "Login" : "Main");
  }, []);

  useEffect(() => {
    decide();
    i18n.on("languageChanged", l => AsyncStorage.setItem("nt_lang", l));
    setSessionExpiredHandler(() => navRef.current?.reset({ index: 0, routes: [{ name: "Login" }] }));
    // Tapping an alert notification opens the Alerts tab
    const sub = Notifications.addNotificationResponseReceivedListener(() =>
      navRef.current?.navigate("Main", { screen: "Alerts" }));
    return () => sub.remove();
  }, []);

  if (!state) return null;
  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        {state === "guard" ? <SetupGuardScreen onAuthorized={decide} /> : (
          <NavigationContainer ref={navRef} theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.canvas, primary: C.brand } }}>
            <Root start={state} />
          </NavigationContainer>
        )}
      </I18nextProvider>
    </SafeAreaProvider>
  );
}
