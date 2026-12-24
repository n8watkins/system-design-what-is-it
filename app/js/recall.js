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

    function run(list) {
      let i = 0;
      let right = 0;
      const step = () => {
        if (i >= list.length) {
          body.replaceChildren(h("h1", null, `${right} of ${list.length} right first time`), h("p", null, right === list.length ? "They'll stay away longer now." : "The ones you missed come back tomorrow."), h("div.row", null, h("a.button.go", { href: "#start" }, "Back to the course")));
          return;
        }
        const { id, lesson } = list[i];
        const foot = h("div");
        body.replaceChildren(
          h("h1", null, `Question ${i + 1} of ${list.length}`),
          h("p.quiet", null, `From ${SD.lessons[lesson].title.toLowerCase()}`),
          SD.covered(SD.recall.question(id), {
            onanswer(r) {
              SD.recall.mark(id, r.ok);
              if (r.ok) right++;
              i++;
              foot.replaceChildren(h("button.go", { type: "button", onclick: step }, i < list.length ? "Next question" : "See how you did"));
            },
          }),
          foot,
        );
      };
      step();
    }

    const due = SD.recall.due();
    if (due.length) run(due.slice(0, 12));
    else if (!SD.recall.all().length)
      body.append(
        h("h1", null, "Nothing to recall yet"),
        h("p", null, "Finish a lesson and its questions turn up here: the next day, then after 3 days, a week and longer. Each right answer pushes a question further away."),
        h("a.button.go", { href: "#start" }, "Go to the lessons"),
      );
    else {
      const cards = SD.recall.all();
      const next = cards.map((c) => c.due).sort()[0];
      const weakest = cards.sort((a, b) => a.box - b.box).slice(0, 5);
      body.append(
        h("h1", null, "Nothing is due"),
        h("p", null, next ? `The next question comes back ${when(next)}.` : ""),
        h("button", { type: "button", onclick: () => run(weakest) }, "Practice your five shakiest anyway"),
      );
    }
    return h("section.band", null, body);
  });
}
