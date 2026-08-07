// NEXUS RAJAN TRACKER EMPLOYEE — Navigation
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import SetupScreen from "../screens/SetupScreen";
import LoginScreen from "../screens/LoginScreen";
import HomeScreen from "../screens/HomeScreen";
import CheckInScreen from "../screens/CheckInScreen";
import VisitsScreen from "../screens/VisitsScreen";
import VisitDetailScreen from "../screens/VisitDetailScreen";
import TasksScreen from "../screens/TasksScreen";
import ProfileScreen from "../screens/ProfileScreen";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();
const NAVY = "#0D1F3C";
const ICONS = { Home:"🏠", CheckIn:"📍", Visits:"🏢", Tasks:"☑️", Profile:"👤" };

function MainTabs() {
  const { t } = useTranslation();
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      tabBarIcon: () => <Text style={{ fontSize:19 }}>{ICONS[route.name]}</Text>,
      tabBarActiveTintColor:"#2490EF", tabBarInactiveTintColor:"#8D99A6",
      tabBarStyle:{ paddingBottom:6, height:60 },
      tabBarLabelStyle:{ fontSize:11, fontWeight:"600" },
      headerStyle:{ backgroundColor:NAVY }, headerTintColor:"#fff",
      headerTitleStyle:{ fontWeight:"700" }
    })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title:t("home"), tabBarLabel:t("home") }}/>
      <Tab.Screen name="CheckIn" component={CheckInScreen} options={{ title:t("checkin"), tabBarLabel:t("checkin") }}/>
      <Tab.Screen name="Visits" component={VisitsScreen} options={{ title:t("visits"), tabBarLabel:t("visits") }}/>
      <Tab.Screen name="Tasks" component={TasksScreen} options={{ title:t("tasks"), tabBarLabel:t("tasks") }}/>
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title:t("profile"), tabBarLabel:t("profile") }}/>
    </Tab.Navigator>
  );
}

function VisitsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="VisitsList" component={VisitsScreen} options={{ headerShown:false }}/>
      <Stack.Screen name="VisitDetail" component={VisitDetailScreen} options={{ title:"Visit Details" }}/>
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const [initial, setInitial] = useState(null);
  useEffect(() => {
    AsyncStorage.multiGet(["nt_slug","nt_token"]).then(([[,s],[,t]]) => {
      if (!s) setInitial("Setup");
      else if (!t) setInitial("Login");
      else setInitial("Main");
    });
  }, []);
  if (!initial) return null;
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName={initial} screenOptions={{ headerShown:false }}>
        <Stack.Screen name="Setup" component={SetupScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
