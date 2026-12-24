/* The base every other script uses: building elements, saving progress, and routing.
   Everything hangs off one global, SD. */
{
  const SD = (window.SD = window.SD || {});
  SD.lessons = SD.lessons || {}; // id -> lesson, filled by lessons/*.js
  SD.models = SD.models || {}; //  id -> capacity model, filled by data/loads.js
  SD.code = SD.code || {}; //      "project:file:from-to" -> lines, filled by data/code.js
  /** A short standard example, for ideas none of the projects show. */
  SD.snippet = (ref, file, text) => {
    const lines = text.replace(/^\n|\n\s*$/g, "").split("\n");
    SD.code[ref] = { name: "A standard example", file, from: 1, to: lines.length, lines };
  };

  /* ---------- elements ---------- */

  const SVG = "http://www.w3.org/2000/svg";

  function fill(el, attrs, kids) {
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid.nodeType ? kid : String(kid));
    }
  }
  function split(tag) {
    const [name, ...classes] = tag.split(".");
    return [name || "div", classes.join(" ")];
  }

  /** h("p.lede", {id: "x"}, "text", node, [nodes]) */
  SD.h = (tag, attrs, ...kids) => {
    if (attrs && (attrs.nodeType || typeof attrs !== "object" || Array.isArray(attrs))) {
      kids.unshift(attrs);
      attrs = null;
    }
    const [name, cls] = split(tag);
    const el = document.createElement(name);
    if (cls) el.className = cls;
    return fill(el, attrs, kids);
  };
  /** Swaps what's inside an element. Takes the same as h: text, nodes, lists of nodes, and
      null for nothing. (The browser's own replaceChildren prints lists and null as words.) */
  SD.swap = (el, ...kids) => {
    el.replaceChildren();
    add(el, kids);
    return el;
  };
  /** The same as h, for SVG. */
  SD.s = (tag, attrs, ...kids) => {
    const [name, cls] = split(tag);
    const el = document.createElementNS(SVG, name);
    if (cls) el.setAttribute("class", cls);
    return fill(el, attrs, kids);
  };

  /* Lesson text is written with a tiny markup: **bold** and `code`. Nothing else is
     interpreted, so text can never turn into elements it shouldn't. */
  SD.rich = (text) => {
    const out = document.createDocumentFragment();
    for (const part of String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/)) {
      if (!part) continue;
      if (part.startsWith("**")) out.append(SD.h("strong", null, part.slice(2, -2)));
      else if (part.startsWith("`")) out.append(SD.h("code", null, part.slice(1, -1)));
      else out.append(part);
    }
    return out;
  };
  /** Paragraphs from a string or a list of strings. */
  SD.paras = (text) => [].concat(text || []).map((t) => SD.h("p", null, SD.rich(t)));

  SD.reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  SD.num = (n, digits = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  /** 1234567 -> "1.2 million" */
  SD.big = (n) => {
    const a = Math.abs(n);
    if (a >= 1e12) return SD.num(n / 1e12, 1) + " trillion";
    if (a >= 1e9) return SD.num(n / 1e9, 1) + " billion";
    if (a >= 1e6) return SD.num(n / 1e6, 1) + " million";
    return SD.num(n, a < 10 ? 2 : a < 100 ? 1 : 0);
  };
  SD.times = (n) => SD.num(n, n < 10 ? 1 : 0) + "×";
  SD.today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  /* The starting check and two of the mock interviews are stored encoded, so nobody reads
     them by accident while looking through the code. */
  SD.unseal = (x) => (x.sealed ? { ...x, ...JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.sealed), (c) => c.charCodeAt(0)))) } : x);

  /** A small repeatable random source, so a simulation behaves the same way each time. */
  SD.random = (seed = 7) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- progress ----------
     One small document per lesson, per interview, and so on. It is kept in this
     browser, and also in the page's own database where there is one, so it
     follows the learner to other devices and a later Claude session can read it. */

  const PREFIX = "sd:";
  const docs = {};
  const listeners = new Set();
  let remote = null; // the database collection, once known
  const waiting = new Map();
  const writing = new Set();
  let cleared = 0; // when the learner last started the whole course again

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) docs[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k));
    }
  } catch {
    /* storage is blocked: progress lasts for this visit only */
  }
  if (docs.cleared) (cleared = docs.cleared.t), delete docs.cleared;

  function keep(id, what = docs[id]) {
    try {
      localStorage.setItem(PREFIX + id, JSON.stringify(what));
    } catch {
      /* same */
    }
  }
  function forget(id) {
    delete docs[id];
    try {
      localStorage.removeItem(PREFIX + id);
    } catch {
      /* same */
    }
  }
  const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
  /** Two copies of one document, from two devices. The newer answer wins, and nothing
      that only one of them has is lost. */
  function join(a, b) {
    const [old, late] = (a.t || 0) <= (b.t || 0) ? [a, b] : [b, a];
    const out = { ...old, ...late };
    for (const k of Object.keys(out)) if (plain(old[k]) && plain(late[k])) out[k] = { ...old[k], ...late[k] };
    return out;
  }
  async function push(id) {
    waiting.delete(id);
    if (!remote || writing.has(id) || !docs[id]) return;
    writing.add(id);
    const sent = docs[id].t;
    try {
      await remote.doc(id).set(JSON.parse(JSON.stringify(docs[id])));
    } catch (e) {
      if (e?.code === "invalid_argument" || e?.code === "revoked" || e?.code === "not_granted") remote = null;
    }
    writing.delete(id);
    if (docs[id] && docs[id].t !== sent) later(id);
  }
  function later(id) {
    clearTimeout(waiting.get(id));
    waiting.set(id, setTimeout(() => push(id), 900));
  }
  // Someone who leaves straight after an answer shouldn't lose it.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    for (const [id, timer] of [...waiting]) clearTimeout(timer), push(id);
  });

  SD.store = {
    get: (id) => docs[id] || {},
    all: () => docs,
    /** Merges a change into a document and saves it. */
    set(id, change) {
      docs[id] = { ...(docs[id] || {}), ...change, t: Date.now() };
      keep(id);
      later(id);
      for (const fn of listeners) fn(id);
    },
    onchange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    where: () => (remote ? "account" : "browser"),
    /** Forgets everything here and in the database. The time is written down, so that a copy
        on another device doesn't bring the old answers back. */
    async clear() {
      for (const timer of waiting.values()) clearTimeout(timer);
      waiting.clear();
      const ids = Object.keys(docs);
      ids.forEach(forget);
      cleared = Date.now();
      keep("cleared", { t: cleared });
      for (const fn of listeners) fn("*");
      for (let i = 0; writing.size && i < 50; i++) await new Promise((r) => setTimeout(r, 100));
      if (!remote) return;
      await remote.doc("cleared").set({ t: cleared }).catch(() => {});
      for (const id of ids) await remote.doc(id).delete().catch(() => {});
    },
  };

  SD.use = async (name) => {
    try {
      return window.claude?.use ? await window.claude.use(name) : null;
    } catch {
      return null;
    }
  };

  const first = (async () => {
    const [db, user] = await Promise.all([SD.use("db"), SD.use("user")]);
    const uid = db && user ? await user.id() : null;
    if (!uid) return;
    const mine = db.collection("data/users/" + uid);
    let snap;
    try {
      snap = await mine.get();
    } catch {
      return;
    }
    remote = mine;
    let changed = false;
    const there = new Set();
    const mark = snap.docs.find((d) => d.id === "cleared")?.data().t || 0;
    if (cleared > mark) remote.doc("cleared").set({ t: cleared }).catch(() => {});
    if (mark > cleared) (cleared = mark), keep("cleared", { t: mark });
    const old = (x) => (x.t || 0) < cleared;
    for (const id of Object.keys(docs)) if (old(docs[id])) forget(id), (changed = true);
    for (const d of snap.docs) {
      const data = d.data();
      if (d.id === "cleared") continue;
      if (old(data)) {
        remote.doc(d.id).delete().catch(() => {});
        continue;
      }
      there.add(d.id);
      const both = docs[d.id] ? join(docs[d.id], data) : { ...data };
      const same = (x) => JSON.stringify(x) === JSON.stringify(both);
      if (!same(docs[d.id])) {
        docs[d.id] = both;
        keep(d.id);
        changed = true;
      }
      if (Object.keys(both).some((k) => JSON.stringify(both[k]) !== JSON.stringify(data[k]))) later(d.id);
    }
    if (!snap.metadata?.fromCache) for (const id of Object.keys(docs)) if (!there.has(id)) later(id);
    if (!changed) return;
    // A screen that listens draws itself again. Any other is drawn again, unless they've begun on it.
    if (listeners.size) for (const fn of listeners) fn("*");
    else if (SD.shown && !begun) SD.show();
  })();
  /** Resolves once the account's answers are here, or it's clear that they aren't coming soon. */
  SD.store.ready = Promise.race([first.catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);

  /* Unsent text in any box with an id survives a reload. */
  const drafts = {};
  SD.draft = (field) => {
    const id = "draft-" + field.id;
    let saved = drafts[id];
    try {
      saved = saved ?? sessionStorage.getItem(PREFIX + id);
    } catch {
      /* no storage */
    }
    if (saved && !field.value) field.value = saved;
    field.addEventListener("input", () => {
      drafts[id] = field.value;
      try {
        sessionStorage.setItem(PREFIX + id, field.value);
      } catch {
        /* no storage */
      }
    });
    return field;
  };
  SD.undraft = (field) => {
    delete drafts["draft-" + field.id];
    try {
      sessionStorage.removeItem(PREFIX + "draft-" + field.id);
    } catch {
      /* no storage */
    }
  };
  window.claude?.hot?.snapshot?.(() => ({ drafts, y: scrollY }));
  window.claude?.hot?.ready?.((data) => {
    Object.assign(drafts, data?.drafts || {});
    if (data?.y) requestAnimationFrame(() => scrollTo(0, data.y));
  });

  /* ---------- pages ---------- */

  const pages = {};
  let leave = [];
  let begun = false;
  for (const kind of ["pointerdown", "keydown", "wheel"]) document.addEventListener(kind, () => (begun = true), { capture: true, passive: true });
  /** page("lesson", (rest) => element) shows for #lesson-<rest>. */
  SD.page = (name, draw) => (pages[name] = draw);
  /** Runs when the current page is left: stop simulations, timers and so on. */
  SD.onleave = (fn) => leave.push(fn);

  SD.show = () => {
    const hash = location.hash.slice(1) || "start";
    const name = hash in pages ? hash : hash.split("-")[0];
    const draw = pages[name] || pages.start;
    const rest = hash.slice(name.length + 1);
    for (const fn of leave.splice(0)) fn();
    const main = document.getElementById("main");
    SD.swap(main, draw(rest));
    for (const a of document.querySelectorAll(".top nav a")) {
      const here = a.getAttribute("href").slice(1) === (name in pages ? ({ lesson: "start", check: "start", interview: "interviews", sheet: "interviews", story: "interviews" }[name] || name) : "start");
      if (here) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    scrollTo(0, 0);
    const title = main.querySelector("h1");
    if (title && SD.shown) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    SD.shown = true;
    begun = false;
  };
}
