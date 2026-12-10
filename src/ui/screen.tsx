import { Heading, Text, useTheme } from "neobrutalism-native"
import type { ReactNode } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

type Props = { title?: string; subtitle?: string; right?: ReactNode; children: ReactNode; overlay?: ReactNode }

export function Screen({ title, subtitle, right, children, overlay }: Props) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: title ? insets.top + 16 : 16 }]}>
        {title && (
          <View style={styles.header}>
            <View>
              <Heading size="4xl">{title}</Heading>
              {subtitle ? <Text weight="heading">{subtitle}</Text> : null}
            </View>
            {right}
          </View>
        )}
        {children}
      </ScrollView>
      {overlay}
    </View>
  )
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: object }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 120, gap: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
})
