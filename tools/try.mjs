// Tries a lesson the way a learner would, and says what's wrong with it. Takes under a minute.
//   node tools/try.mjs <lesson> [--projects <folder with the checkouts>] [--shots <folder>] [--only check|draw|play|walk]
// It checks the content, draws every diagram at three widths, plays the simulation until every
// goal is reached, then walks the whole lesson on a desktop and on a phone.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP, load } from "./load.mjs";
import { check } from "./check.mjs";
import { quote } from "./excerpts.mjs";

const args = process.argv.slice(2);
const option = (name, or) => (args.includes("--" + name) ? args[args.indexOf("--" + name) + 1] : or);
const id = args[0];
// The projects are checked out next to this repository, or in one folder next to it.
const beside = join(APP, "..", "..");
const projects = option("projects", existsSync(join(beside, "mailroom")) ? beside : join(beside, "n8watkins"));
const shots = option("shots", "");
const only = option("only", "");
const part = (name) => !only || only === name;
if (shots) mkdirSync(shots, { recursive: true });
let failed = 0;
const say = (name, problems, fine) => {
  console.log(problems.length ? `✗ ${name}\n${problems.map((p) => "    " + p).join("\n")}` : `✓ ${name}: ${fine}`);
  failed += problems.length ? 1 : 0;
};

const SD = load([], [id]);
if (part("check")) {
  const { wrong, look } = check(SD, id, projects);
  say("content", wrong, "every part is there and every reference points at real lines");
  for (const l of look) console.log("  ? " + l);
}
if (only === "check") process.exit(failed ? 1 : 0);

/* A server that shows only this lesson, with the code it quotes. */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const code = `Object.assign(SD.code, ${JSON.stringify(quote(SD, projects))});`;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = join(APP, path === "/" ? "index.html" : path);
  let body = path === "/data/code.js" ? code : existsSync(file) ? readFileSync(file, extname(file) in TYPES ? "utf8" : undefined) : null;
  if (body === null) return res.writeHead(404).end();
  if (path === "/" || path === "/index.html") {
    const tag = `<script src="lessons/${id}.js"></script>`;
    body = body.replace(/<script src="lessons\/[^"]+"><\/script>\n/g, "").replace('<script src="js/lesson.js">', `${tag}\n<script src="js/lesson.js">`);
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "text/html", "cache-control": "no-store" }).end(body);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const home = `http://127.0.0.1:${server.address().port}/index.html`;

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch();
async function open(width, theme, hash) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
  page.setDefaultTimeout(6000);
  page.wrong = [];
  page.on("pageerror", (e) => page.wrong.push(`${e.message} ${(e.stack || "").split("\n")[1]?.trim() || ""}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|fonts\.g/.test(m.text()) && page.wrong.push(m.text()));
  await page.goto(home + "#" + hash);
  await page.addStyleTag({ content: ".top, .rail { position: static !important; }" }); // or they cover the pictures
  await page.waitForTimeout(600);
  return page;
}

/** Draws every board in the lesson at one width and lists what's wrong with the drawing. */
async function drawing(width) {
  const page = await open(1200, "light", "start");
  const out = await page.evaluate(
    async ({ id, width }) => {
      const L = SD.lessons[id];
      const holder = document.createElement("div");
      holder.style.width = width + "px";
      document.body.append(holder);
      await document.fonts.ready;
      const boards = [];
      const add = (name, el) => {
        holder.append(el);
        for (const x of el.matches?.(".board") ? [el] : el.querySelectorAll(".board")) boards.push([name, x]);
      };
      const sim = L.sim.build(() => {});
      add("the simulation", sim.el || sim);
      add("the sketch", SD.board(L.why.draw.board).el);
      const m = typeof L.load.model === "string" ? SD.models[L.load.model] : L.load.model;
      add("the load board", SD.plant(m).el);
      const ask = SD.board(m.board);
      for (const k of Object.keys(m.parts)) ask.set(k, { fill: undefined, sub: m.parts[k].what || "" });
      add("the load question", ask.el);
      await new Promise((r) => setTimeout(r, 400));
      const wide = [...holder.querySelectorAll("*")].filter((e) => !e.closest("svg") && e.getBoundingClientRect().right > holder.getBoundingClientRect().left + width + 1).slice(0, 2).map((e) => `${e.tagName.toLowerCase()}.${e.className} sticks out sideways`);
      return [...boards.flatMap(([name, x]) => x.board.faults().map((f) => `${name}: ${f}`)), ...wide];
    },
    { id, width },
  );
  return [...out, ...page.wrong].map((f) => `at ${width}px, ${f}`);
}

const shoot = async (page, name, sel) => shots && (await page.locator(sel).first().screenshot({ path: join(shots, `${id}-${name}.png`) }));

/** Plays the simulation with tools/plays/<lesson>.mjs until every goal's lamp is lit. */
async function play(page) {
  const file = join(import.meta.dirname, "plays", id + ".mjs");
  if (!existsSync(file)) return [`tools/plays/${id}.mjs is missing`];
  const { default: script } = await import(pathToFileURL(file).href);
  const sim = page.locator("#step-try .rig").first();
  const goals = await page.evaluate((id) => SD.lessons[id].sim.goals, id);
  await page.evaluate(() => (SD.speed = 8));
  const lit = (g) => page.evaluate(([id, g]) => !!SD.store.get("lesson-" + id).goals?.[g], [id, g]);
  const kit = {
    page,
    sim,
    /** Presses a button in the simulation by its words. */
    press: (text) => sim.getByRole("button", { name: text, exact: true }).first().click(),
    /** Sets a switch, by its words. */
    async flip(text, on = true) {
      const s = sim.getByRole("switch", { name: text });
      if ((await s.getAttribute("aria-checked")) !== String(on)) await s.click();
    },
    /** Moves a slider, by the first words of its label. */
    slide: (label, value) =>
      sim.locator("label.slider", { hasText: label }).locator("input").evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, value),
    /** Waits (in simulated seconds). */
    wait: (seconds) => page.waitForTimeout((seconds * 1000) / 8),
    /** Waits until a goal is lit, and fails if it isn't within so many simulated seconds. */
    async goal(g, seconds = 90) {
      const end = Date.now() + (seconds * 1000) / 8;
      while (Date.now() < end) {
        if (await lit(g)) return shoot(page, `goal-${g}`, "#step-try");
        await page.waitForTimeout(60);
      }
      throw new Error(`the goal "${g}" wasn't reached within ${seconds} simulated seconds`);
    },
  };
  try {
    await script(kit);
  } catch (e) {
    await shoot(page, "play-failed", "#step-try");
    return [e.message.split("\n").slice(0, 3).join(" ")];
  } finally {
    await page.evaluate(() => (SD.speed = 1));
  }
  const missed = [];
  for (const [g] of goals) if (!(await lit(g))) missed.push(`the goal "${g}" was never reached`);
  return missed;
}

