/* "Tell me about something you built." Nearly every interview asks it, and the learner has
   real answers. Each project gets one question, one push back and a mark, the same way the
   end of a lesson works. */
{
  const { h } = SD;

  const SHAPE = [
    ["What it does", "One sentence, and who it's for."],
    ["The hard part", "The one problem that made it interesting."],
    ["Your decision", "What you chose, the number behind it, and what else you could have done."],
    ["The price", "What that choice gave up."],
    ["What you'd change", "What breaks first as it grows, or what you got wrong."],
  ];
  const doc = (id) => SD.store.get("story-" + id);
  const score = (id) => {
    const { said } = doc(id);
    return said?.got ? { n: said.got.filter(Boolean).length, of: said.got.length, fix: said.fix } : null;
  };

  /** The section at the foot of the interviews page. */
  SD.storyCards = () => {
    const all = Object.entries(SD.stories || {});
    if (!all.length) return null;
    return h(
      "section.stack-gap",
      null,
      h("h2", { style: { marginTop: "48px" } }, "Tell me about something you built"),
      h("p", null, "Nearly every interview asks this, and most people ramble. You have real answers. Practice each one until it takes two minutes."),
      h(
        "div.rooms",
        null,
        all.map(([id, s]) => {
          const last = score(id);
          return h(
            "article.room-card",
            null,
            h("h3", null, s.name),
            h("p", null, s.about),
            last ? h("p", null, h("strong", null, `Last time: ${last.n} of ${last.of} points. `), last.fix) : null,
            h("a.button", { href: "#story-" + id, "aria-label": `${last ? "Look at it, or go again" : "Practice it"}: ${s.name}` }, last ? "Look at it, or go again" : "Practice it"),
          );
        }),
      ),
    );
  };

  SD.page("story", (id) => {
    const s = SD.stories?.[id];
    if (!s) return h("section.band", null, h("div.in.stack-gap", null, h("h1", null, "That project isn't here"), h("p", null, h("a.button", { href: "#interviews" }, "All interviews"))));
    return h(
      "div",
      null,
      h("section.band.steel", null, h("div.in.stack-gap", null, h("h1", null, `Tell me about ${s.name}`), h("p.lede", null, "Two minutes, out loud. Then expect one push back."))),
      h(
        "section.band",
        null,
        h(
          "div.in.stack-gap",
          null,
          h("details", { open: !score(id) }, h("summary", null, "The shape of a good answer"), h("dl.words", null, SHAPE.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v))))),
          SD.sayIt({ id: "story-" + id, ...s }, { heading: "h2.minor", saved: doc(id).said, half: doc(id).half, onhalf: (half) => SD.store.set("story-" + id, { half }), onfinish: (r) => SD.store.set("story-" + id, { said: r }) }),
          h("p.small.quiet", null, "The strong answer is built from your code. Change anything in it that isn't true for you, because the next question will be about it."),
          s.lessons?.some((l) => SD.lessons[l]) ? h("p", null, "Lessons that make this answer stronger: ", s.lessons.filter((l) => SD.lessons[l]).map((l, i) => [i ? ", " : "", h("a", { href: "#lesson-" + l }, SD.lessons[l].title)]), ".") : null,
          h("p", null, h("a.button", { href: "#interviews" }, "All interviews")),
        ),
      ),
    );
  });
}
