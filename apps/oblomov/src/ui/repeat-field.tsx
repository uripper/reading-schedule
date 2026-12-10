import { Button, Text, ToggleGroup, ToggleGroupItem } from "neobrutalism-native"
import { useState } from "react"
import { shift, weekday } from "@/domain/dates"
import { isMonthly, nextDue } from "@/domain/schedule"
import type { DateKey, Habit, Schedule, ScheduleOf } from "@/domain/types"
import { Field, Icon, Segmented } from "./bits"
import { dayText, DAYS, DAY_SHORT, WEEK_ORDER, weekNames } from "./labels"
import { NumberInput } from "./number-input"
import { Row } from "./screen"

type Type = Schedule["type"]
type MonthlyType = "dates" | "nth" | "monthly"

const defaults = (today: DateKey): { [T in Type]: ScheduleOf<T> } => ({
  daily: { type: "daily" },
  weekdays: { type: "weekdays", days: [1, 2, 3, 4, 5] },
  interval: { type: "interval", every: 2, from: today },
  weekly: { type: "weekly", times: 3 },
  dates: { type: "dates", days: [Number(today.slice(8))] },
  nth: { type: "nth", week: 1, day: weekday(today) },
  monthly: { type: "monthly", times: 1 },
})

const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

const sorted = (v: string[]) => v.map(Number).sort((a, b) => a - b)

function Weekdays({ value, multiple, onChange }: { value: number[]; multiple?: boolean; onChange: (days: number[]) => void }) {
  return (
    <ToggleGroup
      multiple={multiple}
      variant="outline"
      spacing={1}
      value={value.map(String)}
      onValueChange={(v) => onChange(sorted(v))}
      style={{ alignSelf: "stretch" }}
    >
      {WEEK_ORDER.map((d) => (
        <ToggleGroupItem key={d} value={String(d)} accessibilityLabel={DAYS[d]} style={{ flex: 1, paddingHorizontal: 0 }}>
          {DAY_SHORT[d]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** Which days a habit shows. `habit` is the habit as it would be saved, to work out the next day it's due. */
export function RepeatField({ habit, today, onChange }: { habit: Habit; today: DateKey; onChange: (s: Schedule) => void }) {
  const s = habit.schedule
  /** The last settings of each type, so looking at another choice doesn't lose them. */
  const [kept, setKept] = useState(() => ({ ...defaults(today), [s.type]: s }) as Record<Type, Schedule>)
  const [monthlyType, setMonthlyType] = useState<MonthlyType>(isMonthly(s) ? s.type : "dates")
  const set = (next: Schedule) => {
    setKept((k) => ({ ...k, [next.type]: next }))
    onChange(next)
  }
  const next = nextDue(habit, today, {})
  const nextText = next ? `Next: ${next === today ? "today" : dayText(next)}` : ""

  return (
    <Field label="Repeat">
      <Segmented
        value={isMonthly(s) ? "month" : s.type}
        onChange={(t: Exclude<Type, MonthlyType> | "month") => set(kept[t === "month" ? monthlyType : t])}
        options={[
          { value: "daily", label: "Daily" },
          { value: "weekdays", label: "Days of the week" },
          { value: "weekly", label: "Times a week" },
          { value: "interval", label: "Every few days" },
          { value: "month", label: "Monthly" },
        ]}
      />
      {isMonthly(s) && (
        <Segmented
          value={s.type}
          onChange={(t: MonthlyType) => {
            setMonthlyType(t)
            set(kept[t])
          }}
          options={[
            { value: "dates", label: "On a date" },
            { value: "nth", label: "On a weekday" },
            { value: "monthly", label: "Any day" },
          ]}
        />
      )}

      {s.type === "weekdays" && <Weekdays multiple value={s.days} onChange={(days) => set({ ...s, days })} />}

      {s.type === "dates" && (
        <>
          <ToggleGroup
            multiple
            variant="outline"
            spacing={1}
            value={s.days.map(String)}
            onValueChange={(v) => set({ ...s, days: sorted(v) })}
            style={{ flexWrap: "wrap", alignSelf: "stretch" }}
          >
            {MONTH_DAYS.map((d) => (
              <ToggleGroupItem key={d} value={String(d)} style={{ width: "13%", paddingHorizontal: 0 }}>
                {String(d)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {s.days.some((d) => d > 28) && (
            <Text size="xs" style={{ opacity: 0.6 }}>
              In shorter months, it shows on the last day.
            </Text>
          )}
        </>
      )}

      {s.type === "nth" && (
        <>
          <Segmented
            value={String(s.week)}
            onChange={(w) => set({ ...s, week: Number(w) })}
            options={Object.entries(weekNames).map(([value, label]) => ({ value, label }))}
          />
          <Weekdays value={[s.day]} onChange={([day]) => day !== undefined && set({ ...s, day })} />
        </>
      )}

      {s.type === "interval" && (
        <>
          <Row>
            <Text>Every</Text>
            <NumberInput value={s.every} min={1} max={365} accessibilityLabel="Every how many days" onChange={(every) => set({ ...s, every })} />
            <Text>days</Text>
          </Row>
          {next && (
            <Row>
              <Button
                size="icon-sm"
                variant="neutral"
                accessibilityLabel="Earlier start"
                disabled={next <= today}
                onPress={() => set({ ...s, from: shift(next, -1) })}
              >
                <Icon name="chevron-left" />
              </Button>
              <Text>{nextText}</Text>
              <Button
                size="icon-sm"
                variant="neutral"
                accessibilityLabel="Later start"
                disabled={next >= shift(today, s.every - 1)}
                onPress={() => set({ ...s, from: shift(next, 1) })}
              >
                <Icon name="chevron-right" />
              </Button>
            </Row>
          )}
        </>
      )}

      {s.type === "weekly" && (
        <>
          <Row>
            <NumberInput key="week" value={s.times} min={1} max={7} accessibilityLabel="Times a week" onChange={(times) => set({ ...s, times })} />
            <Text>times a week</Text>
          </Row>
          <Text size="xs" style={{ opacity: 0.6 }}>
            Any day. Shows every day of the week.
          </Text>
        </>
      )}

      {s.type === "monthly" && (
        <>
          <Row>
            <NumberInput key="month" value={s.times} min={1} max={28} accessibilityLabel="Times a month" onChange={(times) => set({ ...s, times })} />
            <Text>times a month</Text>
          </Row>
          <Text size="xs" style={{ opacity: 0.6 }}>
            Any day. Shows until you’ve done it this often.
          </Text>
        </>
      )}

      {(s.type === "weekdays" || s.type === "dates" || s.type === "nth") && next && (
        <Text size="xs" style={{ opacity: 0.6 }}>
          {nextText}
        </Text>
      )}
    </Field>
  )
}
