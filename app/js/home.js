/* The first screen, and the wall of lessons. The wall works like the alarm windows in a
   control room: one window for each lesson, lit when it's done. */
{
  const { h } = SD;

  const WORDS = { on: "Done", warn: "Shaky", half: "Started", "": "" };

  function windowFor(id) {
    const lesson = SD.lessons[id];
    if (!lesson) return null;
    const lamp = SD.lampFor(SD.standing(id));
    return h("a.window" + (lamp ? "." + lamp : ""), { href: "#lesson-" + id }, h("strong", null, lesson.title), h("span", null, lesson.ask), h("em", null, WORDS[lamp] || lesson.from.replace(/\.$/, "")));
  }
  function interviewFor(id) {
    if (!SD.interviews?.[id]) return null;
    const last = SD.lastScore(id);
    const x = last ? SD.unseal(SD.interviews[id]) : SD.interviews[id];
    const lamp = last ? (last.total >= 21 ? "on" : "warn") : SD.store.get("interview-" + id).started ? "half" : "";
    return h("a.window.big" + (lamp ? "." + lamp : ""), { href: "#interview-" + id }, h("strong", null, "Mock interview"), h("span", null, x.hidden && !last ? "A classic problem you haven't seen" : x.title), h("em", null, last ? `${last.total} of 30` : lamp === "half" ? "Started" : "40 minutes"));
  }

  function wall() {
    return h(
      "div.wall",
      null,
      SD.schedule().map((w) =>
        h("section.week", null, h("header", null, h("h3", null, w.title), w.about ? h("p", null, w.about) : null), h("div.windows", null, w.lessons.map(windowFor), interviewFor(w.interview))),
      ),
    );
  }

  function today() {
    const due = SD.recall.due();
    const weak = SD.weak().slice(0, 3);
    const check = SD.store.get("check");
    const out = [];
    if (due.length)
      out.push(h("div", null, h("h3", null, due.length === 1 ? "1 question is due" : `${due.length} questions are due`), h("p", null, "Two minutes now saves a lesson later."), h("a.button", { href: "#recall" }, "Answer them")));
    if (weak.length)
      out.push(
        h(
          "div",
          null,
          h("h3", null, "Your weak spots"),
          h("ul.plainlist", null, weak.map((x) => h("li", null, h("a", { href: "#lesson-" + x.id }, x.lesson.title), ` ${SD.num(x.strength * 100)}% right`))),
        ),
      );
    if (!check.ratings && SD.check)
      out.push(
        h(
          "div",
          null,
          h("h3", null, "Not sure where to start?"),
          h("p", null, "Eight questions, from basic to hard. The course then puts your weakest areas first. You can skip it."),
          h("a.button", { href: "#check" }, check.answers ? "Carry on with the check" : "Take the starting check"),
        ),
      );
    return out.length ? h("div.today", null, out) : null;
  }

  SD.page("start", () => {
    const next = SD.nextLesson();
    const side = h("div.hero-dial");
    const plant = SD.plant(SD.models.mailroom, { bare: true, side });
    const count = SD.order().filter((id) => SD.standing(id).state === "done").length;
    const body = h("div.in.stack-gap");
    const draw = () => {
      const total = SD.order().filter((id) => SD.lessons[id]).length;
      const n = SD.order().filter((id) => SD.standing(id).state === "done").length;
      body.replaceChildren(
        h("h2", null, "Four weeks, five lessons a week"),
        h("p", null, n ? `${n} of ${total} lessons done. ` : "", "A lesson takes about 40 minutes, and each week ends with a mock interview. A window lights up when you finish."),
        wall(),
        today() || "",
        h(
          "p.small.quiet",
          null,
          SD.store.where() === "account" ? "Your progress is saved to your Claude account, so it follows you to other devices." : "Your progress is saved in this browser.",
        ),
        n || Object.keys(SD.store.all()).length
          ? h(
              "details.small",
              null,
              h("summary", null, "Start the whole course again"),
              h("p", null, "This clears every answer, score and drawing. You can't get them back."),
              h("button", { type: "button", onclick: async () => (await SD.store.clear(), draw()) }, "Clear everything"),
            )
          : "",
      );
    };
    draw();
    SD.onleave(SD.store.onchange(draw));
    return h(
      "div",
      null,
      h(
        "section.band.steel.hero",
        null,
        h(
          "div.in",
          null,
          h(
            "div.hero-top",
            null,
            h(
              "div.hero-words",
              null,
              h("h1", null, "It's working out what breaks first."),
              h("p.lede", null, "Then deciding what to do about it. This is mailroom, the email service you built. Turn the dial until a lamp goes red."),
              next ? h("p.row", null, h("a.button.go", { href: "#lesson-" + next.id }, `${next.begun ? "Carry on" : count ? "Next lesson" : "Start"}: ${next.lesson.title}`)) : null,
            ),
            side,
          ),
          plant.el,
        ),
      ),
      h("section.band", null, body),
    );
  });
}
