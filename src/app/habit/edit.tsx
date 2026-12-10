import DateTimePicker from "@react-native-community/datetimepicker"
import { router, useLocalSearchParams } from "expo-router"
import {
  Button,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
  Text,
} from "neobrutalism-native"
import { useState } from "react"
import { Platform, Pressable, View } from "react-native"
import { anchorFor } from "@/domain/chain"
import { today } from "@/domain/dates"
import { levelKind, removeLevel, setKind, setLevelKind } from "@/domain/levels"
import { planOf } from "@/domain/plans"
import { isComplete } from "@/domain/schedule"
import type { Habit, HabitKind } from "@/domain/types"
import { applyEdit } from "@/domain/versions"
import { syncReminders } from "@/services/reminders"
import { uid, useStore } from "@/state/store"
import { Field, Icon, Segmented } from "@/ui/bits"
import { DurationInput } from "@/ui/duration-input"
import { kindLabels, levelName } from "@/ui/labels"
import { RepeatField } from "@/ui/repeat-field"
import { Row, Screen } from "@/ui/screen"
import { habitColors, ink } from "@/ui/theme"

const blank = (name = ""): Habit => ({
  id: uid(),
  name,
  kind: "check",
  unit: "",
  levels: [{ label: "", target: 1 }],
  schedule: { type: "daily" },
  anchor: "",
  pearl: false,
  celebration: "",
  reminder: null,
  color: habitColors[Math.floor(Math.random() * habitColors.length)],
  startDate: today(),
  archived: false,
  rehearsals: 0,
})

const NO_PLAN = "none"

const num = (s: string) => Math.max(0, parseInt(s, 10) || 0)

