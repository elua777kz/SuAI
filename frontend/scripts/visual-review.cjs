/*
 * Visual review: screenshots routes at several widths and reports horizontal overflow and
 * console errors as JSON lines. Needs the dev servers running and Playwright installed.
 *   node scripts/visual-review.cjs <outdir> [widths] [paths] [scale] [lang]
 * Defaults: all routes at 1920,1440,1280,768,390,320. SUAI_URL overrides the base URL.
 */
const BASE = process.env.SUAI_URL || "http://127.0.0.1:5173";
const ROUTES = "/,/farms,/fields,/fields/1,/planner,/weather,/sensors,/analytics,/ai,/logs,/developer,/docs,/settings";
const fs = require("fs");
const { chromium } = require("playwright");
(async () => {
  const [out, widthsArg, pathsArg, scaleArg, lang] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const widths = (widthsArg || "1920,1440,1280,768,390,320").split(",").map(Number);
  const paths = (pathsArg || ROUTES).split(",");
  const browser = await chromium.launch();
  const report = [];
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: Number(scaleArg || 1), reducedMotion: "reduce" });
    if (lang) await ctx.addInitScript((l) => localStorage.setItem("suai.prefs.v1", JSON.stringify({ lang: l })), lang);
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(`${m.type()}: ${m.text()}`));
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    for (const p of paths) {
      errors.length = 0;
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      const info = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflow = doc.scrollWidth - doc.clientWidth;
        const wide = [];
        if (overflow > 0) {
          for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            if (r.right > doc.clientWidth + 1 && r.width > 0) wide.push(`${el.tagName}.${String(el.className).slice(0, 60)} r=${Math.round(r.right)}`);
            if (wide.length > 6) break;
          }
        }
        return { overflow, wide, h: doc.scrollHeight };
      });
      const name = `${out}/${p.replace(/\//g, "_") || "_"}-${w}.png`.replace("/_-", "/root-");
      await page.screenshot({ path: name, fullPage: true });
      report.push({ w, p, overflow: info.overflow, wide: info.wide, errors: [...errors], h: info.h });
    }
    await ctx.close();
  }
  await browser.close();
  for (const r of report) console.log(JSON.stringify(r));
  if (report.some((r) => r.overflow > 0 || r.errors.length)) process.exitCode = 1;
})();
