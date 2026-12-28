// Does what a learner does across several screens, and says what went wrong. Takes under a minute.
//   node tools/flows.mjs [--only <part of a journey's name>] [--shots <folder>]
// Claude, the account's database, speech and dictation only exist inside claude.ai, so these
// are stand-ins. They follow the documented behavior, but passing here doesn't prove the real ones work.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { look } from "./look.mjs";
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
function standins([slow, cache, late]) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const asked = (window.asked = []);
  const spoken = (window.spoken = []);
  const fail = (code) => Promise.reject({ code, message: code });
  const think = async (signal) => {
    const until = Date.now() + (await window.standinThink());
    while (Date.now() < until) {
      if (signal?.aborted) throw { code: "cancelled", message: "cancelled" };
      await wait(20);
    }
  };
  async function sample(input, o = {}) {
    asked.push(input);
    const turns = typeof input === "string" ? [{ role: "user", content: input }] : input;
    if (!Array.isArray(turns) || turns[0].role !== "user" || turns.at(-1).role !== "user" || turns.some((t) => !t.content)) return fail("invalid_request");
    await think(o.signal);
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
    await think();
    const mode = await window.standinMode();
    if (mode === "odd marks") return /Mark each/.test(input) ? { got: [true, true] } : { requirements: 4 };
    if (mode !== "good") return fail(mode);
    if (/marking a finished system design interview/.test(input)) return { requirements: { score: 4, why: "You asked how many." }, estimates: { score: 2, why: "No peak." }, design: { score: 3, why: "It holds together." }, depth: { score: 3, why: "One failure covered." }, tradeoffs: { score: 2, why: "Named one." }, communication: { score: 4, why: "Clear." }, best: "Asking about bursts first.", fix: "Work out the peak before you draw." };
    if (/Push back once/.test(input)) return { heard: "You named the key.", push: "What happens if the server crashes in between?" };
    if (/Mark each of the/.test(input)) return { got: Array.from({ length: /Mark each of the (\d+)/.exec(input)[1] }, (_, i) => i < 4 && i !== 2), fix: "Say how you'd notice, with a number." };
    if (/starting check/.test(input)) return Array.from({ length: 8 }, (_, i) => ({ rating: ["solid", "shaky", "missing"][i % 3], why: "One plain reason." }));
    return fail("invalid_json");
  };
  sample.limits = async () => ({ maxPromptBytes: 262144 });
  const freeze = (v) => (v && typeof v === "object" ? (Object.values(v).forEach(freeze), Object.freeze(v)) : v);
  const plain = (v) => JSON.parse(JSON.stringify(v));
  const pending = new Map(); // written here, and not confirmed yet. The page sees these at once
  const watchers = new Set();
  const look = async (cached) => {
    const all = cached || (await window.standinAll());
    if (!all) return null; // no connection
    for (const [id, v] of pending) v ? (all[id] = v) : delete all[id];
    const metadata = { fromCache: !!cached, hasPendingWrites: pending.size > 0 };
    return { metadata, docs: Object.entries(all).map(([id, v]) => ({ id, exists: true, metadata, data: () => freeze(plain(v)) })) };
  };
  window.standinChanged = () => Promise.all([...watchers].map((send) => send()));
  const write = async (id, v) => {
    pending.set(id, v);
    window.standinChanged();
    const wrong = await window.standinWrite(id, v);
    if (pending.get(id) === v) pending.delete(id);
    window.standinChanged();
    if (wrong) return fail(wrong);
  };
  const db = {
    collection(path) {
      if (path.split("/").length % 2 === 0) throw new TypeError("a collection has an odd number of segments: " + path);
      return {
        doc: (id) => ({
          id,
          async get() {
            await wait(await window.standinAsk());
            const all = await look();
            if (!all) return fail("unavailable");
            return all.docs.find((d) => d.id === id) || { id, exists: false, metadata: all.metadata, data: () => undefined };
          },
          set: (v) => write(id, plain(v)),
          delete: () => write(id, null),
        }),
        get: async () => (await wait(slow), (await look()) || fail("unavailable")),
        onSnapshot(next, error) {
          if (typeof error !== "function") throw new TypeError("onSnapshot needs an error function");
          let on = true;
          const send = async () => {
            const seen = await look();
            if (on && seen) next(seen);
          };
          (async () => {
            if (cache) next(await look(plain(cache)));
            await wait(slow);
            watchers.add(send);
            send();
          })();
          return () => ((on = false), watchers.delete(send));
        },
      };
    },
  };
  const hear = { partial: new Set(), final: new Set(), state: new Set() };
  const tell = (kind, e) => [...hear[kind]].forEach((f) => f(e));
  const on = (kind) => (f) => (hear[kind].add(f), () => hear[kind].delete(f));
  let state = "idle";
  const turn = (to, reason) => ((state = to), (window.microphone = to), tell("state", { state, reason }));
  const dictation = {
    async start() {
      if (state !== "idle") return;
      turn("starting");
      await wait(40);
      turn("listening");
      tell("partial", { text: "hello wor" });
      tell("final", { text: "hello world" });
      tell("partial", { text: "" });
      await wait(20);
      tell("partial", { text: "and the last wor" });
    },
    async stop() {
      if (state === "idle") return;
      turn("finishing");
      await wait(60);
      tell("final", { text: " and the last words" });
      tell("partial", { text: "" });
      turn("idle", "stopped");
    },
    active: () => state !== "idle",
    onPartial: on("partial"),
    onFinal: on("final"),
    onState: (f) => (state !== "idle" && setTimeout(() => f({ state })), on("state")(f)),
  };
  const voices = new Set();
  window.standinHush = () => voices.forEach((f) => f({ state: "idle", reason: "viewer_stopped" })); // they pressed claude.ai's own Stop
  const tts = { speak: async (t) => (spoken.push(t), { playedMs: 1 }), stop: async () => {}, onState: (f) => (voices.add(f), () => voices.delete(f)) };
  const all = { sample, db, user: { id: async () => "someone" }, dictation, tts };
  window.claude = { use: async (n) => (n === "sample" && (await wait(late)), all[n] || null) };
}

