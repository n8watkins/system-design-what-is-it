/* The exercise at the end of a lesson: a calculation, a sketch or a decision to defend. */
{
  const { h, rich, paras } = SD;

  const TIMES = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 };
  /** The number someone typed: "1,200", "about 1.2k", "30 machines", "3e5". NaN when there isn't one. */
  SD.typed = (text) => {
    const t = text.trim().toLowerCase().replace(/^(about|around|roughly|~|\$|\s)+/, "").replace(/(\d)[,\s](?=\d{3}(\D|$))/g, "$1");
    const m = t.match(/^(-?\d*\.?\d+(?:e\d+)?)\s*([a-z]*)/);
    return m ? Number(m[1]) * (TIMES[m[2]] || 1) : NaN;
  };

  const kinds = {
    /* { kind: "calc", q, unit, answer, low, high, hint, steps: [], point } */
    calc(x, { saved, onanswer }) {
      const el = h("div.stack-gap");
      let tries = 0;
      const near = (v) => (x.low !== undefined ? v >= x.low && v <= x.high : Math.abs(v - x.answer) <= Math.abs(x.answer) * 0.1);
      const slack = x.low !== undefined ? Math.floor((Math.min(x.high - x.answer, x.answer - x.low) / Math.abs(x.answer)) * 20 + 1e-9) * 5 : 10;
      const worked = (r) => [
        h("div.say", null, h("p", null, h("strong", null, r.ok ? "Right first time. " : r.shown ? "Here's how it works out. " : "Right. "), `About ${SD.num(x.answer, x.answer < 10 ? 2 : 0)} ${x.unit}.`), h("ol", null, x.steps.map((t) => h("li", null, rich(t))))),
        h("p", null, h("strong", null, "The point: "), rich(x.point)),
      ];
      if (saved) return el.append(h("p.ask", null, rich(x.q)), ...worked(saved)), queueMicrotask(() => onanswer(saved, true)), el;
      const field = SD.draft(h("input", { type: "text", inputmode: "decimal", id: `calc-${x.id}`, autocomplete: "off" }));
      const say = h("div.stack-gap", { "aria-live": "polite" });
      const finish = (r) => {
        SD.undraft(field);
        form.remove();
        SD.swap(say, ...worked(r));
        onanswer(r);
      };
      const form = h(
        "form.stack-gap",
        {
          onsubmit(e) {
            e.preventDefault();
            const v = SD.typed(field.value);
            if (Number.isNaN(v)) {
              SD.swap(say, h("p", null, "Type a number, like 1200 or 1.2k."));
              return;
            }
            tries++;
            if (near(v)) return finish({ ok: tries === 1, tries, shown: false });
            if (tries >= 3) return finish({ ok: false, tries, shown: true });
            const off = v / x.answer;
            SD.swap(say, h("div.say.bad", null, h("p", null, h("strong", null, off > 1 ? "Too high" : "Too low", off > 10 || off < 0.1 ? ", by more than ten times. " : ". "), tries === 1 ? rich(x.hint) : rich(`Do the first step only: ${x.steps[0]}`))));
          },
        },
        h("label.field", { for: field.id }, "Your number", h("span.row", null, h("span.short", null, field), h("span", null, x.unit))),
        h("div.row", null, h("button.go", { type: "submit" }, "Check it"), h("button.plain", { type: "button", onclick: () => finish({ ok: false, tries: tries + 1, shown: true }) }, "Work it out for me")),
      );
      el.append(h("p.ask", null, rich(x.q)), h("p.quiet.small", null, slack >= 5 ? `Round hard. Within ${slack}% counts, and paper beats a calculator.` : "Round hard. Paper beats a calculator."), form, say);
      return el;
    },

    /* { kind: "sketch", q, parts: [], need: [["App", "Queue", "why it matters"]], avoid: [["App", "Table", "why not"]], hint, point } */
    sketch(x, { saved, onanswer }) {
      const el = h("div.stack-gap");
      const say = h("div", { "aria-live": "polite" });
      let tries = 0;
      const drawn = SD.store.get("board-" + x.id); // newer than the copy kept with the answer, when they drew on
      const wb = SD.whiteboard({ id: x.id, parts: x.parts, value: drawn.boxes ? drawn : saved?.board, onchange: (v) => SD.store.set("board-" + x.id, v) });
      const missing = () => x.need.filter(([a, b]) => !wb.has(a, b));
      const wrong = () => (x.avoid || []).find(([a, b]) => wb.has(a, b));
      const worked = (r) => h("div.say", null, h("p", null, h("strong", null, r.ok ? "That's it, first time. " : "What it needs, and why:")), h("ul", null, x.need.map(([a, b, why]) => h("li", null, h("strong", null, `${a} to ${b}. `), rich(why)))), h("p", null, rich(x.point)));
      const finish = (r) => {
        row.remove();
        SD.swap(say, worked(r));
        onanswer({ ...r, board: wb.value });
      };
      const row = h(
        "div.row",
        null,
        h(
          "button.go",
          {
            type: "button",
            onclick() {
              const gone = missing();
              const bad = wrong();
              tries++;
              if (!gone.length && !bad) return finish({ ok: tries === 1, tries, shown: false });
              if (tries >= 3) return finish({ ok: false, tries, shown: true });
              if (bad) return SD.swap(say, h("div.say.bad", null, h("p", null, h("strong", null, `Take away the arrow from ${bad[0]} to ${bad[1]}. `), rich(bad[2]))));
              SD.swap(say, h("div.say.bad", null, h("p", null, h("strong", null, gone.length === 1 ? "One arrow is missing. " : `${gone.length} arrows are missing. `), rich(tries === 1 ? x.hint : `Start with this one: what should ${gone[0][0]} point to?`))));
            },
          },
          "Check my sketch",
        ),
        h("button.plain", { type: "button", onclick: () => finish({ ok: false, tries: tries + 1, shown: true }) }, "Show me what it needs"),
      );
      el.append(h("p.ask", null, rich(x.q)), wb.el, row, say);
      if (saved) {
        row.remove();
        say.append(worked(saved));
        queueMicrotask(() => onanswer(saved, true));
      }
      return el;
    },

    /* { kind: "decide", q, options: [{ text, reply }], best: 0, facts: [], points: [], model } */
    decide(x, { saved, onanswer }) {
      const el = h("div.stack-gap");
      const say = h("div.stack-gap", { "aria-live": "polite" });
      let picked = saved?.picked;
      const facts = x.facts?.length ? h("ul", null, x.facts.map((f) => h("li", null, rich(f)))) : null;
      const box = SD.answerBox({ id: `decide-${x.id}`, label: "Why, and what do you give up?", rows: 4 });
      const buttons = x.options.map((o, i) =>
        h("button", { type: "button", onclick: () => ((picked = i), buttons.forEach((b, k) => b.classList.toggle("right", k === i)), (go.disabled = false)) }, h("span", null, rich(o.text))),
      );
      const go = h("button.go", { type: "button", disabled: picked === undefined }, "Commit to it");
      const note = h("p.small.quiet", { role: "status" });
      const worked = (r) => {
        const got = r.got || x.points.map(() => false);
        const check = SD.selfcheck(x.points, {
          saved: got,
          onchange: (g) => {
            const share = g.filter(Boolean).length / g.length;
            onanswer({ ...r, got: g, ok: r.picked === x.best && share >= 0.6, shown: r.picked !== x.best, tries: 1 });
          },
        });
        return [
          h("div.say" + (r.picked === x.best ? "" : ".bad"), null, h("p", null, h("strong", null, r.picked === x.best ? "That's the stronger choice. " : "There's a stronger choice. "), rich(x.options[r.picked].reply))),
          h("div", null, h("h3.minor", null, "How to defend it"), paras(x.model)),
          check,
        ];
      };
      let sent = false;
      go.addEventListener("click", async () => {
        if (sent) return;
        sent = true;
        const said = await box.read();
        if (said.length < 20) {
          sent = false;
          note.textContent = "Write one or two sentences first. The reasons are what you'd be marked on.";
          box.field.focus();
          return;
        }
        const r = { picked, said, ok: false, shown: picked !== x.best, tries: 1 };
        SD.undraft(box.field);
        form.remove();
        SD.swap(say, h("div.turn.me", null, h("p", null, h("strong", null, "You: "), x.options[picked].text), paras(r.said)), ...worked(r));
        onanswer(r);
      });
      const form = h("div.stack-gap", null, h("div.choices", { role: "group", "aria-label": "Your decision" }, buttons), box.el, h("div.row", null, go, box.mic), note);
      el.append(h("p.ask", null, rich(x.q)));
      if (facts) el.append(facts);
      if (saved) {
        say.append(h("div.turn.me", null, h("p", null, h("strong", null, "You: "), x.options[saved.picked].text), paras(saved.said)), ...worked(saved));
        queueMicrotask(() => onanswer(saved, true));
      } else el.append(form);
      el.append(say);
      return el;
    },
  };

  SD.exercise = (x, options) => kinds[x.kind](x, options);
}
