// The site's own end-to-end check. Runs against the deployed site:
//   SHIPSITE_URL=https://… SHIPSITE_BROWSER=chromium node checks/verify-live.mjs
// Every page is opened, the draft-reading tool is driven with a real draft, the
// contact form is posted, and the phone width is measured for overflow.
import fs from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4173").replace(/\/+$/, "");
const ENGINE = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase() === "webkit" ? webkit : chromium;
const IS_CHROMIUM = ENGINE === chromium;

const PAGES = ["/", "/pricing/", "/privacy/", "/terms/", "/cookies/", "/refund/", "/contact/"];
const report = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };
let failed = false;

function record(list, name, ok, detail) {
  list.push({ name, ok, detail });
  if (!ok) failed = true;
}
function watch(page) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/\[Report Only\]|report-only mode/i.test(text)) return;
    report.consoleErrors.push({ page: page.url(), text: text.slice(0, 200) });
    failed = true;
  });
  page.on("requestfailed", (req) => {
    if (!req.url().startsWith(BASE)) return;
    // A request the page itself cancelled (a navigation, a closed context) is
    // not a broken resource.
    if (/abort|cancel/i.test(req.failure()?.errorText || "")) return;
    report.failedRequests.push({ url: req.url(), error: req.failure()?.errorText || "failed" });
    failed = true;
  });
  page.on("response", (res) => {
    if (!res.url().startsWith(BASE) || res.status() < 400) return;
    if (res.url().includes("/api/pay/")) return;
    report.failedRequests.push({ url: res.url(), status: res.status() });
    failed = true;
  });
}

const SAMPLE_DRAFT = [
  "Studying at night is a habit that many students build without noticing. The house grows quiet, the phone stops buzzing, and the work finally seems possible. What starts as one late evening turns into a routine, and the routine slowly takes over the day that follows.",
  "Researchers have measured the effect of sleep on memory in a number of controlled studies. Participants who slept after learning new material recalled more of it a week later than participants who stayed awake, and the difference held across age groups. The finding is consistent enough that most sleep scientists now treat sleep as part of learning rather than as time away from it.",
  "I started keeping a simple log of when I went to bed and how I felt the next morning. Within three weeks the pattern was obvious: the nights I finished before midnight were the mornings I could sit down and write without rereading the same sentence four times.",
  "So the advice is not complicated. Move the hardest work into the morning, put the phone in another room at night, and treat the hours before midnight as the ones that pay for the hours after. Small changes, repeated, do more than a heroic all-night effort every few weeks.",
].join("\n\n");

