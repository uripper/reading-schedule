# ISSUE-148: Launch Bartleby as a web app at app.readbartleby.com

**Type:** enhancement
**Priority:** P2
**Labels:** `enhancement`, `web`

Problem:

Bartleby needs an install today. The website demo runs the shared frontend in a browser, but it is a sandbox: no account, no sync, no workspaces, no book search, and no backups. Someone on a work computer or a Chromebook cannot use their real library.

Expected:

`app.readbartleby.com` is the full Bartleby, with every rule written once and shared with desktop and phone. A reader can use it signed out with data kept in the browser, or sign in and sync both ways with their other devices. The demo is removed and `/demo.html` sends visitors to the app.

Approaches considered:

- **One Rust core, two hosts (chosen).** Move everything in `apps/bartleby/src-tauri/` that does not need Tauri into a shared crate and compile it to WASM for the browser. The browser exposes the same command names the desktop `invoke` calls already use, so the TypeScript adapters are shared too. The cost is the crate split; the payoff is that sync, workspace, and search rules have one owner.
- **Shared Rust rules, TypeScript network.** Only the pure rules go to WASM, and sign-in and sync calls use `supabase-js`. Less plumbing, but the sync engine (fetch, merge, conditional upload, retry on conflict) would exist twice and drift.
- **Port the rules to TypeScript.** Every rule twice. Rejected.
- **Rust on a server.** Adds hosting to run and loses offline use. Rejected.

Scope:

- Everything desktop has, except: Kobo database import (browsers cannot watch a mounted file and SQLite does not build for browser WASM without extra work; Kobo progress still reaches the web through sync), window zoom (the browser owns it), and the in-app updater (a website is always current). These are hidden because the web host does not provide them, which the shared frontend already handles.
- Signed out works like desktop: data stays in this browser. Signing in uses the existing first-sync choice.

Design:

1. **Shared core crate, `packages/core/`.** Depends on `packages/planner/`. Takes the platform-free code from `src-tauri`: `workspace_model`, the workspace rules (`lifecycle`, `save`, `transfer`, `catalog`, `completion`, `requests`), the sync rules and engine (`merge`, `initial`, `portable`, `base` rules, `snapshot`, `record_order`, `auth`, `auth_flow`, `vault`, `engine`), `book_search`, the state migrations and JSON parsing, the pure parts of `data_archive`, `plan_cache`, `plan_response`, and cover processing. Tests move with the code they cover. `src-tauri` keeps only Tauri commands, SQLite and file storage, the keyring, deep links, Kobo, zoom, and the updater.
2. **Two seams, one per platform need.**
   - `LibraryStore`: load and save the whole app-state JSON value and the sync base. Desktop: the existing SQLite/JSON store. Web: one IndexedDB record each.
   - `CredentialStore`: load, save, and clear the stored session and pending sign-in attempt. Desktop: keyring. Web: IndexedDB.
   - HTTP stays `reqwest`, which uses `fetch` on `wasm32`. Request timeouts are not available there; the web build relies on browser defaults.
   - Sign-in redirect URLs come from the host: `bartleby://auth/callback` on desktop, `https://app.readbartleby.com/auth/callback` on web. `callback_code` checks against the host's base instead of a hardcoded scheme.
   - Supabase URL and publishable key keep using `option_env!` at build time, set in the web build environment too.
3. **One command table.** The command names in `apps/bartleby/src/runtime/tauri-commands.ts` move to `packages/contracts` as the host command list. Tauri commands become one-line calls into the core. The core's `wasm` feature exports `invoke(command, argsJson)` that dispatches the same names. A test fails if any contract command has no web handler, except the desktop-only ones listed above.
4. **Shared TypeScript adapters.** `tauri-planner-api.ts`, `tauri-workspace-api.ts`, `tauri-search-api.ts`, and `account/account-sync.ts` move into `packages/frontend/` (host-neutral names) and take an injected host: `invoke`, `resolveCoverSrc`, `openUrl`, and an `onSignInLink` subscription. Desktop passes Tauri's `invoke`, `convertFileSrc`, opener, and deep-link listener.
5. **Web host, `apps/web/`.** Contains only:
   - `index.html` and a boot file that installs the shared adapters and loads the shared renderer.
   - A Web Worker that loads the core WASM and answers `invoke` messages, so planning and merges never block the page.
   - IndexedDB implementations of the two stores.
   - Sign-in callback: on load at `/auth/callback`, pass the URL to `account_complete_sign_in`, then replace the address with `/`.
   - Each tab's worker keeps an in-memory copy of the library, so every command that reads or writes it runs under one Web Locks lock: reload from IndexedDB, run, write back. Two open tabs never overwrite each other or sync at once, and a stale save still fails the revision check in `workspaces/save.rs` and goes through existing save recovery.
   - Covers: downloaded covers keep their remote URL. Uploaded covers are shrunk by the core and kept as a data URL in `cover_local_path`, which sync already strips, same as desktop.
   - Backups: export downloads a file through the browser; import uses a file input. `saveAppData` is not provided, which the contract already allows.
6. **Hosting.** A second Cloudflare Pages project builds `apps/web/` and serves `app.readbartleby.com`, with a fallback so `/auth/callback` loads the app and a `_headers` file with a strict Content Security Policy (session tokens live in the page, so script injection is the main risk). Supabase's redirect allow-list gains `https://app.readbartleby.com/**`.
7. **Remove the demo.** Delete `apps/website/src/demo/`, `demo.html`, the demo build step, and their tests. Move the WASM toolchain script (`demo-toolchain.mjs`) to `apps/web/`. `/demo.html` redirects to `https://app.readbartleby.com` through `_redirects`. Existing "demo" links on the site point at the app with updated text; no new buttons.

Order of work (desktop stays green after every step):

1. Spike, thrown away: build a crate using `reqwest` for `wasm32-unknown-unknown`, call Open Library and Supabase from a page, and confirm the Cloudflare Pages build image can install Rust and `wasm-bindgen`. If Pages cannot, build in a GitHub Action and deploy with Wrangler.
2. Create `packages/core/` and move the pure modules with their tests. No behavior change.
3. Add the two store seams and the host-provided redirect URL; desktop implements them with today's code.
4. Move the command list to contracts and the TS adapters to the shared frontend with an injected host.
5. Add the WASM `invoke` dispatcher and its coverage test.
6. Build `apps/web/`, wire `lint`, `typecheck`, `test`, and `build` for it into the root scripts and `ci:local`, and deploy to a Pages preview.
7. Sign in on the preview, sync both ways with a desktop install, then point `app.readbartleby.com` at it.
8. Remove the demo and add the redirect.

Definition of done:

- On `app.readbartleby.com`, a reader can add books with search and covers, use Today, log progress, view the calendar, manage workspaces, and export and import a backup.
- Data survives reloads and browser restarts.
- Signing in with email link or Google syncs both ways with desktop and Android.
- Two tabs open at once do not lose changes.
- Desktop and Android behavior is unchanged, and their required validation passes.
- Web checks run in `ci:local`.
- `/demo.html` redirects to the app, and no demo code remains.
- Release notes: a `changelog/website/` entry for the launch and a desktop `## Chores` line for the core split.

Not planned for the first release:

- Kobo import, offline use before the first load (service worker), install prompts, or push notifications.

Context:

- `apps/bartleby/src-tauri/src/`, `apps/bartleby/src/runtime/`, `apps/bartleby/src/account/`
- `apps/website/src/demo/` (replaced), `packages/planner/`, `packages/contracts/`
- Follows ISSUE-132 (phone apps) and the account sync work.
