// v38 verifier — "Supabase perfectly ready": the end-to-end probe endpoint,
// the admin Settings test button, the setup docs, and zero regressions to the
// v37 GitHub migration data in the bundle.
//   PART A (dist): supabase-check UI wiring present; shabii804 still absent
//   PART B (runtime API): POST /api/supabase-check → 401 anon / graceful JSON
//          for admin (configured:false on this deployment) / admin UI button
//          renders the probe result
//   PART C: the served /api/content still exposes services + certificates
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:4173";
const results = [];
const check = (name, ok, extra = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
};

/* ─── PART A — dist markers ───────────────────────────────────────────────── */
const jsDir = "dist/assets";
const chunks = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js"));
const allJs = chunks.map((f) => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n");
const adminChunk = chunks.map((f) => ({ f, s: fs.readFileSync(path.join(jsDir, f), "utf8") })).find((c) => c.s.includes("Test connection now"));
check("A1 admin chunk carries the test-connection button", Boolean(adminChunk), adminChunk?.f);
check("A2 admin chunk calls /api/supabase-check", Boolean(adminChunk?.s.includes("/api/supabase-check")));
check("A3 no github.com/shabii804 in any chunk", !allJs.includes("github.com/shabii804"));
const cssFile = fs.readdirSync(jsDir).find((f) => f.endsWith(".css"));
const css = fs.readFileSync(path.join(jsDir, cssFile), "utf8");
void css;

/* ─── PART B — runtime API ─────────────────────────────────────────────────── */
async function j(url, opts = {}) {
  const res = await fetch(`${BASE}${url}`, opts);
  let body = null;
  try { body = await res.json(); } catch { /* ignore */ }
  return { status: res.status, body };
}

const anon = await j("/api/supabase-check", { method: "POST" });
check("B1 probe rejects anonymous (401)", anon.status === 401 && anon.body?.ok === false);

const auth = await j("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: "shoaib-admin-2026" }) });
const token = auth.body?.token;
check("B2 admin login works", Boolean(token));
const probe = await j("/api/supabase-check", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
check("B3 probe returns valid JSON verdict for admin", probe.status === 200 && typeof probe.body?.ok === "boolean");
check("B4 probe reports not-configured gracefully here", probe.body?.configured === false && typeof probe.body?.message === "string", (probe.body?.message || "").slice(0, 50));

const wrongMethod = await fetch(`${BASE}/api/supabase-check`, { method: "GET" });
check("B5 probe is POST-only", wrongMethod.status === 405);

/* ─── PART C — content surface intact on the new base ─────────────────────── */
const content = await j("/api/content");
const c = content.body?.content || {};
check("C1 /api/content serves certificates", Array.isArray(c.certificates) && c.certificates.length >= 2, `${(c.certificates || []).length}`);
check("C2 /api/content serves services", c.services !== undefined, typeof c.services);
check("C3 github handle migrated in content", (c.personal?.github || "").includes("shoaibarshad80"));

/* ─── PART D — admin UI: the button renders the probe verdict ─────────────── */
const browser = await chromium.launch();
const a = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
a.on("pageerror", (e) => errors.push(e.message));
await a.goto(`${BASE}/admin`, { waitUntil: "networkidle", timeout: 45000 });
await a.waitForTimeout(1200);
await a.fill("#admin-password", "shoaib-admin-2026");
await a.click('button[type="submit"]');
await a.waitForTimeout(1600);
await a.click('nav[aria-label="Admin sections"] button:has-text("Settings")');
await a.waitForTimeout(800);
await a.locator('button:has-text("Test connection now")').first().click();
// The login toast ("Welcome back…") also carries role="status" and auto-clears
// after 4s — wait it out so the probe verdict is the one we read.
await a.waitForTimeout(4600);
await a.waitForFunction(
  () => [...document.querySelectorAll('[role="status"]')].some((el) => /needs attention|healthy/i.test(el.textContent || "")),
  { timeout: 12000 }
).catch(() => {});
const verdict = await a.evaluate(() =>
  [...document.querySelectorAll('[role="status"]')]
    .map((el) => el.textContent || "")
    .find((t) => /needs attention|healthy|supabase/i.test(t)) || ""
);
check("D1 probe verdict rendered in the panel", /needs attention|healthy/i.test(verdict || ""), (verdict || "").trim().slice(0, 60));
check("D2 verdict carries actionable guidance (not a generic error)", !(verdict || "").includes("Request failed"), (verdict || "").trim().slice(0, 60));
await a.close();
await browser.close();

const realErrors = errors.filter((e) => !/favicon|Failed to load resource/i.test(e));
check("D3 zero page errors in admin flow", realErrors.length === 0, realErrors[0]);

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\nverify-v38: ${pass} passed · ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
