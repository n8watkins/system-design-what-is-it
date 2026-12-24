// Does what a learner does across several screens, and says what went wrong. Takes under a minute.
//   node tools/flows.mjs [--only <part of a journey's name>] [--shots <folder>]
// Claude, the account's database, speech and dictation only exist inside claude.ai, so these
// are stand-ins. They follow the documented behavior, but passing here doesn't prove the real ones work.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices, listen, serve } from "./serve.mjs";

const args = process.argv.slice(2);
const option = (name, or) => (args.includes("--" + name) ? args[args.indexOf("--" + name) + 1] : or);
const only = option("only", "");
const shots = option("shots", "");
if (shots) mkdirSync(shots, { recursive: true });

const { home, close } = await serve();
const browser = await chromium.launch();
const ANSWER = "A long enough answer: I would claim the key first, about 23 a second, and I give up speed.";
const CARDS = ["idempotency:0", "idempotency:1", "idempotency:2"];
const DONE = {
  step: 8,
  done: "2026-01-01",
  guess: { ok: true, tries: 1 },
  code: { 0: { ok: true }, 1: { ok: true }, 2: { ok: true } },
  load: { ok: true },
  recall: { 0: { ok: true, tries: 1 }, 1: { ok: true, tries: 1 }, 2: { ok: false, tries: 2, shown: true } },
  cards: CARDS,
  exercise: { picked: 1, said: "x", ok: true, tries: 1 },
};

/** Runs in the page before the app: stand-ins for what claude.ai gives a page. */
function standins(slow) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const asked = (window.asked = []);
  const spoken = (window.spoken = []);
  const fail = (code) => Promise.reject({ code, message: code });
  async function sample(input, o = {}) {
    asked.push(input);
    const turns = typeof input === "string" ? [{ role: "user", content: input }] : input;
    if (!Array.isArray(turns) || turns[0].role !== "user" || turns.at(-1).role !== "user" || turns.some((t) => !t.content)) return fail("invalid_request");
    await wait(60);
    const mode = await window.standinMode();
    if (mode !== "good") return fail(mode);
    const text = `Question ${asked.length} from Claude: how many a second is that?`;
    o.onText?.({ text: text.slice(0, 12), delta: text.slice(0, 12) });
    await wait(30);
    o.onText?.({ text, delta: text.slice(12) });
    return { text, truncated: false, modelTierApplied: "default" };
  }
  sample.json = async (input) => {
    asked.push(input);
    await wait(60);
    const mode = await window.standinMode();
    if (mode !== "good") return fail(mode);
    if (/marking a finished system design interview/.test(input)) return { requirements: { score: 4, why: "You asked how many." }, estimates: { score: 2, why: "No peak." }, design: { score: 3, why: "It holds together." }, depth: { score: 3, why: "One failure covered." }, tradeoffs: { score: 2, why: "Named one." }, communication: { score: 4, why: "Clear." }, best: "Asking about bursts first.", fix: "Work out the peak before you draw." };
    if (/Push back once/.test(input)) return { heard: "You named the key.", push: "What happens if the server crashes in between?" };
    if (/Mark each point/.test(input)) return { got: [true, true, false, true, false, false], fix: "Say how you'd notice, with a number." };
    if (/starting check/.test(input)) return Array.from({ length: 8 }, (_, i) => ({ rating: ["solid", "shaky", "missing"][i % 3], why: "One plain reason." }));
    return fail("invalid_json");
  };
  sample.limits = async () => ({ maxPromptBytes: 262144 });
  const freeze = (v) => (v && typeof v === "object" ? (Object.values(v).forEach(freeze), Object.freeze(v)) : v);
  const doc = (id) => ({ set: (v) => window.standinSet(id, JSON.parse(JSON.stringify(v))), delete: () => window.standinDelete(id) });
  const db = {
    collection(path) {
      if (path.split("/").length % 2 === 0) throw new TypeError("a collection has an odd number of segments: " + path);
      return { doc, get: async () => (await wait(slow), { metadata: { fromCache: false }, docs: Object.entries(await window.standinAll()).map(([id, v]) => ({ id, exists: true, data: () => freeze(v) })) }) };
    },
  };
  const hear = { partial: [], final: [], state: [] };
  const dictation = {
    start() {
      hear.state.forEach((f) => f({ state: "starting" }));
      setTimeout(() => {
        hear.state.forEach((f) => f({ state: "listening" }));
        hear.partial.forEach((f) => f({ text: "hello wor" }));
        hear.final.forEach((f) => f({ text: "hello world" }));
        hear.partial.forEach((f) => f({ text: "" }));
      }, 80);
      return Promise.resolve();
    },
    stop: () => (hear.state.forEach((f) => f({ state: "idle", reason: "stopped" })), Promise.resolve()),
    onPartial: (f) => (hear.partial.push(f), () => {}),
    onFinal: (f) => (hear.final.push(f), () => {}),
    onState: (f) => (hear.state.push(f), () => {}),
  };
  const tts = { speak: async (t) => (spoken.push(t), { playedMs: 1 }), stop: async () => {}, onState: () => () => {} };
  const all = { sample, db, user: { id: async () => "someone" }, dictation, tts };
  window.claude = { use: async (n) => all[n] || null };
}

