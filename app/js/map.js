/* Which project shows which idea, on which line, and how well. */
{
  const { h, rich } = SD;
  const LAMP = { well: "on", partly: "warn", skips: "bad" };
  const WORD = { well: "Does it well", partly: "Does part of it", skips: "Skips it" };
  const project = (x) => x.at.split(":")[0];

  function link(x) {
    const [name, file, lines] = x.at.split(":");
    const [from, to] = lines.split("-");
    return h("a", { href: `https://github.com/n8watkins/${name}/blob/${SD.map.commits[name]}/${encodeURI(file)}#L${from}-L${to}`, target: "_blank", rel: "noopener" }, from === to ? `${file}, line ${from}` : `${file}, lines ${from} to ${to}`);
  }

  SD.page("map", () => {
    const data = SD.map || { ideas: [], gaps: [], fixes: [] };
    const projects = [...new Set(data.ideas.flatMap((i) => i.entries.map(project)))];
    let only = "";
    let verdict = "";
    const list = h("div.ideas");
    const fixes = h("div.stack-gap");
    const count = h("p.quiet", { role: "status" });

    function draw() {
      const ideas = data.ideas
        .map((i) => ({ ...i, entries: i.entries.filter((e) => (!only || project(e) === only) && (!verdict || e.how === verdict)) }))
        .filter((i) => i.entries.length);
      const n = ideas.reduce((a, i) => a + i.entries.length, 0);
      count.textContent = `${ideas.length} ideas in ${n} places.`;
      list.replaceChildren(
        ...ideas.map((i) =>
          h(
            "section.idea",
            null,
            h("header", null, h("h2", null, i.name), h("p", null, rich(i.means)), i.lesson && SD.lessons[i.lesson] ? h("a", { href: "#lesson-" + i.lesson }, `Lesson: ${SD.lessons[i.lesson].title}`) : null),
            h(
              "ul",
              null,
              i.entries.map((e) =>
                h("li", null, h("span.lamp." + LAMP[e.how]), h("div", null, h("p", null, h("strong", null, `${project(e)}. `), `${WORD[e.how]}. `, rich(e.note)), h("p.small", null, link(e)))),
              ),
            ),
          ),
        ),
      );
      const mine = data.fixes.filter((f) => !only || project(f) === only);
      fixes.replaceChildren(
        h("h2", null, "Worth fixing"),
        h("p", null, "Real problems found while reading the code, the ones that matter most first. They're listed here so lessons stay lessons. Fix them when you like."),
        ...[...new Set(mine.map(project))].map((name) =>
          h(
            "section.idea",
            null,
            h("header", null, h("h3", null, name)),
            h("ul.fixes", null, mine.filter((f) => project(f) === name).map((f) => h("li", null, h("p", null, h("strong", null, f.title + ". "), rich(f.note)), h("p.small", null, link(f))))),
          ),
        ),
        ...(mine.length ? [] : [h("p", null, "None in this project.")]),
      );
    }
    const pick = SD.segment({ label: "Project", value: "", options: [["", "All"], ...projects.map((p) => [p, p])], onchange: (v) => ((only = v), draw()) });
    const how = SD.segment({ label: "How well", value: "", options: [["", "All"], ["well", "Well"], ["partly", "Partly"], ["skips", "Skips it"]], onchange: (v) => ((verdict = v), draw()) });
    draw();
    return h(
      "div",
      null,
      h("section.band.steel", null, h("div.in.stack-gap", null, h("h1", null, "Where each idea lives in your code"), h("p.lede", null, "Every entry points at the line. The amber and red ones are the best lessons."), h("div.row.filters", null, pick.el, how.el))),
      h(
        "section.band",
        null,
        h(
          "div.in.stack-gap",
          null,
          count,
          list,
          h("h2", { style: { marginTop: "56px" } }, "What none of your projects cover"),
          h("p", null, "Interviewers ask about these, so the course teaches them with standard examples."),
          h("ul.plainlist.gaps", null, data.gaps.map((g) => h("li", null, h("strong", null, g.name + ". "), rich(g.note), g.lesson && SD.lessons[g.lesson] ? [" ", h("a", { href: "#lesson-" + g.lesson }, SD.lessons[g.lesson].title)] : null))),
          h("div", { style: { marginTop: "56px" } }, fixes),
        ),
      ),
    );
  });
}
