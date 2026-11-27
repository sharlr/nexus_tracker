// Tracker — Employee app (Expo / React Native)
// Flow: setup password → server + company → sign in (password or fingerprint) → tabs
import "./src/tasks/gpsTask"; // background task must be defined at startup, before anything renders
import React, { useEffect, useState, useCallback } from "react";
import { Text, StatusBar } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n from "./src/core/i18n";
import { C } from "./src/core/theme";
import { getConnection, setSessionExpiredHandler } from "./src/core/session";
import SetupGuardScreen from "./src/screens/SetupGuardScreen";
import SetupScreen from "./src/screens/SetupScreen";
import LoginScreen from "./src/screens/LoginScreen";
import HomeScreen from "./src/screens/HomeScreen";
import CheckInScreen from "./src/screens/CheckInScreen";
import VisitsScreen from "./src/screens/VisitsScreen";
import VisitDetailScreen from "./src/screens/VisitDetailScreen";
import TasksScreen from "./src/screens/TasksScreen";
import TaskDetailScreen from "./src/screens/TaskDetailScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const ICON = { Home: "🏠", CheckIn: "📍", Visits: "🏢", Tasks: "☑️", Profile: "👤" };
const header = { headerStyle: { backgroundColor: "#fff" }, headerTintColor: C.ink, headerTitleStyle: { fontWeight: "700" }, headerShadowVisible: true };

function Tabs() {
  const { t } = useTranslation();
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      ...header,
      tabBarIcon: ({ focused }) => <Text style={{ fontSize: 19, opacity: focused ? 1 : 0.55 }}>{ICON[route.name]}</Text>,
      tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: "#8D99A6",
      tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 4 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
    })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t("Home"), headerShown: false }} />
      <Tab.Screen name="CheckIn" component={CheckInScreen} options={{ title: t("Check In") }} />
      <Tab.Screen name="Visits" component={VisitsScreen} options={{ title: t("Visits") }} />
      <Tab.Screen name="Tasks" component={TasksScreen} options={{ title: t("Tasks") }} />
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
      <Stack.Screen name="VisitDetail" component={VisitDetailScreen} options={{ headerShown: true, title: t("Visit") }} />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ headerShown: true, title: t("Task") }} />
    </Stack.Navigator>
  );
}

const navRef = React.createRef();

export default function App() {
  const [state, setState] = useState(null); // null = loading, "guard" | route name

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
    // Expired/revoked token anywhere in the app → back to the sign-in screen
    setSessionExpiredHandler(() => navRef.current?.reset({ index: 0, routes: [{ name: "Login" }] }));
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
