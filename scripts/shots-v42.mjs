// v42 evidence — production screenshots of the Supabase-ready admin features
import { chromium } from "/home/z/.npm-global/lib/node_modules/playwright/index.mjs";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "https://shoaibarshad-seven.vercel.app";
const OUT = "scripts/shots-v42";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/admin`, { waitUntil: "networkidle", timeout: 60000 });
await page.fill("#admin-password", "shoaib-admin-2026");
await page.click('button[type="submit"]');
await page.waitForTimeout(1800);

// Projects tab → open first editor → the picture editor
await page.click('nav[aria-label="Admin sections"] button:has-text("Projects")');
await page.waitForTimeout(900);
await page.locator('button').filter({ hasText: /^Edit$/ }).first().click();
await page.waitForTimeout(700);
const editor = page.locator('[data-testid="screenshot-list-editor"]').first();
await editor.scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/prod-picture-editor.png` });
console.log("picture editor shot ✓");

// full projects tab (rows + panel)
await page.locator('button').filter({ hasText: /^Close$/ }).first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/prod-projects-tab.png` });
console.log("projects tab shot ✓");

// Settings → Supabase panel with the test-connection button
await page.click('nav[aria-label="Admin sections"] button:has-text("Settings")');
await page.waitForTimeout(800);
const sb = page.locator('button:has-text("Test connection now")').first();
await sb.scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/prod-supabase-panel.png` });
console.log("supabase panel shot ✓");

await browser.close();
console.log("done");
