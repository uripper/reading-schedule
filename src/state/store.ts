import AsyncStorage from "@react-native-async-storage/async-storage"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { Backup } from "@/domain/backup"
import { addValue, setCheck, setSkip, setValue, stopTimer, timerDay, toggleStep } from "@/domain/log"
import { setPlan } from "@/domain/plans"
import { extendStart } from "@/domain/schedule"
import type { Aspiration, Chain, DateKey, DoneSteps, Habit, Log } from "@/domain/types"
import { asOf } from "@/domain/versions"

export type State = {
  habits: Habit[]
  log: Log
  chains: Chain[]
  aspirations: Aspiration[]
  /** habitId → timer start (ms). */
  timers: Record<string, number>
  doneSteps: DoneSteps
  /** Today groups (chain, plan or "none" ids) the user folded away. */
  collapsed: string[]
}

type Actions = {
  saveHabit: (h: Habit) => void
  deleteHabit: (id: string) => void
  check: (id: string, day: DateKey, level: number | null) => void
  add: (id: string, day: DateKey, delta: number) => void
  setValue: (id: string, day: DateKey, value: number) => void
  moveToTop: (id: string) => void
  restore: (data: Backup) => void
  setPlan: (habitId: string, planId: string | null) => void
  collapse: (groupId: string, on: boolean) => void
  toggleTimer: (id: string, day: DateKey, now?: number) => void
  /** Stop without logging (a timer left running by mistake). */
  discardTimer: (id: string) => void
  skip: (id: string, day: DateKey, skip: boolean) => void
  tickStep: (day: DateKey, stepId: string) => void
  linkBehavior: (aspirationId: string, behaviorId: string, habitId: string) => void
  rehearse: (id: string) => void
  saveChain: (c: Chain) => void
  deleteChain: (id: string) => void
  saveAspiration: (a: Aspiration) => void
  deleteAspiration: (id: string) => void
}

export const initialState: State = { habits: [], log: {}, chains: [], aspirations: [], timers: {}, doneSteps: {}, collapsed: [] }

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]

/** A log change for one habit-day. Logging before the habit's start moves the start back. */
const logged = (s: State, id: string, day: DateKey, log: Log) => ({
  log,
  habits: s.habits.map((h) => (h.id === id ? extendStart(h, day) : h)),
})

export const useStore = create<State & Actions>()(
  persist(
    (set) => ({
      ...initialState,
      saveHabit: (h) => set((s) => ({ habits: upsert(s.habits, h) })),
      deleteHabit: (id) =>
        set((s) => {
          const { [id]: _, ...log } = s.log
          return {
            habits: s.habits.filter((h) => h.id !== id),
            log,
            chains: s.chains.map((c) => ({
              ...c,
              steps: c.steps.filter((st) => st.type !== "habit" || st.habitId !== id),
            })),
          }
        }),
      check: (id, day, level) =>
        set((s) => {
          const habit = s.habits.find((h) => h.id === id)
          const keepValue = !!habit && asOf(habit, day).kind !== "check"
          return logged(s, id, day, setCheck(s.log, id, day, level, keepValue))
        }),
      add: (id, day, delta) => set((s) => logged(s, id, day, addValue(s.log, id, day, delta))),
      setValue: (id, day, value) => set((s) => logged(s, id, day, setValue(s.log, id, day, value))),
      moveToTop: (id) => set((s) => ({ habits: [...s.habits.filter((h) => h.id === id), ...s.habits.filter((h) => h.id !== id)] })),
      restore: (data) => set({ ...initialState, ...data }),
      setPlan: (habitId, planId) =>
        set((s) => {
          const habit = s.habits.find((h) => h.id === habitId)
          return habit ? { aspirations: setPlan(s.aspirations, habit, planId, uid()) } : {}
        }),
      collapse: (groupId, on) =>
        set((s) => ({ collapsed: on ? [...new Set([...s.collapsed, groupId])] : s.collapsed.filter((g) => g !== groupId) })),
      toggleTimer: (id, day, now = Date.now()) =>
        set((s) => {
          const { [id]: started, ...timers } = s.timers
          return started === undefined
            ? { timers: { ...s.timers, [id]: now } }
            : { timers, ...logged(s, id, timerDay(day, started), stopTimer(s.log, id, timerDay(day, started), started, now)) }
        }),
      discardTimer: (id) =>
        set((s) => {
          const { [id]: _, ...timers } = s.timers
          return { timers }
        }),
      skip: (id, day, skip) => set((s) => logged(s, id, day, setSkip(s.log, id, day, skip))),
      tickStep: (day, stepId) => set((s) => ({ doneSteps: toggleStep(s.doneSteps, day, stepId) })),
      linkBehavior: (aspirationId, behaviorId, habitId) =>
        set((s) => ({
          aspirations: s.aspirations.map((a) =>
            a.id !== aspirationId
              ? a
              : { ...a, behaviors: a.behaviors.map((b) => (b.id === behaviorId ? { ...b, habitId } : b)) },
          ),
        })),
      rehearse: (id) =>
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, rehearsals: h.rehearsals + 1 } : h)) })),
      saveChain: (c) => set((s) => ({ chains: upsert(s.chains, c) })),
      deleteChain: (id) => set((s) => ({ chains: s.chains.filter((c) => c.id !== id) })),
      saveAspiration: (a) => set((s) => ({ aspirations: upsert(s.aspirations, a) })),
      deleteAspiration: (id) => set((s) => ({ aspirations: s.aspirations.filter((a) => a.id !== id) })),
    }),
    { name: "habit-track", storage: createJSONStorage(() => AsyncStorage) },
  ),
)

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
