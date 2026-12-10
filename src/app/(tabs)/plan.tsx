import { router } from "expo-router"
import { Button, Card, CardContent, Heading, Input, NativeSelect, NativeSelectOption, Text } from "neobrutalism-native"
import { useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { quadrant } from "@/domain/focus"
import { planOf } from "@/domain/plans"
import type { Aspiration, Behavior } from "@/domain/types"
import { uid, useStore } from "@/state/store"
import { Icon, Segmented } from "@/ui/bits"
import { Confirm } from "@/ui/confirm"
import { Row, Screen } from "@/ui/screen"
import { ink, paper, theme } from "@/ui/theme"

const QUADRANTS = ["Big impact · easy", "Big impact · hard", "Small impact · easy", "Small impact · hard"]

function AddInput({ placeholder, onAdd }: { placeholder: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("")
  const submit = () => {
    if (!text.trim()) return
    onAdd(text.trim())
    setText("")
  }
  return (
    <Row>
      <Input style={{ flex: 1 }} value={text} onChangeText={setText} placeholder={placeholder} onSubmitEditing={submit} />
      <Button size="icon" onPress={submit} accessibilityLabel="Add" disabled={!text.trim()}>
        <Icon name="plus" />
      </Button>
    </Row>
  )
}

function FocusMap({ aspiration }: { aspiration: Aspiration }) {
  const { saveAspiration, deleteAspiration, habits, aspirations, setPlan } = useStore()
  const unfiled = habits.filter((h) => !h.archived && !planOf(h.id, aspirations))
  const habitOf = (b: Behavior) => habits.find((h) => h.id === b.habitId)
  const [selected, setSelected] = useState<string | null>(null)
  const sel = aspiration.behaviors.find((b) => b.id === selected)
  const setBehaviors = (behaviors: Behavior[]) => saveAspiration({ ...aspiration, behaviors })
  const patch = (p: Partial<Behavior>) =>
    setBehaviors(aspiration.behaviors.map((b) => (b.id === selected ? { ...b, ...p } : b)))
  const unrated = aspiration.behaviors.filter((b) => quadrant(b) < 0)
  const removeSelected = () => {
    setBehaviors(aspiration.behaviors.filter((b) => b.id !== selected))
    setSelected(null)
  }
  const chip = (b: Behavior) => (
    <Pressable
      key={b.id}
      onPress={() => setSelected(b.id === selected ? null : b.id)}
      style={[styles.chip, b.id === selected && styles.chipOn]}
    >
      <Text size="xs" color={b.id === selected ? paper : ink}>
        {habitOf(b) ? "✓ " : ""}
        {b.text}
      </Text>
    </Pressable>
  )

  return (
    <Card>
      <CardContent style={{ gap: 12 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Heading size="xl" style={{ flex: 1 }}>
            {aspiration.text}
          </Heading>
          <Confirm
            title={
              aspiration.behaviors.some(habitOf)
                ? `Delete ${aspiration.text}? Its habits stay, under No plan.`
                : aspiration.behaviors.length
                  ? `Delete ${aspiration.text} and its behaviors?`
                  : `Delete ${aspiration.text}?`
            }
            onConfirm={() => deleteAspiration(aspiration.id)}
          >
            <Button size="icon-xs" variant="neutral" accessibilityLabel="Delete goal">
              <Icon name="trash-2" size={14} />
            </Button>
          </Confirm>
        </Row>

        <AddInput
          placeholder="A behavior that could help"
          onAdd={(text) => setBehaviors([...aspiration.behaviors, { id: uid(), text, impact: null, ease: null }])}
        />

        {unfiled.length > 0 && (
          <NativeSelect
            value=""
            placeholder="Add a habit you already have"
            accessibilityLabel={`Add a habit to ${aspiration.text}`}
            onValueChange={(id) => id && setPlan(id, aspiration.id)}
          >
            {unfiled.map((h) => (
              <NativeSelectOption key={h.id} value={h.id}>
                {h.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}

        {unrated.length > 0 && (
          <View style={[styles.cell, styles.unrated]}>
            <Text size="xs" weight="heading">
              Not rated
            </Text>
            <View style={styles.chips}>{unrated.map(chip)}</View>
          </View>
        )}

        {aspiration.behaviors.length > unrated.length && (
          <View style={styles.grid}>
            {QUADRANTS.map((label, q) => (
              <View key={label} style={[styles.cell, q === 0 && { backgroundColor: theme.colors.main }]}>
                <Text size="xs" weight="heading">
                  {label}
                </Text>
                {aspiration.behaviors.filter((b) => quadrant(b) === q).map(chip)}
              </View>
            ))}
          </View>
        )}

        {sel && (
          <View style={{ gap: 8 }}>
            <Segmented
              value={sel.impact ?? ("" as "high")}
              onChange={(impact) => patch({ impact })}
              options={[
                { value: "high", label: "Big impact" },
                { value: "low", label: "Small impact" },
              ]}
            />
            <Segmented
              value={sel.ease ?? ("" as "easy")}
              onChange={(ease) => patch({ ease })}
              options={[
                { value: "easy", label: "Easy" },
                { value: "hard", label: "Hard" },
              ]}
            />
            <Row>
              {habitOf(sel) ? (
                <Button style={{ flex: 1 }} onPress={() => router.push(`/habit/${sel.habitId}`)}>
                  Open habit
                </Button>
              ) : (
                <Button
                  style={{ flex: 1 }}
                  onPress={() =>
                    router.push({ pathname: "/habit/edit", params: { name: sel.text, from: `${aspiration.id}:${sel.id}` } })
                  }
                >
                  Make habit
                </Button>
              )}
              {habitOf(sel) ? (
                <Confirm
                  title={`Remove ${sel.text} from ${aspiration.text}? The habit stays, under No plan.`}
                  action="Remove"
                  onConfirm={removeSelected}
                >
                  <Button variant="neutral">Remove</Button>
                </Confirm>
              ) : (
                <Button variant="neutral" onPress={removeSelected}>
                  Remove
                </Button>
              )}
            </Row>
          </View>
        )}
      </CardContent>
    </Card>
  )
}

export default function Plan() {
  const { aspirations, saveAspiration } = useStore()
  return (
    <Screen title="Plan">
      <Text size="sm">
        1. Write a goal.{"\n"}2. List behaviors that could help you reach it.{"\n"}3. Tap each behavior to rate it, then make habits from “Big impact · easy”.
      </Text>
      <AddInput placeholder="Goal, e.g. Sleep better" onAdd={(text) => saveAspiration({ id: uid(), text, behaviors: [] })} />
      {[...aspirations].reverse().map((a) => (
        <FocusMap key={a.id} aspiration={a} />
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", borderWidth: 2, borderColor: ink, borderRadius: 6, overflow: "hidden" },
  cell: { width: "50%", minHeight: 90, padding: 8, gap: 6, borderColor: ink, borderWidth: 1, backgroundColor: paper },
  chip: { borderWidth: 2, borderColor: ink, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 3, backgroundColor: paper, alignSelf: "flex-start" },
  chipOn: { backgroundColor: ink },
  unrated: { width: "100%", minHeight: 0, borderWidth: 2, borderStyle: "dashed", borderRadius: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
})
