# ISSUE-132: Ship Bartleby mobile apps for Android and iPhone

**Type:** enhancement
**Priority:** P3
**Labels:** `enhancement`, `mobile`

Problem:

Bartleby is only usable as a desktop app. Users cannot check today's reading or log progress from their phone.

Expected:

Bartleby has mobile apps for Android and iPhone that cover the core daily workflow. Android comes first. The phone app shares as much as possible with desktop and syncs with it through ISSUE-016.

Approaches considered:

- **Build the existing Tauri app for Android (chosen).** Reuses the UI, planner, and storage. The cost is adapting a desktop layout to phones.
- **Installable web app.** No stores, but it needs browser storage, search, and cover hosts, and weaker key storage.
- **Native or React Native app.** Best phone feel, but a second UI to build and maintain.

Design:

- `apps/bartleby/` is the only app. Phones use the same frontend, planner, and SQLite state.
- All existing views ship. Kobo database import, window zoom, and the in-app updater stay desktop-only and are hidden on phones.
- Permissions for desktop-only plugins move to a desktop-only capability file.
- `cdylib` and `staticlib` are added to the app library. Measure the desktop build cost; if it is large, find a phone-only way to set them.
- Android system backup is off, so reading data and tokens are not copied to Google.
- Layout changes use the existing design: one column, touch-sized targets, safe areas, and a back button that closes the open dialog first. New controls need design approval.

Order of work:

1. Throwaway spike: launch on Android, add a book with a cover, generate a plan, and restart with data intact. Also test the keystore library and backup export and import.
2. Sync, as described in ISSUE-016, tested between two desktop installs.
3. Production Android host and phone layout.
4. Sideloaded APK used daily alongside desktop.
5. iPhone and store releases, designed separately later.

Definition of done for Android:

- A sideloaded APK covers adding books, Today, logging progress, and viewing the calendar.
- No view scrolls sideways or hides a control at 360 px wide.
- It works offline and keeps data through restarts and app updates.
- It syncs both ways with desktop.
- Desktop behavior is unchanged, and an Android build check is part of required validation.

Definition of done for the whole issue:

- Build and validate the iPhone app.
- Publish to the Google Play Store and Apple App Store.

Not planned for the first release:

- Push notifications, background sync, widgets, or a separate phone UI.

Context:

- `packages/planner/` and `packages/contracts/`
- Related to ISSUE-016, multi-device sync, for sharing progress between desktop and mobile.
