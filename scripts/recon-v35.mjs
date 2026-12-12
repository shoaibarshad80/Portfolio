// v35 recon — mobile UX + motion audit of the LIVE production site.
// Screenshots: mobile (390x844) top / mid / bottom + full-page, desktop (1440x900) top.
// Probes: horizontal overflow (320/360/390), tap targets <44px, font sizes <14px,
//         Lenis state, reveal inventory, fixed overlays, backdrop-filter count.
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "https://shoaibarshad-seven.vercel.app";
const OUT = "scripts/shots-v35";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const report = {};

// ── MOBILE ──────────────────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(4000);

  // Lenis active? (it sets scrollBehavior:auto on <html>)
  report.lenisActive = await page.evaluate(
    () => document.documentElement.style.scrollBehavior === "auto"
  );

  // animation/motion inventory
  report.motion = await page.evaluate(() => {
    const q = (sel) => document.querySelectorAll(sel).length;
    return {
      animateOnScroll: q(".animate-on-scroll"),
      visibleReveals: q(".animate-on-scroll.visible"),
      marquees: q(".marquee-track"),
      fixedEls: [...document.querySelectorAll("*")].filter((el) => {
        const cs = getComputedStyle(el);
        return cs.position === "fixed" && el.offsetParent !== null;
      }).length,
      backdropFilters: [...document.querySelectorAll("*")].filter((el) => {
        const cs = getComputedStyle(el);
        return (cs.backdropFilter || cs.webkitBackdropFilter || "none") !== "none";
      }).length,
      reducedMotionCSS: [...document.styleSheets].some((s) => {
        try { return [...s.cssRules].some((r) => r.media?.mediaText?.includes("prefers-reduced-motion")); }
        catch { return false; }
      }),
    };
  });

  // tap-target audit (visible interactive elements smaller than 44x44)
  report.tapTargets = await page.evaluate(() => {
    const els = [...document.querySelectorAll("a, button, [role=button], input, select, textarea")];
    const small = [];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || r.width === 0 || r.height === 0) continue;
      if (r.top > window.innerHeight || r.bottom < 0) continue;
      if (r.width < 44 || r.height < 44) {
        small.push({
          tag: el.tagName.toLowerCase(),
          text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 28),
          w: Math.round(r.width), h: Math.round(r.height),
        });
      }
    }
    return small.slice(0, 24);
  });

  // tiny font audit (visible text under 13px — mobile legibility)
  report.smallFonts = await page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent.trim();
      if (!t || t.length < 3) continue;
      const el = walker.currentNode.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || r.width === 0) continue;
      if (r.top > window.innerHeight || r.bottom < 0) continue;
      const fs = parseFloat(cs.fontSize);
      if (fs < 13) out.push({ fs: Math.round(fs * 10) / 10, text: t.slice(0, 26), cls: el.className?.slice?.(0, 40) || "" });
    }
    return out.slice(0, 18);
  });

  // horizontal overflow at three widths
  report.overflow = {};
  for (const w of [320, 360, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.waitForTimeout(500);
    report.overflow[w] = await page.evaluate(() => {
      const doc = document.documentElement;
      const bad = [];
      if (doc.scrollWidth > doc.clientWidth + 1) {
        for (const el of document.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.right > doc.clientWidth + 1 && r.width > 20) {
            bad.push(`${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join(".")}`);
            if (bad.length >= 6) break;
          }
        }
      }
      return { scrollW: doc.scrollWidth, clientW: doc.clientWidth, offenders: bad };
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // screenshots: hero, mid (stats/marquee/projects strip), lower (contact/footer)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/m-1-hero.png` });
  const H = await page.evaluate(() => document.body.scrollHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(H * 0.3));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/m-2-mid.png` });
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(H * 0.62));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/m-3-lower.png` });
  await page.evaluate((y) => window.scrollTo(0, y), H);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/m-4-footer.png` });
  report.pageHeight = H;
  report.mobilePageErrors = errors;
  await page.close();
}

// ── DESKTOP baseline ────────────────────────────────────────────────────────
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/d-1-hero.png` });
  await page.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 1));
