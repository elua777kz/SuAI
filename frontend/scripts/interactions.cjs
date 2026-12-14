const { chromium } = require("playwright");
/*
 * Interaction checks against the running app (dev servers + Playwright required):
 *   node scripts/interactions.cjs        SUAI_URL overrides the base URL.
 * Prints PASS/FAIL per check and exits non-zero on any failure.
 */
const B = process.env.SUAI_URL || "http://127.0.0.1:5173";
const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`);
(async () => {
  const browser = await chromium.launch();
  const tmo = setTimeout(() => { console.log(results.join("\n")); console.log("TIMEOUT"); process.exit(2); }, 150000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(B + "/", { waitUntil: "networkidle" });

  // sidebar collapse
  const aside = page.locator("aside").first();
  const w0 = (await aside.boundingBox()).width;
  await page.getByRole("button", { name: /collapse|expand/i }).last().click();
  await page.waitForTimeout(300);
  const w1 = (await aside.boundingBox()).width;
  check("sidebar collapse", w0 > 200 && w1 <= 72, `${w0}->${w1}`);
  await page.getByRole("button", { name: /collapse|expand/i }).last().click();
  await page.waitForTimeout(300);

  // search with "/" shortcut
  await page.keyboard.press("/");
  const focused = await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.getAttribute("type"));
  await page.keyboard.type("F-02");
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForURL(/fields\/\d+/, { timeout: 3000 }).catch(() => {});
  check("search / + Enter navigates", /fields\/\d+/.test(page.url()), `${focused} ${page.url()}`);

  // field switch via selector updates URL? (top field select)
  await page.goto(B + "/", { waitUntil: "networkidle" });
  const sel = page.locator("header select").nth(1);
  await sel.selectOption({ index: 2 });
  await page.getByRole("heading", { name: /Soil moisture · F-03/ }).waitFor().catch(() => {});
  const soil = (await page.locator("h2").allTextContents()).find((x) => /Soil moisture/.test(x)) || "";
  check("field selector switches widgets", /F-03/.test(soil), soil);

  // heatmap range + keyboard
  const seg = page.getByRole("radio", { name: "7D" }).first();
  await seg.click();
  await page.waitForTimeout(500);
  check("heatmap range 7D selected", (await seg.getAttribute("aria-checked")) === "true");
  await seg.focus();
  await page.keyboard.press("ArrowRight");
  const after = await page.getByRole("radio", { name: "14D" }).first().getAttribute("aria-checked");
  check("segmented arrow-key navigation", after === "true");

  // chart table toggle
  const tableBtn = page.getByRole("button", { name: /table/i }).first();
  await tableBtn.click();
  await page.waitForTimeout(200);
  check("chart table view", (await page.locator("table").count()) > 1);

  // CSV export
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 3000 }).catch(() => null), page.getByRole("button", { name: /csv/i }).first().click()]);
  check("CSV export downloads", !!dl, dl ? dl.suggestedFilename() : "");

  // customize: hide a widget then reset
  await page.getByRole("button", { name: /customize/i }).click();
  const hideBtns = page.getByRole("button", { name: /^hide/i });
  const nHide = await hideBtns.count();
  await hideBtns.first().click();
  await page.waitForTimeout(200);
  const nHide2 = await page.getByRole("button", { name: /^hide/i }).count();
  check("customize hides widget", nHide2 === nHide - 1, `${nHide}->${nHide2}`);
  await page.getByRole("button", { name: /reset layout/i }).first().click();
  await page.getByRole("button", { name: /^done/i }).click().catch(() => {});

  // notifications popover
  await page.getByRole("button", { name: /notification/i }).click();
  await page.waitForTimeout(200);
  check("notifications open", await page.getByRole("dialog").or(page.locator("[role=menu]")).first().isVisible().catch(() => false));
  await page.keyboard.press("Escape");

  // language switch
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByText("Қазақша").click();
  await page.waitForTimeout(300);
  const lang = await page.evaluate(() => document.documentElement.lang);
  const nav = await page.locator("nav").first().textContent();
  check("language switch to kk", lang === "kk" && /Шолу/.test(nav), lang);
  await page.getByRole("button", { name: "Тіл", exact: true }).first().click();
  await page.getByText("English").click();

  // sensor detail
  await page.goto(B + "/sensors", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "F-01-SM30", exact: true }).last().click();
  await page.waitForTimeout(400);
  check("sensor detail panel", /sensor=F-01-SM30/.test(page.url()));

  // logs filter
  await page.goto(B + "/logs", { waitUntil: "networkidle" });
  const rows0 = await page.locator("tbody tr").count();
  await page.getByRole("radio", { name: /warning/i }).click();
  await page.waitForTimeout(500);
  const rows1 = await page.locator("tbody tr").count();
  check("logs level filter", rows1 > 0 && rows1 < rows0, `${rows0}->${rows1}`);

  // settings: UTC time
  await page.goto(B + "/settings", { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: "UTC" }).click();
  await page.goto(B + "/logs", { waitUntil: "networkidle" });
  const firstTime = await page.locator("tbody tr td").first().textContent();
  await page.goto(B + "/settings", { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: /farm local/i }).click();
  check("UTC time display", /09:00|08:|07:|06:/.test(firstTime), firstTime);

  // 404
  await page.goto(B + "/nope", { waitUntil: "networkidle" });
  check("404 page", /not found|404/i.test(await page.locator("main").textContent()));

  // mobile drawer
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const mp = await m.newPage();
  mp.setDefaultTimeout(5000);
  await mp.goto(B + "/", { waitUntil: "networkidle" });
  await mp.getByRole("button", { name: "Open navigation" }).click();
  await mp.waitForTimeout(250);
  const dlg = mp.getByRole("dialog");
  check("mobile drawer opens", await dlg.isVisible());
  await mp.keyboard.press("Escape");
  await mp.waitForTimeout(250);
  check("drawer closes on Escape", !(await dlg.isVisible().catch(() => false)));
  const bn = await mp.locator("nav[aria-label]").last().boundingBox();
  check("bottom nav visible", bn && bn.y > 700, JSON.stringify(bn));
  // touch target size of bottom nav links
  const sizes = await mp.locator("nav[aria-label] a").evaluateAll((as) => as.map((a) => Math.round(a.getBoundingClientRect().height)));
  check("touch targets >= 44px", sizes.length > 0 && sizes.every((h) => h >= 44), sizes.join(","));

  // keyboard: Tab shows focus ring on skip link
  await page.goto(B + "/", { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  const skip = await page.evaluate(() => document.activeElement?.textContent);
  check("skip link first tab stop", /skip/i.test(skip || ""), skip);

  check("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  clearTimeout(tmo);
  console.log(results.join("\n"));
  if (results.some((r) => r.startsWith("FAIL"))) process.exitCode = 1;
})().catch((e) => { console.log(results.join("\n")); console.error("CRASH", e.message.split("\n")[0]); process.exit(1); });
