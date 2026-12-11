# AGENTS.md

Guidance for coding agents working in this repository.

NEVER TOUCH THE README.md. IF YOU WANT TO SUGGEST TO ADD TO IT, MENTION IT IN
A CHAT! NEVER TOUCH THE README.md!!!!

## 1) Suite Snapshot

- Dedalus is a suite of independently useful apps sharing one design and engineering foundation.
- Apps: `apps/bartleby/` (reading scheduler) and `apps/oblomov/` (habit tracker, being migrated onto Bartleby's stack).
- Read the app's own `apps/<app>/AGENTS.md` before working in it. It owns the app's paths, domain, design, and commands.

## 2) Layout Rule

Each deployable lives in its own folder and owns everything needed to build and ship it: its `package.json`, its Wrangler or Tauri config, its scripts. The repo root holds only what the whole suite shares.

- `apps/<app>/`: one app. Its `package.json` holds the app's version and its dev, build, test, and release scripts.
- `apps/<app>/<target>/`: one deployable (desktop, web, website), with its own config (for example `wrangler.jsonc`).
- `packages/`: code that more than one app uses. Move code here only when a second app needs it.
- `supabase/migrations/`: the one shared Supabase project. Each app's tables and functions are prefixed with the app's name.
- `.github/workflows/`: one workflow per deployable, named `<app>-<target>-<purpose>.yml`.
- Root: pnpm workspace, lint, format, and test tooling, `STYLEGUIDE.md`, this file, and suite scripts in `scripts/` (style audit, lint policies, git hooks).

## 3) Working Rules (Non-Negotiable)

Follow `STYLEGUIDE.md` for code design. Lint owns what it can check; do not work around it.

### Test-Driven Development

- Write the test first. Run it and confirm it fails for the expected reason before writing production code.
- Write the least code that makes it pass, then refactor with the tests green. Work one behavior at a time.
- Start every bug fix with a test that reproduces the bug.
- Before refactoring code that lacks tests, add tests that pin its current behavior.
- Test behavior through public interfaces, not private helpers or call order. Never weaken a test to make it pass.
- Documentation, comments, configuration, and purely visual CSS changes do not need a test first.

### Domain-Driven Design

- Organize code by domain, not by technical kind. Name things with the words users see, and use one word per concept across Rust, TypeScript, and tests.
- Give each business rule one owner and call it from there.
- Keep domain logic free of the DOM, Tauri, storage, and network. Hosts and renderers call the domain; the domain never imports them.
- Convert external data to domain types at the boundary, and make invalid states unrepresentable.
- Reach another domain through its public interface, not its internal files.
- Merge duplicate code only when it is the same rule; code that merely looks alike in two domains may stay separate.

### UI Copy

Every word on screen costs attention. Fewer words beat more explanation; a screen that needs a hint under every field has a design problem, not a copy problem.

- Fix the control before adding words. Use a clearer label, a better default, or a different control instead of a hint. Add a hint only for a concept a newcomer can't guess (a stretch, a chain anchor), and at most one per section.
- Labels, not sentences. Buttons are a verb plus the thing ("Add goal", "Delete habit"), never "Submit", "OK", or a bare symbol.
- Clear over clever, simple over complex: "use", not "utilize"; the user's words, not the code's ("Done or not", not "check").
- Specific over vague: "2 days", not "2d"; "Delete", not "Confirm".
- Active and confident: drop "very", "really", "just", "simply", "please".
- No AI tells: no "It's not X, it's Y", no "The result? …", no colon reveals, no sentence that keeps going after its point with a comma and another clause, no stock phrases ("Unlock", "Seamless", "Take it to the next level"), no em dashes, no exclamation marks.
- Don't restate what the screen already shows (a label repeated in a hint, a date the heading already gives).
- Swap test: if a line could appear unchanged in any other app, it says nothing. Cut it or make it specific.
- Read every new string aloud before finishing. Cut each sentence over 15 words, and each word that doesn't change the meaning.
- Copy is part of the visual design: a hint that wraps a row, or text squeezed into a button that overflows, is a bug. Check it in a screenshot at phone and desktop widths.

Adapted from https://github.com/coreyhaines31/marketingskills/blob/main/skills/copywriting/SKILL.md.

## 4) TypeScript

- Treat lint findings in touched files as merge blockers.

## 5) Error Handling and Runtime Safety

Follow "Runtime and Platform Safety" and "Error Handling" in `STYLEGUIDE.md`.

## 6) Tests and Validation (Required)

Run the app's commands for touched areas (see its `AGENTS.md`), plus:

- `pnpm run ci:local` (what the pre-push hook runs)
- `pnpm run styleaudit`

For broad refactors or project-wide cleanup work, run `pnpm run ci:local:extended` by default unless the user explicitly asks you not to.

If a required command fails, the change is not done.

## 7) Documentation and Change Scope

- Do not create documentation files unless explicitly requested.
- Do not create implementation summaries, progress reports,
  audit reports, planning documents, completion reports,
  migration reports, or other one-time artifacts.
- Communicate findings, decisions, recommendations, and
  implementation summaries directly in chat.
- Do not modify existing documentation unless explicitly
  requested.
- Never modify README.md, unless explicitly requested or fixing something like a number inaccuracy in a benchmark. Never make any copy changes.
  Mention suggested corrections in chat.
- Code comments and docstrings are permitted where justified
  by STYLEGUIDE.md.

## 8) Completion Checklist

Before handing work back:

- Required validation commands for touched areas pass.
- No `STYLEGUIDE.md` violations introduced.
- Tests updated for behavior changes.
- Any necessary documentation changes suggested in chat.
- Every new UI string passes "UI Copy" in section 3, and visual changes were checked in a screenshot.
- Change intent is clear without reverse-engineering.
