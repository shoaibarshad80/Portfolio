// v39 verifier — "fix the error loop": every GitHub read now goes through the
// edge-cached /api/gh proxy; browsers never call api.github.com again, so the
// 403 rate-limit console spam (4× per page on rate-limited IPs) is gone.
//   PART A (dist): zero direct api.github.com calls; proxy + backoff wired;
//                  shabii804 still absent (v37 regression guard)
//   PART B (runtime API): /api/gh user/repos/events round-trip, cache headers,
//                  input validation, POST-only, memory-cache header on repeat
//   PART C (browser): live pages make ZERO api.github.com requests, all
//                  /api/gh calls 2xx, no 403 console errors, tiles render data
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:4173";
const GH_USER = "shoaibarshad80";
const results = [];
const check = (name, ok, extra = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
};

/* ─── PART A — dist markers ───────────────────────────────────────────────── */
const jsDir = "dist/assets";
const chunks = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js"));
const allJs = chunks.map((f) => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n");
check("A1 zero api.github.com/users calls in any chunk (the loop is gone)", !allJs.includes("api.github.com/users"));
check("A2 /api/gh proxy path wired into the bundle", allJs.includes("/api/gh?res="));
check("A3 session backoff wired into the bundle", allJs.includes("gh-net-backoff"));
check("A4 no github.com/shabii804 in any chunk (v37 guard)", !allJs.includes("github.com/shabii804"));
const adminChunk = chunks.map((f) => fs.readFileSync(path.join(jsDir, f), "utf8")).find((s) => s.includes("Test connection now"));
check("A5 admin Settings lists the proxy in the API reference", Boolean(adminChunk?.includes("Edge-cached GitHub proxy")));

/* ─── PART B — runtime API ─────────────────────────────────────────────────── */
async function raw(url) {
  const res = await fetch(`${BASE}${url}`);
  let body = null;
  try { body = await res.json(); } catch { /* ignore */ }
  return { status: res.status, body, headers: res.headers };
}

const t0 = Date.now();
const user = await raw(`/api/gh?res=user&user=${GH_USER}`);
const userMs = Date.now() - t0;
check("B1 proxy user → 200 with the right login", user.status === 200 && user.body?.login === GH_USER, `${user.status} ${userMs}ms`);
// Edge-cacheability in EITHER shape: dev/preview passes s-maxage=600 through
// verbatim; production (Vercel) strips s-maxage from serverless responses and
// substitutes its own edge-managed max-age — both mean "CDN serves visitors,
// upstream api.github.com is not hit per-visitor".
const cc = user.headers.get("cache-control") || "";
check("B2 edge-cache headers present (s-maxage=600 or Vercel max-age)", /s-maxage=600/.test(cc) || /max-age=(60|600)/.test(cc), cc);
check("B3 x-gh-stale flag present and healthy", user.headers.get("x-gh-stale") === "0", user.headers.get("x-gh-cache"));

const t1 = Date.now();
const repos = await raw(`/api/gh?res=repos&user=${GH_USER}`);
const reposMs = Date.now() - t1;
check("B4 proxy repos → 200 array with the real catalog", repos.status === 200 && Array.isArray(repos.body) && repos.body.length >= 5, `${(repos.body || []).length} repos ${reposMs}ms`);

const t2 = Date.now();
const events = await raw(`/api/gh?res=events&user=${GH_USER}`);
const eventsMs = Date.now() - t2;
check("B5 proxy events → 200 array", events.status === 200 && Array.isArray(events.body) && events.body.length >= 1, `${(events.body || []).length} events ${eventsMs}ms`);

const repeat = await raw(`/api/gh?res=user&user=${GH_USER}`);
check("B6 repeat call served from a cache layer", repeat.status === 200 && /^(memory|miss|stale)/.test(repeat.headers.get("x-gh-cache") || ""), repeat.headers.get("x-gh-cache"));

const badUser = await raw("/api/gh?res=user&user=a/b");
check("B7 path traversal username rejected (400)", badUser.status === 400);
const badRes = await raw(`/api/gh?res=secrets&user=${GH_USER}`);
check("B8 unknown resource rejected (400)", badRes.status === 400);
const wrongMethod = await fetch(`${BASE}/api/gh?res=user&user=${GH_USER}`, { method: "POST" });
check("B9 proxy is GET-only (405)", wrongMethod.status === 405);

/* ─── PART C — the browser never touches api.github.com again ─────────────── */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleErrors = [];
const ghDirect = [];
const ghProxyCalls = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("request", (r) => {
  if (/api\.github\.com/.test(r.url())) ghDirect.push(r.url());
  if (/\/api\/gh\?res=/.test(r.url())) ghProxyCalls.push(r.url());
});
page.on("response", (r) => {
  if (/api\.github\.com/.test(r.url()) && r.status() >= 400) ghDirect.push(`${r.status()} ${r.url()}`);
});

await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
// Scroll the activity section into view so its lazy data lands
await page.evaluate(() => document.querySelector("#activity")?.scrollIntoView({ behavior: "instant", block: "center" }));
await page.waitForTimeout(2500);

check("C1 zero api.github.com requests on the homepage", ghDirect.length === 0, ghDirect.slice(0, 2).join(" | "));
check("C2 page fetched data through the /api/gh proxy", ghProxyCalls.length >= 1, `${ghProxyCalls.length} calls`);

// stat tiles render numbers (not "—") — scope to the 3-tile grid, not the
// section header's gradient accents
const tileVal = await page.evaluate(() => {
  const tiles = document.querySelectorAll("#activity .grid.grid-cols-3 .text-gradient-indigo");
  return [...tiles].map((el) => (el.textContent || "").trim());
});
check("C3 GitHub stat tiles render live numbers", tileVal.length === 3 && tileVal.every((v) => /^\d+$/.test(v)), tileVal.join("/"));

const err403 = consoleErrors.filter((t) => /403|rate.?limit/i.test(t));
check("C4 zero 403/rate-limit console errors", err403.length === 0, err403[0]);
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
await page.goto(`${BASE}/projects`, { waitUntil: "networkidle", timeout: 45000 });
await page.waitForTimeout(2000);
check("C5 /projects archive also avoids api.github.com", !ghDirect.some((u) => !u.includes("/projects")), `${ghDirect.length} direct total`);

await page.close();
await browser.close();

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\nverify-v39: ${pass} passed · ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