async function walk(width, theme, withPlay) {
  const page = await open(width, theme, "lesson-" + id);
  const tag = `${width}-${theme}`;
  const L = await page.evaluate((id) => JSON.parse(JSON.stringify(SD.lessons[id])), id);
  const problems = [];
  const plain = (t) => t.replace(/\*\*|`/g, "");
  const choose = (scope, q) => scope.locator(".choices button", { hasText: plain(q.choices.find((c) => c.right).text) }).first().click();
  let at = "the start";
  const next = async (step) => {
    await page.locator(`#step-${step} .foot button.go`).click();
    await page.waitForTimeout(350);
  };
  try {
    at = "the first guess";
    await choose(page.locator("#step-guess"), L.guess);
    await shoot(page, `${tag}-1-guess`, "#step-guess");
    await next("guess");
    at = "the simulation";
    await page.waitForTimeout(400);
    await shoot(page, `${tag}-2-try`, "#step-try");
    if (withPlay) problems.push(...(await play(page)));
    const skip = page.locator("#step-try button", { hasText: "Skip to the explanation" });
    if (await skip.count()) await skip.click();
    await next("try");
    at = "why it works";
    await shoot(page, `${tag}-3-why`, "#step-why");
    await next("why");
    at = "the code";
    for (let i = 0; i < L.code.items.length; i++) {
      await page.locator("#step-code .question").nth(i).locator(`[data-no="${L.code.items[i].right[0]}"]`).click();
      await page.waitForTimeout(80);
    }
    await shoot(page, `${tag}-4-code`, "#step-code");
    await next("code");
    at = "the load question";
    await shoot(page, `${tag}-5-load`, "#step-load");
    await page.locator(`#step-load .node[data-id="${[].concat(L.load.right)[0]}"]`).click();
    await page.waitForTimeout(250);
    await page.locator("#step-load .dial .num").last().click();
    await page.waitForTimeout(900);
    await shoot(page, `${tag}-5-load-100`, "#step-load");
    await next("load");
    at = "the recall questions";
    const cards = await page.evaluate((id) => SD.store.get("lesson-" + id).cards, id);
    for (let i = 0; i < 3; i++) {
      const q = await page.evaluate((c) => JSON.parse(JSON.stringify(SD.recall.question(c))), cards[i]);
      await page.locator("#step-recall button", { hasText: "Show the choices" }).click();
      await choose(page.locator("#step-recall .question").nth(i), q);
      await page.waitForTimeout(60);
    }
    await shoot(page, `${tag}-6-recall`, "#step-recall");
    await next("recall");
    at = "the exercise";
    const x = L.exercise;
    if (x.kind === "calc") {
      await page.fill("#step-exercise input", String(x.answer));
      await page.locator("#step-exercise button", { hasText: "Check it" }).click();
    } else if (x.kind === "decide") {
      await page.locator("#step-exercise .choices button").nth(x.best).click();
      await page.fill("#step-exercise textarea", "A test answer that is long enough to be accepted by the form.");
      await page.locator("#step-exercise button", { hasText: "Commit to it" }).click();
    } else {
      await page.evaluate(
        ({ id, x }) => {
          const names = [...new Set(x.need.flatMap(([a, b]) => [a, b]))];
          const boxes = names.map((name, i) => ({ id: i + 1, name, x: ((i % 3) + 0.5) / 3, y: 50 + 110 * Math.floor(i / 3) }));
          SD.store.set("board-" + id, { boxes, lines: x.need.map(([a, b]) => ({ from: names.indexOf(a) + 1, to: names.indexOf(b) + 1, label: "" })) });
          SD.show();
        },
        { id, x },
      );
      await page.waitForTimeout(500);
      await page.locator("#step-exercise button", { hasText: "Check my sketch" }).click();
    }
    await page.waitForTimeout(150);
    await shoot(page, `${tag}-7-exercise`, "#step-exercise");
    await next("exercise");
    at = "saying it out loud";
    for (let i = 0; i < 2; i++) {
      await page.fill("#step-say textarea", "A test answer that is long enough to be accepted by the form.");
      await page.locator("#step-say button.go", { hasText: "Answer" }).click();
      await page.waitForTimeout(150);
    }
    for (const c of await page.$$("#step-say .selfcheck input")) await c.check();
    await page.locator("#step-say button.go", { hasText: "Save my marks" }).click();
    await page.waitForTimeout(150);
    await shoot(page, `${tag}-8-say`, "#step-say");
    const { over, state } = await page.evaluate((id) => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, state: SD.standing(id).state }), id);
    if (over > 0) problems.push(`the page scrolls sideways by ${over}px`);
    if (state !== "done") problems.push(`the lesson isn't marked done at the end (${state})`);
    await page.reload();
    await page.waitForTimeout(600);
    const steps = await page.locator(".step").count();
    if (steps !== 8) problems.push(`after a reload, ${steps} of 8 steps are open`);
  } catch (e) {
    problems.push(`got stuck at ${at}: ${e.message.split("\n").slice(0, 4).join(" ")}`);
    if (shots) await page.screenshot({ path: join(shots, `${id}-${tag}-stuck.png`) });
  }
  return [...problems, ...page.wrong];
}

const jobs = [];
if (part("draw")) jobs.push(Promise.all([330, 640, 893].map(drawing)).then((r) => say("diagrams", r.flat(), "clean at 330, 640 and 893 pixels")));
if (part("play") && only) jobs.push(open(1280, "light", "lesson-" + id).then(async (page) => (await page.evaluate((id) => (SD.store.set("lesson-" + id, { step: 2 }), SD.show()), id), await page.waitForTimeout(500), say("simulation", await play(page), "every goal can be reached"))));
if (part("walk")) jobs.push(walk(1280, "light", true).then((r) => say("walk at 1280, light, with the simulation", r, "all eight steps work")), walk(390, "dark", false).then((r) => say("walk at 390, dark", r, "all eight steps work")));
await Promise.all(jobs);
await browser.close();
server.close();
if (shots) console.log(`Pictures are in ${shots}`);
console.log(failed ? `${failed} of the checks found problems` : `${id} passes`);
process.exit(failed ? 1 : 0);
