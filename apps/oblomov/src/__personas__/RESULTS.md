# Persona test results

Run with `npm run test:personas`.

## Latest: 73 of 73 met

Fixed since the first run (39/52):

| Persona | Was | Now |
| --- | --- | --- |
| Sam | Weekly 30-day rate ~87% after hitting every goal | Each week scores done ÷ goal; this week counts only once met → 100% |
| Tom | Streak counted today before the day was over (8d) | Limits don't count today → 7d |
| Kenji | Warning stayed after doing it today | Clears once done today |
| Maya | Save greyed out with no reason | "Add a name to save." / "Add a tiny version to save." |
| Kenji | Warning was an unlabelled icon | Badge reads "Missed 2 of 3", with a screen reader label |
| Zoe | New behaviors started as top picks | They start in a "Not rated" box until both ratings are set |

Features added after the second run (45/52):

| Persona | Expectation | How |
| --- | --- | --- |
| Ana | Log a day she forgot | Habit page → "Log a day": arrows or tap a square in the history grid |
| Omar | Sick day without losing the streak | "Skip day" on the same section; skipped days count neither way |
| Dev | A set of 15 reps in ≤ 3 taps | Tap the underlined number → type 15 → Add |
| Priya | Add minutes without the timer | Same, on the timer's number |
| Ana | Export her data | Stats → "Export CSV" opens the share sheet |
| Lena | Tick off plain chain steps | Plain steps have a checkbox (per day, not tracked) |
| Zoe | See which behaviors are habits | ✓ on the chip; "Open habit" when selected |
| Dev | Tiny version a check, last stretch counted reps | Each stretch of a check habit can be Check, Count or Timer |
| Dev | See every level up to the one reached as done | All stretch chips up to the highest reached are filled |

## Round 2: heavy use (`11-heavy-use.test.tsx`): 17 of 17 met

A month or more in: more habits, long history, edits along the way, mis-taps, every part of the app. The first run met 1 of 17. Fixes:

| Persona | Was | Now |
| --- | --- | --- |
| Dev, Ana | Editing a target or schedule re-judged all past days (lost streaks, changed rates). | Edits apply from today. Past days keep the settings they had (`src/domain/versions.ts`). |
| Lena, Zoe | Deleting a chain or a goal happened at once. | Both ask first. |
| Dev, Priya | A typo (150) or a forgotten timer (480 min) couldn't be fixed. | Tap the value → type → **Set total**. |
| Tom | "Every 2 days" and "N per week" reminders fired daily. | Reminders are scheduled per due day for the coming week. |
| Omar | Reminders fired after the habit was done. | Logging re-schedules; done days get no reminder. |
| Sam | A weekly habit counted as due every day, even with the week's goal met. | Once met, it stays on Today but stops counting toward the day. |
| Omar | Skipping today hid the habit. | It stays, with a "Skipped" badge and **Unskip**. |
| Ana | "Previous day" stopped at the creation date. | Goes back a year; logging earlier moves the start date back. |
| Lena | Backing out of "New chain" left an empty chain. | Empty, unnamed chains are discarded. |
| Maya | No way to order habits; finished ones stayed in place. | **Move to top** on a habit's page; finished habits move to the bottom of Today. |
| Ana | Export was one-way. | Stats → **Back up** / **Restore** (JSON file via the share sheet / file picker). |
| Ana (load) | 30 habits × 2 years: ~850 ms per tap. | ~115 ms per tap; date maths on day numbers. |

Found while checking screenshots: a habit skipped today still showed "Missed 2 of 3". Fixed.

## Round 3: 56 habits on Today (`12-many-habits.test.tsx`): 2 of 10 met → 11 of 11

Every persona has 56 habits due: four plans, a 6-step morning chain, six with no plan. About 6 cards fit on a screen.

Before: only Lena (chain first) and Ana (taps stayed fast) were met. Everything else was one flat list. Vitamins was the 11th
card, a running timer the 21st, and the last habit the 56th (about 9 screens down). Finished chains and plans stayed full size.

Now:
- Today is grouped: timers running, then chains, then each plan, then **No plan**. Each group shows "done/due" and folds with
  one tap; folding is remembered.
- A group whose habits are all finished starts folded. It doesn't fold the moment you finish it, so a mis-tap is one tap
  to undo. It folds when you leave Today and come back.
