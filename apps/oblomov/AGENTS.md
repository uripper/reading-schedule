# AGENTS.md — Oblomov

A habit tracker built on BJ Fogg's Tiny Habits, part of the Dedalus suite. The suite-wide rules in the root `AGENTS.md` and `STYLEGUIDE.md` apply too. Paths here are relative to `apps/oblomov/`.

The product requirements below are what Oblomov does. The rebuild on the Dedalus stack (from the earlier Expo app) has Today with daily check habits so far; build the rest from this list.

## Product requirements

### Habit types

| Kind | How it's logged | Done when |
| --- | --- | --- |
| `check` | One tap (atomic action) | Tapped |
| `count` | Tap + / − through the day | Value ≥ target |
| `timer` | Start / stop; minutes add up | Minutes ≥ target |
| `limit` | Tap + each time it happens | Value ≤ max (e.g. ≤ 2 coffees) |

Add a new kind by extending `HabitKind`, `levelReached` in `domain/src/progress.ts`, and the frontend's per-kind control map. Nothing else should need to change.

### Core features

- **Streaks**: current and best. Unscheduled days never break a streak. Today (or this week) still in progress never breaks it.
- **Graphs**: 14-day stacked bar chart, per-habit heatmap, 30-day completion rate.
- **Recurrence**: daily, chosen weekdays, every N days (from a chosen day), N times per week (weekly streaks), or monthly: on dates (the 31st means the last day of shorter months), on a weekday (first Saturday), or N times on any day (monthly streaks). The form shows the next day it's due; habits not due today are in a folded "Not today" group on Today. Monthly and long-interval habits rate the last 12 months.
- **Stretches** (Tiny Habits): `levels[0]` is the tiny version and always counts. Later levels are optional stretches. Reaching a level counts every level before it.
- **Mixed types**: a check habit's stretches can each be a check, count or timer (e.g. "Look at a problem" → "Solve 5"). Stored as a count/timer habit whose ticked levels have `Level.check`; the entry keeps the amount in `value` and the ticked level in `level`. One measure per habit; limits never mix. Logic in `domain/src/levels.ts`.
- **Chains**: an ordered list of steps. A step is a habit or a plain note (an untracked thing like "Make coffee"). Each habit's anchor is the step before it.
- **Reminders**: optional time per habit. Scheduled as one notification per day and time, naming every habit due then and not done, for the next 4 weeks, capped at 400 (Android allows ~500 per app). `syncDevice()` (`frontend/src/services/device.ts`) diffs against what is scheduled; the app runs it after every change.
- **Log any day**: on a habit's page, step back through days (or tap a history square) to log a forgotten day.
- **Skip days**: mark a day off (sick, away). Skipped days count neither for nor against streaks, rates or warnings.
- **Timers** (`domain/src/timer.ts`): sessions log to the second (minutes as a fraction); under 5 s is a mis-tap and logs nothing; over 3 h asks Keep / Discard. The card shows m:ss and stays in place; a bar at the top of Today lists running timers with Stop. Reaching the target while running celebrates once. While running: the screen stays on, each start/stop vibrates, and a notification fires at the next target. Timers run for today only; past days take a typed time. Durations are typed as minutes or m:ss.
- **Enter an amount**: tap a count/timer value to type a number (e.g. a set of 15 reps, minutes without the timer).
- **Edits apply from today**: changing type, targets or repeat keeps past days judged by their old settings (`Habit.past`, `asOf` in `domain/src/versions.ts`). Domain code checks a day with `doneOn` / `levelOn` / `countsOn`, never `isDone(habit, log[day])`.
- **Set total**: the amount box can add or replace the day's value (fix a typo or a forgotten timer).
- **Order**: "Move to top" on a habit's page (top of its group). Finished habits sink to the bottom of their group.
- **Groups on Today**: running timers, then chains, then one group per plan (goal), then "No plan", then "Not today" (`byPlan` in `domain/src/plans.ts`). Groups fold with a tap (remembered in `collapsed`). Fully finished groups start folded, but never fold the moment they're finished.
- **Plans**: a habit belongs to the plan whose behavior links to it (`planOf`). File it from the habit form ("Plan") or the Plan tab ("Add a habit you already have"); `setPlan` keeps the old plan's behavior but clears its link.
- **Export**: Stats → Export CSV, through the system share sheet.
- **Back up / Restore**: Stats → a versioned JSON file (`domain/src/backup.ts`); restore asks before replacing everything.
- **Account + sync** (optional): Account tab. Sign in with Google or an email link (Supabase Auth). All data syncs through one `oblomov_habit_sync` row per user (`supabase/migrations/` at the repo root). `domain/src/sync.ts` stamps each record (habit, chain, goal, log day, timer) with when it changed and merges per record, newer wins, so offline edits on two devices combine. Hidden when the Supabase URL and key are unset.
- **Deletes ask first** (habit, chain, goal).

