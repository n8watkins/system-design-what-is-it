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

  const WHERE = {
    account: "Your progress is saved to your Claude account, so it follows you to other devices.",
    behind: "Your last answers are saved in this browser. They haven't reached your Claude account yet.",
    browser: "Your progress is saved in this browser.",
    visit: "This browser doesn't let the page save anything, so your progress lasts until you close it.",
  };

  /** What to do besides the main button: what's due, or the starting check. */
  function also(next) {
    const due = SD.recall.due().length;
    const check = SD.store.get("check");
    if (due) return ["#recall", due === 1 ? "1 question is due" : `${due} questions are due`, "Two minutes now saves a lesson later."];
    if (!check.ratings && SD.check) return ["#check", check.answers ? "Carry on with the check" : "Take the starting check", "Not sure where to start? Eight questions, and the course then starts with your weakest areas. You can skip it."];
    if (next?.after) return ["#" + next.after.hash, "Go on to " + next.after.title.toLowerCase(), "The interview can wait a day or two. Don't skip it, because it's what the lessons are for."];
    return null;
  }
  function weak() {
    const list = SD.weak().slice(0, 3);
    if (!list.length) return null;
    return h("div.today", null, h("h3", null, "Your weak spots"), h("ul.plainlist", null, list.map((x) => h("li", null, h("a", { href: "#lesson-" + x.id }, x.lesson.title), ` ${SD.num(x.strength * 100)}% right`))));
  }

  SD.page("start", () => {
    const side = h("div.hero-dial");
    const plant = SD.plant(SD.models.mailroom, { bare: true, side });
    const go = h("div.stack-gap");
    const body = h("div.in.stack-gap");
    const draw = () => {
      const next = SD.next();
      const total = SD.order().filter((id) => SD.lessons[id]).length;
      const n = SD.order().filter((id) => SD.standing(id).state === "done").length;
      const more = also(next);
      SD.swap(go,
        h(
          "div.row",
          null,
          next ? h("a.button.go", { href: "#" + next.hash }, `${next.begun ? "Carry on" : n ? "Next" : "Start"}: ${next.title}`) : h("a.button.go", { href: "#interviews" }, "Go again at an interview"),
          more ? h("a.button", { href: more[0] }, more[1]) : null,
        ),
        more ? h("p.small", null, more[2]) : null,
      );
      SD.swap(body,
        h("h2", null, "Four weeks, five lessons a week"),
        h("p", null, n ? `${n} of ${total} lessons done. ` : "", "A lesson takes about 40 minutes, and each week ends with a mock interview. A window lights up when you finish."),
        weak(),
        wall(),
        h(
          "p.small.quiet",
          null,
          WHERE[SD.store.where()],
          SD.store.get("check").ratings ? [" ", h("a", { href: "#check" }, "Read your starting check"), "."] : null,
        ),
        n || Object.keys(SD.store.all()).length
          ? h(
              "details.small",
              null,
              h("summary", null, "Start the whole course again"),
              h("p", null, "This clears every answer, score and drawing. You can't get them back."),
              h("button", { type: "button", onclick: () => (SD.store.clear(), SD.show()) }, "Clear everything"),
            )
          : "",
      );
    };
    // On a phone the board starts below the screen, so what a turn did is said right under the dial.
    const phone = matchMedia("(max-width: 760px)");
    const place = () => (phone.matches ? side.append(plant.rig.status) : plant.rig.board.el.after(plant.rig.status));
    place();
    phone.addEventListener("change", place);
    SD.onleave(() => phone.removeEventListener("change", place));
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
              go,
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
