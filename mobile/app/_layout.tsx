import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NearerProvider } from "../src/state/NearerProvider";

export default function Layout() {
  return <SafeAreaProvider><NearerProvider><Stack screenOptions={{ headerShown: false }} /></NearerProvider></SafeAreaProvider>;
}
