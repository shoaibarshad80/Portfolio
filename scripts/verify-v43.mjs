// verify-v43 — SEO pass: robots/sitemap/head-metas/JSON-LD + 404 noindex + smoke.
// Usage: BASE_URL=http://localhost:4173 node scripts/verify-v43.mjs
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "http://localhost:4173").replace(/\/$/, "");
const DOMAIN = "https://shoaibarshad-seven.vercel.app";
const DEAD = "shoaib-portfolio.vercel.app";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? " — " + extra : ""}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? " — " + extra : ""}`); }
};

// ─── PART A — dist artifacts ────────────────────────────────────────────────
console.log("PART A — dist artifacts");
const robots = readFileSync("dist/robots.txt", "utf8");
ok("robots.txt blocks /admin", robots.includes("Disallow: /admin"));
ok("robots.txt has sitemap pointer to live domain", robots.includes(`Sitemap: ${DOMAIN}/sitemap.xml`));
ok("robots.txt has no dead domain", !robots.includes(DEAD));

const sm = readFileSync("dist/sitemap.xml", "utf8");
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
ok("sitemap.xml parses with exactly 1 url", sm.includes("<urlset") && locs.length === 1, `${locs.length} url(s)`);
ok("sitemap loc is the live domain root", locs[0] === DOMAIN + "/");
ok("sitemap has no hash fragments", !locs.some((l) => l.includes("#")));
ok("sitemap has lastmod", /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(sm));
ok("sitemap has no dead domain", !sm.includes(DEAD));

const html = readFileSync("dist/index.html", "utf8");
ok("title present", /<title>Shoaib Arshad — Full Stack Developer/.test(html));
ok("meta description present", /<meta name="description" content="[^"]{50,}/.test(html));
ok("canonical = live domain", html.includes(`<link rel="canonical" href="${DOMAIN}/" />`));
ok("og:image absolute on live domain", html.includes(`property="og:image" content="${DOMAIN}/og-image.jpg"`));
ok("twitter card summary_large_image", html.includes('name="twitter:card" content="summary_large_image"'));
ok("robots meta index,follow", html.includes('<meta name="robots" content="index, follow" />'));
ok("favicon.svg icon link added", html.includes('type="image/svg+xml" href="/favicon.svg"'));
let ld = null;
try { ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); } catch {}
ok("JSON-LD parses as valid JSON", !!ld && ld["@type"] === "Person");
ok("JSON-LD sameAs → current GitHub (shoaibarshad80)", !!ld && (ld.sameAs || []).some((u) => u.includes("github.com/shoaibarshad80")));
ok("no old account (shabii804) in head", !html.slice(0, html.indexOf("</head>")).includes("shabii804"));
let bundleOld = 0;
for (const f of (await import("node:fs")).readdirSync("dist/assets")) {
  if (f.endsWith(".js")) {
    const c = readFileSync("dist/assets/" + f, "utf8");
    bundleOld += (c.match(/shabii804/g) || []).length;
  }
}
ok("no old account (shabii804) anywhere in JS bundle", bundleOld === 0, `${bundleOld} occurrences`);
ok("dist/og-image.jpg exists", existsSync("dist/og-image.jpg"));
ok("dist/favicon.svg exists", existsSync("dist/favicon.svg"));
ok("dist/manifest.json exists", existsSync("dist/manifest.json"));
ok("dist/404.html exists (Vercel serves it with real 404 status)", existsSync("dist/404.html"));
const vercelCfg = JSON.parse(readFileSync("vercel.json", "utf8"));
ok("no catch-all SPA rewrite (soft-404s eliminated)", !(vercelCfg.rewrites || []).some((r) => r.source === "/(.*)" || r.source === "/:path*"));
ok("/admin explicitly rewritten to index.html", (vercelCfg.rewrites || []).some((r) => r.source === "/admin"));

const GH_TOKEN_PUBLIC = process.env.GH_CHECK_TOKEN;
const REPOS = ["shoaibarshad80/Spend-Smart", "shoaibarshad80/E-Shop-Website", "shoaibarshad80/School-Mangment-System-Mini-FYP-"];
const PROFILE = "shoaibarshad80";
if (GH_TOKEN_PUBLIC) {
  let ghOk = 0;
  for (const r of REPOS) {
    const h = await fetch("https://api.github.com/repos/" + r, { headers: { Authorization: "token " + GH_TOKEN_PUBLIC } });
    if (h.status === 200 || h.status === 301) ghOk++;
  }
  const u = await fetch("https://api.github.com/users/" + PROFILE, { headers: { Authorization: "token " + GH_TOKEN_PUBLIC } });
  ok("all 3 linked project repos exist on GitHub", ghOk === REPOS.length, `${ghOk}/${REPOS.length}`);
  ok("linked profile github.com/shoaibarshad80 exists", u.status === 200);
} else {
  console.log("  (GH_CHECK_TOKEN not set — GitHub existence check skipped)");
}

// ─── PART B — served over HTTP ──────────────────────────────────────────────
console.log("PART B — served files");
const get = async (p) => {
  const r = await fetch(BASE + p, { headers: { "User-Agent": "Mozilla/5.0 (verify-v43 SEO)" } });
  return { status: r.status, ct: r.headers.get("content-type") || "", text: await r.text() };
};
const sRobots = await get("/robots.txt");
ok("GET /robots.txt → 200", sRobots.status === 200 && sRobots.text.includes("Disallow: /admin"));
const sSm = await get("/sitemap.xml");
ok("GET /sitemap.xml → 200 valid", sSm.status === 200 && sSm.text.includes(DOMAIN + "/"));
const sHome = await get("/");
ok("GET / → 200 with canonical", sHome.status === 200 && sHome.text.includes(`<link rel="canonical" href="${DOMAIN}/" />`));
const sOg = await get("/og-image.jpg");
ok("GET /og-image.jpg → 200 image", sOg.status === 200 && sOg.ct.includes("image/jpeg"));
const sFav = await get("/favicon.svg");
ok("GET /favicon.svg → 200", sFav.status === 200);
const sSpa = await get("/definitely-not-a-page");
ok("preview SPA fallback serves index.html for unknown path (client 404 UX)", sSpa.status === 200 && sSpa.text.includes("Shoaib Arshad"));

// ─── PART C — real browser: smoke + 404 noindex round-trip ─────────────────
console.log("PART C — real browser");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 45000 });
await page.locator("#home h1").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
ok("home: hero h1 visible (after preloader)", await page.locator("#home h1").first().isVisible());
ok("home: JSON-LD sameAs fixed in DOM", await page.evaluate(() =>
  JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)
    .sameAs.some((u) => u.includes("github.com/shoaibarshad80"))));
ok("home: title correct in DOM", (await page.title()).includes("Shoaib Arshad — Full Stack Developer"));
ok("home: tech marquee present (regression)", (await page.locator("#home .marquee-mask").count()) > 0);

await page.goto(BASE + "/definitely-not-a-page", { waitUntil: "networkidle", timeout: 45000 });
ok("404: title swaps to 404 title", (await page.title()).includes("404 — Page not found"));
ok("404: noindex meta injected", await page.evaluate(() =>
  !!document.querySelector('meta[name="robots"][content*="noindex"]')));
mkdirSync("scripts/shots-v43", { recursive: true });
await page.screenshot({ path: "scripts/shots-v43/404-noindex.png" });

await page.locator('a:has-text("Back to Home")').first().click({ timeout: 15000 });
await page.waitForURL(BASE + "/", { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
ok("back home: title restored", (await page.title()).includes("Shoaib Arshad — Full Stack Developer"));
ok("back home: noindex meta removed", await page.evaluate(() =>
  !document.querySelector('meta[name="robots"][content*="noindex"]')));

await page.goto(BASE + "/admin", { waitUntil: "networkidle", timeout: 45000 });
ok("admin still loads (login gate visible)", await page.locator("input[type=password]").first().isVisible().catch(() => false));

const userErrors = errors.filter((e) => !/api\.github\.com.*403|Failed to load resource.*403/.test(e));
ok("zero page errors (api.github.com 403 = known IP rate-limit noise, excluded)", userErrors.length === 0, userErrors.length ? userErrors[0].slice(0, 120) : "");
mkdirSync("scripts/shots-v43", { recursive: true });
await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 45000 });
await page.screenshot({ path: "scripts/shots-v43/home-seo.png" });
await browser.close();

console.log(`\n==== verify-v43: ${pass} ✓, ${fail} ✗ ====`);
writeFileSync("scripts/shots-v43/verify-v43-result.json", JSON.stringify({ pass, fail, base: BASE }, null, 2));
process.exit(fail === 0 ? 0 : 1);
