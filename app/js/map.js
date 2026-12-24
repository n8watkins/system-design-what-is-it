/* Which project shows which idea, on which line, and how well. One row for each idea, one
   lamp for each place in the code. A row opens to say what's there. */
{
  const { h, rich } = SD;
  const LAMP = { well: "on", partly: "part", skips: "bad" };
  const WORD = { well: "Does it well", partly: "Does part of it", skips: "Skips it" };
  const project = (x) => x.at.split(":")[0];
  const lamp = (how) => h("span.lamp." + LAMP[how]);
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

  function link(x) {
    const [name, file, lines] = x.at.split(":");
    const [from, to] = lines.split("-");
    return h("a", { href: `https://github.com/n8watkins/${name}/blob/${SD.map.commits[name]}/${encodeURI(file)}#L${from}-L${to}`, target: "_blank", rel: "noopener" }, from === to ? `${file}, line ${from}` : `${file}, lines ${from} to ${to}`);
  }

  /** "3 places in mailroom and open-ping: 1 well, 2 partly", for people who can't see the lamps. */
  function tally(entries) {
    const names = [...new Set(entries.map(project))];
    const each = [["well", "well"], ["partly", "partly"], ["skips", "skipped"]].map(([how, word]) => [entries.filter((e) => e.how === how).length, word]).filter(([n]) => n);
    return `${many(entries.length, "place", "places")} in ${names.join(", ").replace(/, ([^,]*)$/, " and $1")}: ${each.map(([n, word]) => `${n} ${word}`).join(", ")}`;
  }

  SD.page("map", () => {
    const data = SD.map || { ideas: [], gaps: [], fixes: [] };
    const projects = [...new Set(data.ideas.flatMap((i) => i.entries.map(project)))];
    let only = "";
    let verdict = "";
    const list = h("div.atlas");
    const fixes = h("div.stack-gap");
    const count = h("p.quiet", { role: "status" });

    const row = (i, columns, open) =>
      h(
        "details.place",
        { open },
        h(
          "summary",
          null,
          h(
            "span.across",
            { style: `--columns: ${columns.length}` },
            h("span.what", null, i.name),
            h("span.visually-hidden", null, `. ${tally(i.entries)}`),
            columns.map((p) => h("span.cell", { "aria-hidden": "true" }, i.entries.filter((e) => project(e) === p).map((e) => lamp(e.how)))),
          ),
        ),
        h(
          "div.inside",
          null,
          h("p", null, rich(i.means), i.lesson && SD.lessons[i.lesson] ? [" ", h("a", { href: "#lesson-" + i.lesson }, `Lesson: ${SD.lessons[i.lesson].title}`)] : null),
          h(
            "ul",
            null,
            i.entries.map((e) => h("li", null, lamp(e.how), h("div", null, h("p", null, h("strong", null, `${project(e)}. `), `${WORD[e.how]}. `, rich(e.note)), h("p.small", null, link(e))))),
          ),
        ),
      );

    function draw() {
      const ideas = data.ideas
        // In the order of the columns, so the lamps in a row and the words under it match.
        .map((i) => ({ ...i, entries: projects.flatMap((p) => i.entries.filter((e) => project(e) === p && (!only || p === only) && (!verdict || e.how === verdict))) }))
        .filter((i) => i.entries.length);
      const n = ideas.reduce((a, i) => a + i.entries.length, 0);
      const columns = only ? [only] : projects;
      count.textContent = `${many(ideas.length, "idea", "ideas")} in ${many(n, "place", "places")}.`;
      list.replaceChildren(
        h("div.across.heads", { "aria-hidden": "true", style: `--columns: ${columns.length}` }, h("span.what", null, "Idea"), columns.map((p) => h("span.cell", null, p))),
        ...ideas.map((i) => row(i, columns, n <= 12)),
      );
      const mine = data.fixes.filter((f) => !only || project(f) === only);
      fixes.replaceChildren(
        h("h2", null, "Worth fixing"),
        h("p", null, "Real problems found while reading the code, the ones that matter most first. They're listed here so lessons stay lessons. Fix them when you like."),
        ...[...new Set(mine.map(project))].map((name) => {
          const its = mine.filter((f) => project(f) === name);
          return h(
            "details.place",
            { open: !!only },
            h("summary", null, h("span.what", null, name), h("span.quiet", null, `, ${many(its.length, "thing", "things")}`)),
            h("div.inside", null, h("ul.fixes", null, its.map((f) => h("li", null, h("p", null, h("strong", null, f.title + ". "), rich(f.note)), h("p.small", null, link(f)))))),
          );
        }),
        ...(mine.length ? [] : [h("p", null, "None in this project.")]),
      );
    }
    const pick = h("select", { id: "which-project", onchange: () => ((only = pick.value), draw()) }, h("option", { value: "" }, "All of them"), projects.map((p) => h("option", { value: p }, p)));
    const how = SD.segment({ label: "How well", value: "", options: [["", "All"], ["well", "Well"], ["partly", "Partly"], ["skips", "Skips it"]], onchange: (v) => ((verdict = v), draw()) });
    draw();
    return h(
      "div",
      null,
      h("section.band.steel", null, h("div.in.stack-gap", null, h("h1", null, "Where each idea lives in your code"), h("p.lede", null, "Each lamp is one place in a project. Press an idea to read what's there. The amber and red ones are the best lessons."), h("div.row.filters", null, h("label.field", { for: "which-project" }, "Project", pick), how.el))),
      h(
        "section.band",
        null,
        h(
          "div.in.stack-gap",
          null,
          h("div.key", null, count, Object.keys(LAMP).map((k) => h("span", null, lamp(k), " ", WORD[k]))),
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
