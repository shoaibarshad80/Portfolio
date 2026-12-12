// v36 verifier — "route-fade proof + FAB hero-zone fix + touch palette + media cleanup"
//   PART A (dist): built CSS carries the coarse-pointer kbd rule + brightened eshop mock
//   PART B (preview runtime): route fade animates, FAB hides in hero zone and
//          reveals on scroll-up mid-page, SMS captures are taskbar-free (534px),
//          palette keyboard chips vanish on touch, overflow stays clean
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
const cssFile = fs.readdirSync("dist/assets").find((f) => f.endsWith(".css"));
const distCss = fs.readFileSync(path.join("dist", "assets", cssFile), "utf8");
check("A1 dist css coarse-pointer kbd rule", (() => {
  const norm = distCss.replace(/\s+/g, " ");
  return /@media \(pointer:? ?coarse\)\{[^{}]*cmd-hint[^{}]*cmdk-panel ?\.kbd[^{}]*\{display:none\}/.test(norm)
      || (norm.includes("pointer:coarse") && norm.includes(".cmd-hint") && norm.includes(".cmdk-panel .kbd"));
})());
check("A2 dist css eshop mock widened/brightened", distCss.includes("min(84%,330px)") || distCss.includes("min(84%, 330px)"));
check("A3 dist css bento accent wash 38%", distCss.includes("38%"));
check("A4 dist sms-1 copied", fs.existsSync("dist/screenshots/sms-1.webp"));

/* ─── PART B — preview runtime ────────────────────────────────────────────── */
const browser = await chromium.launch();
const errors = [];

// B1 — route transition proof (desktop): .page-fade must animate pageIn mid-flight
// v36 note: one shared context per device class — Vercel's intermittent bot
// checkpoint sets cookies; a fresh context per block re-rolls the dice
const ctxD = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const ctxM = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
});
{
  const page = await ctxD.newPage();
  page.on("pageerror", (e) => errors.push("desktop: " + e));
  await page.goto(BASE, { waitUntil: "networkidle" });
  // production: preloader + lazy chunks can outlast any fixed timeout — wait
  // for real readiness signals instead
  await page.waitForSelector("a[href='/projects']", { timeout: 25000 });
  await page.waitForTimeout(900);
  const probe = await page.evaluate(async () => {
    const a = [...document.querySelectorAll("a[href='/projects']")].find((l) => l.offsetParent);
    if (!a) return { err: "no /projects link" };
    a.click();
    await new Promise((r) => setTimeout(r, 130));
    const el = document.querySelector(".page-fade");
    if (!el) return { err: "no .page-fade element" };
    const cs = getComputedStyle(el);
    return { anim: cs.animationName, dur: cs.animationDuration, op: cs.opacity };
  });
  check("B1 route transition animates pageIn", probe.anim === "pageIn", JSON.stringify(probe));
  await page.waitForTimeout(1800);

  // B6 — SMS capture is taskbar-free: card img must be 1024x534 now
  await page.evaluate(() => {
    document.querySelector("img[src*='sms-']")?.scrollIntoView({ block: "center" });
  });
  await page.waitForFunction(() => {
    const img = document.querySelector("img[src*='sms-']");
    return img && img.complete && img.naturalWidth > 0;
  }, { timeout: 15000 });
  await page.waitForTimeout(500);
  const sms = await page.evaluate(() => {
    const img = [...document.querySelectorAll("img[src*='sms-']")][0];
    return img ? { w: img.naturalWidth, h: img.naturalHeight } : null;
  });
  // v40: the SMS shots are the clean in-repo dashboard captures (1280px wide,
  // re-processed) — the Windows-taskbar capture is retired entirely. The
  // intent ("taskbar gone") now holds by replacement, not by cropping.
  check("B6 SMS screenshot is the clean dashboard capture (taskbar capture retired)", !!sms && sms.w === 1280 && sms.w > sms.h, JSON.stringify(sms));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.close();
}

