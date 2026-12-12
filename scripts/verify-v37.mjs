// v37 verifier — "GitHub extraction + admin-editable identity + kinetic footer + starfield 404"
//   PART A (dist): footer wordmark sweep + cert shine rules present; no dead
//          github.com/shabii804 URL survives in any built JS chunk
//   PART B (runtime): activity chip/@username + API calls use shoaibarshad80,
//          footer time ticks, wordmark hover sweeps, 404 has animated shooting
//          stars, certificates carry the shine layer, curated Code links point
//          at the real repos, route fade + overflow regressions stay green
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

check("A1 dist css footer wordmark sweep rule", distCss.includes(".footer-wordmark") && /background-position:92% 0%?/.test(distCss));
check("A2 dist css cert shine layer", /cert-shine::?after\{[^}]*translate(?:3d)?\(-160%/.test(distCss.replace(/\s+/g, "")));

// A3 — every built JS chunk must be free of the dead account URL form
const jsFiles = fs.readdirSync("dist/assets").filter((f) => f.endsWith(".js"));
let shabiiUrlHits = [];
let hasNewUser = false;
for (const f of jsFiles) {
  const src = fs.readFileSync(path.join("dist", "assets", f), "utf8");
  if (src.includes("github.com/shabii804")) shabiiUrlHits.push(f);
  if (src.includes("shoaibarshad80")) hasNewUser = true;
}
check("A3 no github.com/shabii804 in built JS", shabiiUrlHits.length === 0, shabiiUrlHits.join(","));
check("A4 built JS carries shoaibarshad80", hasNewUser);

/* ─── PART B — runtime ────────────────────────────────────────────────────── */
const browser = await chromium.launch();
const errors = [];

const ctxD = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const ctxM = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
});

// ── Desktop block: identity + footer + certificates ──────────────────────────
{
  const page = await ctxD.newPage();
  page.on("pageerror", (e) => errors.push("desktop: " + e));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("footer", { timeout: 25000 });
  await page.waitForTimeout(1200);

  // B1 — the activity chip derives its username from personal.github
  const chip = await page.evaluate(() => {
    const el = [...document.querySelectorAll("a")].find((a) => /^@[a-z0-9-]+$/i.test(a.textContent.trim()) && a.href.includes("github.com"));
    return el ? el.textContent.trim() : null;
  });
  check("B1 GitHub chip shows @shoaibarshad80", chip === "@shoaibarshad80", JSON.stringify(chip));

  // B2 — the live GitHub fetch targets the renamed account. v39: browsers no
  // longer call api.github.com directly (that was the 403 error loop); they
  // call the site's edge-cached /api/gh proxy, which carries the account as
  // user=shoaibarshad80. Accept both shapes.
  await page.waitForTimeout(800);
  const ghFetches = await page.evaluate(() =>
    performance.getEntriesByType("resource")
      .map((r) => r.name)
      .filter((n) => n.includes("api.github.com/users/") || /\/api\/gh\?res=/.test(n))
  );
  check("B2 API fetches use shoaibarshad80", ghFetches.length > 0 && ghFetches.every((n) => n.includes("shoaibarshad80")), ghFetches.slice(0, 3).join(" | "));

  // B3 — footer wordmark + live Islamabad clock
  const wordmark = page.locator('[data-testid="footer-wordmark"]');
  await wordmark.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const wmText = (await wordmark.textContent() || "").trim();
  check("B3 wordmark renders the full name", /shoaib\s+arshad/i.test(wmText), JSON.stringify(wmText));

  const t1 = await page.evaluate(() => document.querySelector('[data-testid="footer-time"]')?.textContent.match(/\d{2}:\d{2}:\d{2}/)?.[0] || null);
  await page.waitForTimeout(1500);
  const t2 = await page.evaluate(() => document.querySelector('[data-testid="footer-time"]')?.textContent.match(/\d{2}:\d{2}:\d{2}/)?.[0] || null);
  check("B4 footer clock ticks (second precision)", !!t1 && !!t2 && t1 !== t2, `${t1} → ${t2}`);

  // B5 — wordmark hover sweep: background-position must leave 0% 0%
  const before = await wordmark.evaluate((el) => getComputedStyle(el).backgroundPosition);
  await wordmark.hover();
  await page.waitForTimeout(1500);
  const after = await wordmark.evaluate((el) => getComputedStyle(el).backgroundPosition);
  check("B5 wordmark hover sweeps gradient", before !== after && after.includes("92"), `${before} → ${after}`);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: "scripts/shots-v37/v37-d-footer.png" });

  // B6 — certificates: shine layer present with a real transition
  await page.goto(BASE + "/certificates", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".cert-shine", { timeout: 25000 });
  await page.waitForTimeout(900);
  const shine = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".cert-shine")];
    if (!els.length) return { count: 0 };
    const cs = getComputedStyle(els[0], "::after");
    return { count: els.length, transition: cs.transitionDuration, transform: cs.transform !== "none" };
  });
  check("B6 certificates carry the shine sweep", shine.count >= 3 && shine.transition !== "0s" && shine.transform, JSON.stringify(shine));
  await page.screenshot({ path: "scripts/shots-v37/v37-d-certificates.png" });

  // B7 — 404: animated starfield
  await page.goto(BASE + "/no-such-page-xyz", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".shooting-star", { timeout: 15000 });
  const stars = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".shooting-star")];
    return { count: els.length, anims: [...new Set(els.map((el) => getComputedStyle(el).animationName))] };
  });
  check("B7 404 starfield animates shooting-star", stars.count >= 2 && stars.anims.every((a) => a === "shooting-star"), JSON.stringify(stars));
  await page.screenshot({ path: "scripts/shots-v37/v37-d-404.png" });
  await page.close();
}

