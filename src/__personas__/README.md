# Persona journey tests

Ten imagined users, each with things they expect the app to do. Every expectation is a test that drives the real
screens (taps, typing, navigation) on a fixed date: Wednesday 18 March 2026.

- A **passing** test means the expectation is met.
- A **failing** test means it isn't. That's a finding, not a broken build. These tests are kept out of `npm test`.
- Convenience is measured in taps (`tapCount()`); typing into a field counts as one tap.

```bash
npm run test:personas
```

| # | Persona | Who they are | What they want |
| --- | --- | --- | --- |
| 1 | Maya | New to Tiny Habits, not techy | Make a first habit quickly, see her recipe, get the celebration, undo mistakes |
| 2 | Dev | Does push-ups in sets through the day | Count reps fast, fix mis-taps, see when he hits a stretch, grow a check into counted reps |
| 3 | Priya | Meditates | Start/stop a timer, have it survive closing the app, add time done without it |
| 4 | Tom | Cutting down coffee | A daily max that doesn't look "done" at 0, a clear warning when over, a streak of good days |
| 5 | Lena | Routine builder | Chain habits onto her morning, see them in order, know what's next |
| 6 | Sam | Gym 3× a week | Rest days that don't count against him, a weekly streak, a fair completion rate |
| 7 | Ana | Loves data | Overview stats, per-habit history, fixing a forgotten day, exporting |
| 8 | Kenji | Keeps missing days | Notice early, get practical fixes, not feel judged |
| 9 | Zoe | Planner | Brainstorm behaviors for a goal, rate them, turn the best into habits |
| 10 | Omar | Busy parent | One-tap logging, reminders, sick days, tidy up old habits |
