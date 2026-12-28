/* The pieces lessons are built from: questions you commit to, code you point at,
   and answers you write or speak. */
{
  const { h, rich, paras } = SD;

  /** Puts choices in an order that is always the same for the same question. */
  function mix(list, key) {
    let seed = 0;
    for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const random = SD.random(seed);
    const out = list.map((item, i) => ({ item, i }));
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** A question with choices. A wrong pick gets that choice's hint and another go;
      the answer is only given after a second miss.
      question: { q, choices: [{ text, right, hint }], why }
      saved: what onanswer gave last time. onanswer({ ok, tries, shown }) */
  SD.choice = (question, { saved, onanswer, unsure = true } = {}) => {
    const order = mix(question.choices, question.q);
    const say = h("div", { "aria-live": "polite" });
    let tries = 0;
    let closed = false;
    const buttons = order.map(({ item }) => h("button", { type: "button", onclick: (e) => pick(e.currentTarget, item) }, h("span", null, rich(item.text))));
    const pass = unsure ? h("button.plain", { type: "button", onclick: () => stuck() }, "I don't know yet") : null;

    function finish(ok, quiet) {
      closed = true;
      buttons.forEach((b, k) => {
        b.disabled = true;
        if (!order[k].item.right) return;
        b.classList.add("right");
        b.append(h("span.visually-hidden", null, " This is the right answer."));
      });
      pass?.remove();
      say.removeAttribute("aria-live"); // it takes the focus instead
      SD.swap(say, h("div.say", null, h("p", null, h("strong", null, ok === 1 ? "Right first time." : ok ? "Right." : "The answer is the one with the lamp lit.")), paras(question.why)));
      if (quiet) return;
      SD.peek(say, true);
      onanswer?.({ ok: ok === 1, tries, shown: !ok });
    }
    function cross(button) {
      button.classList.add("wrong");
      button.disabled = true;
    }
    function hint(tone, start, words, more) {
      if (pass) pass.textContent = "Show me the answer";
      SD.swap(say, h("div.say" + tone, null, h("p", null, h("strong", null, start), rich(words)), more ? h("p", null, more) : null));
      SD.peek(say);
    }
    function pick(button, item) {
      if (closed) return;
      tries++;
      if (item.right) return finish(tries);
      cross(button);
      if (tries >= 2 || buttons.length <= 2) return finish(0);
      hint(".bad", "Not that one. ", item.hint || "Try again.");
    }
    function stuck() {
      // Without a hint of its own, a question loses one wrong choice, and that choice's reply is the hint.
      const k = order.findIndex(({ item }) => !item.right && item.hint);
      if (tries || (!question.hint && (k < 0 || buttons.length <= 2))) {
        tries++;
        return finish(0);
      }
      tries = 1;
      if (!question.hint) cross(buttons[k]);
      hint("", question.hint ? "A hint. " : "It isn't the red one. ", question.hint || order[k].item.hint, "Now have a go. A wrong guess teaches more than no guess.");
    }
    const el = h("div.question.stack-gap", null, h("p.ask", null, rich(question.q)), h("div.choices", { role: "group", "aria-label": question.q }, buttons), pass, say);
    if (saved) {
      tries = saved.tries;
      finish(saved.ok ? 1 : saved.shown ? 0 : 2, true);
    }
    return el;
  };

  /* ---------- code ---------- */

  // An address comes first, so its // isn't taken for a comment.
  const WORDS = /https?:\/\/[^\s"'`]*|(\/\/.*$|\/\*.*?\*\/|^\s*\*.*$|--\s.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`?)|\b(const|let|var|function|async|await|return|if|else|for|of|in|while|new|try|catch|finally|throw|import|export|from|type|interface|class|extends|default|switch|case|break|continue|null|true|false|undefined|SELECT|INSERT|INTO|UPDATE|SET|WHERE|AND|OR|ON|CONFLICT|DO|NOTHING|VALUES|RETURNING|CREATE|UNIQUE|INDEX|TABLE|FROM|JOIN|LEFT|GROUP|ORDER|BY|LIMIT|NOT|NULL|IS|DELETE|AS|EXISTS)\b/g;
  function tint(line, plain) {
    if (plain) return [h("i.note", null, line)];
    const out = [];
    let last = 0;
    for (const m of line.matchAll(WORDS)) {
      if (m.index > last) out.push(line.slice(last, m.index));
      const kind = m[1] !== undefined ? "i.note" : m[2] !== undefined ? "i.str" : m[3] !== undefined && "b";
      out.push(kind ? h(kind, null, m[0]) : m[0]);
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push(line.slice(last));
    return out;
  }

  /** Where a reference like "mailroom:src/send.ts:176-207" lives. */
  SD.cite = (ref) => {
    const x = SD.code?.[ref];
    if (!x) return h("span.quiet", null, ref);
    const where = `${x.file}, ${x.from === x.to ? "line " + x.from : `lines ${x.from} to ${x.to}`}`;
    return x.url ? h("a", { href: x.url, target: "_blank", rel: "noopener" }, where) : h("span", null, where);
  };

  /** Code with line numbers. lines: the ones to light. pick: called with a line number. */
  SD.listing = (ref, { lines = [], pick, skip } = {}) => {
    const x = SD.code?.[ref];
    if (!x) return h("div.say.bad", null, h("p", null, `Missing code: ${ref}`));
    let inside = false;
    const prose = x.file.endsWith(".md"); // English, where "for" and "in" are only words
    const rows = x.lines.map((text, i) => {
      const no = x.from + i;
      const opens = text.includes("/*");
      const closes = text.includes("*/");
      const note = inside || (opens && text.trim().startsWith("/*"));
      if (opens && !closes) inside = true;
      if (closes) inside = false;
      const depth = text.match(/^\s*/)[0].length;
      const can = pick && text.trim() && !/^[\s{}()[\];,]*$/.test(text);
      return h(
        "div.line" + (lines.includes(no) ? ".lit" : "") + (can ? ".can" : ""),
        can
          ? {
              role: "button",
              tabindex: 0,
              "data-no": no,
              // Dragging over the code to read or copy it isn't an answer. What was marked before doesn't count.
              onmousedown: (e) => e.button || getSelection().removeAllRanges(),
              onclick: () => String(getSelection()) || pick(no),
              onkeydown: (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick(no);
                }
              },
            }
          : { "data-no": no },
        h("span.no", { "aria-hidden": "true" }, String(no)),
        h("code", { style: { paddingLeft: `${Math.min(depth, 12) + 2}ch`, textIndent: "-2ch" } }, prose ? text.trimStart() : tint(text.trimStart(), note)),
      );
    });
    return h("figure.listing", null, h("figcaption", null, h("span", null, x.name), SD.cite(ref)), h("div.lines", null, rows), skip);
  };

  const VERDICTS = { well: ["This code does it well", "on"], partly: ["This code does part of it", "warn"], skips: ["This code skips it", "bad"] };
  SD.verdict = (kind) => h("p.verdict", null, h("span.lamp." + (VERDICTS[kind]?.[1] || "on")), h("strong", null, VERDICTS[kind]?.[0] || kind));

  /** "Point at the line." question: { ref, q, right: [lines], hint, why, verdict, gave } */
  SD.point = (question, { saved, onanswer } = {}) => {
    const box = h("div.question.stack-gap");
    const touch = matchMedia("(pointer: coarse)").matches; // lines are thin, so a tap selects and a button confirms
    const say = h("div", { "aria-live": "polite" });
    const sure = h("button.go", { type: "button", hidden: true });
    const pass = h("button.plain", { type: "button", onclick: () => (tries ? finish(false) : ((tries = 1), hint("", "A hint. "))) }, "I don't know yet");
    const missed = [];
    let tries = 0;
    let listing;

    function choose(no) {
      drop();
      if (missed.includes(no)) return;
      listing.querySelector(`[data-no="${no}"]`).classList.add("chosen");
      sure.hidden = false;
      sure.textContent = `Choose line ${no}`;
      sure.onclick = () => pick(no);
    }
    function drop() {
      sure.hidden = true;
      listing.querySelector(".chosen")?.classList.remove("chosen");
    }
    function pick(no) {
      if (missed.includes(no)) return; // the second half of a double click
      tries++;
      if (question.right.includes(no)) return finish(true);
      missed.push(no);
      if (missed.length >= 2) return finish(false);
      drop();
      listing.querySelector(`[data-no="${no}"]`).classList.add("missed");
      hint(".bad", `Not line ${no}. `);
    }
    function hint(tone, start) {
      pass.textContent = "Show me the line";
      SD.swap(say, h("div.say" + tone, null, h("p", null, h("strong", null, start), rich(question.hint))));
      SD.peek(say);
    }
    function answer({ ok, shown }) {
      const [first, ...rest] = [].concat(question.why);
      const line = `It was line ${question.right.join(" or ")}. `;
      const start = ok ? "Right first time. " : !shown ? "Right. " : /^Line \d/.test(first) ? "Here's the answer. " : line;
      const told = h("div.say", null, h("p", null, h("strong", null, start), rich(first)), paras(rest));
      SD.swap(box,
        h("p.ask", null, rich(question.q)),
        SD.listing(question.ref, { lines: question.right }),
        told,
        question.verdict ? SD.verdict(question.verdict) : null,
        question.gave ? h("div", null, h("h3.minor", null, "What it gave up"), paras(question.gave)) : null,
      );
      return told;
    }
    function finish(ok) {
      const r = { ok: ok && tries === 1, tries, shown: !ok };
      SD.peek(answer(r), true);
      onanswer?.(r);
    }
    if (saved) answer(saved);
    else {
      listing = SD.listing(question.ref, { pick: touch ? choose : pick, skip: h("div.sure", null, sure) });
      SD.swap(box, h("p.ask", null, rich(question.q)), h("p.quiet.small", null, touch ? "Tap a line, then confirm it." : "Choose a line."), listing, say, pass);
    }
    return box;
  };

  /* ---------- writing and speaking ---------- */

  let ear; // the dictation capability, once known
  let release = null; // lets go of the box that's listening
  const ears = new Set();
  SD.use("dictation").then((d) => {
    ear = d;
    if (d) for (const fn of ears) fn();
  });
  const QUIET = ["stopped", "viewer_stopped", "hidden", "dismissed"];
  const DEAF = {
    not_granted: "The microphone isn't allowed here. Type your answer instead.",
    unavailable: "Speaking isn't available here. Type your answer instead.",
    rate_limited: "The microphone is in use somewhere else. Try again in a moment, or type.",
  };

  /** A box to answer in, with a microphone where the browser has one.
      read() stops the microphone, waits for the last words, and gives the whole answer. */
  SD.answerBox = ({ id, label, rows = 5, placeholder } = {}) => {
    const field = SD.draft(h("textarea", { id, rows, placeholder, maxlength: 8000 })); // a pasted log would be too big to save
    const mic = h("button", { type: "button", hidden: true }, "Speak");
    const live = h("p.quiet.small", { hidden: true });
    let on = false;
    let guess = ""; // words that are still being heard
    const show = () => (mic.hidden = !ear);
    const tell = (text) => ((live.textContent = text), (live.hidden = !text));
    function add(text) {
      guess = "";
      tell("");
      const gap = /\S$/.test(field.value) && /^\S/.test(text) ? " " : "";
      field.value = field.value.trim() ? field.value + gap + text : text.trimStart();
      field.dispatchEvent(new Event("input"));
    }
    show();
    ears.add(show);
    SD.onleave(() => {
      ears.delete(show);
      if (ear?.active()) ear.stop().catch(() => {}); // whichever box it was for
      release?.();
    });
    mic.addEventListener("click", () => {
      if (on) return void ear?.stop().catch(() => {});
      const start = ear.start(); // first, because it has to come straight from the press
      release?.(); // only one box listens at a time
      tell("");
      const ended = (why) => {
        if (why === "not_granted" || why === "unavailable") (ear = null), show();
        if (why && !QUIET.includes(why)) tell(DEAF[why] || "The microphone stopped. Press Speak to go on, or type.");
      };
      const offs = [
        ear.onPartial(({ text }) => tell((guess = text))),
        ear.onFinal(({ text }) => text && add(text)),
        ear.onState(({ state, reason }) => {
          on = state !== "idle";
          mic.textContent = state === "listening" ? "Stop" : state === "starting" ? "Starting…" : state === "finishing" ? "Finishing…" : "Speak";
          if (on) return;
          if (guess) add(guess); // it ended in the middle of a phrase
          ended(reason);
        }),
      ];
      release = () => {
        release = null;
        for (const off of offs) off();
        on = false;
        mic.textContent = "Speak";
        if (guess) add(guess);
      };
      start.catch((e) => ended(e?.code || "upstream_error"));
    });
    return {
      el: h("div.stack-gap", null, h("label.field", { for: id }, label || "Your answer", field), live),
      field,
      mic,
      async read() {
        if (on) await ear?.stop().catch(() => {});
        if (guess) add(guess);
        return field.value.trim();
      },
      clear() {
        field.value = "";
        SD.undraft(field);
      },
    };
  };

  /** Marks your own answer against the points it should have made. onchange(list of true/false) */
  SD.selfcheck = (points, { saved = [], onchange } = {}) => {
    const state = points.map((_, i) => !!saved[i]);
    return h(
      "div.selfcheck",
      null,
      h("p", null, h("strong", null, "Which of these did you say? "), "Be strict. If you only hinted at it, leave it off."),
      points.map((p, i) => {
        const input = h("input", { type: "checkbox", checked: state[i] });
        input.addEventListener("change", () => {
          state[i] = input.checked;
          onchange?.([...state]);
        });
        return h("label", null, input, h("span", null, rich(p)));
      }),
    );
  };
}