// ── Projects block: curated links + archive from live/seed data ──────────────
{
  const page = await ctxD.newPage();
  page.on("pageerror", (e) => errors.push("projects: " + e));
  await page.goto(BASE + "/projects", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="gh-sync-note"]', { timeout: 30000 });
  await page.waitForTimeout(2200);

  const links = await page.evaluate(() => ({
    syncNote: document.querySelector('[data-testid="gh-sync-note"]')?.textContent || "",
    spendSmart: !!document.querySelector("a[href*='shoaibarshad80/Spend-Smart']"),
    eShop: !!document.querySelector("a[href*='shoaibarshad80/E-Shop-Website']"),
    sms: !!document.querySelector("a[href*='shoaibarshad80/School-Mangment-System-Mini-FYP-']"),
    ludo: /Ludo Royale/.test(document.body.textContent),
    oldLink: !!document.querySelector("a[href*='github.com/shabii804']"),
  }));
  check("B8 projects sync note names the new account", links.syncNote.includes("shoaibarshad80"), JSON.stringify(links.syncNote.trim()));
  check("B9 curated Code links → real repos (Spend-Smart/E-Shop-Website/SMS-FYP)", links.spendSmart && links.eShop && links.sms, JSON.stringify({ spendSmart: links.spendSmart, eShop: links.eShop, sms: links.sms }));
  check("B10 archive includes new live repos (Ludo Royale)", links.ludo);
  check("B11 no github.com/shabii804 links in DOM", !links.oldLink);
  await page.close();
}

// ── Desktop regression: route fade still animates ────────────────────────────
{
  const page = await ctxD.newPage();
  page.on("pageerror", (e) => errors.push("fade: " + e));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("a[href='/projects']", { timeout: 25000 });
  await page.waitForTimeout(800);
  const probe = await page.evaluate(async () => {
    const a = [...document.querySelectorAll("a[href='/projects']")].find((l) => l.offsetParent);
    if (!a) return { err: "no /projects link" };
    a.click();
    await new Promise((r) => setTimeout(r, 130));
    const el = document.querySelector(".page-fade");
    if (!el) return { err: "no .page-fade element" };
    return { anim: getComputedStyle(el).animationName, op: getComputedStyle(el).opacity };
  });
  check("B12 route fade still animates pageIn (v36 regression)", probe.anim === "pageIn", JSON.stringify(probe));
  await page.close();
}

// ── Mobile block: overflow + wordmark fit @320 ───────────────────────────────
{
  const page = await ctxM.newPage();
  page.on("pageerror", (e) => errors.push("mobile: " + e));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("footer", { timeout: 25000 });
  await page.waitForTimeout(1000);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const ov = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const wm = document.querySelector('[data-testid="footer-wordmark"]');
    const r = wm ? wm.getBoundingClientRect() : null;
    return { ov, wmW: r ? Math.round(r.width) : 0, clientW: document.documentElement.clientWidth };
  });
  check("B13 no horizontal overflow @320", m.ov <= 1, `${m.ov}px`);
  check("B14 wordmark fits inside 320 viewport", m.wmW > 0 && m.wmW <= m.clientW + 1, `${m.wmW}px vs ${m.clientW}px`);
  await page.evaluate(() => document.querySelector('[data-testid="footer-time"]')?.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: "scripts/shots-v37/v37-m-footer.png" });
  await page.close();
}

await browser.close();

const fails = results.filter((r) => !r.ok);
console.log(`\nv37 verify: ${results.length - fails.length}/${results.length} passed`);
if (errors.length) console.log("pageerrors:", errors.slice(0, 4).join(" | "));
process.exit(fails.length ? 1 : 0);