// B2..B5 — FAB behavior (mobile coarse-pointer context)
{
  const page = await ctxM.newPage();
  page.on("pageerror", (e) => errors.push("mobile: " + e));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector(".fab-stack", { timeout: 25000 });
  await page.waitForSelector(".chat-button", { timeout: 15000 });
  await page.waitForTimeout(2600);

  const fabState = () => page.evaluate(() => {
    const el = document.querySelector(".fab-stack");
    if (!el) return { hidden: null, top: -1, vh: window.innerHeight, missing: true };
    const hidden = el.classList.contains("fab-stack-hidden");
    const r = el.getBoundingClientRect();
    return { hidden, top: Math.round(r.top), vh: window.innerHeight };
  });

  check("B2 FAB hidden at page top (hero zone)", (await fabState()).hidden === true);
  await page.evaluate(() => window.scrollTo(0, 1300));
  await page.waitForTimeout(700);
  const s3 = await fabState();
  check("B3 FAB still hidden while scrolling down", s3.hidden === true);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(700);
  const s4 = await fabState();
  check("B4 FAB reveals on scroll-up mid-page", s4.hidden === false && s4.top < s4.vh, JSON.stringify(s4));
  await page.screenshot({ path: "scripts/shots-v36/v36-m-fab-reveal.png" });

  // chat open forces visibility; close restores normal rules
  await page.evaluate(() => { document.querySelector(".chat-button")?.click(); });
  await page.waitForTimeout(900);
  const s5 = await fabState();
  const chatActive = await page.evaluate(() => document.querySelector(".chat-button")?.classList.contains("chat-button-active"));
  check("B5 chat open keeps FAB visible", s5.hidden === false && chatActive === true);
  await page.evaluate(() => { document.querySelector(".chat-button")?.click(); });
  await page.waitForTimeout(700);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  check("B5b FAB hides again back in hero zone", (await fabState()).hidden === true);
  await page.screenshot({ path: "scripts/shots-v36/v36-m-hero-nofab.png" });

  // B8 — command palette: keyboard chips hidden on touch
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => /command palette/i.test(x.getAttribute("aria-label") || ""));
    b && b.click();
  });
  await page.waitForTimeout(700);
  const pal = await page.evaluate(() => {
    const panel = document.querySelector(".cmdk-panel");
    if (!panel) return { err: "panel not open" };
    const kbd = panel.querySelector(".kbd");
    const hint = panel.querySelector(".cmd-hint");
    const count = [...panel.querySelectorAll("span")].some((s) => /commands$/.test(s.textContent.trim()));
    return {
      kbdDisplay: kbd ? getComputedStyle(kbd).display : "absent",
      hintDisplay: hint ? getComputedStyle(hint).display : "absent",
      countVisible: count,
    };
  });
  check("B8 palette kbd chips hidden on touch, count kept",
    pal.kbdDisplay === "none" && pal.hintDisplay === "none" && pal.countVisible === true, JSON.stringify(pal));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  await page.waitForTimeout(400);

  // overflow regression @320
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(500);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("B9 no horizontal overflow @320", ov <= 1, `${ov}px`);
  await page.close();
}

// B7 — E-Shop media (desktop). v40: E-Shop carries REAL screenshots now
// (storefront captured from the locally-run repo), so the .eshop-mock art
// panel only renders when an admin clears the screenshots — the card must
// show a real <img> instead. Screenshots feed the v36 evidence collage.
{
  const page = await ctxD.newPage();
  await page.goto(BASE + "/projects", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.bento-visual img[src*="eshop-"]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  const eshopReal = page.locator('.bento-visual img[src*="eshop-"]').first();
  await eshopReal.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  check("B7 E-Shop card renders real screenshot (art mock retired)", await eshopReal.evaluate((el) => el.complete && el.naturalWidth > 0), await eshopReal.evaluate((el) => el.getAttribute("src")));
  await eshopReal.locator("xpath=..").screenshot({ path: "scripts/shots-v36/v36-d-eshop-art.png" });
  await page.locator(".bento-visual").nth(0).screenshot({ path: "scripts/shots-v36/v36-d-sms-media.png" });
  await page.screenshot({ path: "scripts/shots-v36/v36-d-projects.png" });
  await page.close();
}

await browser.close();

const fails = results.filter((r) => !r.ok);
console.log(`\nv36 verify: ${results.length - fails.length}/${results.length} passed`);
if (errors.length) console.log("pageerrors:", errors.slice(0, 4).join(" | "));
process.exit(fails.length ? 1 : 0);
