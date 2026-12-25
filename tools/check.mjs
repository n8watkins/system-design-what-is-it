// The rules every lesson has to meet, checked without a browser.
//   import { check } from "./check.mjs"  gives { wrong: [], look: [] } for one lesson
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PROJECTS } from "./projects.mjs";

const VAGUE = /\b(leverage|robust|seamless(ly)?|delve|crucial|utili[sz]e|vital|cutting-edge|game.changer|powerful|effortless(ly)?|holistic|paradigm|navigate the|in today's|it's worth noting|it is important to|at the end of the day|under the hood|out of the box|best practices?|battle.tested|first.class|blazing)\b/i;
const BRITISH = /\b(colou?r(?<!color)|behaviour|optimise|organise|realise|practise|whilst|catalogue|centre|analyse|favour|for ever|licence|cancelled|travelling|labelled|modelling)\b/i;

function* strings(value, path) {
  if (typeof value === "string") yield [path, value];
  else if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* strings(v, `${path}[${i}]`);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["ref", "id", "url", "from", "to", "way", "smallWay", "kind", "link"].includes(k)) yield* strings(v, `${path}.${k}`);
}

export function check(SD, id, projects) {
  const wrong = [];
  const look = [];
  const L = SD.lessons[id];
  if (!L) return { wrong: [`There is no lesson called ${id}`], look };
  const need = (ok, text) => ok || wrong.push(text);
  const between = (list, low, high, what) => need(Array.isArray(list) && list.length >= low && list.length <= high, `${what}: needs ${low} to ${high}, has ${list?.length ?? "none"}`);

  let longest = 0;
  let asked = 0;
  function question(q, where) {
    if (!q) return wrong.push(`${where}: missing`);
    need(q.q, `${where}: no question`);
    need(q.why, `${where}: no why`);
    between(q.choices, 3, 4, `${where}: choices`);
    const right = (q.choices || []).filter((c) => c.right);
    need(right.length === 1, `${where}: needs exactly one right choice, has ${right.length}`);
    for (const c of q.choices || []) need(c.right || c.hint, `${where}: the wrong choice "${c.text}" has no hint`);
    if (right[0]) {
      asked++;
      if (q.choices.every((c) => c.right || c.text.length < right[0].text.length)) longest++;
    }
  }

  for (const k of ["title", "ask", "from"]) need(typeof L[k] === "string" && L[k], `${k}: missing`);
  need(L.minutes >= 30 && L.minutes <= 45, "minutes: should be 30 to 45");
  need(/\?$/.test(L.ask || ""), "ask: should be a question");

  need(L.guess?.scene, "guess.scene: missing");
  need(L.guess?.hint, "guess.hint: missing");
  question(L.guess, "guess");

  need(L.sim?.intro, "sim.intro: missing");
  between(L.sim?.goals, 2, 4, "sim.goals");
  need(typeof L.sim?.build === "function", "sim.build: missing");
  need(existsSync(join(import.meta.dirname, "plays", id + ".mjs")), `tools/plays/${id}.mjs: missing. It proves a person can reach every goal`);

  const w = L.why || {};
  need(w.lead, "why.lead: missing");
  between(w.body, 2, 5, "why.body");
  between(w.words, 2, 5, "why.words");
  between(w.sources, 1, 5, "why.sources");
  for (const s of w.sources || []) need(/^https:\/\//.test(s[1]), `why.sources: ${s[0]} has no https link`);
  need(w.gave, "why.gave: missing");
  need(w.line, "why.line: missing");
  need(w.draw?.board && w.draw.caption, "why.draw: missing");

  need(L.code?.intro, "code.intro: missing");
  between(L.code?.items, 2, 3, "code.items");
  for (const [i, it] of (L.code?.items || []).entries()) {
    const at = `code.items[${i}]`;
    for (const k of ["q", "hint", "why"]) need(it[k], `${at}.${k}: missing`);
    need(it.right?.length, `${at}.right: missing`);
    let from = 1;
    let lines = null;
    const m = (it.ref || "").match(/^([\w-]+):(.+):(\d+)-(\d+)$/);
    if (/^(standard|private):/.test(it.ref || "")) {
      const x = SD.code[it.ref];
      if (!x) wrong.push(`${at}: ${it.ref} isn't defined with SD.snippet`);
      else [from, lines] = [x.from, x.lines];
      need(it.ref.startsWith("private:") || L.code.standard || (L.code.items || []).some((x) => !/^standard:/.test(x.ref)), "code.standard: set it to true when no project code is shown");
    } else if (!m || !PROJECTS[m[1]]) wrong.push(`${at}.ref: "${it.ref}" should look like mailroom:src/send.ts:176-207`);
    else {
      need(["well", "partly", "skips"].includes(it.verdict), `${at}.verdict: should be well, partly or skips`);
      from = Number(m[3]);
      const file = join(projects, m[1], m[2]);
      if (!existsSync(file)) wrong.push(`${at}: there is no ${m[2]} in ${m[1]}`);
      else {
        const all = readFileSync(file, "utf8").split("\n");
        if (Number(m[4]) > all.length) wrong.push(`${at}: ${m[2]} has only ${all.length} lines`);
        lines = all.slice(from - 1, Number(m[4]));
      }
    }
    if (lines) {
      if (lines.length > 40) look.push(`${at}: ${lines.length} lines is a lot to read. Aim for 30 or fewer`);
      for (const n of it.right || []) {
        const text = lines[n - from];
        if (text === undefined) wrong.push(`${at}.right: line ${n} is outside the piece shown`);
        else if (/^[\s{}()[\];,]*$/.test(text)) wrong.push(`${at}.right: line ${n} is only brackets, so it can't be chosen`);
      }
    }
  }

  const load = L.load || {};
  for (const k of ["q", "hint", "why"]) need(load[k], `load.${k}: missing`);
  between(load.next, 2, 4, "load.next");
  const model = typeof load.model === "string" ? SD.models[load.model] : load.model;
  if (!model) wrong.push("load.model: missing");
  else {
    for (const k of ["name", "calm", "base", "notes", "board", "flow", "parts"]) need(model[k], `load.model.${k}: missing`);
    const nodes = model.board?.nodes || {};
    const links = new Set((model.board?.links || []).map((l) => l.id || `${l.from}-${l.to}`));
    for (const f of model.flow || []) need(links.has(f.link), `load.model.flow: there is no line called ${f.link}`);
    const limits = {};
    for (const [k, p] of Object.entries(model.parts || {})) {
      need(nodes[k], `load.model.parts.${k}: there is no box with that name on the board`);
      for (const x of ["name", "what", "use", "sub", "broke", "fix"]) need(p[x], `load.model.parts.${k}.${x}: missing`);
      if (typeof p.use !== "function") continue;
      const base = model.base.value;
      let x = 0;
      for (let e = 0; e <= 28000; e++) if (p.use(base * 10 ** (e / 4000)) >= 1) { x = 10 ** (e / 4000); break; }
      limits[k] = x || Infinity;
      if (p.use(base) >= 1) wrong.push(`load.model.parts.${k}: already over its limit at 1×`);
    }
    between(Object.keys(model.parts || {}), 3, 6, "load.model.parts");
    const right = [].concat(load.right);
    for (const r of right) need(model.parts?.[r], `load.right: there is no part called ${r}`);
    const first = Object.entries(limits).sort((a, b) => a[1] - b[1])[0];
    if (first) {
      need(first[1] <= 100, `load: nothing gives out by 100×. The first is ${first[0]} at ${Math.round(first[1])}×`);
      need(first[0] === right[0], `load.right: says ${right[0]}, but by the numbers ${first[0]} gives out first, at ${first[1].toFixed(1)}×`);
    }
    for (const k of Object.keys(model.parts || {})) if (!right.includes(k)) need(model.parts[k].no, `load.model.parts.${k}.no: missing. It's what a learner sees after choosing it`);
    look.push(`load: gives out in this order: ${Object.entries(limits).sort((a, b) => a[1] - b[1]).map(([k, x]) => `${k} ${x === Infinity ? "never" : x.toFixed(1) + "×"}`).join(", ")}`);
  }

  between(L.recall, 5, 5, "recall");
  (L.recall || []).forEach((q, i) => question(q, `recall[${i}]`));

  const x = L.exercise || {};
  need(["calc", "sketch", "decide"].includes(x.kind), "exercise.kind: should be calc, sketch or decide");
  need(x.q, "exercise.q: missing");
  if (x.kind === "calc") {
    for (const k of ["unit", "answer", "hint", "point"]) need(x[k] !== undefined, `exercise.${k}: missing`);
    between(x.steps, 2, 6, "exercise.steps");
  } else if (x.kind === "sketch") {
    between(x.parts, 4, 10, "exercise.parts");
    between(x.need, 3, 8, "exercise.need");
    for (const [a, b, why] of x.need || []) {
      need(x.parts?.includes(a) && x.parts?.includes(b), `exercise.need: ${a} to ${b} uses a part that isn't in parts`);
      need(why, `exercise.need: ${a} to ${b} has no reason`);
    }
    for (const [a, b, why] of x.avoid || []) {
      need(x.parts?.includes(a) && x.parts?.includes(b), `exercise.avoid: ${a} to ${b} uses a part that isn't in parts`);
      need(why, `exercise.avoid: ${a} to ${b} has no reason`);
      need(!(x.need || []).some(([c, d]) => a === c && b === d), `exercise.avoid: ${a} to ${b} is needed too`);
    }
    for (const k of ["hint", "point"]) need(x[k], `exercise.${k}: missing`);
  } else if (x.kind === "decide") {
    between(x.options, 2, 4, "exercise.options");
    between(x.points, 3, 6, "exercise.points");
    need(x.options?.[x.best], "exercise.best: isn't one of the options");
    for (const o of x.options || []) need(o.reply, `exercise.options: "${o.text}" has no reply`);
    need(x.model, "exercise.model: missing");
  }

  for (const k of ["question", "push", "model"]) need(L.say?.[k], `say.${k}: missing`);
  between(L.say?.points, 4, 7, "say.points");

  for (const [at, text] of strings(L, "")) {
    if (/[—–→←⇒·•]/.test(text)) wrong.push(`${at}: has a dash, arrow or dot that isn't plain writing: "${text.slice(0, 60)}"`);
    if (/\p{Extended_Pictographic}/u.test(text)) wrong.push(`${at}: has an emoji`);
    if (VAGUE.test(text)) look.push(`${at}: "${text.match(VAGUE)[0]}" is filler. Say the plain thing`);
    if (BRITISH.test(text)) look.push(`${at}: "${text.match(BRITISH)[0]}" should be American spelling`);
    const long = text.replace(/`[^`]*`/g, "x").split(/(?<=[.?!])\s+/).find((s) => s.split(/\s+/).length > 30);
    if (long) look.push(`${at}: a sentence of ${long.split(/\s+/).length} words. Split it: "${long.slice(0, 70)}…"`);
  }
  if (asked && longest / asked > 0.5) look.push(`The right choice is the longest one in ${longest} of ${asked} questions, so a learner can pick by length. Even them out`);
  return { wrong, look };
}