/** One learner: an account that outlives the browser, and pages that can be opened on it. */
function learner(name) {
  const account = {};
  const found = [];
  const pages = [];
  const it = {
    account,
    ok: (what, pass, more = "") => found.push([!!pass, what, more]),
    /** mode: "good", an error code Claude answers with, or "none" for a plain browser.
        beside: another page, for a second tab of the same browser.
        cache: what the database remembers here from an earlier visit.
        late: how long it takes until the page can ask Claude. */
    async open(hash, { mode = "good", slow = 0, late = 0, day = 0, device, beside, cache, wait = 400 + slow } = {}) {
      const context = beside ? beside.context() : await browser.newContext(device || { viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      page.setDefaultNavigationTimeout(20000); // a busy computer is slow to open a page
      page.wrong = await listen(page);
      page.mode = mode; // a journey can change it on the way
      page.db = "good"; // or an error code the database answers with. "unavailable" also stops the news from other devices
      page.think = 60; // how long Claude takes, in ms
      page.ask = 0; // how long the database takes to say what one document holds, in ms
      pages.push(page);
      if (day) await page.clock.setFixedTime(new Date(Date.now() + day * 864e5));
      if (mode !== "none") {
        await page.exposeFunction("standinWrite", (id, v) => {
          if (page.db !== "good") return page.db;
          if (v) account[id] = v;
          else delete account[id];
          for (const p of pages) if (p !== page) it.tell(p);
        });
        await page.exposeFunction("standinAll", () => (page.db === "unavailable" ? null : account));
        await page.exposeFunction("standinMode", () => page.mode);
        await page.exposeFunction("standinThink", () => page.think);
        await page.exposeFunction("standinAsk", () => page.ask);
        await page.addInitScript(standins, [slow, cache, late]);
      }
      await page.goto(home + "#" + hash);
      await page.waitForTimeout(wait);
      return page;
    },
    /** The account tells a page what it holds now. A page with no connection hears nothing. */
    tell: (page) => page.evaluate(() => window.standinChanged?.()).catch(() => {}),
    /** The connection comes back. */
    wake: (page) => ((page.db = "good"), it.tell(page)),
    shot: (page, what) => (shots ? page.screenshot({ path: join(shots, `${name}-${what}.png`), fullPage: true }) : null),
    async end() {
      it.ok("no errors", pages.every((p) => !p.wrong.length), pages.flatMap((p) => p.wrong).join(" | "));
      const seen = (await Promise.all(pages.filter((p) => !p.isClosed() && !p.partial).map((p) => p.evaluate(look).catch((e) => [e.message.split("\n")[0]])))).flat();
      it.ok("nothing wrong with the screen at the end", !seen.length, [...new Set(seen)].join(" | "));
      for (const c of new Set(pages.map((p) => p.context()))) await c.close();
      return found;
    },
  };
  return it;
}
/** Waits for something to become true, for up to eight seconds. */
const until = async (test) => {
  for (let i = 0; i < 80; i++) {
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
/** A finger on a page. The browser itself works out whether it's a tap, a drag or a scroll. */
const finger = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const drag = async ([first, ...rest]) => {
    await touch("touchStart", first);
    for (const spot of rest) await touch("touchMove", spot), await page.waitForTimeout(20);
    await touch("touchEnd");
  };
  return { drag, tap: (spot) => drag([spot]) };
};
/** Finishes an interview. Early on it asks whether they're sure. */
const finish = async (page) => {
  await button(page, "Finish and get marked").click();
  await button(page, /^Finish with \d+ minutes left/).click();
};
const turns = (page) => page.locator(".talk .turn").count();
/** Runs in the page: which arrows on the whiteboard run through someone else's box, or off the board. */
const astray = () => {
  const boxes = [...document.querySelectorAll(".wb-box")].map((b) => [b.getAttribute("aria-label"), b.querySelector("rect").getBoundingClientRect()]);
  const board = document.querySelector(".wb-surface").getBoundingClientRect();
  return [...document.querySelectorAll(".wb-line")].flatMap((l) => {
    const name = l.getAttribute("aria-label");
    const ink = l.querySelector(".ink");
    const m = ink.getScreenCTM();
    const points = Array.from({ length: 41 }, (_, i) => ink.getPointAtLength((ink.getTotalLength() * i) / 40).matrixTransform(m));
    const ends = name.replace(/^Line from /, "").split(" to ");
    return [
      ...boxes.filter(([n, r]) => !ends.includes(n) && points.some((p) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom)).map(([n]) => `${name} runs through ${n}`),
      ...(points.some((p) => p.x < board.left + 3 || p.x > board.right - 3 || p.y < board.top + 3 || p.y > board.bottom - 3) ? [`${name} leaves the board`] : []),
    ];
  });
};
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
    await page.evaluate(() => window.standinHush());
    it.ok("until they stop it, and then the button says so", (await button(page, "Read questions aloud").count()) === 1);
    await button(page, "Read questions aloud").click();
    await button(page, "Speak").first().click();
    await page.waitForTimeout(200);
    it.ok("speech lands in the box", (await page.inputValue(".room textarea")) === "hello world");
    await button(page, /^Stop$/).click();
    it.ok("and so do the last words", await until(async () => (await page.inputValue(".room textarea")) === "hello world and the last words"));
    await page.fill(".room textarea", "");
    await it.shot(page, "room");
    await page.reload();
    await page.waitForTimeout(500);
    it.ok("it survives a reload", (await turns(page)) === 5, `${await turns(page)} turns`);
    await finish(page);
    await page.waitForTimeout(400);
    const report = await page.innerText("#main");
    it.ok("six scores, a total and one fix", /18 of 30/.test(report) && /Work out the peak before you draw/.test(report));
    await it.shot(page, "report");
  },

  async "a long interview"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const { turns } = SD.store.get("interview-email");
      for (let i = 1; i <= 40; i++) turns.push({ who: "me", text: `Answer number ${i}.`, at: i * 50 }, { who: "them", text: `Question number ${i}?`, at: i * 50 + 5 });
      SD.store.set("interview-email", { turns: [...turns], used: 2100 });
    });
    await page.reload();
    await page.waitForTimeout(500);
    await say(page, ".room", "The last answer.");
    it.ok("nothing drops out of the conversation", await until(async () => (await turns(page)) === 83), `${await turns(page)} turns`);
    await button(page, /^Finish/).click();
    await until(async () => /18 of 30/.test(await page.innerText("#main")));
    const marked = await page.evaluate(() => window.asked.at(-1));
    it.ok("and all of it is marked", /Answer number 1\./.test(marked) && /The last answer/.test(marked));
  },

  async "when Claude comes late, or refuses"(it) {
    const page = await it.open("interview-email", { late: 7000 });
    await button(page, "Start the clock").click();
    await say(page, ".room");
    await finish(page);
    await button(page, "See my marks").waitFor();
    it.ok("until then they can mark it themselves", (await page.locator("#main button:visible", { hasText: "Ask Claude" }).count()) === 0);
    await page.locator("#main button:visible", { hasText: "Ask Claude" }).waitFor();
    page.mode = "refused";
    await button(page, "Ask Claude").click();
    await until(async () => /Claude couldn't answer that\. Mark yourself\./.test(await page.innerText("#main")));
    it.ok("and after a refusal it doesn't offer to ask the same again", (await button(page, "Ask Claude").count()) === 0 && (await button(page, "See my marks").count()) === 1);
  },

  async "the interview, when Claude is busy"(it) {
    const page = await it.open("interview-uptime", { mode: "rate_limited" });
    await button(page, "Start the clock").click();
    await say(page, ".room");
    await say(page, ".room");
    it.ok("the script takes over", /script takes over/.test(await page.innerText(".room")));
    await finish(page);
    await page.waitForTimeout(300);
    it.ok("the learner marks it", /Mark your interview/.test(await page.innerText("#main")));
    await tick(page, "#main", 9);
    await button(page, "See my marks").click();
    await page.waitForTimeout(200);
    const report = await page.innerText("#main");
    it.ok("and gets a report", /of 30/.test(report) && /marked by you/.test(report));
    await it.open("interview-uptime", { mode: "not_granted" });
  },

  async "marking that fails the first time"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    await say(page, ".room");
    page.mode = "upstream_error";
    await finish(page);
    const again = button(page, "Ask Claude again");
    await again.waitFor();
    it.ok("it says why, and offers to ask again", /Claude didn't answer this time\. Mark yourself, or ask Claude again/.test(await page.innerText("#main")));
    page.mode = "odd marks";
    await again.click();
    await page.waitForTimeout(300);
    it.ok("marks that can't be read aren't shown as marks", /form this page can't read/.test(await page.innerText("#main")) && !/of 30/.test(await page.innerText("#main")));
    await page.reload();
    await page.waitForTimeout(500);
    page.mode = "good";
    await again.click();
    await page.waitForTimeout(400);
    it.ok("Claude marks it after all", /18 of 30/.test(await page.innerText("#main")) && /marked by Claude/.test(await page.innerText("#main")));
    // The same at the end of a lesson or a story.
    const story = await it.open("story-mailroom", { mode: "odd marks" });
    await say(story, "#main");
    await say(story, "#main");
    await button(story, "Ask Claude again").waitFor();
    it.ok("two marks for five points isn't a score", !/You made \d of/.test(await story.innerText("#main")));
    story.mode = "good";
    await story.reload();
    it.ok("both answers are still there, and get marked", await until(async () => /You made \d of|Ask Claude again/.test(await story.innerText("#main"))) && (await story.locator("#main .turn.me").count()) === 2);
  },

  async "nothing they said is lost"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    await page.fill(".room textarea", "The only answer, and it isn't sent.");
    await finish(page);
    await page.waitForTimeout(300);
    const marked = await page.evaluate(() => window.asked.at(-1));
    it.ok("Finish takes what's still in the box", /The only answer, and it isn't sent/.test(marked));
    await button(page, "Go again").click();
    it.ok("and the next interview starts with an empty one", (await page.inputValue(".room textarea")) === "" && (await turns(page)) === 1);
    await button(page, "Speak").first().click();
    await page.waitForTimeout(120);
    await button(page, "Say it").click();
    await until(async () => (await turns(page)) === 3);
    it.ok("sending while they're speaking waits for the last words", (await page.locator(".talk .turn.me").innerText()).includes("hello world and the last words") && (await page.evaluate(() => window.microphone)) === "idle");
    // They reload while the interviewer is thinking.
    page.think = 1500;
    await page.fill(".room textarea", ANSWER);
    await button(page, "Say it").click();
    await page.waitForTimeout(100);
    await page.reload();
    page.think = 60;
    it.ok("a question that was on its way still comes", await until(async () => (await page.locator(".talk .turn").last().innerText()).includes("from Claude") && (await turns(page)) === 5), `${await turns(page)} turns`);
    // The clock stands still while the interviewer thinks.
    page.think = 2600;
    const clock = () => page.innerText(".clock");
    await page.fill(".room textarea", ANSWER);
    await button(page, "Say it").click();
    await page.locator(".talk", { hasText: "Thinking…" }).waitFor();
    const before = await clock();
    await page.waitForTimeout(2300);
    it.ok("the clock waits for the interviewer", (await clock()) === before, `${before}, then ${await clock()}`);
    // A story, left after the first answer.
    const story = await it.open("story-mailroom");
    await say(story, "#main");
    await story.reload();
    await story.waitForTimeout(400);
    it.ok("half an answer is still there after a reload", (await story.locator("#main .turn.me").count()) === 1 && /crashes in between/.test(await story.innerText("#main")));
    // The second box listens, and they leave.
    await button(story, "Speak").click();
    await until(() => story.evaluate(() => window.microphone === "listening"));
    await story.evaluate(() => (location.hash = "map"));
    it.ok("leaving turns the microphone off", await until(() => story.evaluate(() => window.microphone === "idle")));
    await story.evaluate(() => (location.hash = "story-mailroom"));
    await story.waitForTimeout(300);
    it.ok("and keeps what it heard", /hello world/.test(await story.inputValue("#main textarea")), await story.inputValue("#main textarea"));
    await say(story, "#main");
    it.ok("and gets marked", await until(async () => /You made \d of/.test(await story.innerText("#main"))));
  },

  async "leaving while Claude is marking"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    await say(page, ".room");
    page.think = 1500;
    const before = await page.evaluate(() => window.asked.length);
    await finish(page);
    const go = (hash) => page.evaluate((h) => (location.hash = h), hash);
    await go("map");
    await page.waitForTimeout(200);
    await go("interview-email");
    await page.waitForTimeout(200);
    it.ok("coming back shows that it's being marked", /Marking your interview/.test(await page.innerText("#main")));
    it.ok("the report shows up by itself", await until(async () => /18 of 30/.test(await page.innerText("#main"))));
    const { asked, saved } = await page.evaluate((n) => ({ asked: window.asked.length - n, saved: SD.store.get("interview-email").attempts.length }), before);
    it.ok("Claude was asked once, and one attempt is saved", asked === 1 && saved === 1, `${asked} requests, ${saved} attempts`);
    // The starting check does the same.
    const check = await it.open("check");
    check.think = 900;
    await button(check, "Start").click();
    for (let i = 0; i < 8; i++) await button(check, "I don't know").click(), await check.waitForTimeout(40);
    for (const h of ["map", "check", "map", "check"]) await check.evaluate((x) => (location.hash = x), h), await check.waitForTimeout(60);
    it.ok("the starting check is marked once", (await until(async () => /Where you are/.test(await check.innerText("#main")))) && (await check.evaluate(() => window.asked.length)) === 1);
  },

  async "going on with an interview on another device"(it) {
    const page = await it.open("interview-email");
    await button(page, "Start the clock").click();
    for (let i = 0; i < 3; i++) await say(page, ".room");
    await until(() => it.account["interview-email"]?.turns?.length === 7);
    const other = await it.open("interview-email", { slow: 4000, wait: 100 }); // long enough to press Start first, on a busy computer too
    await other.mouse.wheel(0, 200);
    await button(other, "Start the clock").click();
    it.ok("Start the clock goes on with it", await until(async () => (await turns(other)) === 7), `${await turns(other)} turns`);
    await other.waitForTimeout(1200);
    it.ok("and the account still has all of it", it.account["interview-email"].turns.length === 7);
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
    await finish(page);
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
      SD.recall.mark(cards[0], true); // again, before it's due
      return SD.lessons.idempotency.recall.length;
    }, { d: DONE, cards: CARDS });
    await until(() => it.account.recall?.cards[CARDS[0]]?.seen === 2 && it.account["lesson-idempotency"]);
    it.ok("a right answer before its day doesn't move a question away", it.account.recall.cards[CARDS[0]].due === it.account.recall.cards[CARDS[1]].due, JSON.stringify(it.account.recall.cards));
    it.ok("nothing is due the same day", (await page.evaluate(() => SD.recall.due().length)) === 0);
    page = await it.open("start", { day: 1 });
    it.ok("the first screen says how many are due the next day", (await page.innerText("#main")).includes(`${total} questions are due`));
    it.ok("so does the menu", (await page.innerText('.top nav a[href="#recall"]')).replace(/\s+/g, " ") === `Recall ${total} due`, await page.innerText('.top nav a[href="#recall"]'));
    await page.locator("#main a", { hasText: "questions are due" }).click();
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
    it.ok("then the menu has none left", (await page.innerText('.top nav a[href="#recall"]')) === "Recall");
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

  async "changing your mind in the starting check"(it) {
    const page = await it.open("check");
    if (await page.evaluate(() => !SD.check)) return it.ok("not written yet, so there's nothing to test", true);
    const field = page.locator("#main textarea");
    const at = () => page.innerText("#main h1");
    await button(page, "Start").click();
    await field.fill("My first answer.");
    await button(page, "Next").click();
    await field.fill("Half a thought");
    await button(page, "Back").click();
    it.ok("Back shows the answer they gave", (await until(async () => (await at()) === "Question 1 of 8")) && (await field.inputValue()) === "My first answer.");
    await field.fill("A better answer.");
    await button(page, "Next").click();
    it.ok("and what they had begun to write is still there", (await until(async () => (await at()) === "Question 2 of 8")) && (await field.inputValue()) === "Half a thought");
    await button(page, "I don't know").click();
    await page.waitForTimeout(60);
    const answers = await page.evaluate(() => SD.store.get("check").answers);
    it.ok("the last version counts, and so does half a thought", answers[0] === "A better answer." && answers[1] === "Half a thought", JSON.stringify(answers));
    for (let i = 2; i < 8; i++) await button(page, "I don't know").click(), await page.waitForTimeout(60);
    await until(async () => (await at()) === "Where you are");
    const order = () => page.evaluate(() => SD.order().join());
    const before = await order();
    await button(page, "Take the check again").click();
    await page.reload();
    await page.waitForTimeout(400);
    it.ok("taking it again keeps the last report until there's a new one", (await order()) === before && (await page.locator("#main button", { hasText: "Keep my last report" }).count()) === 1);
    await button(page, "Keep my last report").click();
    it.ok("which they can go back to", (await at()) === "Where you are");
    await button(page, "Take the check again").click();
    await button(page, "Start").click();
    it.ok("the second time starts with empty boxes", (await field.inputValue()) === "");
    for (let i = 0; i < 8; i++) await button(page, "I don't know").click(), await page.waitForTimeout(60);
    it.ok("and ends in a new report", (await until(async () => (await at()) === "Where you are")) && !(await page.evaluate(() => SD.store.get("check").again)));
  },

  async "taking a lesson again"(it) {
    let page = await it.open("start");
    await page.evaluate(({ d, cards }) => {
      const { points } = SD.lessons.idempotency.say;
      SD.store.set("lesson-idempotency", { ...d, done: SD.today(), say: { got: points.map(() => true), fix: "Nothing.", by: "self", said: ["one", "two"] } });
      SD.store.set("board-idempotency", { boxes: [{ id: 1, name: "Queue", x: 0.5, y: 60 }], lines: [], w: 640 });
      cards.forEach((c) => SD.recall.mark(c, true));
    }, { d: DONE, cards: CARDS });
    await until(() => it.account["lesson-idempotency"] && it.account["board-idempotency"] && it.account.recall);
    page = await it.open("lesson-idempotency", { day: 1 });
    const due = () => page.evaluate(() => SD.recall.due().length);
    const before = await due();
    await page.locator("summary", { hasText: "Take this lesson again" }).click();
    await button(page, "Clear my answers and start").click();
    await page.waitForTimeout(200);
    const fresh = async () => (await page.locator(".step").count()) === 1 && (await page.locator("#step-guess .choices button:enabled").count()) > 1;
    it.ok("it starts at the first guess, with nothing answered", await fresh());
    it.ok("the lesson stays done, and its questions still come back", before > 0 && (await due()) === before && (await page.evaluate(() => SD.standing("idempotency").state)) === "done", `${before} due before, ${await due()} after`);
    it.ok("the sketch is empty again", await page.evaluate(() => !SD.store.get("board-idempotency").boxes));
    it.ok("the account hears about it", await until(() => it.account["lesson-idempotency"].step === 1 && !it.account["lesson-idempotency"].guess && !it.account["board-idempotency"].boxes));
    await page.reload();
    await page.waitForTimeout(500);
    it.ok("and it's still that way after a reload", await fresh());
  },

  async "slips of the hand"(it) {
    const page = await it.open("start", { mode: "none" });
    const at = async (step, more = {}) => {
      await page.evaluate(({ step, d, more }) => {
        SD.store.set("lesson-idempotency", { step, guess: d.guess, code: null, load: null, recall: null, cards: null, ...more });
        location.hash = "map";
        SD.show();
        location.hash = "lesson-idempotency";
      }, { step, d: DONE, more });
      await page.waitForTimeout(500);
    };
    await at(4);
    const [right, wrong] = await page.evaluate(() => {
      const { right } = SD.lessons.idempotency.code.items[0];
      return [right[0], [...document.querySelectorAll("#step-code .line.can")].map((l) => Number(l.dataset.no)).find((n) => !right.includes(n))];
    });
    const line = (n) => page.locator(`#step-code .line.can[data-no="${n}"]`);
    await line(wrong).dblclick();
    it.ok("a double click on a wrong line is one miss", (await line(right).count()) === 1 && (await page.innerText("#step-code")).includes(`Not line ${wrong}.`));
    await line(right).click();
    it.ok("and the right line still counts", /Right\./.test(await page.innerText("#step-code .say")) && !/first time/.test(await page.innerText("#step-code .say")));
    await at(6, { code: DONE.code, load: DONE.load, cards: CARDS });
    await button(page, "Show the choices").click();
    await button(page, "I don't know yet").click();
    const hint = await page.innerText("#step-recall .say");
    it.ok("not knowing takes one wrong choice away, and says why", (await page.locator("#step-recall .choices .wrong").count()) === 1 && hint.length > 60, hint);
    const answer = await page.evaluate(() => SD.recall.question("idempotency:0").choices.find((c) => c.right).text.replace(/\*\*|`/g, ""));
    await page.locator("#step-recall .choices button", { hasText: answer }).click();
    it.ok("the answer after that isn't first time", (await page.evaluate(() => SD.store.get("lesson-idempotency").recall[0].ok)) === false);
    const typed = await page.evaluate(() => ["1,200", "about 30", "30 machines", "3e1", "0.03k", "30k", "~1.5 million", "$20", "2 500", "30 bytes", ".5", "none"].map((t) => SD.typed(t)));
    it.ok("numbers can be typed the way people write them", JSON.stringify(typed) === JSON.stringify([1200, 30, 30, 30, 30, 30000, 1.5e6, 20, 2500, 30, 0.5, NaN]), typed.join(" "));
    // A sketch they drew on after it was checked.
    const names = await page.evaluate(() => {
      const box = (id, name) => ({ id, name, x: 0.2 * id, y: 60 });
      SD.store.set("board-slip", { boxes: [box(1, "App"), box(2, "Queue"), box(3, "Newer")], lines: [], w: 640 });
      const el = SD.exercise({ id: "slip", kind: "sketch", q: "?", parts: ["App", "Queue"], need: [["App", "Queue", "Because."]], hint: "?", point: "?" }, { saved: { ok: true, tries: 1, board: { boxes: [box(1, "App"), box(2, "Queue")], lines: [], w: 640 } }, onanswer() {} });
      return [...el.querySelectorAll(".wb-box")].map((b) => b.getAttribute("aria-label")).join();
    });
    it.ok("a sketch comes back the way they left it", names === "App,Queue,Newer", names);
  },

  async "a double click is one press"(it) {
    const page = await it.open("check");
    const at = () => page.innerText("#main h1");
    await button(page, "Start").click();
    await button(page, "I don't know").dblclick();
    await page.waitForTimeout(80);
    it.ok("the starting check goes on by one question", (await at()) === "Question 2 of 8", await at());
    // An iPhone doesn't say that a tap is the second of two. These don't either.
    const taps = (many, apart) =>
      page.evaluate(async ([many, apart]) => {
        const r = [...document.querySelectorAll("#main button")].find((b) => b.textContent === "I don't know").getBoundingClientRect();
        const spot = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true, detail: 1 };
        for (let i = 0; i < many; i++) {
          const el = document.elementFromPoint(spot.clientX, spot.clientY);
          el.dispatchEvent(new PointerEvent("pointerdown", { ...spot, pointerType: "touch" }));
          el.dispatchEvent(new MouseEvent("click", spot));
          await new Promise((r) => setTimeout(r, apart));
        }
        return document.querySelector("#main h1").textContent;
      }, [many, apart]);
    await page.waitForTimeout(400);
    it.ok("a double tap counts once too", (await taps(2, 60)) === "Question 3 of 8", await at());
    await page.waitForTimeout(400);
    it.ok("two taps that aren't a double one both count", (await taps(2, 500)) === "Question 5 of 8", await at());

    await page.evaluate((d) => {
      SD.store.set("lesson-idempotency", { ...d, cards: null });
      location.hash = "recall";
    }, DONE);
    await button(page, "Show the choices").dblclick();
    await page.waitForTimeout(80);
    it.ok("Show the choices doesn't press one", (await page.locator("#main .choices button:enabled").count()) >= 3 && !(await page.locator("#main .choices .wrong, #main .choices .right").count()));

    await page.evaluate(() => (location.hash = "interview-email"));
    await button(page, "Start the clock").click();
    await say(page, ".room");
    await button(page, "Finish and get marked").dblclick();
    await page.waitForTimeout(80);
    it.ok("an interview still asks before it ends", (await button(page, /^Finish with \d+ minutes left/).count()) === 1 && !(await page.evaluate(() => SD.store.get("interview-email").ended)));
    await page.locator(".wb-chips button").first().dblclick();
    it.ok("on the whiteboard, pressing fast still counts", (await page.locator(".wb-box").count()) === 2, `${await page.locator(".wb-box").count()} boxes`);
  },

  async "leaving right after an answer"(it) {
    const page = await it.open("start");
    const hide = async (step) => {
      await page.evaluate((step) => {
        if (step) SD.store.set("lesson-idempotency", { step });
        Object.defineProperty(document, "hidden", { value: true, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, step);
      await page.waitForTimeout(250);
      return it.account["lesson-idempotency"]?.step;
    };
    page.ask = 3000;
    it.ok("the answer goes out at once", (await hide(5)) === 5, JSON.stringify(it.account));
    await page.evaluate(() => SD.store.set("lesson-idempotency", { step: 6 }));
    await page.waitForTimeout(1300); // now it's asking the account
    it.ok("so does one that was on its way", (await hide()) === 6);
    page.db = "unavailable";
    page.ask = 0;
    await until(async () => (await page.evaluate(() => SD.store.where())) === "account");
    await page.evaluate(() => SD.store.set("lesson-idempotency", { step: 7 }));
    await until(async () => (await page.evaluate(() => SD.store.where())) === "behind");
    const t = Date.now() + 5000;
    it.account["lesson-idempotency"] = { ...it.account["lesson-idempotency"], step: 8, t, at: { step: t } }; // from the phone, meanwhile
    page.ask = 3000;
    page.db = "good";
    it.ok("one that failed before asks first, so it can't wipe out something newer", (await hide()) === 8);
  },

  async "turning the dial with a finger"(it) {
    const page = await it.open("start", { mode: "none", device: devices["Pixel 7"] });
    const hand = await finger(page);
    /** Drags the dial from 1× to 100× in one go, along its edge, the way a thumb does. */
    const turn = async (scope) => {
      await page.locator(scope + " .dial svg").scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const box = await page.locator(scope + " .dial svg").boundingBox();
      const spot = (i) => {
        const a = ((-130 + (260 * i) / 24) * Math.PI) / 180;
        return { x: box.x + ((102 + 45 * Math.sin(a)) * box.width) / 204, y: box.y + ((96 - 45 * Math.cos(a)) * box.height) / 176 };
      };
      await hand.drag(Array.from({ length: 25 }, (_, i) => spot(i)));
      return page.getAttribute(scope + " .dial svg", "aria-valuenow");
    };
    const first = await turn(".hero");
    it.ok("on the first screen it goes from 1 to 100 in one go", first === "100", first);
    it.ok("and what happened is on the screen", await page.evaluate(() => {
      const r = document.querySelector(".hero .status").getBoundingClientRect();
      return r.top > 0 && r.bottom <= innerHeight;
    }));
    await it.shot(page, "first-screen");
    await page.evaluate((d) => (SD.store.set("lesson-idempotency", { step: 5, guess: d.guess, code: d.code, load: d.load }), (location.hash = "lesson-idempotency")), DONE);
    await page.waitForTimeout(900);
    const second = await turn("#step-load");
    it.ok("in a lesson too", second === "100", second);
  },

  async "drawing with a finger"(it) {
    const page = await it.open("interview-email", { mode: "none", device: devices["Pixel 7"] });
    const hand = await finger(page);
    await button(page, "Start the clock").tap();
    for (const i of [0, 1]) await page.locator(".wb-chips button").nth(i).tap(), await page.waitForTimeout(400);
    /** Where a box is on the screen. */
    const spot = async (i) => {
      const r = await page.locator(".wb-box rect").nth(i).boundingBox();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    await page.locator(".wb-surface").scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const [from, top] = [await spot(0), await page.evaluate(() => scrollY)];
    await hand.drag(Array.from({ length: 13 }, (_, i) => ({ x: from.x, y: from.y + i * 10 })));
    const to = await spot(0);
    it.ok("a box follows the finger", Math.abs(to.y - from.y - 120) < 3, `${Math.round(to.y - from.y)} of 120 px`);
    it.ok("and the page stays still", (await page.evaluate(() => scrollY)) === top);
    // Nothing chosen, and a box right above the bar: its buttons come up under the finger.
    const free = await page.locator(".wb-surface").boundingBox();
    await hand.tap({ x: free.x + free.width - 12, y: free.y + 12 });
    await until(async () => !(await page.locator(".wb-box.on").count()));
    await page.evaluate(() => scrollBy(0, document.querySelector(".wb-box").getBoundingClientRect().bottom - document.querySelector(".wb-tools").getBoundingClientRect().top + 2));
    await page.waitForTimeout(400);
    const low = await page.locator(".wb-box rect").first().boundingBox();
    await hand.tap({ x: low.x + low.width / 2, y: low.y + low.height - 5 });
    await page.waitForTimeout(500);
    it.ok("a tap chooses a box, and nothing else", (await page.locator(".wb-box.on").count()) === 1 && !/Now choose/.test(await page.innerText(".wb-tools")), await page.innerText(".wb-tools"));
    await button(page, "Draw an arrow from it").tap();
    await page.waitForTimeout(400);
    await hand.tap(await spot(1));
    it.ok("and two taps join two boxes", await until(async () => (await page.locator(".wb-line").count()) === 1), await page.innerText(".wb-tools"));
  },

  async "pressing fast in a simulation"(it) {
    const page = await it.open("start", { mode: "none" });
    const lost = await page.evaluate(async () => {
      const lost = [];
      for (const id of Object.keys(SD.lessons)) {
        SD.store.set("lesson-" + id, { step: 2, guess: { ok: true, tries: 1 } });
        location.hash = "lesson-" + id;
        await new Promise((r) => setTimeout(r, 150));
        for (const b of document.querySelectorAll("#step-try .rig button:enabled")) {
          let heard = false;
          b.addEventListener("click", () => (heard = true), { once: true });
          b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 2 }));
          if (!heard) lost.push(`${id}: ${b.innerText}`);
        }
      }
      return lost;
    });
    it.ok("every press counts, in every lesson", !lost.length, lost.join(", "));
  },

  async "naming an arrow, then turning it around"(it) {
    const page = await it.open("interview-email", { mode: "none" });
    await button(page, "Start the clock").click();
    for (const part of ["API", "Queue"]) await page.locator(".wb-chips button", { hasText: part }).first().click();
    await button(page, "Draw an arrow from it").click();
    await page.locator('.wb-box[aria-label="API"]').click();
    await page.fill(".wb-bar input", "jobs");
    await button(page, "Turn it around").click();
    const line = await page.evaluate(() => SD.drawing(SD.store.get("interview-email").board));
    it.ok("one press is enough, and the name stays", line === "API -> Queue (jobs)", line);
    await page.locator(".wb-chips button", { hasText: "Queue" }).first().click();
    const names = await page.locator(".wb-box").evaluateAll((all) => all.map((b) => b.textContent).join());
    it.ok("two boxes with one name get a number each", names === "API,Queue 1,Queue 2", names);
    await finish(page);
    it.ok("an interview without a word isn't marked", /Say something first/.test(await page.innerText(".room")) && (await turns(page)) === 1);
    await say(page, ".room");
    it.ok("and goes on when they speak", (await turns(page)) === 3, `${await turns(page)} turns`);
  },

  async "an arrow that shouldn't be there"(it) {
    const page = await it.open("map");
    page.partial = true; // only the board, without the screen around it
    await page.evaluate(() => {
      const el = SD.exercise(
        { id: "own", kind: "sketch", q: "?", parts: ["Shop", "Table", "News"], need: [["Shop", "Table", "It owns it."]], avoid: [["News", "Table", "That's sharing."]], hint: "Think.", point: "?" },
        { onanswer: (r) => (window.answer = r) },
      );
      document.querySelector("#main").replaceChildren(el);
    });
    for (const part of ["Shop", "Table", "News"]) await page.locator(".wb-chips button", { hasText: part }).click();
    const join = async (a, b) => {
      await page.locator(`.wb-box[aria-label="${a}"]`).click();
      await button(page, "Draw an arrow from it").click();
      await page.locator(`.wb-box[aria-label="${b}"]`).click();
    };
    await join("Shop", "Table");
    await join("News", "Table");
    await button(page, "Check my sketch").click();
    it.ok("the check says which one, and why", /Take away the arrow from News to Table\. That's sharing\./.test(await page.innerText("#main")), await page.innerText("#main .say"));
    await button(page, "Remove").click();
    await button(page, "Check my sketch").click();
    it.ok("and is happy without it", await page.evaluate(() => window.answer?.shown === false && window.answer.tries === 2));

    // Shop, Table and News stand in a row, so this arrow has to go around the one in the middle.
    await join("Shop", "News");
    const lost = await page.evaluate(astray);
    it.ok("an arrow goes around a box in its way", !lost.length, lost.join("; "));
    await it.shot(page, "sketch-arrow");

    // The same in two narrow columns, where there's little room to go around.
    const phone = await it.open("map", { device: { viewport: { width: 360, height: 760 } } });
    phone.partial = true;
    await phone.mouse.click(4, 4); // they've begun, so the page doesn't draw itself again when their progress arrives
    await phone.evaluate(() => {
      const names = ["App", "Queue", "Sender", "Main company", "Backup company", "Tester", "You"];
      const boxes = names.map((name, i) => ({ id: i + 1, name, x: i % 2 ? 0.75 : 0.25, y: 50 + 110 * Math.floor(i / 2) }));
      const lines = [[1, 2], [2, 3], [3, 4], [3, 5], [6, 4], [6, 3], [3, 7]].map(([from, to]) => ({ from, to, label: "" }));
      document.querySelector("#main").replaceChildren(SD.whiteboard({ id: "narrow", value: { boxes, lines } }).el);
    });
    await phone.waitForTimeout(300);
    const gone = await phone.evaluate(astray);
    it.ok("and on a phone it stays on the board", !gone.length, gone.join("; "));
    await it.shot(phone, "sketch-arrow-phone");
  },

  async "a paused simulation"(it) {
    const page = await it.open("start");
    await page.evaluate((d) => (SD.store.set("lesson-idempotency", { step: 2, guess: d.guess }), (location.hash = "lesson-idempotency")), DONE);
    const text = () => page.locator(".rig .status").first().innerText();
    await button(page, "Pause").click();
    const main = page.locator(".rig .controls button.go").first();
    await main.click();
    it.ok("the main button sets it going again", (await button(page, "Pause").count()) === 1 && (await button(page, "Run").count()) === 0);
    const first = await text();
    it.ok("and it moves", await until(async () => (await text()) !== first), first);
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

  async "a laptop that slept, and a phone"(it) {
    const [again, fresh] = [CARDS[0], "idempotency:3"];
    const laptop = await it.open("start");
    await laptop.evaluate(({ d, cards }) => {
      SD.store.set("lesson-idempotency", { ...d, done: SD.today(), goals: { one: true } });
      cards.forEach((c) => SD.recall.mark(c, true));
    }, { d: DONE, cards: CARDS });
    await until(() => it.account.recall && it.account["lesson-idempotency"]?.goals);
    laptop.db = "unavailable";
    const phone = await it.open("start", { day: 1 });
    await phone.evaluate((card) => {
      SD.recall.mark(card, true);
      SD.store.set("lesson-idempotency", { goals: { ...SD.store.get("lesson-idempotency").goals, two: true }, say: { got: [true], fix: "From the phone.", by: "self", said: ["a", "b"] } });
    }, again);
    await until(() => it.account.recall.cards[again].seen === 2 && it.account["lesson-idempotency"].say);
    // Back on the laptop, which still shows yesterday. They answer before it has heard anything.
    laptop.db = "good";
    await laptop.evaluate((card) => {
      SD.recall.mark(card, false);
      SD.store.set("lesson-idempotency", { goals: { ...SD.store.get("lesson-idempotency").goals, three: true } });
    }, fresh);
    const all = () => ({ cards: it.account.recall.cards, lesson: it.account["lesson-idempotency"] });
    await until(() => all().cards[fresh] && all().lesson.goals.three);
    it.ok("the laptop's answer doesn't undo the phone's", all().cards[again].seen === 2 && all().cards[again].box === 2 && all().lesson.say?.fix === "From the phone.", JSON.stringify(all().cards[again]));
    it.ok("and both sides' goals are kept", Object.keys(all().lesson.goals).sort().join() === "one,three,two", JSON.stringify(all().lesson.goals));
    it.ok("each device hears what the other did", await until(async () => (await phone.evaluate((c) => SD.recall.card(c)?.seen, fresh)) === 1 && (await laptop.evaluate((c) => SD.recall.card(c)?.seen, again)) === 2));
    // Only the page that listens is drawn again, so an open question stays where it is.
    const before = await phone.innerText("#main");
    await laptop.evaluate((cards) => cards.forEach((c) => SD.recall.mark(c, false)), CARDS);
    it.ok("the phone's first screen keeps up without a reload", await until(async () => (await phone.innerText("#main")) !== before));
  },

  async "progress that comes in a second late"(it) {
    const DAY = { ...DONE, done: "2026-12-01" };
    it.account["lesson-idempotency"] = DAY;
    const page = await it.open("start", { slow: 900, wait: 200 });
    const lit = () => page.evaluate(() => /Done/.test(document.querySelector('.wall a[href="#lesson-idempotency"]').innerText));
    const focus = () => page.evaluate(() => { const a = document.activeElement; return a === document.body ? "nothing" : a.isConnected && a === document.querySelector("#main h1") ? "the title" : a.outerHTML.slice(0, 80); });
    const wall = () => page.evaluate(() => Math.round(document.querySelector(".wall").getBoundingClientRect().top));
    await page.evaluate(() => scrollTo(0, 900));
    const [before, place] = [await lit(), await wall()];
    it.ok("the page draws itself again", !before && (await until(lit)));
    await page.waitForTimeout(400);
    it.ok("without moving the focus, or what they're looking at", (await focus()) === "nothing" && Math.abs((await wall()) - place) < 20, `${await focus()}, ${place} to ${await wall()}`);
    await page.evaluate(() => (location.hash = "map"));
    await page.waitForTimeout(200);
    it.ok("a new page starts at its title", (await focus()) === "the title", await focus());
    it.account["lesson-queues"] = DAY;
    await page.evaluate(() => (document.querySelector("#main h1").old = true));
    await it.tell(page);
    const again = await until(() => page.evaluate(() => !document.querySelector("#main h1").old));
    it.ok("and stays there when more comes in", again && (await focus()) === "the title", `${again} ${await focus()}`);
  },

  async "taking a lesson again, with an old copy elsewhere"(it) {
    const laptop = await it.open("start");
    await laptop.evaluate((d) => SD.store.set("lesson-idempotency", { ...d, done: SD.today(), say: { got: SD.lessons.idempotency.say.points.map(() => true), fix: "Nothing.", by: "self", said: ["one", "two"] } }), DONE);
    await until(() => it.account["lesson-idempotency"]);
    laptop.db = "unavailable";
    const phone = await it.open("lesson-idempotency");
    await phone.locator("summary", { hasText: "Take this lesson again" }).click();
    await button(phone, "Clear my answers and start").click();
    await until(() => it.account["lesson-idempotency"].step === 1);
    laptop.db = "good";
    await laptop.evaluate(() => SD.store.set("lesson-idempotency", { load: { ok: true } }));
    await laptop.waitForTimeout(1500);
    const { guess, load, step } = it.account["lesson-idempotency"];
    it.ok("an answer from the round before doesn't come back", step === 1 && !guess && !load, JSON.stringify({ guess, load, step }));
    it.ok("and the old copy starts over too", await laptop.evaluate(() => !SD.store.get("lesson-idempotency").guess));
  },

  async "two tabs of one browser"(it) {
    const first = await it.open("start", { mode: "none" });
    const second = await it.open("start", { mode: "none", beside: first });
    await second.evaluate(({ d, card }) => {
      SD.store.set("lesson-idempotency", { ...d, done: SD.today() });
      SD.recall.mark(card, true);
    }, { d: DONE, card: CARDS[0] });
    it.ok("the other tab lights the window up", await until(async () => /Done/.test(await first.innerText('.wall a[href="#lesson-idempotency"]'))));
    await first.evaluate((card) => SD.recall.mark(card, true), CARDS[1]);
    await second.reload();
    await second.waitForTimeout(300);
    it.ok("and neither undoes what the other saved", (await second.evaluate(() => Object.keys(SD.store.get("recall").cards).length)) === 2);
    await second.locator("summary", { hasText: "Start the whole course again" }).click();
    await button(second, "Clear everything").click();
    it.ok("starting over empties both", await until(() => first.evaluate(() => !Object.keys(SD.store.all()).length)));
  },

  async "an interview that ended on the phone"(it) {
    const laptop = await it.open("interview-email");
    await button(laptop, "Start the clock").click();
    await say(laptop, ".room");
    await until(() => it.account["interview-email"]?.turns?.length === 3);
    laptop.db = "unavailable";
    const phone = await it.open("interview-email");
    await say(phone, ".room", "This part is from the phone, about 40 a second.");
    await finish(phone);
    await until(async () => /18 of 30/.test(await phone.innerText("#main")));
    await until(() => it.account["interview-email"].attempts?.length === 1);
    // The laptop's clock runs on, and saves the time it has used.
    laptop.db = "good";
    await laptop.evaluate(() => SD.store.set("interview-email", { used: 1500 }));
    it.ok("the laptop says that it went on somewhere else", await until(async () => /went on somewhere else/.test(await laptop.innerText("#main"))), (await laptop.innerText("#main")).slice(0, 80));
    await it.shot(laptop, "laptop");
    await button(laptop, "See how it went").click();
    it.ok("and shows the marks from the phone", /18 of 30/.test(await laptop.innerText("#main")));
    await laptop.waitForTimeout(1200);
    const saved = it.account["interview-email"];
    it.ok("the account still has them", saved.attempts?.length === 1 && !saved.turns, JSON.stringify(Object.keys(saved)));
    // A new one on the laptop, while the phone still shows the marks.
    await button(laptop, "Go again").click();
    await say(laptop, ".room");
    await until(() => it.account["interview-email"].turns?.length === 3);
    it.ok("a new one starts with a full clock", it.account["interview-email"].used < 60, `${it.account["interview-email"].used} seconds used`);
    await phone.reload();
    it.ok("which the phone can go on with", await until(async () => (await turns(phone)) === 3), `${await turns(phone)} turns`);
  },

  async "when the account can't be reached"(it) {
    const page = await it.open("start");
    page.db = "unavailable";
    await page.evaluate(() => SD.store.set("lesson-idempotency", { step: 2 }));
    const where = () => page.innerText("#main");
    it.ok("the first screen says that the last answers aren't in the account", await until(async () => /haven't reached your Claude account/.test(await where())));
    page.db = "good";
    it.ok("it tries again by itself", await until(() => it.account["lesson-idempotency"]?.step === 2));
    it.ok("and says so when they are", await until(async () => /saved to your Claude account/.test(await where())));
    page.db = "invalid_argument";
    await page.evaluate(() => SD.store.set("story-mailroom", { half: { said: ["too big"] } }));
    await until(async () => /haven't reached/.test(await where()));
    page.db = "good";
    await page.evaluate(() => SD.store.set("lesson-idempotency", { step: 3 }));
    it.ok("one that can't be saved doesn't hold up the others", await until(() => it.account["lesson-idempotency"].step === 3));
    page.db = "not_granted";
    await page.evaluate(() => SD.store.set("lesson-idempotency", { step: 4 }));
    it.ok("without permission it says that this browser has them", await until(async () => /saved in this browser/.test(await where())));
    await page.reload();
    it.ok("which is true", await until(() => page.evaluate(() => SD.store.get("lesson-idempotency").step === 4)));
    // A copy from an earlier visit comes first, and the account has more by now.
    const later = await it.open("start", { slow: 3000, wait: 100, cache: { recall: { cards: {}, t: 5 } } });
    const early = await later.evaluate(() => Object.keys(SD.store.all()).join());
    it.ok("an old copy is shown, but not trusted", early === "recall" && /saved in this browser/.test(await later.innerText("#main")), early);
    it.ok("until the account has answered", await until(async () => /saved to your Claude account/.test(await later.innerText("#main")) && (await later.evaluate(() => !!SD.store.get("lesson-idempotency").step))));
  },

  async "what the main button says"(it) {
    const page = await it.open("start", { mode: "none" });
    const main = async (change) => {
      await page.evaluate(change);
      await page.waitForTimeout(100);
      return page.innerText(".hero a.go");
    };
    const first = await main(() => {});
    it.ok("it starts with the first lesson", /^Start: /.test(first), first);
    const begun = await main(() => SD.store.set("lesson-idempotency", { step: 3 }));
    it.ok("then goes on with what they began", begun === `Carry on: ${await page.evaluate(() => SD.lessons.idempotency.title)}`, begun);
    // Every lesson that's there in this one's week.
    const over = await main(() => {
      const week = SD.schedule().find((w) => w.lessons.includes("idempotency"));
      for (const id of week.lessons) if (SD.lessons[id]) SD.store.set("lesson-" + id, { step: 8, guess: { ok: true }, say: { got: [true], said: ["a", "b"] }, done: SD.today() });
    });
    it.ok("the interview comes at the end of the week", /^Next: the week \d interview$/.test(over), over);
    const look = async () => {
      await page.locator(".hero a.go").click();
      await button(page, "Start the clock").click();
    };
    const back = () => page.evaluate(() => (location.hash = "start"));
    await look();
    await page.waitForTimeout(1300);
    await back();
    const looked = await main(() => {});
    it.ok("only looking at it doesn't count as starting it", looked === over, looked);
    await look();
    it.ok("and the clock starts at 40 minutes again", /^(40:00|39:5\d)$/.test(await page.innerText(".clock")) && (await turns(page)) === 1, await page.innerText(".clock"));
    await say(page, ".room");
    await back();
    await page.waitForTimeout(200);
    const talking = await main(() => {});
    it.ok("and can be carried on", /^Carry on: the week \d interview$/.test(talking), talking);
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
const waiting = Object.entries(journeys).filter(([name]) => name.includes(only));
/** Takes one journey after another until there are none left. */
async function worker() {
  for (let next; (next = waiting.shift()); ) {
    const [name, go] = next;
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
  }
}
await Promise.all(Array.from({ length: 5 }, worker));
await browser.close();
close();
process.exit(failed ? 1 : 0);
