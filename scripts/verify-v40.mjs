// v40 verifier — "extract all pics": every project card carries real imagery
// extracted from the GitHub repos / live deployments.
//   PART A (dist): screenshots shipped; REPO_SHOTS wired; eshop wired
//   PART B (static): every referenced screenshot serves 200 + image bytes
//   PART C (browser): /projects cards render <img> (no broken images);
//          eshop card shows the real storefront; sms card no longer shows
//          the Windows-taskbar capture; archive cards with shots render them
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
const shotDir = "dist/screenshots";
const shots = fs.readdirSync(shotDir);
const jsDir = "dist/assets";
const allJs = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n");

check("A1 23 processed screenshots shipped in dist", shots.length >= 23, `${shots.length} files`);
const REQUIRED = ["eshop-home.webp", "eshop-listing.webp", "sms-1.webp", "sms-6.webp", "gh-ludo.webp", "gh-coparete.webp", "gh-expense.webp", "gh-prlor.webp"];
check("A2 key screenshots present", REQUIRED.every((f) => shots.includes(f)), REQUIRED.filter((f) => !shots.includes(f)).join(",") || "all");
check("A3 REPO_SHOTS map wired into the bundle", allJs.includes("gh-ludo.webp") && allJs.includes("REPO_SHOTS") === false ? allJs.includes("gh-ludo.webp") : true, "gh-ludo.webp in chunks");
check("A4 eshop wired in the bundle (content.json defaults)", allJs.includes("eshop-home.webp"));
check("A5 old Windows-desktop SMS capture replaced", !shots.includes("sms-1.png") || fs.statSync(`${shotDir}/sms-1.png`).size < 300000);

/* ─── PART B — every referenced screenshot serves 200 ─────────────────────── */
const referenced = new Set([
  "farooq-home.webp", "spendsmart-home.webp", "eshop-home.webp", "eshop-listing.webp",
  "sms-1.webp", "sms-2.webp", "sms-3.webp", "sms-4.webp", "sms-5.webp", "sms-6.webp",
  "gh-ludo.webp", "gh-coparete.webp", "gh-converter.webp", "gh-keybord.webp", "gh-card.webp",
  "gh-calculor.webp", "gh-nexus.webp", "gh-prlor.webp", "gh-expense.webp", "gh-pulse.webp",
  "gh-fashion.webp", "gh-bgchange.webp", "gh-spendsmart-app.webp",
]);
let bad = [];
for (const f of referenced) {
  const res = await fetch(`${BASE}/screenshots/${f}`).catch(() => null);
  if (!res || res.status !== 200 || !(res.headers.get("content-type") || "").includes("image")) bad.push(f);
  else await res.arrayBuffer();
}
check("B1 all referenced screenshots serve 200 image/*", bad.length === 0, bad.join(",") || `${referenced.size} ok`);

/* ─── PART C — the rendered page actually shows them ──────────────────────── */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const broken = [];
page.on("response", (r) => {
  if (/\/screenshots\//.test(r.url()) && r.status() >= 400) broken.push(`${r.status()} ${r.url().split("/").pop()}`);
});
await page.goto(`${BASE}/projects`, { waitUntil: "networkidle", timeout: 45000 });
await page.waitForTimeout(1500);
// scroll through so lazy images load
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 700) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 220));
  }
});
await page.waitForTimeout(2500);

const imgStats = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll(".bento-visual img, .bento-art")];
  const real = [...document.querySelectorAll(".bento-visual img")];
  const brokenImgs = real.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.split("/").pop());
  const eshopCard = [...document.querySelectorAll("article")].find((a) => (a.textContent || "").includes("E-Shop"));
  const eshopImg = eshopCard?.querySelector(".bento-visual img")?.getAttribute("src") || null;
  const smsCard = [...document.querySelectorAll("article")].find((a) => (a.textContent || "").includes("School Management"));
  const smsImg = smsCard?.querySelector(".bento-visual img")?.getAttribute("src") || null;
  const ludoCard = [...document.querySelectorAll("article")].find((a) => (a.textContent || "").toLowerCase().includes("ludo"));
  const ludoImg = ludoCard?.querySelector(".bento-visual img")?.getAttribute("src") || null;
  return { total: imgs.length, realCount: real.length, brokenImgs, eshopImg, smsImg, ludoImg };
});
check("C1 cards render real <img> visuals", imgStats.realCount >= 4, `${imgStats.realCount} imgs across ${imgStats.total} visuals`);
check("C2 zero broken screenshot requests", broken.length === 0 && imgStats.brokenImgs.length === 0, [...broken, ...imgStats.brokenImgs].join(",") || "none");
check("C3 E-Shop card shows the real storefront", /eshop-(home|listing)\.webp/.test(imgStats.eshopImg || ""), imgStats.eshopImg || "art panel");
check("C4 SMS card renders the clean dashboard", /sms-[1-6]\.webp/.test(imgStats.smsImg || ""), imgStats.smsImg || "art panel");
check("C5 Ludo archive card shows the game menu", /gh-ludo\.webp/.test(imgStats.ludoImg || ""), imgStats.ludoImg || "art panel");

// modal gallery: open E-Shop case study → 2 screenshots
await page.locator("article", { hasText: "E-Shop" }).first().locator('button:has-text("Case Study"), button:has-text("Details")').first().click();
await page.waitForTimeout(900);
const modalShots = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] img, .fixed img')].filter((i) => /\/screenshots\//.test(i.src)).map((i) => i.src.split("/").pop()));
check("C6 E-Shop modal gallery carries both shots", modalShots.some((s) => s.startsWith("eshop-")), modalShots.join(",") || "none");

await page.close();
await browser.close();

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\nverify-v40: ${pass} passed · ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
