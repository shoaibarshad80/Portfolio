// ─────────────────────────────────────────────────────────────────────────────
// GET /api/gh?res=user|repos|events&user=<github-username>
//
// The cached server-side GitHub proxy — this is what killed the "error loop":
// the browser used to call api.github.com directly, unauthenticated, so every
// visitor on a rate-limited IP (mobile carriers, CGNAT, shared networks)
// got 4× 403 console errors on every page load and the tiles fell back to
// seed data. The proxy fixes it at three layers:
//
//   1. EDGE CACHE  — responses carry `Cache-Control: public, s-maxage=600,
//      stale-while-revalidate=3600`, so Vercel's CDN serves ALL visitors from
//      one cached copy per URL. Upstream api.github.com is hit at most
//      ~6 times/hour per resource — far under the 60/h anonymous budget.
//   2. MEMORY CACHE — a per-lambda-instance copy short-circuits repeat
//      invocations even when the edge cache is cold.
//   3. STALE SERVING — when upstream fails (403/429/network), the last good
//      payload is served with `x-gh-stale: 1` instead of an error. The tiles
//      never blank out.
//
// Optional: set GITHUB_TOKEN on Vercel → requests authenticate (5,000 req/h)
// and private-by-config data becomes available. Never required.
//
// The `user` query is validated against GitHub's username rules so the
// endpoint can never be used as an open proxy: only three fixed resource
// shapes, one account at a time, GET-only.
// ─────────────────────────────────────────────────────────────────────────────

import { error, json, optionsEcho } from "../server/admin/http.js";

const FRESH_MS = 10 * 60 * 1000; // in-memory freshness window (edge s-maxage matches)
const GH_USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

// module-level cache — survives across invocations of the same lambda instance
const memory = new Map(); // key `${res}:${user}` → { ts, data, fetchedAt }

function upstreamUrl(res, user) {
  switch (res) {
    case "user": return `https://api.github.com/users/${user}`;
    case "repos": return `https://api.github.com/users/${user}/repos?sort=pushed&per_page=100`;
    case "events": return `https://api.github.com/users/${user}/events/public?per_page=30`;
    default: return null;
  }
}

function cacheHeaders(res, stale, cacheNote) {
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=600, stale-while-revalidate=3600");
  res.setHeader("x-gh-stale", stale ? "1" : "0");
  if (cacheNote) res.setHeader("x-gh-cache", cacheNote);
  res.setHeader("Access-Control-Allow-Origin", "*");
}

async function fetchUpstream(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-gh-proxy",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    return await fetch(url, { headers, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return optionsEcho(res);
  if (req.method !== "GET") return error(res, 405, "Use GET");

  const q = req.query || {};
  const user = String(q.user || "").trim();
  const resource = String(q.res || "").trim();

  if (!GH_USERNAME.test(user)) return error(res, 400, "Invalid GitHub username.");
  const url = upstreamUrl(resource, user);
  if (!url) return error(res, 400, "Unknown resource — use res=user|repos|events.");

  const key = `${resource}:${user}`;
  const hit = memory.get(key);
  const fresh = hit && Date.now() - hit.ts < FRESH_MS;

  // 1) fresh memory copy → serve immediately (upstream untouched)
  if (fresh) {
    cacheHeaders(res, false, `memory ${Math.floor((Date.now() - hit.ts) / 1000)}s`);
    return json(res, 200, hit.data);
  }

  // 2) revalidate upstream
  try {
    const upstream = await fetchUpstream(url);
    if (upstream.ok) {
      const data = await upstream.json();
      memory.set(key, { ts: Date.now(), data, fetchedAt: Date.now() });
      cacheHeaders(res, false, "miss");
      return json(res, 200, data);
    }
    // upstream hard-failed — fall through to stale serving
    if (hit) {
      cacheHeaders(res, true, `stale (upstream ${upstream.status})`);
      return json(res, 200, hit.data);
    }
    return json(res, 502, { ok: false, error: `GitHub API ${upstream.status} — no cached copy yet.` });
  } catch (err) {
    if (hit) {
      cacheHeaders(res, true, "stale (network error)");
      return json(res, 200, hit.data);
    }
    return json(res, 502, { ok: false, error: err?.message || "GitHub fetch failed — no cached copy yet." });
  }
}
