// Opens every screen of the course and says what's wrong with it. Takes under a minute.
//   node tools/app.mjs [--shots <folder>] [--only <part of a screen's name>] [--app <folder>]
// On each screen, at a phone, a tablet and a desktop width, in both themes: errors, sideways
// scrolling, text that's too small, buttons too small to press, controls with no name,
// two things with one id, headings out of order, and text that's hard to read on its background.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { APP } from "./load.mjs";
import { chromium, listen, serve } from "./serve.mjs";

const args = process.argv.slice(2);
const option = (name, or) => (args.includes("--" + name) ? args[args.indexOf("--" + name) + 1] : or);
const shots = option("shots", "");
const only = option("only", "");
const app = option("app", APP);
if (shots) mkdirSync(shots, { recursive: true });

const { home, missing, close } = await serve({ app });
const browser = await chromium.launch();

/** Runs in the page. */
function look() {
  const wrong = [];
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[inert], .visually-hidden, [aria-hidden=true]");
  };
  const name = (el) => (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : "") + ` "${(el.innerText || el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`);
  const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (over > 0) {
    const wide = [...document.querySelectorAll("#main *")].filter((el) => seen(el) && el.getBoundingClientRect().right > innerWidth + 1).slice(-1)[0];
    wrong.push(`scrolls sideways by ${over}px${wide ? `, because of ${name(wide)}` : ""}`);
  }
  if (document.querySelectorAll("h1").length !== 1) wrong.push(`${document.querySelectorAll("h1").length} main headings`);
  let level = 1;
  for (const head of document.querySelectorAll("#main h1, #main h2, #main h3, #main h4")) {
    if (!seen(head)) continue;
    const n = Number(head.tagName[1]);
    if (n > level + 1) wrong.push(`heading jumps from ${level} to ${n}: ${name(head)}`);
    level = n;
  }
  const ids = {};
  for (const el of document.querySelectorAll("[id]")) ids[el.id] = (ids[el.id] || 0) + 1;
  for (const [id, n] of Object.entries(ids)) if (n > 1) wrong.push(`${n} things have the id ${id}`);
  for (const el of document.querySelectorAll("button, a[href], input, textarea, select, summary, [role=slider], [role=button]")) {
    if (!seen(el)) continue;
    const label = el.getAttribute("aria-label") || (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((i) => document.getElementById(i)?.textContent || "").join("") || el.innerText || el.textContent || [...(el.labels || [])].map((l) => l.textContent).join("") || el.title;
    if (!label?.trim()) wrong.push(`no name: ${name(el)}`);
    const r = el.getBoundingClientRect();
    const inline = el.matches("a:not(.button):not(.window)") || el.closest("svg") || el.matches(".line"); // a line of code asks to be confirmed on a phone
    if (!inline && innerWidth < 500 && (r.height < 40 || r.width < 40) && !el.matches("input[type=checkbox], input[type=radio], input[type=range]")) wrong.push(`hard to press at ${Math.round(r.width)} by ${Math.round(r.height)}: ${name(el)}`);
  }
  // Text size and contrast, from the color behind each piece of text.
  const rgb = (c) => {
    const n = (c.replace(/^color\(srgb/, "").match(/[\d.]+/g) || []).map(Number);
    return c.startsWith("color(") ? [...n.slice(0, 3).map((v) => v * 255), ...n.slice(3)] : n;
  };
  const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const group of document.querySelectorAll(".segment > div")) {
    const rows = new Set([...group.children].map((b) => Math.round(b.getBoundingClientRect().top))).size;
    if (seen(group) && rows > 1 && rows < group.children.length) wrong.push(`the choices for "${group.parentElement.getAttribute("aria-label")}" wrap onto ${rows} rows`);
  }
  const behind = (el) => {
    for (let x = el; x; x = x.parentElement) {
      if (x.tagName === "TABLE" && el.closest("caption")) continue; // a caption sits outside its table's color
      const c = rgb(getComputedStyle(x).backgroundColor);
      if (c.length === 3 || c[3] > 0.99) return c.slice(0, 3);
    }
    return [255, 255, 255];
  };
  const said = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent.trim();
    const el = walk.currentNode.parentElement;
    if (!text || !el || el.closest("script, style, svg, noscript") || !seen(el) || el.closest("[disabled]")) continue;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    const key = s.color + size + el.className;
    if (said.has(key)) continue;
    const a = lum(rgb(s.color));
    const b = lum(behind(el));
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700);
    if (size < 13) said.add(key), wrong.push(`text at ${size}px: ${name(el)}`);
    if (ratio < (large ? 3 : 4.5)) said.add(key), wrong.push(`contrast ${ratio.toFixed(1)}: ${name(el)}`);
  }
  return wrong;
}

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
