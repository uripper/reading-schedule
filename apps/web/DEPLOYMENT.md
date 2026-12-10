# Web app deployment

The web app deploys as a separate Cloudflare Worker with static assets. Connect
`uripper/reading-schedule` to a Worker named `web-app-bartleby`; keep the root
directory at the repository root. Cloudflare Workers Builds uses these commands:

- Build: `pnpm run build:web`
- Deploy: `npx wrangler deploy`

Set `BARTLEBY_SUPABASE_URL` and `BARTLEBY_SUPABASE_PUBLISHABLE_KEY` as build
variables. The build generates the Content Security Policy from the Supabase
URL, so those values must be present before the production build. Keep preview
builds off until the production deployment is verified. The root
`wrangler.jsonc` serves `apps/web/dist` and falls back to `index.html` for app
navigation, including `/auth/callback`.

After the Worker deploys, add `app.readbartleby.com` under its custom domains.
Allow `https://app.readbartleby.com/**` as a redirect URL in Supabase Auth.
