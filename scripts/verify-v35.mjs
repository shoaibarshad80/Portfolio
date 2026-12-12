// v35 verifier — "mobile touch & motion polish + font space fix"
//   PART A (unit): patched Clash Display fonts carry 0.26em space advance
//   PART B (dist): built assets carry the v35 markers
//   PART C (preview runtime): space renders wide, tap targets ≥44px under
//          coarse-pointer emulation, safe-area CSS present, overflow clean
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:4173";
const results = [];
const check = (name, ok, extra = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
};

/* ─── PART A — font binaries (read via fontTools dump produced beforehand) ── */
const fontReport = JSON.parse(fs.readFileSync("scripts/v35-font-report.json", "utf8"));
check("A1 clash-display 400 space=260", fontReport["clash-display-400.woff2"] === 260, String(fontReport["clash-display-400.woff2"]));
check("A2 clash-display 500 space=260", fontReport["clash-display-500.woff2"] === 260, String(fontReport["clash-display-500.woff2"]));
check("A3 clash-display 600 space=260", fontReport["clash-display-600.woff2"] === 260, String(fontReport["clash-display-600.woff2"]));
check("A4 clash-display 700 space=260", fontReport["clash-display-700.woff2"] === 260, String(fontReport["clash-display-700.woff2"]));
check("A5 satoshi space untouched (>=270)", fontReport["satoshi-400.woff2"] >= 270, String(fontReport["satoshi-400.woff2"]));
check("A6 jetbrains-mono space untouched (=600)", fontReport["jetbrains-mono-400.woff2"] === 600, String(fontReport["jetbrains-mono-400.woff2"]));

/* ─── PART B — dist markers ───────────────────────────────────────────────── */
const cssFile = fs.readdirSync("dist/assets").find((f) => f.endsWith(".css"));
const distCss = fs.readFileSync(path.join("dist", "assets", cssFile), "utf8");
const distHtml = fs.readFileSync("dist/index.html", "utf8");
check("B1 dist css has hit-expand rule", distCss.includes(".hit-expand"));
check("B2 dist css has safe-area nav top", distCss.includes("env(safe-area-inset-top"));
check("B3 dist css has FAB safe-area bottom", distCss.includes("env(safe-area-inset-bottom"));
check("B4 dist css has touch press feedback", /pointer:\s*coarse/.test(distCss));
check("B5 dist css mobile reveal drops blur", /@media \((max-width:\s*767px|width<=767px)\)[\s\S]{0,260}\.animate-on-scroll[\s\S]{0,260}filter:\s*none/.test(distCss));
check("B6 dist css marquee will-change", /\.marquee-track[\s\S]{0,200}will-change:\s*transform/.test(distCss));
check("B7 dist html viewport-fit=cover", distHtml.includes("viewport-fit=cover"));

const fontFiles = fs.readdirSync("dist/fonts").filter((f) => f.startsWith("clash-display"));
check("B8 dist has 4 clash fonts", fontFiles.length === 4, fontFiles.join(","));

/* ─── PART C — preview runtime ────────────────────────────────────────────── */
const browser = await chromium.launch();

// C1 — coarse-pointer (phone) context for tap-target + space checks
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(3500);

  // display-font space width (canvas measure inside the page)
  const spacePx = await page.evaluate(() => {
    const h1 = document.querySelector("h1 .name-line");
    const cs = getComputedStyle(h1);
    const c = document.createElement("canvas").getContext("2d");
    c.font = `600 16px ${cs.fontFamily}`;
    return c.measureText("a b").width - c.measureText("ab").width;
  });
  check("C1 clash space >= 3.8px @16px (was 2px)", spacePx >= 3.8, `${spacePx?.toFixed?.(2)}px`);

  // journey titles render with visible word gaps (measure first space via Range)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
  await page.waitForTimeout(1500);
  const titleGap = await page.evaluate(() => {
    const h3s = [...document.querySelectorAll("h3")];
    const t = h3s.find((el) => (el.textContent || "").includes("Shipped"));
    if (!t) return null;
    const node = [...t.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes(" "));
    if (!node) return 0;
    const r = document.createRange();
    r.setStart(node, node.textContent.indexOf(" "));
    r.setEnd(node, node.textContent.indexOf(" ") + 1);
    return r.getBoundingClientRect().width;
  });
  check("C2 journey title space renders >= 3px", titleGap !== null && titleGap >= 3, `${titleGap?.toFixed?.(2)}px`);

  // tap targets under coarse pointer: effective height = box + hit-expand
  // tolerance (+12px when the control carries the v35 hit-expand class)
  const small = await page.evaluate(() => {
    const els = [...document.querySelectorAll("a, button, [role=button]")];
    const out = [];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || !r.width) continue;
      if (r.top > window.innerHeight || r.bottom < 0) continue;
      const eff = r.height + (el.classList.contains("hit-expand") ? 12 : 0);
      if (eff < 44) out.push({ tag: el.tagName.toLowerCase(), h: Math.round(r.height), eff: Math.round(eff), t: (el.textContent || "").trim().slice(0, 20) });
    }
    return out;
  });
  check("C3 no visible tap target under 44px effective (coarse)", small.length === 0, JSON.stringify(small.slice(0, 5)));

  // overflow still clean at 320
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(400);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("C4 no horizontal overflow @320", ov <= 1, `${ov}px`);

  check("C5 no page errors (mobile)", errors.length === 0, errors.slice(0, 2).join(" | "));

  // screenshots for the archive
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: "scripts/shots-v35/v35-m-hero.png" });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "scripts/shots-v35/v35-m-journey.png" });
  await page.close();
}

// C6 — desktop context: nav geometry unchanged, lenis active, no errors
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(3500);
  const nav = await page.evaluate(() => {
    const bar = document.querySelector(".nav-bar");
    const r = bar.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width) };
  });
  check("C6 desktop nav pill compact (h 50-72px)", nav.h >= 50 && nav.h <= 72, `${nav.h}px h`);
  const lenis = await page.evaluate(() => document.documentElement.style.scrollBehavior === "auto");
  check("C7 lenis smooth scroll active", lenis);
  check("C8 no page errors (desktop)", errors.length === 0, errors.slice(0, 2).join(" | "));
  await page.screenshot({ path: "scripts/shots-v35/v35-d-hero.png" });
  await page.close();
}

await browser.close();

const fails = results.filter((r) => !r.ok);
console.log(`\nv35 verify: ${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
