# ISSUE-016: Candidate feature - multi-device sync

**Type:** enhancement  
**Priority:** P3  
**Labels:** `enhancement`, `desktop`, `planner`

Problem:

State is local-only; no sync across devices.

Expected:

Opt-in sync model for books, settings, schedule completions, and sessions, tied to a Bartleby account so progress follows the user across devices. It must be secure, cheap, and small to build. Bartleby keeps working fully offline and without an account.

Approaches considered:

- **One snapshot per user on Supabase (chosen).** Fits the single saved snapshot and needs one table. It is not end-to-end encrypted, so signing in is enough to sync and there is no recovery key to lose. Every change uploads the whole snapshot, and merging happens on devices.
- **A database row per book and session.** Smaller uploads, but a second schema to maintain, and the server sees the reading data.
- **A sync engine or CRDT.** Strongest merging, but it replaces the storage layer.

Server:

- One `vaults` table: `user_id` (primary key, deleted with the account), `version`, and size-limited `ciphertext`.
- Row-level security limits signed-in users to their own row. Anonymous users get no access. The app ships only the public key.
- Sign-in uses Google or an email link. There are no passwords.
- A `delete_account` database function removes only the caller's account.

Data protection:

- The snapshot is compressed and travels over HTTPS. The project's administrator can read it; other users cannot.
- The refresh token lives in the operating system's secure storage, and the access token stays in memory. Neither reaches the web view, app state, or logs.
- If secure storage is unavailable, sync stays off. There is no plaintext fallback.
- A device rejects any version older than one it has seen. Data that cannot be decoded changes nothing on either side.
- A content security policy replaces the current `null` setting.

Sync steps (on launch, on resume, and shortly after saves):

1. Download and decode without holding the state lock. Refuse data from a newer app version.
2. Flush pending edits. Wait if a dialog is open.
3. Under the state lock, re-read local data, back it up, merge, validate, raise changed local revisions, and save. Reload the screen.
4. Upload as the next version only if the server still has the downloaded version. Otherwise start again, up to three times.
5. Save the uploaded copy as the base for the next merge.

Network failures keep local changes and retry at the next trigger.

Merge rules, comparing base, local, and remote:

- A value changed on one device takes that change. If both changed it, remote wins, except as below.
- Reading progress (percent, pages, remaining words, status, finish dates) moves as a group; the newer `progress_updated_at` wins.
- A record deleted on one device and edited on the other is kept. A workspace stays while any kept book needs it.
- Books match by ID across all workspaces, so a move cannot duplicate one. Sessions match by ID; completions and blocked days by key; schedule rows by date, session index, and book ID.
- If both devices changed the schedule, rows are merged and the workspace is marked for replanning. The schedule must sync because it holds manual sessions and reading history.
- Links to missing books are cleared. If merged "after" links form a loop, the remote links are used.

Local only: cover file paths, Kobo path and sync settings, active workspace, revisions, and zoom. Covers download again from their URL; uploaded covers do not sync in the first release.

First sign-in: with no cloud copy, upload. With no local books, download. With books on both sides, ask which to keep and back up the local copy first.

Settings screen: a Sync section with sign in, status, sign out, and delete account. Its design needs approval before it is built. Signing out removes the tokens but keeps local books.

Order of work:

1. Merge rules in Rust, test-first, with no network or storage.
2. Snapshot format, test-first.
3. Supabase table and access tests, including one user trying to reach another's row.
4. Sync steps and Settings, tested between two desktop installs.

Definition of done:

- Two devices edited offline end up with the same data, with nothing lost except the stated conflict losers.
- Tests cover every merge rule, damaged data, old versions, competing uploads, and interrupted syncs.
- One account cannot read or change another account's library.
- A user can sign in, sign out, and delete their account inside Bartleby.

Not planned for the first release:

- Realtime or background sync, sharing, uploaded cover sync, and removing a single lost device.

Open risks:

- The free Supabase plan pauses after a week of low activity.
- Email links for other people need an SMTP provider.
- Android keystore support still needs to be verified in the ISSUE-132 spike.
