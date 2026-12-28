/* The base every other script uses: building elements, and showing pages.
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

  /** Something claude.ai gives a page, such as a database or Claude's answers. Null when it isn't there. */
  SD.use = async (name) => {
    try {
      return window.claude?.use ? await window.claude.use(name) : null;
    } catch {
      return null;
    }
  };

  /* ---------- a double click is one press ----------
     Its second half would land on whatever the first half put there: the next question, or a
     choice nobody has read yet. An iPhone doesn't count taps, so those go by time and place. */

  const FAST = "#step-try .rig, .rig-desk, .wb, .dial"; // here, pressing fast is the point
  let finger = false;
  let before = { at: -1000 };
  addEventListener("pointerdown", (e) => (finger = e.pointerType === "touch"), { capture: true, passive: true });
  addEventListener(
    "click",
    (e) => {
      if (!e.detail) return; // the keyboard
      const now = { at: e.timeStamp, x: e.clientX, y: e.clientY };
      const again = e.detail > 1 || (finger && now.at - before.at < 350 && Math.hypot(now.x - before.x, now.y - before.y) < 24);
      before = now;
      const on = again && e.target.closest?.("button, a, summary, .line.can, .node.pickable");
      if (!on || on.closest(FAST)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  /* ---------- pages ---------- */

  const pages = {};
  let leave = [];
  let begun = false; // they've done something here. Scrolling doesn't count
  for (const kind of ["click", "input", "keydown"]) document.addEventListener(kind, () => (begun = true), { capture: true, passive: true });
  /** page("lesson", (rest) => element) shows for #lesson-<rest>. */
  SD.page = (name, draw) => (pages[name] = draw);
  /** Runs when the current page is left: stop simulations, timers and so on. */
  SD.onleave = (fn) => leave.push(fn);

  SD.show = (again) => {
    const hash = location.hash.slice(1) || "start";
    const name = hash in pages ? hash : hash.split("-")[0];
    const draw = pages[name] || pages.start;
    const rest = hash.slice(name.length + 1);
    for (const fn of leave.splice(0)) fn();
    const main = document.getElementById("main");
    const held = main.contains(document.activeElement);
    SD.swap(main, draw(rest));
    for (const a of document.querySelectorAll(".top nav a")) {
      const here = a.getAttribute("href").slice(1) === (name in pages ? ({ lesson: "start", check: "start", interview: "interviews", sheet: "interviews", story: "interviews" }[name] || name) : "start");
      if (here) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    scrollTo(0, 0);
    const title = main.querySelector("h1");
    if (title && SD.shown && (again !== true || held)) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    SD.shown = true;
    begun = false;
    SD.menu?.();
  };
  /** Draws the page again, unless they've begun to use it. */
  SD.refresh = () => {
    if (!SD.shown || begun) return;
    const y = scrollY;
    const root = document.documentElement.style;
    root.overflowAnchor = "none"; // boards get their size a moment later, and the browser would scroll to make up for it
    SD.show(true); // they didn't go anywhere, so the focus only moves if it was on something that's gone
    scrollTo(0, y);
    setTimeout(() => (root.overflowAnchor = ""), 300);
  };
  /** Brings an answer or a hint into view when it landed off the screen. */
  SD.peek = (el, focus) => {
    if (focus) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }
    el.scrollIntoView({ block: "nearest", behavior: SD.reduced() ? "auto" : "smooth" });
  };
}
