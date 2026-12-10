import { router, useLocalSearchParams } from "expo-router"
import { Badge, Button, Input, NativeSelect, NativeSelectOption, Surface, Text, useTheme } from "neobrutalism-native"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import DraggableFlatList, { ScaleDecorator } from "react-native-draggable-flatlist"
import { stepLabel } from "@/domain/chain"
import type { Chain, Step } from "@/domain/types"
import { uid, useStore } from "@/state/store"
import { Field, Icon } from "@/ui/bits"
import { Confirm } from "@/ui/confirm"
import { Row } from "@/ui/screen"
import { ink, paper } from "@/ui/theme"

export default function EditChain() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const { chains, habits, saveChain, deleteChain } = useStore()
  const [note, setNote] = useState("")
  // Leaving a new chain without a name or steps discards it.
  useEffect(
    () => () => {
      const c = useStore.getState().chains.find((x) => x.id === id)
      if (c && !c.name.trim() && !c.steps.length) useStore.getState().deleteChain(id)
    },
    [id],
  )
  const chain = chains.find((c) => c.id === id)
  if (!chain) return null

  const update = (patch: Partial<Chain>) => saveChain({ ...chain, ...patch })
  const addStep = (step: Step) => update({ steps: [...chain.steps, step] })
  const inChain = new Set(chain.steps.map((s) => (s.type === "habit" ? s.habitId : "")))
  const available = habits.filter((h) => !h.archived && !inChain.has(h.id))

  const header = (
    <View style={styles.block}>
      <Field label="Name">
        <Input value={chain.name} onChangeText={(name) => update({ name })} placeholder="Morning" />
      </Field>
      <Text size="xs" style={{ opacity: 0.6 }}>
        Do each habit right after the step above it. Hold and drag to reorder.
      </Text>
    </View>
  )

  const footer = (
    <View style={styles.block}>
      <Field label="Add habit">
        <NativeSelect
          value=""
          placeholder={available.length ? "Choose a habit" : "All habits added"}
          disabled={!available.length}
          onValueChange={(habitId) => habitId && addStep({ id: uid(), type: "habit", habitId })}
        >
          {available.map((h) => (
            <NativeSelectOption key={h.id} value={h.id}>
              {h.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Add step" hint="Something you already do. Not tracked.">
        <Row>
          <Input style={{ flex: 1 }} value={note} onChangeText={setNote} placeholder="Make coffee" />
          <Button
            disabled={!note.trim()}
            onPress={() => {
              addStep({ id: uid(), type: "note", text: note.trim() })
              setNote("")
            }}
          >
            Add
          </Button>
        </Row>
      </Field>
      <Confirm
        title={`Delete ${chain.name || "this chain"}? Its habits stay.`}
        onConfirm={() => {
          router.back()
          deleteChain(chain.id)
        }}
      >
        <Button variant="neutral" style={{ marginTop: 24 }}>
          Delete chain
        </Button>
      </Confirm>
    </View>
  )

  return (
    <DraggableFlatList
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 80, gap: 10 }}
      data={chain.steps}
      keyExtractor={(s) => s.id}
      onDragEnd={({ data }) => update({ steps: data })}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      renderItem={({ item, drag, isActive }) => (
        <ScaleDecorator>
          <Pressable onLongPress={drag} delayLongPress={150} disabled={isActive}>
            <Surface shadow={!isActive} style={[styles.step, item.type === "note" && styles.note]}>
              <Icon name="menu" />
              <Text weight="heading" style={{ flex: 1 }}>
                {stepLabel(item, habits)}
              </Text>
              {item.type === "habit" && <Badge>Habit</Badge>}
              <Button
                size="icon-xs"
                variant="neutral"
                accessibilityLabel="Remove step"
                onPress={() => update({ steps: chain.steps.filter((s) => s.id !== item.id) })}
              >
                <Icon name="x" size={14} />
              </Button>
            </Surface>
          </Pressable>
        </ScaleDecorator>
      )}
    />
  )
}

const styles = StyleSheet.create({
  block: { gap: 14, marginVertical: 8 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 2,
    borderColor: ink,
    borderRadius: 6,
    backgroundColor: paper,
    marginBottom: 10,
  },
  note: { borderStyle: "dashed" },
})
