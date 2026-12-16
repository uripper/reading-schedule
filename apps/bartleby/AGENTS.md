# AGENTS.md — Bartleby

Bartleby-specific guidance. The suite-wide rules in the root `AGENTS.md` and `STYLEGUIDE.md` apply too. Paths here are relative to `apps/bartleby/`; run commands from this folder or with `pnpm -C apps/bartleby run <script>`.

## 1) Project Snapshot

- Product: Bartleby reading scheduler.
- Desktop host: Tauri app in `desktop/`.
- Web host: browser app in `web/`, deployed as the `web-app-bartleby` Cloudflare Worker (`web/wrangler.jsonc`) at `app.readbartleby.com`; it runs `core` as WebAssembly in a worker and keeps the library in IndexedDB.
- Website: `website/`, deployed as the `website-bartleby` Cloudflare Worker (`website/wrangler.jsonc`) at `readbartleby.com`.
- Shared web frontend source of truth: `frontend/`.
- Planner source of truth: Rust crate in `planner/`, shared by desktop and browser hosts.
- Sync, workspace, search, cover, and backup rules: Rust crate in `core/`.
- Desktop storage, keyring, Kobo, zoom, and updater host: `desktop/src-tauri/`.
- Version: `package.json` here is the canonical Bartleby version; `pnpm run version:set -- <version>` updates every Bartleby package.
- Tests:
  - Shared frontend: `frontend/tests/`
  - Planner: `planner/` unit tests
  - Shared core: `core/` unit tests
  - Native desktop/runtime: `desktop/src-tauri/` unit tests
  - Web host: `web/tests/`

## 2) High-Value Paths

- `planner/src/`: scheduling rules.
- `core/src/`: sync, workspace, search, cover, and backup rules.
- `desktop/src-tauri/src/`: desktop host storage and platform integration.
- `desktop/src/`: desktop host bootstrap and Tauri adapter wiring.
- `web/src/`: web host bootstrap, core worker, IndexedDB store, and the cross-tab library lock.
- `web/scripts/`: web shell generation, security headers, and the WebAssembly toolchain.
- `frontend/`: shared UI/runtime logic by feature area.
- `scripts/`: version, release notes, dependency parity, and issue sync.
- `desktop/scripts/`: Windows helper scripts.
- `issues/`: issue catalog synced to GitHub with `scripts/sync_issues.sh` (`Open/` and `Closed/`).
- `changelog/`: release notes per target and version.

## 3) Domain

- Domains: planning, library, calendar, book search, sync, workspaces.
- Scheduling rules belong in `planner/`.
- Keep a type with the domain that owns it. Use `contracts` only for shapes that cross a package or application boundary.

## 4) Tests and Validation (Required)

Run commands relevant to touched areas before finishing:

- Desktop:
  - `pnpm run lint:desktop`
  - `pnpm run typecheck:desktop`
  - `pnpm run build:desktop`
  - `pnpm run test:desktop`
  - `pnpm run dev:desktop` to run the app locally

- Shared core:
  - `cargo test --locked --manifest-path core/Cargo.toml`
  - `cargo clippy --locked --manifest-path core/Cargo.toml --all-targets -- -D warnings`
  - `cargo clippy --locked --manifest-path core/Cargo.toml --target wasm32-unknown-unknown --features wasm -- -D warnings`

- Web:
  - `pnpm run lint:web`
  - `pnpm run typecheck:web`
  - `pnpm run build:web` (needs the `wasm32-unknown-unknown` Rust target and the pinned `wasm-bindgen` CLI)
  - `pnpm run test:web`
  - `pnpm run dev:web` to run the app locally

- Website:
  - `pnpm run lint:website`
  - `pnpm run typecheck:website`
  - `pnpm run build:website`
  - `pnpm run test:website`
  - `pnpm run dev:website` for standard preview
  - `pnpm run dev:website:hot` for Vite hot reload

- Everything Bartleby: `pnpm run ci:extended`.

## 5) Design

- The app is a dark editorial design with botanical greens, pink accents, book covers, and generated topographic landscapes. Its surfaces are square, flat, and quiet.
- Compose screens from the shared components in `packages/design-system/styles/components/` and Bartleby's own in `frontend/styles/components/`; a screen stylesheet only does layout.
- Do not introduce new buttons, windows, or interactive elements without specific design approval.
- Reuse existing design patterns and components whenever possible.

### Visual design

A dark, literary design around book covers and generated topographic landscapes. Pine and sage greens color the interface; pink marks actions and progress. Surfaces have square corners, thin edges, and flat fills, with no decorative copy or badges.

- **Source of truth.** Colors live in `apps/bartleby/frontend/styles/palette.css`; `apps/bartleby/frontend/tokens/dtcg.tokens.json` turns them into the `--app-*` roles, sizes, spacing, and breakpoints that stylesheets use. Each control is defined once: shared ones (with the fonts, icons, and foundation) in `packages/design-system/styles/`, book-specific ones in `frontend/styles/components/`; `styles/screens/` only lays them out. Stylelint rejects colors, type, and breakpoints from anywhere else.
- **Type.** Grenze sets book titles (`.book-name`), Ruda everything else. No text is under 16px; tell secondary text apart by color or weight. Lengths are rem, because the root grows on windows wider than 2000px; only lines and covers are px.
- **Three depths.** Page (`--app-background`), then item (`--app-surface`), then control (`--app-raised`). Never a box in a box in a box.
- **One item, one surface.** Each book, session, or group is an `.item`, parted from the next by a gap. One-pixel rules only part rows inside a group or edge a header, navigation, or dialog band.
- **Button tiers.** `.btn-primary` is the one pink action of a view; `.btn-secondary`, in sage, is the main action of a repeated item; a plain `.btn` is outlined; `.btn-quiet` is text, for Cancel and its like. Screens place buttons; only `button.css` sizes them.
- **Editable or not.** What can be edited sits in a raised well. A read-only value has no well and no underline.
- **Pink** means a primary action, selection, progress, or focus. Selection, completion, and off states also change in shape or word, never in hue alone.
- **Ticks** (`.ruler`) mean pages read in a book. Any other share is a `.meter` or a number.
- **Covers** keep their own shape: never cropped, never above 600x900px, and never enlarged past their own pixels except a hero's 240px floor. Only the selected book tilts.
- **Artwork.** `src/renderer/artwork/` draws the same contour landscape for a book every time: `artwork-seed.ts` derives its seed from the book's details, `artwork-plan.ts` and `terrain.ts` shape it, and the colors come from the cover (`artwork-cover-palette.ts`) or a built-in palette. It is drawn off the main thread.
- **Layout.** Breakpoints are 1320px, 920px (bottom navigation), and 480px. Touch targets are at least 44px. Check 320px and 3840px wide.
- **Squint test.** Blur a screenshot by 8px: you should still be able to count the items, find the primary action, and see where each section starts.
