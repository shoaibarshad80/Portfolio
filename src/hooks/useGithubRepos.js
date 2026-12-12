import { useEffect, useState } from "react";
import { GH_USER, SEED_REPOS, ghUsernameFromUrl } from "../data/githubRepos";
import { usePortfolio } from "./usePortfolio";
import { ghProxyUrl, ghNetBlocked, ghNetNoteFailure, ghNetClearFailure } from "../data/ghProxy";

/* ─────────────────────────────────────────────────────────────────────────────
   useGithubRepos (v39) — the /projects GitHub archive's data source.

   Layered like the GitHubActivity feed:
     1. fresh localStorage cache (30 min) → instant paint
     2. live fetch through the site's edge-cached /api/gh proxy (never the
        raw api.github.com — direct calls were the 403 "error loop" on
        rate-limited visitor IPs)
     3. session backoff after any failure (10 min) + stale cache → any-age
        last-known data
     4. baked SEED_REPOS → the archive is NEVER empty (first visit + offline
        + failed network all still render the full catalog)

   Returns RAW API-shaped repos — consumers map them through
   mapGithubRepos() so the card shape stays in one place.
   ──────────────────────────────────────────────────────────────────────────── */

const CACHE_TTL = 30 * 60 * 1000; // 30 min

export function useGithubRepos() {
  // v37 — username is admin-editable (derived from personal.github); per-user
  // cache keys so re-pointing the site never serves the old account's cache.
  const { personal } = usePortfolio();
  const ghUser = ghUsernameFromUrl(personal?.github, GH_USER);
  const cacheKey = `gh-repos-cache-v2:${ghUser}`;
  const [state, setState] = useState(() => ({
    status: "seed", // seed | ok
    stale: false,
    repos: SEED_REPOS,
    syncedAt: null,
  }));

  useEffect(() => {
    let dead = false;

    const load = async () => {
      // 1) fresh cache wins — no network at all
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
        if (cached && Date.now() - cached.ts < CACHE_TTL && Array.isArray(cached.repos)) {
          if (!dead) setState({ status: "ok", stale: false, repos: cached.repos, syncedAt: cached.ts });
          return;
        }
      } catch {
        /* corrupt cache → fall through to the live fetch */
      }

      // 2) session backoff — a recent network failure means the whole GitHub
      // path is down; don't re-spam it on every mount.
      if (ghNetBlocked()) {
        const stale = (() => {
          try {
            return JSON.parse(localStorage.getItem(cacheKey) || "null");
          } catch {
            return null;
          }
        })();
        if (stale?.repos?.length) {
          if (!dead) setState({ status: "ok", stale: true, repos: stale.repos, syncedAt: stale.ts });
          return;
        }
        return; // keep the baked seed — already the initial state
      }

      // 3) background refresh through the edge-cached proxy
      try {
        const res = await fetch(ghProxyUrl("repos", ghUser), {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`GitHub proxy ${res.status}`);
        const raw = await res.json();
        if (!Array.isArray(raw) || raw.length === 0) throw new Error("empty repo list");
        if (dead) return;
        ghNetClearFailure();
        const ts = Date.now();
        setState({ status: "ok", stale: false, repos: raw, syncedAt: ts });
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ ts, repos: raw }));
        } catch {
          /* quota — cache is best-effort */
        }
      } catch {
        // 4) rate-limited / offline → note the failure so nothing else in this
        // session re-attempts for 10 min, then any-age cache, else keep the seed
        ghNetNoteFailure();
        if (dead) return;
        try {
          const stale = JSON.parse(localStorage.getItem(cacheKey) || "null");
          if (stale?.repos?.length) {
            setState({ status: "ok", stale: true, repos: stale.repos, syncedAt: stale.ts });
          }
        } catch {
          /* keep the baked seed — already the initial state */
        }
      }
    };

    // Defer to a macrotask so state updates never happen synchronously in
    // the effect body (same recipe as GitHubActivity).
    const t = setTimeout(load, 0);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [cacheKey, ghUser]);

  return state;
}
