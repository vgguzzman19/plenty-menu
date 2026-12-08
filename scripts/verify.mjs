import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";

const SITE_URL = process.env.PLENTY_URL || "http://localhost:3000";
const OUT = process.cwd() + "/shots/";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const errors = [];
const sizes = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "laptop", width: 1024, height: 768 },
  { name: "mobile", width: 390, height: 844 },
];

for (const size of sizes) {
  const page = await browser.newPage({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (e) => errors.push(`[${size.name}] ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`[${size.name}] console: ${m.text()}`);
  });
  await page.goto(SITE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${OUT}/${size.name}-01-hero.png` });

  const height = await page.evaluate(() => document.body.scrollHeight);
  const steps = [0.16, 0.3, 0.45, 0.6, 0.78, 0.95];
  for (const [i, p] of steps.entries()) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(height * p));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${size.name}-${String(i + 2).padStart(2, "0")}-scroll.png` });
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  console.log(`${size.name}: scrollWidth overflow = ${overflow}`);
  await page.close();
}

// Reduced motion pass: no hidden content, no transform-driven movement.
const reduced = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await reduced.goto(SITE_URL, { waitUntil: "networkidle" });
await reduced.waitForTimeout(1200);
await reduced.screenshot({ path: `${OUT}/reduced-hero.png` });
await reduced.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.4));
await reduced.waitForTimeout(500);
await reduced.screenshot({ path: `${OUT}/reduced-mid.png` });
await reduced.close();

// Accessibility audit (WCAG 2.2 AA) + keyboard pass.
const a11yContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await a11yContext.newPage();
await page.goto(SITE_URL, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
console.log(`axe violations: ${results.violations.length}`);
for (const v of results.violations) {
  console.log(`  ${v.id} (${v.impact}): ${v.nodes.length} nodes`);
  v.nodes.slice(0, 3).forEach((n) => console.log(`    ${n.target.join(" ")}`));
}
const firstTab = await page.keyboard.press("Tab");
await page.keyboard.press("Tab");
const focused = await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.textContent?.slice(0, 40));
console.log(`keyboard focus after two Tabs: ${focused}`);
await page.close();

console.log(`page errors: ${errors.length}`);
errors.forEach((e) => console.log("  " + e));
await browser.close();
if (errors.length || results.violations.length) process.exitCode = 1;