### Tiny Habits features (from BJ Fogg's method)

1. **Recipe + anchor**: every habit reads "After I [anchor], I will [tiny version]."
2. **Celebrate**: per-habit celebration text, shown with a celebration and a haptic the moment it's done.
3. **Rehearse**: practice the anchor → habit → celebration sequence 7 times to wire it in.
4. **Plan (Behavior Swarm + Focus Map)**: write a goal, list behaviors, rate each on impact × ease, and turn "big impact · easy" behaviors into habits.
5. **Troubleshoot (B = MAP)**: after missing 2 of the last 3 scheduled days, ask what got in the way. Forgot (prompt) → better anchor. Too hard (ability) → smaller tiny version. Don't want it (motivation) → archive.
6. **Pearl habits**: the anchor can be an annoyance, turned into a cue.

## Design

- Oblomov uses the shared Dedalus design system (`packages/design-system`): its fonts (Grenze, Ruda), icons, foundation, and components. Follow "Visual design" in `apps/bartleby/AGENTS.md` for how they are used; only the palette and the screens differ.
- **Palette**: one teal hue around `#246b61` (`frontend/styles/palette.css`), plus coral for danger. `frontend/tests/palette.test.ts` guards every text and edge pairing against WCAG 2.2 AA; run it after any color change.
- Tokens live in `frontend/tokens/dtcg.tokens.json` (same structure as Bartleby's). `frontend/tests/tokens.test.ts` checks every `--app-*` value the stylesheets use is defined.
- Compose screens from shared components; a screen stylesheet in `frontend/styles/screens/` only does layout.

## Copy rules (strict)

- Every word on screen must either help the user understand a part of the app, its hierarchy, or how to use it. Delete anything else.
- State things plainly and simply. Explain only what is hard to understand (e.g. stretches, chain anchors, pearl habits).
- No made-up words, no cutesy slogans, no motivational filler, no exclamation-mark marketing.
- Prefer a label over a sentence and a sentence over a paragraph.

## Layout

```
domain/     @oblomov/domain: pure TypeScript rules and types (schedule, progress, streak, stats, log, chain, plans, sync) + Vitest tests
frontend/   @oblomov/frontend: the page (index.html), styles, tokens, and screens in src/; builds to dist/ for every host
desktop/    oblomov-app: the Tauri host (desktop and Android), serving frontend/dist
```

- Domain code has no DOM, Tauri, storage, or network imports. The frontend calls it and does not re-derive its rules.
- Saved data uses the domain's backup format (`frontend/src/saved-state.ts`), so a backup from the old app restores.
- A web host (a Cloudflare Worker serving `frontend/dist`) comes later, once there is a domain.

## Commands

Run from `apps/oblomov/`:

```bash
pnpm run test            # domain and frontend tests (Vitest)
pnpm run typecheck
pnpm run ci              # typecheck + test; the root ci:local runs this
pnpm run dev:frontend    # the page in a browser at http://localhost:1430
pnpm run dev:desktop     # the Tauri window
pnpm run lint:rust       # clippy on the Tauri host
```

Lint and format run from the repo root (`pnpm run check:typescript`, `pnpm run format:check`). Check visual changes by building the frontend, serving `frontend/dist`, and screenshotting at 412×915 and a desktop width. Seed data in `localStorage["oblomov"]` (the backup format).
