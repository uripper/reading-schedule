# AGENTS.md

Guidance for coding agents working in this repository.

NEVER TOUCH THE README.md. IF YOU WANT TO SUGGEST TO ADD TO IT, MENTION IT IN
A CHAT! NEVER TOUCH THE README.md!!!!

## 1) Project Snapshot

- Product: Bartleby reading scheduler.
- Desktop host: Tauri app in `apps/bartleby/`.
- Web host: browser app in `apps/web/`, served at `app.readbartleby.com`; it runs `packages/core` as WebAssembly in a worker and keeps the library in IndexedDB.
- Shared web frontend source of truth: `packages/frontend/`.
- Planner source of truth: Rust crate in `packages/planner/`, shared by desktop and browser hosts.
- Sync, workspace, search, cover, and backup rules: Rust crate in `packages/core/`.
- Desktop storage, keyring, Kobo, zoom, and updater host: `apps/bartleby/src-tauri/`.
- Tests:
  - Shared frontend: `packages/frontend/tests/`
  - Planner: `packages/planner/` unit tests
  - Shared core: `packages/core/` unit tests
  - Native desktop/runtime: `apps/bartleby/src-tauri/` unit tests
  - Web host: `apps/web/tests/`

## 2) High-Value Paths

- `packages/planner/src/`: scheduling rules.
- `packages/core/src/`: sync, workspace, search, cover, and backup rules.
- `apps/bartleby/src-tauri/src/`: desktop host storage and platform integration.
- `apps/bartleby/src/`: desktop host bootstrap and Tauri adapter wiring.
- `apps/web/src/`: web host bootstrap, core worker, IndexedDB store, and the cross-tab library lock.
- `apps/web/scripts/`: web shell generation, security headers, and the WebAssembly toolchain.
- `packages/frontend/`: shared UI/runtime logic by feature area.
- `scripts/`: style audit, issue sync, Windows helper scripts.
- `STYLEGUIDE.md`: non-negotiable engineering rules (must follow).
- `Issues/`: issue catalog synced to GitHub with `scripts/sync_issues.sh` (`Open/` and `Closed/`).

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
- Give each business rule one owner and call it from there. Scheduling rules belong in `packages/planner/`.
- Keep domain logic free of the DOM, Tauri, storage, and network. Hosts and renderers call the domain; the domain never imports them.
- Convert external data to domain types at the boundary, and make invalid states unrepresentable.
- Reach another domain through its public interface, not its internal files.
- Merge duplicate code only when it is the same rule; code that merely looks alike in two domains may stay separate.

## 4) TypeScript

- Treat lint findings in touched files as merge blockers.
- Keep a type with the domain that owns it. Use `packages/contracts` only for shapes that cross a package or application boundary.

## 5) Error Handling and Runtime Safety

Follow "Runtime and Platform Safety" and "Error Handling" in `STYLEGUIDE.md`.

## 6) Tests and Validation (Required)

Run commands relevant to touched areas before finishing:

- Desktop:
  - `pnpm run lint:desktop`
  - `pnpm run typecheck:desktop`
  - `pnpm run build:desktop`
  - `pnpm run test:desktop`
  - `cargo clippy --manifest-path apps/bartleby/src-tauri/Cargo.toml -- -D warnings`

- Shared core:
  - `cargo test --locked --manifest-path packages/core/Cargo.toml`
  - `cargo clippy --locked --manifest-path packages/core/Cargo.toml --all-targets -- -D warnings`
  - `cargo clippy --locked --manifest-path packages/core/Cargo.toml --target wasm32-unknown-unknown --features wasm -- -D warnings`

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

- Keep changes focused; avoid mixing unrelated refactors with behavior changes.
- Add/adjust tests for new behavior and bug fixes, following the test-driven rules in section 3.
- Update docs in the same change when behavior, command, config, or contract changes.
- When changing a cross-boundary contract, update `packages/contracts` first and do not copy it locally.
- Do not add screenshots to the repository. Keep any UI captures outside the repository and share them in hand-off notes when applicable.
- If you add new tooling checks, wire them into required commands in the same change.
- Release notes live in `changelog/<desktop|website>/<version>.md`, where `desktop` also covers the phone app (notes body only, user-facing, grouped under `## New`, `## Improvements`, `## Fixes`, and `## Chores` for maintenance with no visible effect, such as tooling upgrades or code cleanup, kept to one short line). `pnpm run version:set -- <version>` scaffolds the desktop draft; fill it in and delete the draft marker before pushing. The pre-push hook and the Desktop Release workflow fail on missing or draft notes, and the workflow publishes the file as the GitHub release body and in-app update notes. Add a line to the next version's notes when a change is user-visible.
- The Desktop Release workflow also builds the Android APK and signs it with the `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` repository secrets (a PKCS12 keystore whose key alias is `bartleby`). Never commit the keystore. Android ignores version suffixes such as `-alpha`, so every release must raise the version number itself.
- The project is licensed `0BSD` (`LICENSE`); keep `"license"` in every `package.json` and `Cargo.toml` in sync with it.
- When bundling third-party assets (fonts, icons, images) or adding a dependency that is not permissively licensed, add its license text under `packages/frontend/public/assets/licenses/` and update `THIRD_PARTY_NOTICES.md` in the same change.


## 8) Design

- The app is a dark botanical, editorial design: square, flat, and quiet, with generated landscapes. Follow "Visual design" in `STYLEGUIDE.md`.
- Compose screens from `packages/frontend/styles/components/`; a screen stylesheet only does layout.
- Do not introduce new buttons, windows, or interactive elements without specific design approval.
- Reuse existing design patterns and components whenever possible.

## 9) Completion Checklist

Before handing work back:

- Required validation commands for touched areas pass.
- No `STYLEGUIDE.md` violations introduced.
- Tests updated for behavior changes.
- Docs updated for behavior/config/API/command changes.
- Change intent is clear without reverse-engineering.
