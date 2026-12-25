// Opens every screen of the course and says what's wrong with it. Takes under a minute.
//   node tools/app.mjs [--shots <folder>] [--only <part of a screen's name>] [--app <folder>]
// On each screen, at a phone, a tablet and a desktop width, in both themes: errors, sideways
// scrolling, text that's too small, buttons too small to press, controls with no name,
// two things with one id, headings out of order, and text that's hard to read on its background.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { APP } from "./load.mjs";
import { look } from "./look.mjs";
import { chromium, listen, serve } from "./serve.mjs";

const args = process.argv.slice(2);
const option = (name, or) => (args.includes("--" + name) ? args[args.indexOf("--" + name) + 1] : or);
const shots = option("shots", "");
const only = option("only", "");
const app = option("app", APP);
if (shots) mkdirSync(shots, { recursive: true });

const { home, missing, close } = await serve({ app });
const browser = await chromium.launch();

const first = await browser.newPage();
await first.goto(home);
const screens = (
  await first.evaluate(() => [
    "start",
    "map",
    "recall",
    "interviews",
    "sheet",
    "check",
    ...Object.keys(SD.lessons).map((l) => "lesson-" + l),
    ...Object.keys(SD.interviews).map((i) => "interview-" + i),
    ...Object.keys(SD.stories || {}).map((s) => "story-" + s),
  ])
).filter((s) => s.includes(only));
await first.close();

const SIZES = [
  [360, 760, "dark"],
  [768, 1024, "light"],
  [1280, 860, "light"],
  [1280, 860, "dark"],
];
const jobs = SIZES.map(([width, height, theme]) => async () => {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = await listen(page);
  const out = [];
  await page.goto(home);
  for (const screen of screens) {
    errors.length = 0;
    // A lesson shows all eight steps, as it does for someone coming back to it.
    await page.evaluate((s) => {
      localStorage.clear();
      if (s.startsWith("lesson-")) SD.store.set(s, { step: 8 });
      location.hash = s;
      SD.show();
    }, screen);
    await page.waitForTimeout(180);
    const wrong = [...errors, ...(await page.evaluate(look))];
    if (wrong.length) out.push({ screen, at: `${width} ${theme}`, wrong });
    if (shots) await page.screenshot({ path: join(shots, `${screen}-${width}-${theme}.png`), fullPage: true });
  }
  await context.close();
  return out;
});
const found = (await Promise.all(jobs.map((j) => j()))).flat();

const by = {};
for (const f of found) for (const w of f.wrong) ((by[f.screen] ||= {})[w] ||= []).push(f.at);
for (const [screen, wrongs] of Object.entries(by)) {
  console.log(`✗ ${screen}`);
  for (const [w, at] of Object.entries(wrongs)) console.log(`    ${w}  (${at.join(", ")})`);
}
for (const m of missing) console.log(`✗ a file is missing: ${m}`);
console.log(`${screens.length} screens at ${SIZES.length} sizes, ${Object.keys(by).length} with something wrong`);
await browser.close();
close();
process.exit(Object.keys(by).length || missing.size ? 1 : 0);
