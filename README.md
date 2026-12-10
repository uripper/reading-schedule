# Habits

Neobrutalist habit tracker for Android, built for Tiny Habits. Expo + Expo Router + neobrutalism-native.

## Run on your phone (quickest)

1. Install **Expo Go** from the Play Store.
2. Run:

   ```bash
   npm install
   ```

   ```bash
   npx expo start --tunnel
   ```

3. Scan the QR code with Expo Go. (`--tunnel` is needed from WSL because the phone can't reach WSL's network directly.)

## Sign-in and sync (optional)

Without this the app works offline on one device. With it, the Account tab signs in with Google or an email link and keeps devices in sync.

1. Create a free project at [supabase.com](https://supabase.com).
2. SQL Editor → run [`supabase/schema.sql`](supabase/schema.sql).
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable (anon) key from Project Settings → API.
4. Authentication → URL Configuration → Redirect URLs: add `habittrack://**` (APK) and `exp://**` (Expo Go). For the web build add its URL too, e.g. `http://localhost:8081/**`.
5. Google: Authentication → Sign In / Providers → Google. Create an OAuth client ID (type *Web application*) in Google Cloud Console → APIs & Services → Credentials, add the callback URL Supabase shows as an authorized redirect URI, and paste the client ID and secret into Supabase.
6. For EAS builds, add the two `EXPO_PUBLIC_…` values as EAS environment variables (`npx eas-cli@latest env:create`) so the APK gets them.

## Install as a real app (APK)

```bash
npx eas-cli@latest build -p android --profile preview
```

This needs a free Expo account. Open the link it prints on your phone to install the APK.

## Develop

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npx expo lint
```

See `AGENTS.md` for requirements, design and copy rules, and architecture.
