import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("https://shoaibarshad-seven.vercel.app", { waitUntil: "networkidle" });
await page.waitForTimeout(3000);
const info = await page.evaluate(() => {
  const h3s = [...document.querySelectorAll("h3")];
  const t = h3s.find((el) => (el.textContent || "").includes("Shipped"));
  if (!t) return { found: false };
  const cs = getComputedStyle(t);
  // measure a space in the loaded display font vs fallback
  const c = document.createElement("canvas").getContext("2d");
  c.font = `${cs.fontWeight} 16px ${cs.fontFamily}`;
  const wDisplay = c.measureText("a b").width - c.measureText("ab").width;
  const wSpace = c.measureText(" ").width;
  // check for zero-width chars in the text
  const codes = [...t.textContent].map((ch) => ch.codePointAt(0));
  return {
    found: true,
    text: t.textContent.slice(0, 60),
    font: cs.fontFamily.slice(0, 60),
    letterSpacing: cs.letterSpacing,
    wordSpacing: cs.wordSpacing,
    featureSettings: cs.fontFeatureSettings,
    fontKerning: cs.fontKerning,
    spaceWidth: wSpace,
    spaceAdvanceAB: wDisplay,
    unusual: codes.filter((c2) => c2 > 127 && c2 < 160).map((c2) => c2.toString(16)),
    docFonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`).slice(0, 12),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
