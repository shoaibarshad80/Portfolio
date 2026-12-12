/* ─────────────────────────────────────────────────────────────────────────────
   ghProxy — the single network path for all GitHub data on the site.

   v39: the browser never talks to api.github.com directly anymore. Direct,
   unauthenticated calls were the "error loop": every visitor on a
   rate-limited IP (mobile carriers, CGNAT, shared office networks — 60 req/h
   per IP, shared by whoever NATs with them) got a wall of 403 console errors
   on every load, and every navigation repeated the dance.

   The client instead hits the site's own /api/gh proxy, which is edge-cached
   (s-maxage=600) so ALL visitors share one upstream call per 10 minutes —
   anonymous budget is never an issue again.

   Session backoff: when even the proxy fails (offline preview, static host),
   failures are remembered in sessionStorage for 10 minutes so no component
   re-attempts on every route change — the layered fallbacks (localStorage
   cache → baked seed data) keep the UI populated meanwhile.
   ──────────────────────────────────────────────────────────────────────────── */

const BACKOFF_MS = 10 * 60 * 1000;
const BACKOFF_KEY = "gh-net-backoff-v1";

export const ghProxyUrl = (resource, user) =>
  `/api/gh?res=${resource}&user=${encodeURIComponent(user)}`;

export function ghNetBlocked() {
  try {
    const ts = Number(sessionStorage.getItem(BACKOFF_KEY) || 0);
    return ts > 0 && Date.now() - ts < BACKOFF_MS;
  } catch {
    return false; // sessionStorage unavailable → just try
  }
}

export function ghNetNoteFailure() {
  try {
    sessionStorage.setItem(BACKOFF_KEY, String(Date.now()));
  } catch { /* best-effort */ }
}

export function ghNetClearFailure() {
  try {
    sessionStorage.removeItem(BACKOFF_KEY);
  } catch { /* best-effort */ }
}

export const GH_BACKOFF_MS = BACKOFF_MS;
