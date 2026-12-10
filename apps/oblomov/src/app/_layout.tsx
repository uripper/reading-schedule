import { DMSans_500Medium, DMSans_700Bold, useFonts } from "@expo-google-fonts/dm-sans"
import { Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { StatusBar } from "expo-status-bar"
import { NeoProvider, Toaster } from "neobrutalism-native"
import { useEffect } from "react"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context"
import { Confetti } from "@/ui/celebrate"
import { theme } from "@/ui/theme"
import { useReminderSync } from "@/ui/use-reminder-sync"
import { useTimerAwake } from "@/ui/use-timer-awake"
import { useSync } from "@/ui/use-sync"

SplashScreen.preventAutoHideAsync()

function App() {
  useReminderSync()
  useTimerAwake()
  useSync()
  const insets = useSafeAreaInsets()
  return (
    <NeoProvider theme={theme} insets={insets}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: "DMSans_700Bold" },
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="habit/edit" options={{ title: "Habit", presentation: "modal" }} />
        <Stack.Screen name="habit/[id]" options={{ title: "" }} />
        <Stack.Screen name="chain/[id]" options={{ title: "Chain" }} />
        <Stack.Screen name="auth" options={{ headerShown: false }} />
      </Stack>
      <Confetti />
      <Toaster position="top-center" />
    </NeoProvider>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts({ DMSans_500Medium, DMSans_700Bold })
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync()
  }, [loaded])
  if (!loaded) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <App />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
