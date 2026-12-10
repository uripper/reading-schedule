# Habits — agent guide

A habit tracker for the owner's Samsung Galaxy (Android), built with Expo. Neobrutalist, fun to look at and use, Tiny Habits compatible.

This file is the single source of truth for any coding agent. `CLAUDE.md` imports it.

## Product requirements

### Habit types

| Kind | How it's logged | Done when |
| --- | --- | --- |
| `check` | One tap (atomic action) | Tapped |
| `count` | Tap + / − through the day | Value ≥ target |
| `timer` | Start / stop; minutes add up | Minutes ≥ target |
| `limit` | Tap + each time it happens | Value ≤ max (e.g. ≤ 2 coffees) |

Add a new kind by extending `HabitKind`, `levelReached` in `src/domain/progress.ts`, and the `controls` map in `src/ui/controls.tsx`. Nothing else should need to change.

### Core features

- **Streaks**: current and best. Unscheduled days never break a streak. Today (or this week) still in progress never breaks it.
- **Graphs**: 14-day stacked bar chart, per-habit heatmap, 30-day completion rate.
- **Recurrence**: daily, chosen weekdays, every N days (from a chosen day), N times per week (weekly streaks), or monthly: on dates (the 31st means the last day of shorter months), on a weekday (first Saturday), or N times on any day (monthly streaks). The form shows the next day it's due; habits not due today are in a folded "Not today" group on Today. Monthly and long-interval habits rate the last 12 months.
- **Stretches** (Tiny Habits): `levels[0]` is the tiny version and always counts. Later levels are optional stretches. Reaching a level counts every level before it.
- **Mixed types**: a check habit's stretches can each be a check, count or timer (e.g. "Look at a problem" → "Solve 5"). Stored as a count/timer habit whose ticked levels have `Level.check`; the entry keeps the amount in `value` and the ticked level in `level`. One measure per habit; limits never mix. Logic in `src/domain/levels.ts`.
- **Chains**: an ordered list of steps. A step is a habit or a plain note (an untracked thing like "Make coffee"). Each habit's anchor is the step before it.
- **Reminders**: optional time per habit. Scheduled as one notification per day and time, naming every habit due then and not done, for the next 4 weeks, capped at 400 (Android allows ~500 per app). `syncReminders()` diffs against what is scheduled, so run it after any change.
- **Log any day**: on a habit's page, step back through days (or tap a history square) to log a forgotten day.
- **Skip days**: mark a day off (sick, away). Skipped days count neither for nor against streaks, rates or warnings.
- **Timers** (`src/domain/timer.ts`): sessions log to the second (minutes as a fraction); under 5 s is a mis-tap and logs nothing; over 3 h asks Keep / Discard. The card shows m:ss and stays in place; a bar at the top of Today lists running timers with Stop. Reaching the target while running celebrates once. While running: the screen stays on, each start/stop vibrates, and a notification (`timer|<id>`, `src/services/timer-alerts.ts`) fires at the next target. Timers run for today only; past days take a typed time. Durations are typed as minutes or m:ss.
- **Enter an amount**: tap a count/timer value to type a number (e.g. a set of 15 reps, minutes without the timer).
- **Edits apply from today**: changing type, targets or repeat keeps past days judged by their old settings (`Habit.past`, `asOf` in `src/domain/versions.ts`). Domain code checks a day with `doneOn` / `levelOn` / `countsOn`, never `isDone(habit, log[day])`.
- **Set total**: the amount box can add or replace the day's value (fix a typo or a forgotten timer).
- **Order**: "Move to top" on a habit's page (top of its group). Finished habits sink to the bottom of their group.
- **Groups on Today**: running timers, then chains, then one group per plan (goal), then "No plan", then "Not today" (`byPlan` in `src/domain/plans.ts`). Groups fold with a tap (remembered in `collapsed`). Fully finished groups start folded, but never fold the moment they're finished.
- **Plans**: a habit belongs to the plan whose behavior links to it (`planOf`). File it from the habit form ("Plan") or the Plan tab ("Add a habit you already have"); `setPlan` keeps the old plan's behavior but clears its link.
- **Export**: Stats → Export CSV, through the system share sheet.
- **Back up / Restore**: Stats → a versioned JSON file (`src/domain/backup.ts`); restore asks before replacing everything.
- **Account + sync** (optional): Account tab. Sign in with Google or an email link (Supabase Auth). All data syncs through one `habit_sync` row per user (`supabase/schema.sql`). `src/domain/sync.ts` stamps each record (habit, chain, goal, log day, timer) with when it changed and merges per record, newer wins, so offline edits on two devices combine. Hidden when `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` are unset.
- **Deletes ask first** (habit, chain, goal) via `Confirm` in `src/ui/confirm.tsx`.
- **Persona tests**: `src/__personas__/` has 10 user personas as whole-app UI tests (`npm run test:personas`). Add an expectation there when adding a user-facing feature.