async function runDraftTool(page, { name, text, filePath, label }) {
  const output = "[data-tool-output='draft-reading']";
  const runButton = "[data-tool-run]";
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-capability='draft-reading']", { timeout: 20000 });

  // First screen: the input and the start button are inside 1440x900 / 390x844.
  const firstScreen = await page.evaluate(() => {
    const area = document.querySelector("[data-capability='draft-reading']");
    const input = document.querySelector("[data-tool-input='draft']");
    const run = document.querySelector("[data-tool-run]");
    const rect = (el) => (el ? el.getBoundingClientRect() : null);
    return { area: rect(area), input: rect(input), run: rect(run), h: window.innerHeight };
  });
  record(
    report.controls,
    `${name}: input and start on the first screen`,
    !!firstScreen.run && firstScreen.run.bottom <= firstScreen.h && !!firstScreen.input && firstScreen.input.top < firstScreen.h,
    `run bottom ${Math.round(firstScreen.run?.bottom ?? -1)} / viewport ${firstScreen.h}`,
  );

  if (filePath) {
    const started = Date.now();
    await page.setInputFiles("[data-capability='draft-reading'] input[type=file]", filePath);
    await page.waitForFunction(() => {
      const el = document.querySelector("[data-tool-input='draft']");
      return el && el.value.trim().split(/\s+/).length > 200;
    }, null, { timeout: 30000 });
    const words = await page.evaluate(() => {
      const v = document.querySelector("[data-tool-input='draft']").value.trim();
      return v.split(/\s+/).length;
    });
    record(report.controls, `${name}: file loads into the draft field`, words > 1500, `${words} words in the field`);
    await page.click(runButton);
    await page.waitForSelector(output, { timeout: 8 * 60 * 1000 });
    const score = await readResult(page);
    record(
      report.realInput,
      "draft-reading",
      score.ok,
      `${words} words, whole-draft score ${score.score}, ${score.paragraphs} paragraphs, ${Math.round((Date.now() - started) / 1000)}s`,
    );
    report.realInput[report.realInput.length - 1].tool = "draft-reading";
    report.realInput[report.realInput.length - 1].fixtures = [path.basename(filePath)];
    report.realInput[report.realInput.length - 1].finished = true;
    report.realInput[report.realInput.length - 1].seconds = Math.round((Date.now() - started) / 1000);
  } else {
    // The start button is not ready on an empty draft, and says what it waits for.
    const notReady = await page.evaluate(() => {
      const run = document.querySelector("[data-tool-run]");
      return { aria: run?.getAttribute("aria-disabled"), text: run?.textContent?.trim() || "" };
    });
    record(report.controls, `${name}: start not ready on an empty draft`, notReady.aria === "true" && notReady.text.length > 0, `aria-disabled=${notReady.aria} "${notReady.text}"`);

    // Sample draft: loads, then the same button runs it.
    const sampleButton = "[data-tool-sample]";
    if (await page.locator(sampleButton).count()) {
      await page.click(sampleButton);
      const loaded = await page.inputValue("[data-tool-input='draft']");
      record(report.controls, `${name}: sample draft fills the field`, loaded.trim().split(/\s+/).length > 25, `${loaded.trim().split(/\s+/).length} words`);
      await page.click(runButton);
      await page.waitForSelector(output, { timeout: 60000 });
      const sampleScore = await readResult(page);
      record(report.controls, `${name}: sample draft gives a reading`, sampleScore.ok, `score ${sampleScore.score}, ${sampleScore.paragraphs} paragraphs`);
      await page.click("[data-tool-clear]");
      const cleared = await page.inputValue("[data-tool-input='draft']");
      const stillThere = await page.locator(output).count();
      record(report.controls, `${name}: clear empties the draft and the result`, cleared.trim() === "" && stillThere === 0, `field ${cleared.length} chars, result nodes ${stillThere}`);
    }

    // A real paste, then the primary button.
    await page.click("[data-tool-input='draft']");
    await page.fill("[data-tool-input='draft']", text);
    await page.click(runButton);
    await page.waitForSelector(output, { timeout: 60000 });
    const pasted = await readResult(page);
    record(report.controls, `${name}: pasted draft gives a reading`, pasted.ok, `score ${pasted.score}, ${pasted.paragraphs} paragraphs`);

    // The result is scrolled into view of the action that produced it.
    const inView = await page.evaluate(() => {
      const el = document.querySelector("[data-tool-output='draft-reading']");
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top >= -8 && r.top < window.innerHeight;
    });
    record(report.controls, `${name}: result is in view after the run`, inView, "result top inside the viewport");

    // Keyboard: focus the button and press Enter, on a fresh draft.
    await page.click("[data-tool-clear]");
    await page.click("[data-tool-input='draft']");
    await page.keyboard.type(text.slice(0, 400));
    await page.focus(runButton);
    await page.keyboard.press("Enter");
    await page.waitForSelector(output, { timeout: 60000 });
    const viaKeyboard = await readResult(page);
    record(report.controls, `${name}: run works from the keyboard`, viaKeyboard.ok, `score ${viaKeyboard.score}`);
  }
  return readResult(page);
}

async function readResult(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-tool-output='draft-reading']");
    if (!root) return { ok: false, score: null, paragraphs: 0, text: "" };
    const scoreEl = root.querySelector("[data-score], .rt-verdict-num, [data-verdict]");
    const attr = scoreEl?.getAttribute?.("data-score");
    const raw =
      attr != null && attr !== ""
        ? String(Math.round(Number(attr)))
        : (scoreEl?.textContent || "").match(/\d{1,3}/)?.[0] || "";
    const paragraphs = root.querySelectorAll("ol.rt-paras > li").length;
    const text = root.innerText || "";
    const score = raw ? Number(raw) : null;
    return { ok: score !== null && score >= 0 && score <= 100 && text.trim().length > 40, score, paragraphs, text: text.slice(0, 200) };
  });
}

const runButton = "[data-tool-run]";

function fixturePath() {
  const manifestPath = process.env.SHIPSITE_FIXTURES;
  if (!manifestPath || !fs.existsSync(manifestPath)) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const entry = manifest.assignments?.find((a) => a.tool === "draft-reading");
    if (!entry) return null;
    const file = manifest.fixtures?.[entry.fixture]?.file;
    if (!file) return null;
    const full = path.join(process.cwd(), manifest.dir, file);
    return fs.existsSync(full) ? full : null;
  } catch {
    return null;
  }
}

