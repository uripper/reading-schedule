import { Feather } from "@expo/vector-icons"
import { Button, Heading, Label, Surface, Text, ToggleGroup, ToggleGroupItem, useTheme } from "neobrutalism-native"
import type { ComponentProps, ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { ink } from "./theme"

export type IconName = ComponentProps<typeof Feather>["name"]

export const Icon = ({ name, size = 18, color = ink }: { name: IconName; size?: number; color?: string }) => (
  <Feather name={name} size={size} color={color} />
)

/** Round action button pinned bottom-right. */
export function Fab({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <View style={styles.fab}>
      <Button size="icon-lg" onPress={onPress} accessibilityLabel={label} style={{ width: 60, height: 60 }}>
        <Icon name="plus" size={28} />
      </Button>
    </View>
  )
}

export function StatTile({ label, value, color }: { label: string; value: string | number; color?: string }) {
  const theme = useTheme()
  return (
    <Surface shadow style={[styles.tile, { backgroundColor: color ?? theme.colors.secondaryBackground }]}>
      <Heading size="3xl">{String(value)}</Heading>
      <Text size="xs">{label}</Text>
    </Surface>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      {children}
      {hint && <Text size="xs" style={{ opacity: 0.6 }}>{hint}</Text>}
    </View>
  )
}

/** Single-choice ToggleGroup. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => v[0] && onChange(v[0] as T)}
      variant="outline"
      spacing={2}
      style={{ flexWrap: "wrap" }}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.sectionHead}>
        {title ? <Heading size="xl">{title}</Heading> : null}
        {right}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  fab: { position: "absolute", right: 20, bottom: 24 },
  tile: { flex: 1, padding: 12, gap: 2, borderWidth: 2, borderColor: ink, borderRadius: 6 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
})
