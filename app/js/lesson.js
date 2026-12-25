/* One lesson, one step at a time. The next step stays shut until this one is answered,
   so nothing is explained before the learner has committed to a guess. */
{
  const { h, s, rich, paras } = SD;

  const STEPS = [
    ["guess", "First guess"],
    ["try", "Try it", "Try it yourself"],
    ["why", "Why it works", "Read why"],
    ["code", "In your code", "See it in your code"],
    ["load", "At 100 times the traffic", "Turn it up to 100 times"],
    ["recall", "Three questions from memory", "Answer three from memory"],
    ["exercise", "Exercise", "Do the exercise"],
    ["say", "Say it out loud", "Say it out loud"],
  ];

  /** Names a step. Lessons built on a standard example don't say "your code". */
  const named = (lesson, i, k) => (STEPS[i][0] === "code" && lesson.code.standard ? ["", "In code", "See it in code"][k] : STEPS[i][k]);

  /** Answers to one more part of a step, beside those that are saved, from here or from another device. */
  const beside = (lesson, field, mine) => ({ [field]: { ...SD.store.get("lesson-" + lesson.id)[field], ...mine } });

  const draw = {
    guess(lesson, saved, done) {
      const { scene, q, choices, why, hint } = lesson.guess;
      if (saved.guess) queueMicrotask(() => done({}, true)); // they left before the next step
      return [paras(scene), SD.choice({ q, choices, why, hint }, { saved: saved.guess, onanswer: (r) => done({ guess: r }) })];
    },

    try(lesson, saved, done) {
      const { intro, goals, build } = lesson.sim;
      const lamps = {};
      const got = { ...(saved.goals || {}) };
      const list = h(
        "ul.goals",
        null,
        goals.map(([id, text]) => {
          lamps[id] = h("span.lamp" + (got[id] ? ".on" : ""), null, got[id] ? h("span.visually-hidden", null, "Done: ") : null);
          return h("li", null, lamps[id], h("span", null, rich(text)));
        }),
      );
      const over = () => goals.every(([g]) => got[g]);
      // The list is above the simulation, and on a phone that's off the screen.
      const count = h("p.tally", { role: "status" });
      const tally = () => {
        const left = goals.filter(([g]) => !got[g]);
        if (left.length < goals.length) SD.swap(count, h("strong", null, left.length ? `${goals.length - left.length} of ${goals.length} done. ` : `All ${goals.length} done.`), left.length ? ["Still to do: ", rich(left[0][1])] : null);
      };
      tally();
      const skip = saved.step > 2 || over() ? null : h("button.plain", { type: "button", onclick: () => done({}) }, "Skip to the explanation");
      const reach = (id) => {
        if (!lamps[id] || got[id]) return;
        got[id] = true;
        lamps[id].classList.add("on");
        lamps[id].append(h("span.visually-hidden", null, "Done: "));
        tally();
        SD.store.set("lesson-" + lesson.id, beside(lesson, "goals", got));
        if (over()) {
          skip?.remove();
          done({});
        }
      };
      const rig = build(reach);
      if (over()) queueMicrotask(() => done({ goals: got }, true));
      return [paras(intro), h("div", null, h("p", null, h("strong", null, "Make these happen:")), list), rig.el || rig, count, skip];
    },

    why(lesson, saved, done) {
      const w = lesson.why;
      queueMicrotask(() => done({}, true));
      return [
        h("p.lead", null, rich(w.lead)),
        paras(w.body),
        w.draw
          ? h("figure.sketch", null, h("figcaption", null, h("strong", null, "What to draw. "), rich(w.draw.caption)), SD.board({ label: w.draw.caption, ...w.draw.board }).el)
          : null,
        w.words?.length ? h("dl.words", null, w.words.map(([term, means]) => h("div", null, h("dt", null, term), h("dd", null, rich(means))))) : null,
        h("div", null, h("h3", null, "What you give up"), paras(w.gave)),
        h("div.say", null, h("p", null, h("strong", null, "In an interview, say: "), rich(w.line))),
        w.sources?.length ? h("p.small.quiet", null, "Checked against: ", w.sources.map(([name, url], i) => [i ? ", " : "", h("a", { href: url, target: "_blank", rel: "noopener" }, name)]), ".") : null,
      ];
    },

    code(lesson, saved, done) {
      const answers = { ...(saved.code || {}) };
      const all = () => lesson.code.items.every((_, i) => answers[i]);
      if (all()) queueMicrotask(() => done({ code: answers }, true));
      const holders = lesson.code.items.map(() => h("div"));
      const open = (i) => {
        const item = lesson.code.items[i];
        if (!item) return;
        SD.swap(holders[i],
          SD.point(item, {
            saved: answers[i],
            onanswer: (r) => {
              answers[i] = r;
              SD.store.set("lesson-" + lesson.id, beside(lesson, "code", answers));
              open(i + 1);
              if (all()) done({});
            },
          }),
        );
      };
      lesson.code.items.forEach((_, i) => (i === 0 || answers[i - 1]) && open(i));
      return [paras(lesson.code.intro), holders, lesson.code.missing ? h("div.say", null, h("p", null, h("strong", null, "What your projects don't show. ")), paras(lesson.code.missing)) : null];
    },

    load(lesson, saved, done) {
      const { q, model, right, hint, why, next } = lesson.load;
      const m = typeof model === "string" ? SD.models[model] : model;
      const box = h("div.stack-gap");
      const after = h("div.stack-gap", { "aria-live": "polite" });
      let tries = 0;
      const answers = [].concat(right);
      function reveal(result, quiet) {
        const plant = SD.plant(m);
        const told = h("div.say", null, h("p", null, h("strong", null, result.ok ? "Right first time. " : result.shown ? `It's ${m.parts[answers[0]].name.toLowerCase()}. ` : "Right. ")), paras(why));
        const say = h(
          "div.stack-gap",
          null,
          told,
          h("p", null, h("strong", null, "Now turn the dial and check. "), "Then fix what broke and see what goes next."),
          plant.el,
          next?.length ? h("div", null, h("h3", null, "What you'd change, in order"), h("ol", null, next.map((n) => h("li", null, rich(n))))) : null,
        );
        SD.swap(box, h("p.ask", null, rich(q)), say);
        if (quiet) return queueMicrotask(() => done({ load: result }, true));
        SD.peek(told, true);
        done({ load: result });
      }
      if (saved.load) reveal(saved.load, true);
      else {
        const board = SD.board({ label: m.name, ...m.board });
        const ids = Object.keys(m.parts);
        for (const id of ids) board.set(id, { fill: undefined, sub: m.parts[id].what || "" });
        const missed = new Set();
        const pass = h("button.plain", { type: "button", onclick: () => (tries ? reveal({ ok: false, tries, shown: true }) : ((tries = 1), clue("", "A hint. ", hint))) }, "I don't know yet");
        const clue = (tone, start, words) => {
          pass.textContent = "Show me the answer";
          SD.swap(after, h("div.say" + tone, null, h("p", null, h("strong", null, start), rich(words))));
          SD.peek(after);
        };
        board.pick(ids, (id) => {
          if (missed.has(id)) return; // the second half of a double click
          tries++;
          if (answers.includes(id)) return reveal({ ok: tries === 1, tries, shown: false });
          if (tries >= 2) return reveal({ ok: false, tries, shown: true });
          missed.add(id);
          board.set(id, { state: "ok" });
          clue(".bad", `Not ${m.parts[id].name.toLowerCase()}. `, m.parts[id].no || hint);
        });
        box.append(
          h("p.ask", null, rich(q)),
          h("p.quiet.small", null, "Choose a part of the board."),
          h("div.rig", null, board.el),
          after,
          pass,
        );
      }
      return [box];
    },

    recall(lesson, saved, done) {
      const answers = { ...(saved.recall || {}) };
      let cards = saved.cards?.map((id, i) => (SD.recall.question(id) ? id : `${lesson.id}:${i}`)); // a lesson can be renamed
      if (!cards) {
        const old = SD.recall.earlier(lesson.id);
        cards = [`${lesson.id}:0`, `${lesson.id}:1`, old ? old.id : `${lesson.id}:2`];
        SD.store.set("lesson-" + lesson.id, { cards });
      }
      const holders = cards.map(() => h("div"));
      const all = () => cards.every((_, i) => answers[i]);
      if (all()) queueMicrotask(() => done({ recall: answers }, true));
      const open = (i) => {
        const id = cards[i];
        const question = id && SD.recall.question(id);
        if (!question) return;
        const from = id.split(":")[0];
        SD.swap(holders[i],
          from === lesson.id ? "" : h("p.quiet.small", null, `From an earlier lesson: ${SD.lessons[from].title.toLowerCase()}`),
          SD.covered(question, {
            saved: answers[i],
            onanswer: (r) => {
              answers[i] = r;
              SD.store.set("lesson-" + lesson.id, beside(lesson, "recall", answers));
              SD.recall.mark(id, r.ok);
              open(i + 1);
              if (all()) done({});
            },
          }),
        );
      };
      cards.forEach((_, i) => (i === 0 || answers[i - 1]) && open(i));
      return [h("p", null, "Don't scroll up. Pulling an answer out of your head is what makes it stick."), holders];
    },

    exercise(lesson, saved, done) {
      return [SD.exercise({ id: lesson.id, ...lesson.exercise }, { saved: saved.exercise, onanswer: (r, quiet) => done({ exercise: r }, quiet) })];
    },

    say(lesson, saved, done) {
      if (saved.say) queueMicrotask(() => done({ say: saved.say }, true));
      return [
        h("p", null, "Explaining it is the job. Speak or type, and expect one push back."),
        SD.sayIt({ id: lesson.id, context: lesson.why.lead, ...lesson.say }, { saved: saved.say, half: saved.half, onhalf: (half) => SD.store.set("lesson-" + lesson.id, { half }), onfinish: (r) => done({ say: r }) }),
      ];
    },
  };

  /** Recall with the choices covered until the learner has thought of an answer. */
  SD.covered = (question, options = {}) => {
    if (options.saved) return SD.choice(question, options);
    const el = h(
      "div.question.stack-gap",
      null,
      h("p.ask", null, rich(question.q)),
      h("p.quiet", null, "Say your answer first. Then look."),
      h("button", { type: "button", onclick: () => el.replaceWith(SD.choice(question, options)) }, "Show the choices"),
    );
    return el;
  };

  SD.page("lesson", (id) => {
    const lesson = SD.lessons[id];
    if (!lesson) return h("section.band", null, h("div.in.stack-gap", null, h("h1", null, "That lesson isn't here"), h("p", null, "It may have moved."), h("a.button", { href: "#start" }, "Back to the course")));
    lesson.id = id;
    const key = "lesson-" + id;
    const saved = () => SD.store.get(key);
    const first = Math.min(saved().step || 1, STEPS.length);
    const column = h("div.steps");
    const rail = h("ol.rail");
    const made = [];

    const lampOf = (i) => {
      const d = saved();
      const n = d.done && d.say ? STEPS.length + 1 : d.step || 1;
      return i + 1 < n ? "on" : i + 1 === n ? "half" : "";
    };
    function drawRail() {
      SD.swap(rail,
        ...STEPS.map((_, i) => {
          const name = named(lesson, i, 1);
          const lamp = h("span.lamp" + (lampOf(i) ? "." + lampOf(i) : ""));
          const open = i < made.length;
          return h("li", null, open ? h("a", { href: "#", onclick: (e) => (e.preventDefault(), go(i)) }, lamp, h("span", null, name)) : h("span", { "aria-disabled": "true" }, lamp, h("span", null, name)));
        }),
      );
    }
    function go(i) {
      const el = made[i];
      el.scrollIntoView({ behavior: SD.reduced() ? "auto" : "smooth", block: "start" });
      const title = el.querySelector("h2");
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    function open(i) {
      const name = STEPS[i][0];
      const title = named(lesson, i, 1);
      const foot = h("div.foot");
      let ready = false;
      const done = (change, quiet) => {
        if (!quiet && Object.keys(change).length) SD.store.set(key, change);
        if (ready) return;
        ready = true;
        const following = STEPS[i + 1];
        if (made.length > i + 1) return;
        if (following) {
          SD.swap(foot,
            h(
              "button.go",
              {
                type: "button",
                onclick() {
                  foot.replaceChildren();
                  SD.store.set(key, { step: Math.max(saved().step || 1, i + 2) });
                  open(i + 1);
                  drawRail();
                  go(i + 1);
                },
              },
              named(lesson, i + 1, 2),
            ),
          );
        } else {
          if (!saved().done) SD.store.set(key, { done: SD.today(), step: STEPS.length });
          drawRail();
          SD.swap(foot, ending());
        }
      };
      const body = h("div.body.stack-gap");
      const section = h("section.step", { id: "step-" + name }, h("h2", null, title), body, foot);
      made.push(section);
      column.append(section);
      for (const el of draw[name](lesson, saved(), done).flat(Infinity)) if (el) body.append(el);
    }
    function ending() {
      const { strength } = SD.standing(id);
      const next = SD.next();
      const weak = strength !== null && strength < 0.6;
      const back = SD.recall.all().filter((c) => c.lesson === id).map((c) => c.due).sort()[0];
      const comes = back > SD.today() ? `Its first questions come back ${SD.recall.when(back)}.` : "Some of its questions are due today, under Recall.";
      return h(
        "div.ending.stack-gap",
        null,
        h("h2", null, "Lesson done"),
        h("p", null, weak ? `This one is still shaky. That's useful to know now and not in the interview. ${comes}` : `${comes} Each right answer then pushes a question further away, to just before you'd forget it.`),
        h("div.row", null, next ? h("a.button.go", { href: "#" + next.hash }, `${next.begun ? "Carry on" : "Next"}: ${next.title}`) : null, h("a.button", { href: "#start" }, "Back to the course")),
        h(
          "details.small",
          null,
          h("summary", null, "Take this lesson again"),
          h("p", null, "This clears your answers in this lesson, and you start at the first guess. The lesson stays done, and its questions keep coming back."),
          h("button", { type: "button", onclick: again }, "Clear my answers and start"),
        ),
      );
    }
    function again() {
      SD.store.restart(key, { step: 1, guess: null, goals: null, code: null, load: null, recall: null, cards: null, exercise: null, say: null, half: null });
      if (SD.store.get("board-" + id).boxes) SD.store.restart("board-" + id, { boxes: null, lines: null, w: null });
      SD.show();
    }

    for (let i = 0; i < first; i++) open(i);
    drawRail();
    if (first > 1) setTimeout(() => go(first - 1), 60);

    const week = SD.schedule().findIndex((w) => w.lessons.includes(id));
    return h(
      "article",
      null,
      h(
        "header.band.steel.lesson-top",
        null,
        h("div.in", null, h("h1", null, lesson.title), h("p.lede", null, lesson.ask), h("p.small", null, `Week ${week + 1}. About ${lesson.minutes || 40} minutes. ${lesson.from}`)),
      ),
      h("div.lesson", null, h("nav", { "aria-label": "Steps in this lesson" }, rail), column),
    );
  });
}
