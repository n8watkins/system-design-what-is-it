/* The cheat sheet: every lesson's line to say, what it costs and its words, on one page. */
{
  const { h, rich, paras } = SD;

  SD.page("sheet", () => {
    const field = h("input", { type: "text", id: "find", placeholder: "Queue, stale, lease…", autocomplete: "off" });
    const list = h("div.ideas");
    const none = h("p", { hidden: true }, "Nothing matches that. Try a shorter word.");
    const rows = SD.weeks.flatMap((w) => w.lessons).filter((id) => SD.lessons[id]).map((id) => {
      const { title, ask, why } = SD.lessons[id];
      const words = [title, ask, why.line, why.gave, ...why.words.flat()].flat().join(" ").toLowerCase();
      const el = h(
        "section.idea",
        null,
        h("header", null, h("h2", null, title), h("p", null, ask), h("a", { href: "#lesson-" + id }, "Open the lesson")),
        h(
          "div.stack-gap",
          null,
          h("p", null, h("strong", null, "Say: "), rich(why.line)),
          h("div", null, h("h3", null, "What you give up"), paras(why.gave)),
          h("details", null, h("summary", null, "Words to use"), h("dl.words", null, why.words.map(([term, means]) => h("div", null, h("dt", null, term), h("dd", null, rich(means)))))),
        ),
      );
      return { el, words };
    });
    list.append(...rows.map((r) => r.el));
    field.addEventListener("input", () => {
      const want = field.value.trim().toLowerCase();
      for (const r of rows) r.el.hidden = !!want && !r.words.includes(want);
      none.hidden = rows.some((r) => !r.el.hidden);
    });
    return h(
      "div",
      null,
      h("section.band.steel", null, h("div.in.stack-gap", null, h("h1", null, "Cheat sheet"), h("p.lede", null, "For the night before an interview. Read each line out loud, then say it again without looking."), h("label.field.find", { for: "find" }, "Find a word", field))),
      h("section.band", null, h("div.in.stack-gap", null, none, list)),
    );
  });
}
