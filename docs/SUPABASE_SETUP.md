# Supabase CMS — go live in 5 minutes

The portfolio ships with a complete Supabase persistence driver. When it is
configured, every admin save and media upload goes **live instantly** — no
rebuild, no redeploy. This is the recommended backend (priority:
Supabase → GitHub → local disk).

## What you need

- A free Supabase project (supabase.com — no card needed)
- 2 environment variables on Vercel

## Steps

1. **Create the project** at supabase.com (free tier is enough).
2. **Copy the keys**: Supabase → *Project Settings → API* →
   - `Project URL` → this becomes `SUPABASE_URL`
   - `service_role` secret key → this becomes `SUPABASE_SERVICE_KEY`
3. **Set the env vars** in Vercel → your project → *Settings → Environment
   Variables*:
   ```text
   SUPABASE_URL         = https://xxxx.supabase.co
   SUPABASE_SERVICE_KEY = eyJ…        (service_role — server only, NEVER commit)
   ```
4. **Redeploy** (Vercel → Deployments → ⋯ → Redeploy).
5. **Verify**: open `/admin` → Settings → *Supabase — instant CMS* → click
   **“Test connection now”**. The badge turns `● connected` and the probe
   reports bucket + content round-trip latency.

That's it. The public `portfolio` Storage bucket is **created automatically**
on first write — no SQL to run.

## What lives in Supabase

| Object path | Purpose |
| --- | --- |
| `data/content.json` | Canonical site content (all sections, incl. certificates) |
| `data/messages.json` | Contact-form inbox |
| `uploads/*` | Hero media, project screenshots, certificate scans |
| `data/.healthcheck` | Written/read by the admin connection test |

Public objects are served straight from Supabase's CDN, so an uploaded hero
video or certificate scan appears the moment the upload finishes.

## How the site reads it

The public site bundles `src/data/content.json` at build time for instant
first paint, then fetches `/api/content` on load — which serves the Supabase
copy when configured. Admin saves therefore update **every visitor's page
without a rebuild**. When a `GITHUB_TOKEN` is also set on Vercel, saves are
additionally mirrored to the repo so future rebuilds bundle fresh data.

## Security notes

- `SUPABASE_SERVICE_KEY` is a **server-side secret**: it lives only in Vercel
  env vars and in `server/admin/supabase.js` usage — never in the browser, never
  in git.
- All write endpoints are gated by the admin bearer token (`/api/auth`).
- Rotate the service key from Supabase → Settings → API if it ever leaks.
