// NEXUS RAJAN TRACKER HR — Navigation
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import SetupScreen from "../screens/SetupScreen";
import LoginScreen from "../screens/LoginScreen";
import HomeScreen from "../screens/HomeScreen";
import NotifSettingsScreen from "../screens/NotifSettingsScreen";
import JourneyScreen from "../screens/JourneyScreen";
import TeamScreen from "../screens/TeamScreen";
import ProfileScreen from "../screens/ProfileScreen";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();
const NAVY = "#0D1F3C";
const icons = { Home:"🏠", Notifications:"🔔", Journey:"🗺️", Team:"👥", Profile:"👤" };

function MainTabs() {
  const { t } = useTranslation();
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      tabBarIcon: () => <Text style={{ fontSize: 19 }}>{icons[route.name]}</Text>,
      tabBarActiveTintColor: "#2490EF", tabBarInactiveTintColor: "#8D99A6",
      tabBarStyle: { paddingBottom: 6, height: 60 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      headerStyle: { backgroundColor: NAVY },
      headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700" },
    })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t("home"), tabBarLabel: t("home") }} />
      <Tab.Screen name="Notifications" component={NotifSettingsScreen} options={{ title: t("notifications"), tabBarLabel: t("notifications") }} />
      <Tab.Screen name="Journey" component={JourneyScreen} options={{ title: t("journey"), tabBarLabel: t("journey") }} />
      <Tab.Screen name="Team" component={TeamScreen} options={{ title: t("team"), tabBarLabel: t("team") }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t("profile"), tabBarLabel: t("profile") }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState(null);
  useEffect(() => {
    Promise.all([AsyncStorage.getItem("nt_slug"), AsyncStorage.getItem("nt_token")])
      .then(([slug, token]) => {
        if (!slug) setInitialRoute("Setup");
        else if (!token) setInitialRoute("Login");
        else setInitialRoute("Main");
      });
  }, []);
  if (!initialRoute) return null;
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Setup" component={SetupScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
