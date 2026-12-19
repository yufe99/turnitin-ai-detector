// Measurement: the free draft reading must be an honest, self-consistent
// number, not a random one. Runs against the deployed site (SHIPSITE_URL).
//   MEASURE {"name":...,"ok":true,"value":...,"unit":...,"detail":...}
import { chromium } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4199").replace(/\/+$/, "");
const lines = [];
let failed = false;
function measure(name, ok, value, unit, detail) {
  lines.push({ name, ok, value, unit, detail });
  if (!ok) failed = true;
}

// Three inputs whose shape is known: human prose with specifics, a smooth
// template-like paragraph set, and one long paragraph split by blank lines.
const HUMAN = [
  "My grandmother kept her recipes on the backs of envelopes. When she died in 2019 we found 340 of them in a shoebox, and half were unreadable because the pencil had faded.",
  "I spent that winter typing them out. Some were wrong: the apple cake said 2 cups of flour, and it took three tries before I understood she meant 2 cups of the self-raising kind, the blue bag, which we no longer bought.",
  "The project taught me something about care. It is not a feeling you announce. It is the Tuesday you sit down and read someone's handwriting until the letters make sense.",
].join("\n\n");

const TEMPLATE = [
  "In today's fast-paced world, it is important to consider the role of technology in education. Technology plays a crucial role in shaping how students learn, and it is essential to understand its impact.",
  "One key aspect is that technology provides access to information. Another important factor is that technology enables collaboration. Furthermore, technology supports personalized learning and fosters engagement among students.",
  "In conclusion, technology is a vital tool in education. It is important to note that its role will continue to grow, and educators must embrace it to ensure student success in the future.",
].join("\n\n");

const FOUR = [
  "I walked to the market on Saturday and bought two lemons, a bag of rice and a new sponge, because the old one had started to smell.",
  "The stallholder said the lemons came from a farm an hour south of the city, and that this year the crop was smaller after a dry spring, which raised the price by a third.",
  "On the way back I passed the library where I used to study. The sign said it closes at six now, not nine, which explains why the street was so empty at half past.",
  "I made the rice with the lemons and ate it on the balcony. It was fine. The sponge is still in its wrapper, because I keep forgetting to throw the old one away.",
].join("\n\n");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-capability='draft-reading']", { timeout: 20000 });

async function read(text) {
  await page.click("[data-tool-input='draft']");
  await page.fill("[data-tool-input='draft']", text);
  await page.click("[data-tool-run]");
  await page.waitForSelector("[data-tool-output='draft-reading']", { timeout: 60000 });
  return page.evaluate(() => {
    const root = document.querySelector("[data-tool-output='draft-reading']");
    const whole = Number(root.querySelector(".rt-verdict-num")?.getAttribute("data-score"));
    const rows = [...root.querySelectorAll("ol.rt-paras > li")].map((li) => ({
      score: Number(li.getAttribute("data-score")),
      text: (li.innerText || "").trim(),
    }));
    return { whole, rows, text: (root.innerText || "").trim() };
  });
}

const expectedParagraphs = (text) => text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;

const human = await read(HUMAN);
measure(
  "human prose paragraph count",
  human.rows.length === expectedParagraphs(HUMAN),
  human.rows.length,
  "paragraphs",
  `input has ${expectedParagraphs(HUMAN)}`,
);
measure(
  "human prose scores low",
  human.whole >= 0 && human.whole <= 25,
  human.whole,
  "%",
  "hand-written story with specifics: bound 0..25",
);
measure(
  "whole-draft score is the mean of the paragraphs",
  Math.abs(human.whole - Math.round(human.rows.reduce((s, r) => s + r.score, 0) / human.rows.length)) <= 1,
  human.whole,
  "%",
  `paragraph scores ${human.rows.map((r) => r.score).join(",")}`,
);

const template = await read(TEMPLATE);
measure(
  "template prose scores higher than human prose",
  template.whole > human.whole + 20,
  template.whole - human.whole,
  "points",
  `template ${template.whole}% vs human ${human.whole}%`,
);

const four = await read(FOUR);
measure(
  "every paragraph is read, not just the first",
  four.rows.length === 4,
  four.rows.length,
  "paragraphs",
  "4 paragraphs in, 4 readings out",
);
measure(
  "each paragraph shows its own words",
  four.rows.every((row, i) => row.text.includes(FOUR.split(/\n\s*\n/)[i].split(" ")[0])),
  four.rows.length,
  "rows",
  "row text starts with the paragraph's own first word",
);
measure(
  "scores stay inside 0..100",
  four.rows.every((r) => Number.isFinite(r.score) && r.score >= 0 && r.score <= 100) && four.whole >= 0 && four.whole <= 100,
  four.whole,
  "%",
  "all rows within bounds",
);

// The visible band must follow the number it is printed beside.
const bandText = (score) =>
  score >= 70 ? /likely/i : score >= 35 ? /unclear|mixed|inconclusive|partial/i : /unlikely|human/i;
measure(
  "the band label matches the score",
  bandText(four.whole).test(four.text.split("\n").slice(0, 8).join(" ")),
  four.whole,
  "%",
  `band line for ${four.whole}%`,
);

await browser.close();
for (const line of lines) console.log("MEASURE " + JSON.stringify(line));
process.exit(failed ? 1 : 0);
