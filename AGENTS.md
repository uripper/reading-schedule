# AGENTS.md

Guidance for coding agents working in this repository.

NEVER TOUCH THE README.md. IF YOU WANT TO SUGGEST TO ADD TO IT, MENTION IT IN
A CHAT! NEVER TOUCH THE README.md!!!!

## 1) Project Snapshot

- Product: Bartleby reading scheduler.
- Desktop host: Tauri app in `apps/bartleby/desktop/`.
- Web host: browser app in `apps/bartleby/web/`, served at `app.readbartleby.com`; it runs `apps/bartleby/core` as WebAssembly in a worker and keeps the library in IndexedDB.
- Shared web frontend source of truth: `apps/bartleby/frontend/`.
- Planner source of truth: Rust crate in `apps/bartleby/planner/`, shared by desktop and browser hosts.
- Sync, workspace, search, cover, and backup rules: Rust crate in `apps/bartleby/core/`.
- Desktop storage, keyring, Kobo, zoom, and updater host: `apps/bartleby/desktop/src-tauri/`.
- Tests:
  - Shared frontend: `apps/bartleby/frontend/tests/`
  - Planner: `apps/bartleby/planner/` unit tests
  - Shared core: `apps/bartleby/core/` unit tests
  - Native desktop/runtime: `apps/bartleby/desktop/src-tauri/` unit tests
  - Web host: `apps/bartleby/web/tests/`

## 2) High-Value Paths

- `apps/bartleby/planner/src/`: scheduling rules.
- `apps/bartleby/core/src/`: sync, workspace, search, cover, and backup rules.
- `apps/bartleby/desktop/src-tauri/src/`: desktop host storage and platform integration.
- `apps/bartleby/desktop/src/`: desktop host bootstrap and Tauri adapter wiring.
- `apps/bartleby/web/src/`: web host bootstrap, core worker, IndexedDB store, and the cross-tab library lock.
- `apps/bartleby/web/scripts/`: web shell generation, security headers, and the WebAssembly toolchain.
- `apps/bartleby/frontend/`: shared UI/runtime logic by feature area.
- `scripts/`: style audit, issue sync, Windows helper scripts.
- `STYLEGUIDE.md`: non-negotiable engineering rules (must follow).
- `apps/bartleby/issues/`: issue catalog synced to GitHub with `scripts/sync_issues.sh` (`Open/` and `Closed/`).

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

- Organize code by domain (planning, library, calendar, book search, sync, workspaces), not by technical kind. Name things with the words users see, and use one word per concept across Rust, TypeScript, and tests.
- Give each business rule one owner and call it from there. Scheduling rules belong in `apps/bartleby/planner/`.
- Keep domain logic free of the DOM, Tauri, storage, and network. Hosts and renderers call the domain; the domain never imports them.
- Convert external data to domain types at the boundary, and make invalid states unrepresentable.
- Reach another domain through its public interface, not its internal files.
- Merge duplicate code only when it is the same rule; code that merely looks alike in two domains may stay separate.

## 4) TypeScript

- Treat lint findings in touched files as merge blockers.
- Keep a type with the domain that owns it. Use `apps/bartleby/contracts` only for shapes that cross a package or application boundary.

## 5) Error Handling and Runtime Safety

Follow "Runtime and Platform Safety" and "Error Handling" in `STYLEGUIDE.md`.

## 6) Tests and Validation (Required)

Run commands relevant to touched areas before finishing:

- Desktop:
  - `pnpm run lint:desktop`
  - `pnpm run typecheck:desktop`
  - `pnpm run build:desktop`
  - `pnpm run test:desktop`
  - `cargo clippy --manifest-path apps/bartleby/desktop/src-tauri/Cargo.toml -- -D warnings`

- Shared core:
  - `cargo test --locked --manifest-path apps/bartleby/core/Cargo.toml`
  - `cargo clippy --locked --manifest-path apps/bartleby/core/Cargo.toml --all-targets -- -D warnings`
  - `cargo clippy --locked --manifest-path apps/bartleby/core/Cargo.toml --target wasm32-unknown-unknown --features wasm -- -D warnings`

- Web:
  - `pnpm run lint:web`
  - `pnpm run typecheck:web`
  - `pnpm run build:web` (needs the `wasm32-unknown-unknown` Rust target and the pinned `wasm-bindgen` CLI)
  - `pnpm run test:web`
  - `pnpm run dev:web` to run the app locally

Helpful aggregate checks:

- Style audit: `pnpm run styleaudit`
- Repo desktop dev entrypoint: `pnpm run dev:desktop`
- Root desktop wrappers:
  - `pnpm run lint:desktop`
  - `pnpm run typecheck:desktop`
  - `pnpm run build:desktop`
  - `pnpm run test:desktop`

For broad refactors or project-wide cleanup work, run these repo-level checks by default unless the user explicitly asks you not to:

- `pnpm run styleaudit`
- `pnpm run lint:desktop`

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

## 8) Design

- The app is a dark botanical, editorial design: square, flat, and quiet, with generated landscapes. Follow "Visual design" in `STYLEGUIDE.md`.
- Compose screens from `apps/bartleby/frontend/styles/components/`; a screen stylesheet only does layout.
- Do not introduce new buttons, windows, or interactive elements without specific design approval.
- Reuse existing design patterns and components whenever possible.

## 9) Completion Checklist

Before handing work back:

- Required validation commands for touched areas pass.
- No `STYLEGUIDE.md` violations introduced.
- Tests updated for behavior changes.
- - Any necessary documentation changes suggested in chat.
- - Change intent is clear without reverse-engineering.