export default function EditHabit() {
  /** from = "aspirationId:behaviorId" when made from the Plan tab. */
  const params = useLocalSearchParams<{
    id?: string
    name?: string
    from?: string
  }>()
  const { habits, chains, aspirations, saveHabit, linkBehavior, setPlan } = useStore()
  const existing = habits.find((h) => h.id === params.id)
  const [h, setH] = useState<Habit>(existing ?? blank(params.name))
  const [showTime, setShowTime] = useState(false)
  const [planId, setPlanId] = useState(params.from?.split(":")[0] ?? planOf(h.id, aspirations)?.id ?? NO_PLAN)
  const set = (patch: Partial<Habit>) => setH((d) => ({ ...d, ...patch }))
  const setLevel = (i: number, patch: Partial<Habit["levels"][0]>) =>
    set({ levels: h.levels.map((l, j) => (j === i ? { ...l, ...patch } : l)) })

  const chainAnchor = anchorFor({ ...h, anchor: "" }, chains, habits)
  /** The tiny version's type. A check habit's stretches can each be a check, count or timer. */
  const tinyKind = levelKind(h, 0)
  const isCheck = (i: number) => levelKind(h, i) === "check"
  const named = !!h.name.trim()
  const labelled = h.levels.every((l, i) => !isCheck(i) || l.label.trim())
  const valid = named && labelled && isComplete(h.schedule)
  const missing = !named ? "Add a name to save." : !labelled ? "Add a tiny version to save." : "Pick a day to save."
  const saved = existing ? applyEdit(existing, h, today()) : h

  const save = () => {
    saveHabit(saved)
    if (params.from) {
      const [aspirationId, behaviorId] = params.from.split(":")
      linkBehavior(aspirationId, behaviorId, h.id)
    }
    if (planId !== (planOf(saved.id, useStore.getState().aspirations)?.id ?? NO_PLAN))
      setPlan(saved.id, planId === NO_PLAN ? null : planId)
    syncReminders()
    router.back()
  }

  const [hh, mm] = (h.reminder ?? "08:00").split(":").map(Number)

  return (
    <Screen>
      <Field label="Name">
        <Input value={h.name} onChangeText={(name) => set({ name })} placeholder="Floss" autoFocus={!existing} />
      </Field>

      <Field label="Type">
        <Segmented
          value={tinyKind}
          onChange={(kind: HabitKind) => setH((d) => setKind(d, kind))}
          options={(Object.keys(kindLabels) as HabitKind[]).map((k) => ({
            value: k,
            label: kindLabels[k],
          }))}
        />
      </Field>

      {(h.kind === "count" || h.kind === "limit") && (
        <Field label="Unit">
          <Input value={h.unit} onChangeText={(unit) => set({ unit })} placeholder="glasses" />
        </Field>
      )}

      <Field
        label={
          tinyKind === "check"
            ? "Tiny version"
            : h.kind === "limit"
              ? "Max per day"
              : h.kind === "timer"
                ? "Minutes"
                : "Target"
        }
        hint={
          tinyKind === "check"
            ? "The tiny version always counts as done. Stretches are optional bigger versions. A stretch can be a count or timer instead of a check."
            : h.kind === "timer"
              ? "The tiny version always counts as done. Stretches are optional bigger versions. Type 0:20 for 20 seconds."
              : "The tiny version always counts as done. Stretches are optional bigger versions."
        }
      >
        {h.levels.map((l, i) => (
          <View key={i} style={{ gap: 6 }}>
            <Row>
              <Text size="xs" style={{ width: 64 }}>
                {levelName(i)}
              </Text>
              {levelKind(h, i) === "timer" ? (
                <DurationInput
                  key={`${h.kind}-${i}`}
                  style={{ flex: 1 }}
                  minutes={l.target}
                  accessibilityLabel={levelName(i)}
                  onChange={(target) => setLevel(i, { target })}
                />
              ) : (
              <Input
                style={{ flex: 1 }}
                value={isCheck(i) ? l.label : String(l.target)}
                keyboardType={isCheck(i) ? "default" : "number-pad"}
                placeholder={isCheck(i) ? (i ? "Floss all teeth" : "Floss one tooth") : ""}
                accessibilityLabel={levelName(i)}
                onChangeText={(v) => setLevel(i, isCheck(i) ? { label: v } : { target: num(v) })}
              />
              )}
              {i > 0 && (
                <Button
                  size="icon-sm"
                  variant="neutral"
                  accessibilityLabel="Remove stretch"
                  onPress={() => setH((d) => removeLevel(d, i))}
                >
                  <Icon name="x" />
                </Button>
              )}
            </Row>
            {i > 0 && tinyKind === "check" && (
              <View style={{ marginLeft: 72 }}>
                <Segmented
                  value={levelKind(h, i)}
                  onChange={(kind: HabitKind) => setH((d) => setLevelKind(d, i, kind))}
                  options={(["check", "count", "timer"] as const).map((k) => ({
                    value: k,
                    label: kindLabels[k],
                  }))}
                />
              </View>
            )}
          </View>
        ))}
        <Button
          variant="neutral"
          size="sm"
          style={{ alignSelf: "flex-start" }}
          onPress={() => {
            const last = h.levels.at(-1)!
            const lastCheck = isCheck(h.levels.length - 1)
            const target = h.kind === "limit" ? Math.max(0, last.target - 1) : lastCheck ? last.target : last.target * 2
            set({
              levels: [
                ...h.levels,
                {
                  label: "",
                  target,
                  ...(lastCheck && h.kind !== "check" && { check: true }),
                },
              ],
            })
          }}
        >
          Add stretch
        </Button>
      </Field>

      <RepeatField habit={saved} today={today()} onChange={(schedule) => set({ schedule })} />

      {aspirations.length > 0 && (
        <Field label="Plan" hint={chainAnchor ? "In a chain, it shows with its chain on Today." : "Today groups habits by plan."}>
          <NativeSelect value={planId} onValueChange={setPlanId} accessibilityLabel="Plan">
            <NativeSelectOption value={NO_PLAN}>No plan</NativeSelectOption>
            {aspirations.map((a) => (
              <NativeSelectOption key={a.id} value={a.id}>
                {a.text}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}

      {chainAnchor ? (
        <Field label="After I…">
          <Text>{chainAnchor}</Text>
          <Text size="xs" style={{ opacity: 0.6 }}>
            The step before this habit in its chain.
          </Text>
        </Field>
      ) : (
        <Field label="After I…" hint="Something you already do. It reminds you to do this habit.">
          <Input value={h.anchor} onChangeText={(anchor) => set({ anchor })} placeholder="Brush my teeth" />
        </Field>
      )}

      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Text weight="heading">Anchor is an annoyance</Text>
          <Text size="xs" style={{ opacity: 0.6 }}>
            Something that annoys you as the cue for this habit.
          </Text>
        </View>
        <Switch checked={h.pearl} onCheckedChange={(pearl) => set({ pearl })} />
      </Row>

      <Field label="Celebrate with" hint="Shown with confetti when you finish.">
        <Input value={h.celebration} onChangeText={(celebration) => set({ celebration })} placeholder="Yes!" />
      </Field>

      <Row style={{ justifyContent: "space-between" }}>
        <Text weight="heading">Reminder</Text>
        <Row>
          {h.reminder && (
            <Button variant="neutral" size="sm" onPress={() => setShowTime(true)}>
              {h.reminder}
            </Button>
          )}
          <Switch checked={!!h.reminder} onCheckedChange={(on) => set({ reminder: on ? "08:00" : null })} />
        </Row>
      </Row>
      {showTime && Platform.OS !== "web" && (
        <DateTimePicker
          mode="time"
          value={new Date(2000, 0, 1, hh, mm)}
          onChange={(e, d) => {
            setShowTime(false)
            if (e.type === "set" && d)
              set({
                reminder: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
              })
          }}
        />
      )}

      <Field label="Color">
        <Row gap={10} style={{ flexWrap: "wrap" }}>
          {habitColors.map((c) => (
            <Pressable
              key={c}
              accessibilityLabel={`Color ${c}`}
              onPress={() => set({ color: c })}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c,
                borderWidth: h.color === c ? 4 : 2,
                borderColor: ink,
              }}
            />
          ))}
        </Row>
      </Field>

      <Button size="lg" disabled={!valid} onPress={save}>
        Save
      </Button>
      {!valid ? (
        <Text size="sm" style={{ textAlign: "center" }}>
          {missing}
        </Text>
      ) : (
        existing && (
          <Text size="xs" style={{ textAlign: "center", opacity: 0.6 }}>
            Changes to type, targets and repeat apply from today.
          </Text>
        )
      )}
    </Screen>
  )
}