### Tiny Habits features (from BJ Fogg's method)

1. **Recipe + anchor**: every habit reads "After I [anchor], I will [tiny version]."
2. **Celebrate**: per-habit celebration text, shown with confetti and a haptic the moment it's done.
3. **Rehearse**: practice the anchor → habit → celebration sequence 7 times to wire it in.
4. **Plan (Behavior Swarm + Focus Map)**: write a goal, list behaviors, rate each on impact × ease, and turn "big impact · easy" behaviors into habits.
5. **Troubleshoot (B = MAP)**: after missing 2 of the last 3 scheduled days, ask what got in the way. Forgot (prompt) → better anchor. Too hard (ability) → smaller tiny version. Don't want it (motivation) → archive.
6. **Pearl habits**: the anchor can be an annoyance, turned into a cue.

## Design rules

- **Neobrutalist**: thick black borders, hard offset shadows, flat bright colors, cream background, DM Sans. Use `neobrutalism-native` (a port of neobrutalism.dev). Theme lives in `src/ui/theme.ts`.
- **Fun**: bright per-habit colors, confetti, haptics, big tap targets.
- **Don't build UI that a library already provides.** Use library components (buttons, cards, toggles, charts, dialogs, toasts) before writing your own.

## Copy rules (strict)

- Every word on screen must either help the user understand a part of the app, its hierarchy, or how to use it. Delete anything else.
- State things plainly and simply. Explain only what is hard to understand (e.g. stretches, chain anchors, pearl habits).
- No made-up words, no cutesy slogans, no motivational filler, no exclamation-mark marketing.
- Prefer a label over a sentence and a sentence over a paragraph.

## Engineering rules

- **Be lazy**: if an adequate package exists, import it instead of writing it. Check `npm` before building a component or utility.
- **TDD**: write a failing test first for any domain logic, then make it pass. Tests live next to code in `__tests__/`.
- **DRY**: logic lives once in `src/domain/` (pure functions). The store and UI call it and don't re-derive it.
- **SOLID**: domain code is pure TypeScript with no React or Expo imports. Side effects (storage, notifications, haptics) are kept at the edges (`src/state`, `src/services`, `src/ui`). Per-kind behavior goes through maps (open/closed), not `if` chains scattered through the UI.
- **State-of-the-art stack**: Expo (latest SDK), Expo Router, TypeScript strict, React Compiler, Zustand + AsyncStorage persistence.

## Layout

```
src/
  domain/     pure logic + types (schedule, progress, streak, stats, log, chain, focus) + tests
  state/      zustand store (persisted) + tests
  services/   side effects (reminders via expo-notifications)
  ui/         shared components, theme, hooks
  app/        Expo Router screens: (tabs)/index|chains|stats|plan|account, habit/[id], habit/edit, chain/[id]
```

## Commands

```bash
npm test                    # jest (jest-expo)
npm run typecheck           # tsc --noEmit
npx expo lint               # eslint
npx expo start --tunnel     # run on the phone via Expo Go (tunnel needed from WSL)
npx expo install <package>  # ALWAYS use instead of npm install: picks SDK-compatible versions
npx expo-doctor             # diagnose dependency and config issues
```

Run test, typecheck, and lint before calling a task done.

## Expo has changed: don't trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Read the matching docs at `https://docs.expo.dev/versions/v<major>.0.0/`, or the type definitions in `node_modules`.
3. For anything else, use https://docs.expo.dev/llms.txt.

Known specifics for this SDK: JS tabs come from `expo-router/js-tabs`. Local notifications work in Expo Go on Android, but push notifications don't.

## Expo rules

- Use **Expo Router** for navigation. Every file in `src/app/` is a screen. Keep non-route code out of `src/app/`.
- `android/` and `ios/` are generated (Continuous Native Generation). Never edit them by hand. Configure via `app.json` and config plugins.
- Expo Go includes only its bundled native modules. A library with other native code needs a development build.
- Build with EAS: `npx eas-cli@latest build -p android --profile preview` produces an installable APK (see `eas.json`).
