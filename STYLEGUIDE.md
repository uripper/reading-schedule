# Bartleby Engineering Style Guide

Design rules for `apps/`, `packages/`, and `scripts/`. Each rule lives in one place:

- `vite.config.ts` and `stylelint.config.mjs` own everything a linter can check. They are not restated here.
- This guide owns the rules that need judgment.
- `AGENTS.md` owns the workflow, including test-driven development and domain-driven design.

## Merge Blockers

A change must not merge if:

- A required lint, typecheck, or test command fails.
- A `tsconfig` change weakens `strict`, `noImplicitAny`, or `strictNullChecks` without approval.
- A behavior change is missing tests, or a contract or configuration change is missing docs.
- It breaks a rule in this guide without a stated reason.

## Code Rules

### Functions and Modules

- One function does one job. Use early returns instead of deep nesting.
- Extract a helper when it names a concept or is reused, not only to lower a metric.
- Keep files under 300 lines of code. Small focused modules are fine; there is no minimum.
- Split by responsibility, not by arbitrary type groupings.
- Do not add barrel files. Import from the module that defines the name.
- Name new files in kebab-case.
- Annotate the return type of functions with several return branches.
- Do not declare functions inside blocks.
- Group shorthand properties at the start or end of an object literal.

### Control Flow and Constants

- A ternary may choose between two simple values. Use `if`/`else` for anything more.
- Replace non-trivial numeric literals with named constants that include units (`MS_PER_SECOND`), kept close to their use.
- Use CONSTANT_CASE for new module-level constants and camelCase for new local ones. Older code uses CONSTANT_CASE for both; match the file you are editing.

### Naming

- Use descriptive names in the language of the problem domain, not unexplained abbreviations or implementation details.
- Include units in variable names (`durationMs`, `minutesPerDay`).
- Use clear boolean names (`isComplete`, `hasDeadline`, `canPersist`).

### Type Design (TypeScript)

- Prefer types that always represent valid states. Model state transitions explicitly instead of allowing impossible combinations.
- Push `null`/`undefined` values to the perimeter of your types and APIs. Avoid spreading nullable values deeply through internal domain models.
- Prefer unions of interfaces to interfaces with union-typed fields for stateful/domain modeling.
- Limit the use of optional properties. Do not use large "option bags" as a substitute for explicit state modeling.
- Prefer more precise alternatives to broad string types for constrained values (literal unions, template literal types, branded/distinct types when justified).
- Use `Record<...>` for exhaustive key-to-value mappings (labels, status renderers, config maps) when the keyspace is known and should stay in sync.
- Prefer `interface` for object-shaped types when either `type` or `interface` would work; use `type` when you need unions/intersections/tuples/aliases or when it is more ergonomic.
- Keep a type with the domain that owns it. Put it in `apps/bartleby/contracts` only when it crosses a package or application boundary, and never put DOM or host types there.
- Define each cross-boundary shape once, in `apps/bartleby/contracts`, and import it everywhere else.
- Export named types that appear in a module's public API.

### Runtime and Platform Safety

- Prefer `globalThis` over `window` for global APIs.
- Do not cast `globalThis` to `Window`; type only the specific global members you need.
- Validate external input at boundaries.
- Fail fast on invalid state with actionable messages.
- Treat values from untyped/external sources as `unknown` until validated/narrowed.
- Use `readonly` on parameters, properties, and arrays when mutation is not intended (especially function parameters and shared state inputs). Note: `readonly` is shallow; use deeper strategies when needed.

### Error Handling

- Do not silently swallow exceptions. A `catch` must recover with context or rethrow with context.
- User-visible errors must be actionable. In renderer code, prefer announcements, status text, or typed errors over console output.

### TypeScript Practice

- Prefer type annotations and narrowing to type assertions. Hide an unavoidable assertion inside a small typed helper.
- For intentional fire-and-forget promises, attach `.catch(...)`.
- Prefer optional chaining and `??=` when equivalent.
- Do not chain mutating `.sort()` inside expressions; use `.toSorted(...)`. Compare strings with `localeCompare`.
- Narrow unknown values before converting them to strings.
- Prefer ECMAScript features over TypeScript-only ones when both work.

## Visual Design

A dark, literary design around book covers and generated landscapes: square corners, thin edges, flat fills, no decorative copy or badges.

