import { Tabs } from "expo-router/js-tabs"
import { supabase } from "@/services/supabase"
import { Icon, type IconName } from "@/ui/bits"
import { ink, theme } from "@/ui/theme"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: ink,
        backgroundColor: focused ? theme.colors.main : theme.colors.secondaryBackground,
      }}
    >
      <Icon name={icon} size={20} />
    </View>
  ),
})

export default function TabsLayout() {
  // Android draws its nav bar over the app (edge-to-edge), so pad the tab bar by the inset.
  const { bottom } = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: ink,
        tabBarInactiveTintColor: ink,
        // Wide web screens default to the label beside the icon, which overlaps the boxed icon.
        tabBarLabelPosition: "below-icon",
        tabBarLabelStyle: { fontFamily: "DMSans_700Bold", fontSize: 11 },
        tabBarStyle: {
          backgroundColor: theme.colors.secondaryBackground,
          borderTopWidth: 2,
          borderTopColor: ink,
          height: 72 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 8,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab("Today", "check-square")} />
      <Tabs.Screen name="chains" options={tab("Chains", "link")} />
      <Tabs.Screen name="stats" options={tab("Stats", "bar-chart-2")} />
      <Tabs.Screen name="plan" options={tab("Plan", "target")} />
      <Tabs.Screen name="account" options={{ ...tab("Account", "user"), href: supabase ? undefined : null }} />
    </Tabs>
  )
}