/** One learner: an account that outlives the browser, and pages that can be opened on it. */
function learner(name) {
  const account = {};
  const found = [];
  const pages = [];
  const it = {
    account,
    ok: (what, pass, more = "") => found.push([!!pass, what, more]),
    /** mode: "good", an error code Claude answers with, or "none" for a plain browser. */
    async open(hash, { mode = "good", slow = 0, day = 0, device } = {}) {
      const context = await browser.newContext(device || { viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      page.wrong = await listen(page);
      pages.push(page);
      if (day) await page.clock.setFixedTime(new Date(Date.now() + day * 864e5));
      if (mode !== "none") {
        await page.exposeFunction("standinSet", (id, v) => void (account[id] = v));
        await page.exposeFunction("standinAll", () => account);
        await page.exposeFunction("standinDelete", (id) => void delete account[id]);
        await page.exposeFunction("standinMode", () => mode);
        await page.addInitScript(standins, slow);
      }
      await page.goto(home + "#" + hash);
      await page.waitForTimeout(400 + slow);
      return page;
    },
    shot: (page, what) => (shots ? page.screenshot({ path: join(shots, `${name}-${what}.png`), fullPage: true }) : null),
    async end() {
      it.ok("no errors", pages.every((p) => !p.wrong.length), pages.flatMap((p) => p.wrong).join(" | "));
      for (const p of pages) await p.context().close();
      return found;
    },
  };
  return it;
}
/** Waits for something to become true, for up to four seconds. */
const until = async (test) => {
  for (let i = 0; i < 40; i++) {
    if (await test()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
};
const say = async (page, scope, text = ANSWER) => {
  await page.fill(`${scope} textarea`, text);
  await page.locator(`${scope} button.go`, { hasText: /^(Answer|Say it)$/ }).click();
  await page.waitForTimeout(350);
};
const button = (page, text) => page.locator("button", { hasText: text });
/** Ticks the first boxes on the page. Fails when there aren't that many. */
const tick = async (page, scope, many) => {
  for (let i = 0; i < many; i++) await page.locator(scope + " input[type=checkbox]").nth(i).check();
};

const journeys = {
  async "answering out loud, marked by Claude"(it) {
    const page = await it.open("start");
    await page.evaluate((d) => (SD.store.set("lesson-idempotency", d), (location.hash = "lesson-idempotency")), { ...DONE, done: null });
    await page.waitForTimeout(400);
    await say(page, "#step-say");
    it.ok("Claude pushes back", /crashes in between/.test(await page.innerText("#step-say")));
    await say(page, "#step-say");
    const said = await page.innerText("#step-say");
    it.ok("Claude marks it, 3 of 6", /You made 3 of 6 points/.test(said) && /Say how you'd notice/.test(said));
    await it.shot(page, "marked");
    it.ok("it's saved to the account", await until(() => it.account["lesson-idempotency"]?.say?.by === "claude"), Object.keys(it.account).join());
    const other = await it.open("start", { slow: 600 });
    await other.waitForTimeout(300);
    it.ok("another device shows it", (await other.evaluate(() => SD.standing("idempotency").state)) === "done");
    // Something is answered before the account's database has replied.
    const third = await it.open("start", { slow: 1200 });
    await third.evaluate(() => localStorage.clear());
    await third.reload();
    await third.waitForTimeout(250);
    await third.evaluate(() => SD.store.set("lesson-idempotency", { goals: { twice: true } }));
    await until(() => it.account["lesson-idempotency"].goals?.twice);
    const kept = it.account["lesson-idempotency"];
    it.ok("an early answer there doesn't wipe the rest", kept.say && kept.goals?.twice === true, Object.keys(kept).join());
  },

  async "the interview, with Claude"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    for (const part of ["API", "Queue"]) await page.locator(".wb-chips button", { hasText: part }).first().click();
    await say(page, ".room");
    await say(page, ".room");
    it.ok("Claude asks the questions", ((await page.innerText(".talk")).match(/from Claude/g) || []).length === 2);
    const sent = await page.evaluate(() => window.asked.at(-1));
    it.ok("Claude is told what's on the whiteboard", /API/.test(sent.at(-1).content));
    await button(page, "Read questions aloud").click();
    it.ok("questions are read aloud", (await page.evaluate(() => window.spoken.length)) === 1);
    await button(page, "Speak").first().click();
    await page.waitForTimeout(200);
    it.ok("speech lands in the box", (await page.inputValue(".room textarea")) === "hello world");
    await it.shot(page, "room");
    await page.reload();
    await page.waitForTimeout(500);
    it.ok("it survives a reload", (await page.locator(".talk .turn").count()) === 5, `${await page.locator(".talk .turn").count()} turns`);
    await button(page, "Finish and get marked").click();
    await page.waitForTimeout(400);
    const report = await page.innerText("#main");
    it.ok("six scores, a total and one fix", /18 of 30/.test(report) && /Work out the peak before you draw/.test(report));
    await it.shot(page, "report");
  },

  async "the interview, when Claude is busy"(it) {
    const page = await it.open("interview-uptime", { mode: "rate_limited" });
    await button(page, "Start the clock").click();
    await say(page, ".room");
    await say(page, ".room");
    it.ok("the script takes over", /script takes over/.test(await page.innerText(".room")));
    await button(page, "Finish and get marked").click();
    await page.waitForTimeout(300);
    it.ok("the learner marks it", /Mark your interview/.test(await page.innerText("#main")));
    await tick(page, "#main", 9);
    await button(page, "See my marks").click();
    await page.waitForTimeout(200);
    const report = await page.innerText("#main");
    it.ok("and gets a report", /of 30/.test(report) && /marked by you/.test(report));
    await it.open("interview-uptime", { mode: "not_granted" });
  },

  async "the interview, by the script"(it) {
    const page = await it.open("interview-uptime", { mode: "none" });
    await button(page, "Start the clock").click();
    const script = await page.evaluate(() => SD.interviews.uptime.script);
    for (let i = 0; i <= script.length; i++) await say(page, ".room");
    const heard = await page.locator(".talk .turn.them").allInnerTexts();
    it.ok("every question once, in order, then a last word", heard.length === script.length + 2 && script.every((q, i) => heard[i + 1].includes(q)) && /everything I wanted to ask/.test(heard.at(-1)), `${heard.length} turns, the last: ${heard.at(-1)}`);
    await say(page, ".room");
    it.ok("after that it only says to finish", (await page.locator(".talk .turn.them").count()) === heard.length && /That was the last question/.test(await page.innerText(".room")));
    await button(page, "Finish and get marked").click();
    await tick(page, "#main", 2);
    await button(page, "See my marks").click();
    it.ok("the fix names the point that was missed", /Work on \w+.* The first point you missed was: "[A-Z]/.test(await page.innerText("#main")));
  },

  async "a crowded whiteboard"(it) {
    const apart = (page) =>
      page.evaluate(() => {
        const all = [...document.querySelectorAll(".wb-box rect")].map((r) => r.getBoundingClientRect());
        const board = document.querySelector(".wb-surface svg").getBoundingClientRect();
        const hit = all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
        return { boxes: all.length, hit: hit.length, out: all.filter((a) => a.left < board.left || a.right > board.right || a.bottom > board.bottom).length, wide: document.documentElement.scrollWidth > innerWidth };
      });
    const fill = async (id, device) => {
      const page = await it.open(id, { device });
      await button(page, "Start the clock").click();
      const chips = page.locator(".wb-chips button");
      for (let i = 0; i < (await chips.count()); i++) await chips.nth(i).click();
      return page;
    };
    const clean = (s) => s.boxes >= 11 && !s.hit && !s.out && !s.wide;
    const phone = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
    const small = await fill("interview-email", phone);
    const first = await apart(small);
    it.ok("every part fits on a phone, none on top of another", clean(first), JSON.stringify(first));
    await it.shot(small, "phone");
    await fill("interview-uptime");
    await until(() => it.account["interview-uptime"]?.board?.boxes.length === 11);
    const later = await it.open("interview-uptime", { device: phone, slow: 100 });
    const second = await apart(later);
    it.ok("a drawing from a wide screen keeps its shape on a phone", clean(second), JSON.stringify(second));
    await it.shot(later, "from-a-desktop");
  },

  async "recall, the days after a lesson"(it) {
    let page = await it.open("start");
    const total = await page.evaluate(({ d, cards }) => {
      SD.store.set("lesson-idempotency", { ...d, done: SD.today() });
      cards.forEach((c, i) => SD.recall.mark(c, i !== 2));
      return SD.lessons.idempotency.recall.length;
    }, { d: DONE, cards: CARDS });
    await until(() => it.account.recall && it.account["lesson-idempotency"]);
    it.ok("nothing is due the same day", (await page.evaluate(() => SD.recall.due().length)) === 0);
    page = await it.open("start", { day: 1 });
    it.ok("the first screen says how many are due the next day", (await page.innerText("#main")).includes(`${total} questions are due`));
    await page.locator("a", { hasText: "Answer them" }).click();
    await page.waitForTimeout(200);
    for (let i = 0; i < total; i++) {
      const wanted = await page.evaluate(() => {
        const box = document.querySelector("#main .question");
        const asked = box.innerText;
        return Object.values(SD.lessons).flatMap((l) => l.recall).find((q) => asked.includes(q.q.replace(/\*\*|`/g, ""))).choices.map((c) => [c.text.replace(/\*\*|`/g, ""), !!c.right]);
      });
      await button(page, "Show the choices").click();
      const right = wanted.find(([, ok]) => ok)[0];
      if (i === 1) await page.locator(".choices button", { hasText: wanted.find(([, ok]) => !ok)[0] }).first().click();
      await page.locator(".choices button", { hasText: right }).first().click();
      await page.waitForTimeout(100);
      await button(page, i < total - 1 ? "Next question" : "See how you did").click();
    }
    it.ok("it counts what was right first time", (await page.innerText("#main")).includes(`${total - 1} of ${total} right first time`), await page.innerText("#main h1"));
    await it.shot(page, "score");
    const cards = JSON.stringify(await page.evaluate(() => SD.store.get("recall").cards));
    await until(() => JSON.stringify(it.account.recall.cards) === cards);
    // The three asked in the lesson have now been right on a later day too, so they wait three days.
    page = await it.open("recall", { day: 2 });
    const due = await page.evaluate(() => SD.recall.due().map((c) => c.id));
    it.ok("the day after that, those three stay away", due.length === total - 3 && !CARDS.some((c) => due.includes(c)), due.join());
    page = await it.open("recall", { day: 4 });
    it.ok("and is back three days later", (await page.evaluate(() => SD.recall.due().length)) === total);
  },

  async "the starting check"(it) {
    let page = await it.open("check");
    if (await page.evaluate(() => !SD.check)) return it.ok("not written yet, so there's nothing to test", true);
    const before = await page.evaluate(() => SD.order().join());
    await button(page, "Start").click();
    for (let i = 0; i < 8; i++) {
      if (i === 3) await button(page, "I don't know").click();
      else {
        await page.fill("#main textarea", ANSWER);
        await page.locator("#main button.go").click();
      }
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(400);
    const report = await page.innerText("#main");
    it.ok("Claude's report has all three kinds", /3 solid, 3 shaky, 2 missing/.test(report), report.slice(0, 120));
    it.ok("it lists all eight, with a reason each", (report.match(/One plain reason\./g) || []).length === 8 && ["Missing", "Shaky", "Solid"].every((w) => report.split("\n").includes(w)), report.slice(0, 300));
    await it.shot(page, "report");
    it.ok("the course changes its order", (await page.evaluate(() => SD.order().join())) !== before);
    await page.evaluate(() => (location.hash = "start"));
    await page.waitForTimeout(200);
    it.ok("the first screen stops offering it", !/Not sure where to start/.test(await page.innerText("#main")));
    page = await it.open("check", { mode: "none" });
    await button(page, "Start").click();
    for (let i = 0; i < 8; i++) {
      await page.fill("#main textarea", ANSWER);
      await page.locator("#main button.go").click();
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(200);
    it.ok("without Claude they mark themselves", /Mark your answers/.test(await page.innerText("#main")));
    await it.shot(page, "by-hand");
    await tick(page, "#main", 6);
    await button(page, "Show the report").click();
    it.ok("and get a report", /Where you are/.test(await page.innerText("#main")) && (await page.locator("#main li").count()) === 8);
    await page.reload();
    await page.waitForTimeout(300);
    it.ok("which is still there after a reload", /Where you are/.test(await page.innerText("#main")));
  },

  async "telling a project's story"(it) {
    const page = await it.open("story-mailroom", { mode: "none" });
    await say(page, "#main");
    await say(page, "#main");
    await tick(page, "#main", 3);
    await button(page, "Save my marks").click();
    await page.evaluate(() => (location.hash = "interviews"));
    await page.waitForTimeout(200);
    it.ok("the score shows on the interviews page", /Last time: 3 of 5 points/.test(await page.innerText("#main")));
  },

  async "finding an idea in your projects"(it) {
    const page = await it.open("map");
    const want = await page.evaluate(() => ({ ideas: SD.map.ideas.length, places: SD.map.ideas.flatMap((i) => i.entries).length, mailroom: SD.map.ideas.flatMap((i) => i.entries).filter((e) => e.at.startsWith("mailroom:")).length }));
    const shown = () => page.evaluate(() => ({ rows: document.querySelectorAll(".atlas .place").length, open: document.querySelectorAll(".atlas .place[open]").length, lamps: document.querySelectorAll(".atlas .cell .lamp").length }));
    let now = await shown();
    it.ok("a row for each idea and a lamp for each place", now.rows === want.ideas && now.lamps === want.places && now.open === 0, JSON.stringify(now));
    await page.locator(".atlas summary").first().focus();
    await page.keyboard.press("Enter");
    it.ok("a row opens from the keyboard", (await shown()).open === 1);
    const links = await page.locator(".atlas .place[open] a[target]").evaluateAll((all) => all.map((a) => a.href));
    it.ok("each place links to its lines", links.length && links.every((l) => /^https:\/\/github\.com\/n8watkins\/[\w-]+\/blob\/[0-9a-f]{40}\/.+#L\d+-L\d+$/.test(l)), links[0]);
    await page.selectOption("#which-project", "mailroom");
    now = await shown();
    it.ok("one project on its own", now.lamps === want.mailroom, JSON.stringify(now));
    await page.selectOption("#which-project", "");
    await button(page, "Skips it").click();
    now = await shown();
    it.ok("a short list comes opened", now.lamps > 0 && now.open === now.rows, JSON.stringify(now));
    await it.shot(page, "skips");
  },

  async "picking a line of code by touch"(it) {
    const page = await it.open("start", { mode: "none", device: devices["Pixel 7"] });
    await page.evaluate((d) => (SD.store.set("lesson-idempotency", d), (location.hash = "lesson-idempotency")), { step: 4, guess: DONE.guess });
    await page.waitForTimeout(500);
    await page.locator("#step-code .line.can").nth(3).tap();
    const sure = page.locator("#step-code .sure button").first();
    it.ok("a tap asks to confirm", /^Choose line \d+$/.test(await sure.innerText()), await sure.innerText());
    await sure.tap();
    await page.waitForTimeout(150);
    it.ok("then answers", /Not line \d+/.test(await page.innerText("#step-code")));
  },

  async "starting again"(it) {
    const page = await it.open("start");
    await page.evaluate((d) => SD.store.set("lesson-idempotency", d), DONE);
    it.ok("there's something to clear", await until(() => Object.keys(it.account).length));
    await page.evaluate(() => SD.store.set("recall", { cards: {} })); // still waiting to be saved
    const phone = await it.open("start");
    const holds = (p) => p.evaluate(() => Object.keys(SD.store.all()).length);
    it.ok("another device has a copy", await holds(phone));
    const left = () => Object.keys(it.account).filter((id) => id !== "cleared");
    await page.locator("summary", { hasText: "Start the whole course again" }).click();
    await button(page, "Clear everything").click();
    await page.waitForTimeout(1500);
    it.ok("it empties the account and the browser", !left().length && !(await holds(page)), left().join());
    await phone.reload();
    await phone.waitForTimeout(1500);
    it.ok("the other device doesn't bring it back", !left().length && !(await holds(phone)), left().join());
    await phone.evaluate((d) => SD.store.set("lesson-idempotency", d), DONE);
    it.ok("new answers are kept", (await until(() => left().length)) && (await holds(phone)));
  },
};

let failed = 0;
await Promise.all(
  Object.entries(journeys)
    .filter(([name]) => name.includes(only))
    .map(async ([name, go]) => {
      const it = learner(name.replace(/\W+/g, "-"));
      try {
        await go(it);
      } catch (e) {
        it.ok("it got stuck", false, e.message.split("\n").slice(0, 3).join(" "));
      }
      const found = await it.end();
      const bad = found.filter(([pass]) => !pass);
      failed += bad.length;
      console.log(bad.length ? `✗ ${name}\n${bad.map(([, what, more]) => `    ${what}${more ? `: ${more}` : ""}`).join("\n")}` : `✓ ${name}: ${found.map(([, what]) => what).join(", ")}`);
    }),
);
await browser.close();
close();
process.exit(failed ? 1 : 0);
