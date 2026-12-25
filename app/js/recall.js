/* Practice: the questions that are due today. */
{
  const { h } = SD;
  const when = (day) => {
    const d = new Date(day + "T12:00:00");
    const days = Math.round((d - new Date(SD.today() + "T12:00:00")) / 864e5);
    return days <= 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? "on " + d.toLocaleDateString("en-US", { weekday: "long" }) : "on " + d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  };

  SD.page("recall", () => {
    const body = h("div.in.stack-gap");
    let busy = false; // they've begun, so what comes in from another device can wait

    function run(list, due) {
      let i = 0;
      let right = 0;
      const step = () => {
        if (i >= list.length) {
          SD.swap(body, h("h1", null, `${right} of ${list.length} right first time`), h("p", null, right < list.length ? "The ones you missed come back tomorrow." : due ? "They'll stay away longer now." : "They come back on the day they would have anyway."), h("div.row", null, h("a.button.go", { href: "#start" }, "Back to the course")));
          return;
        }
        const { id, lesson } = list[i];
        const foot = h("div");
        SD.swap(body,
          h("h1", null, `Question ${i + 1} of ${list.length}`),
          h("p.quiet", null, `From ${SD.lessons[lesson].title.toLowerCase()}`),
          SD.covered(SD.recall.question(id), {
            onanswer(r) {
              SD.recall.mark(id, r.ok);
              if (r.ok) right++;
              i++;
              SD.swap(foot, h("button.go", { type: "button", onclick: step }, i < list.length ? "Next question" : "See how you did"));
            },
          }),
          foot,
        );
      };
      step();
    }

    function draw() {
      const due = SD.recall.due();
      const cards = SD.recall.all();
      if (due.length) return run(due.slice(0, 12), true);
      if (!cards.length)
        return SD.swap(body,
          h("h1", null, "Nothing to recall yet"),
          h("p", null, "Finish a lesson and its questions turn up here: the next day, then after 3 days, a week and longer. Each right answer pushes a question further away."),
          h("a.button.go", { href: "#start" }, "Go to the lessons"),
        );
      const next = cards.map((c) => c.due).sort()[0];
      const weakest = cards.sort((a, b) => a.box - b.box).slice(0, 5);
      SD.swap(body,
        h("h1", null, "Nothing is due"),
        h("p", null, `The next question comes back ${when(next)}.`),
        h("button", { type: "button", onclick: () => run(weakest) }, "Practice your five shakiest anyway"),
        h("p.small.quiet", null, "A right answer before its day doesn't push a question further away. A wrong one brings it back tomorrow."),
      );
    }
    for (const kind of ["click", "keydown"]) body.addEventListener(kind, () => (busy = true), true);
    SD.onleave(SD.store.onchange(() => busy || draw()));
    draw();
    return h("section.band", null, body);
  });
}