- A habit can be filed under a plan from its form (**Plan**) or from the Plan tab (**Add a habit you already have**).
- 56 habits: Today opens in ~140 ms and a tap takes ~90 ms in tests.

## Round 4: trust (`13-trust.test.tsx`): 0 of 7 met → 7 of 7

| Persona | Broke trust | Now |
| --- | --- | --- |
| Lena | With the app left open past midnight, Today stayed on yesterday, so taps logged the wrong day. | Today checks the date every minute. |
| Priya | A timer started at 23:50 and stopped at 00:10 counted for the next day. | It counts for the day it started. |
| Dev | Finishing the last habit in a plan folded the plan under his finger, so undoing took 2 taps. | Stays open until he leaves Today. |
| Zoe | Removing a behavior that was a habit silently moved the habit to No plan. | Asks first: "The habit stays, under No plan." |
| Zoe | "Delete goal" didn't say whether its habits would be deleted. | Says "Its habits stay, under No plan." |
| Omar | 80 habits with reminders scheduled 560 notifications. Android allows about 500 per app, so some silently failed. | One notification per time slot, listing every habit due then, capped at 400. |
| Kenji | Reminders covered 7 days, so they stopped if he didn't open the app for a week. | They cover 4 weeks. |

## Round 5: timers (`14-timers.test.tsx`): 3 of 12 met → 14 of 14

| Who | Was | Now |
| --- | --- | --- |
| Dev, 30 × 20 s plank holds | Logged 0 minutes: only whole minutes were kept per session. | Logged to the second: exactly 10:00. Taps under 5 s still log nothing (a mis-tap). |
| Dev, 3 × 1:50 sets | 3 minutes. | 5:30. |
| Dev | Seconds vanished on stop. | The card shows m:ss: "0:20 / 5 min". |
| Dev | No feel on start/stop. | A vibration on each start and stop. |
| Sam, 56 habits | The card jumped to the top on start and back on stop. | The card stays put. A bar at the top shows "Meditate · 5:00" with Stop. |
| Priya, watching | Nothing until she stopped. | Confetti, haptic and her celebration the moment she reaches the target. Stopping later doesn't celebrate again. |
| Priya, watching | Screen slept. | The screen stays on while a timer runs. |
| Priya, phone locked | No alert. | A notification at the next target ("Reached 10 min"). Moved or cancelled when the time changes or she stops. |
| Omar, forgot it all day | 8 hours logged silently. | Over 3 hours asks: "Read ran for 8:00:00. Keep it?", with **Keep** or **Discard**. |
| Ana, logging yesterday | Starting a timer on a past day mixed up which day it logged to. | Past days have no timer; type the time instead ("3:20"). |
| Dev | Targets were whole minutes. | Targets and entries take m:ss ("0:20", "3:20"). |
| Sam, 56 habits | A tap ~36 ms, a tick ~0.3 ms. | Still ~40 ms and ~3 ms. |

Also fixed: a timer started before midnight now shows its time in the bar, not on today's card (it counts for the day it started). A chained timer no longer shows twice while running.

## Round 6: choosing days (`15-schedules.test.tsx`): 2 of 20 met → 20 of 20

| Who | Was | Now |
| --- | --- | --- |
| Maya, not techy | "Days", "Every N days" and "N per week" didn't say what they did. | "Days of the week", "Times a week", "Every few days", "Monthly", plus the next day it's due. |
| Dev, Sunday habit made on a Wednesday | It vanished after saving. | "Nothing today", and a "Not today" group with its next day. |
| Priya, unpicked every day | Saved a habit that never shows. | "Pick a day to save." |
| Tom, rent on the 1st | No monthly repeat. | Monthly → On a date. The 31st moves to the last day of shorter months. |
| Lena, first Saturday | Not possible. | Monthly → On a weekday. |
| Sam, typing "4" | Clearing the box put a 1 back, so typing 4 gave 14, saved as 7. | The box can be empty while typing. |
| Ana, monthly stats | Not possible; 30 days can miss a monthly date. | Streak in months, rate over 12 months. |
| Kenji, once a month, any day | Not possible. | Monthly → Any day. Leaves Today once done, until next month. |
| Zoe, bins every second Thursday | Could only count from the day she made the habit. | Pick the next day. |
| Omar | Looking at another repeat reset his days. | They're kept. |

Also fixed: weekly goals charted as "missed" on rest days, and a 30-day rate that cut a good week in half.