- **Source of truth.** Colors live in `apps/bartleby/frontend/styles/palette.css`; `apps/bartleby/frontend/tokens/dtcg.tokens.json` turns them into the `--app-*` roles, sizes, spacing, and breakpoints that stylesheets use. `styles/components/` defines each control once; `styles/screens/` only lays them out. Stylelint rejects colors, type, and breakpoints from anywhere else.
- **Type.** Grenze sets book titles (`.book-name`), Ruda everything else. No text is under 16px; tell secondary text apart by color or weight. Lengths are rem, because the root grows on windows wider than 2000px; only lines and covers are px.
- **Three depths.** Page (`--app-background`), then item (`--app-surface`), then control (`--app-raised`). Never a box in a box in a box.
- **One item, one surface.** Each book, session, or group is an `.item`, parted from the next by a gap. One-pixel rules only part rows inside a group or edge a header, navigation, or dialog band.
- **Button tiers.** `.btn-primary` is the one pink action of a view; `.btn-secondary`, in sage, is the main action of a repeated item; a plain `.btn` is outlined; `.btn-quiet` is text, for Cancel and its like. Screens place buttons; only `button.css` sizes them.
- **Editable or not.** What can be edited sits in a raised well. A read-only value has no well and no underline.
- **Pink** means a primary action, selection, progress, or focus. Selection, completion, and off states also change in shape or word, never in hue alone.
- **Ticks** (`.ruler`) mean pages read in a book. Any other share is a `.meter` or a number.
- **Covers** keep their own shape: never cropped, never above 600x900px, and never enlarged past their own pixels except a hero's 240px floor. Only the selected book tilts.
- **Artwork.** `src/renderer/artwork/` grows the same landscape for a book every time: `artwork-seed.ts` seeds it from the book's details, `artwork-plan.ts` and `terrain.ts` shape it, and the colors come from the cover (`artwork-cover-palette.ts`) or a built-in palette. It is drawn off the main thread.
- **Layout.** Breakpoints are 1320px, 920px (bottom navigation), and 480px. Touch targets are at least 44px. Check 320px and 3840px wide.
- **Squint test.** Blur a screenshot by 8px: you should still be able to count the items, find the primary action, and see where each section starts.

## Documentation Policy

- Update docs in the same PR when changing user-visible behavior, commands, configuration formats, or contracts.

### Code Documentation

- Start each module with a short doc comment stating its responsibility.
- Document an exported function, class, or type when its name and signature do not already explain it.
- Comment on why: intent, constraints, and surprising choices. Do not narrate the code or its edit history.
- Put comments on the line above the code, not at the end of it.
- Do not repeat types in TSDoc. Use `@deprecated` on deprecated APIs.

## Required Validation Commands

Run all commands relevant to touched areas before merge. If you add a checker, wire it into a required command in the same change.

### TypeScript workspace tooling

Install the pinned tools with `pnpm install --frozen-lockfile` from the
workspace root. Use Node 22.18+ on the Node 22 line, Node 24.11+ on the Node 24
line, or Node 26+. The workspace provides the Vite+ CLI through `pnpm exec vp`.

- `pnpm run check:typescript` runs type-aware Oxlint through Vite+.
  `pnpm run format:typescript` applies Oxfmt and sorts imports.
- `ci:local`, which the pre-push hook runs, also runs the desktop tests and
  `duplication:check`, which fails when TypeScript duplication passes the
  threshold in `.jscpd.json`.
- `ci:local` builds the shared contracts before running type-aware Oxlint so
  workspace consumers can resolve their declarations. It checks formatting,
  CSS through Stylelint, and HTML through HTML Validate. The shared shell and
  its desktop derivative use stable markup for host generation and are
  validated as HTML.
- Oxlint enforces declaration naming and cognitive and cyclomatic complexity.
  Function length and several rules with broader diagnostics, including
  nullish coalescing and unnecessary conditions, report warnings. Review
  object keys, interface members, and attribute ordering manually.
- Root scripts use Vite+ to dispatch package tasks. The desktop webview,
  website, and shared renderer bundle build through `vp build`.
- Keep the package-specific TypeScript checks and Node test commands below.
  The shared packages also use `tsc` to emit modules and declarations.

### Desktop

- `pnpm run lint:desktop`
- `pnpm run typecheck:desktop`
- `pnpm run build:desktop`
- `pnpm run test:desktop`
- `cargo clippy --manifest-path apps/bartleby/desktop/src-tauri/Cargo.toml -- -D warnings`

### Website

- `pnpm -C apps/bartleby/website run lint`
- `pnpm -C apps/bartleby/website run typecheck`
- `pnpm -C apps/bartleby/website run build`
- `pnpm -C apps/bartleby/website run test`
- `pnpm run dev:website` for standard preview
- `pnpm run dev:website:hot` for Vite hot reload

### Style audit

`pnpm run styleaudit` fails on files over 300 lines of code and on type coverage below 90%. It also reports frontend test coverage.