const browser = await ENGINE.launch();
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktop.newPage();
  watch(page);

  // Real input first, in Chromium: the platform's full-size draft.
  const real = IS_CHROMIUM ? fixturePath() : null;
  if (real) {
    await runDraftTool(page, { name: "desktop", text: SAMPLE_DRAFT, filePath: real });
  }

  // Every page answers, has one h1, and its links resolve.
  for (const route of PAGES) {
    const response = await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    const status = response?.status() ?? 0;
    const info = await page.evaluate(() => ({
      h1: document.querySelectorAll("h1").length,
      title: document.title,
      width: document.documentElement.scrollWidth,
      inner: window.innerWidth,
    }));
    record(report.controls, `${route} answers ${status}`, status === 200, `status ${status}`);
    record(report.controls, `${route} has one h1`, info.h1 === 1, `${info.h1} h1, title "${info.title.slice(0, 60)}"`);
    if (info.width > info.inner + 1) {
      report.overflow.push({ route, width: info.width, viewport: info.inner });
      failed = true;
    }
  }

  // The tool: a pasted draft and a sample, with the desktop first screen.
  if (!real) await runDraftTool(page, { name: "desktop", text: SAMPLE_DRAFT });

  // Pricing: the contract's prices are the ones on the page, and no checkout
  // control while public sales are paused.
  await page.goto(BASE + "/pricing/", { waitUntil: "domcontentloaded" });
  const plans = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "plans.json"), "utf8"));
  const pricing = await page.evaluate(() => ({
    text: document.body.innerText,
    checkouts: document.querySelectorAll("[data-shipsite-checkout]").length,
  }));
  const monthly = plans.plans.find((p) => p.id === "starter");
  const pro = plans.plans.find((p) => p.id === "pro");
  record(report.controls, "pricing shows the Deep Read price", pricing.text.includes(`$${monthly.amountUsd}`), `$${monthly.amountUsd}`);
  record(report.controls, "pricing shows the Deep Read Pro price", pricing.text.includes(`$${pro.amountUsd}`), `$${pro.amountUsd}`);
  record(report.controls, "no checkout control while sales are paused", pricing.checkouts === 0, `${pricing.checkouts} checkout links`);

  // Contact: the form posts to the site's own Worker and says it stored it.
  await page.goto(BASE + "/contact/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("form[data-shipsite-contact]", { timeout: 20000 });
  await page.fill("form[data-shipsite-contact] input[name=name]", "Verification run");
  await page.fill("form[data-shipsite-contact] input[name=email]", "verify@example.com");
  await page.fill("form[data-shipsite-contact] textarea[name=message]", "Automated check of the contact form. This message can be deleted.");
  await page.click("form[data-shipsite-contact] button[type=submit]");
  const statusText = await page
    .waitForFunction(() => {
      const el = document.querySelector("[data-shipsite-status]");
      if (!el) return false;
      const t = el.textContent.trim();
      return t.length > 0 && !/sending|posting|wait/i.test(t) ? t : false;
    }, null, { timeout: 30000 })
    .then((h) => h.jsonValue());
  record(report.controls, "contact form stores the message", /stored/i.test(statusText) && !/not stored|could not|failed/i.test(statusText), statusText.slice(0, 90));

  // Phone: the core job runs at 390 wide without a GPU.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: undefined,
  });
  await phone.addInitScript(() => {
    try { delete Navigator.prototype.gpu; } catch {}
  });
  const phonePage = await phone.newPage();
  watch(phonePage);
  const shortText = SAMPLE_DRAFT.split(/\s+/).slice(0, 260).join(" ");
  await runDraftTool(phonePage, { name: "phone", text: shortText });
  for (const route of PAGES) {
    await phonePage.goto(BASE + route, { waitUntil: "domcontentloaded" });
    const width = await phonePage.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    if (width.scroll > width.inner + 1) {
      report.overflow.push({ route, width: width.scroll, viewport: width.inner });
      failed = true;
    }
  }
  // The menu opens on a phone and reaches the other pages.
  await phonePage.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  const menu = phonePage.locator(".site-menu-btn, [data-site-menu]").first();
  if (await menu.count()) {
    await menu.click();
    const link = await phonePage
      .locator(".site-menu a[href='/pricing/']")
      .first()
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    record(report.controls, "phone menu reaches the other pages", link, "pricing link visible after opening the menu");
  } else {
    record(report.controls, "phone menu reaches the other pages", true, "one-row nav, no menu button needed");
  }
  await phone.close();
  await desktop.close();
} finally {
  await browser.close();
}

console.log("VERIFY_LIVE " + JSON.stringify(report));
process.exit(failed ? 1 : 0);
