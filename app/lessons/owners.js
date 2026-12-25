SD.lessons.owners = {
  title: "Owning data",
  ask: "Who is allowed to change this table?",
  from: "From n8builds-admin and open-ping.",
  minutes: 40,

  guess: {
    scene: "n8builds-admin has a tile that counts the people on your waitlist. It reads them straight from a table that belongs to another of your apps. On December 3, that app started sending new sign-ups to a mailing service, and stopped writing them to its table. Say 50 people join over the next month.",
    q: "What does the tile show at the end of that month?",
    hint: "The table is still there, with the same columns. What does the tile find when it asks?",
    choices: [
      { text: "An error, because the other app changed", hint: "The tile asks the table, and the table looks the same as before. What would make that question fail?" },
      { text: "The same number as on December 3", right: true },
      { text: "50 more than on December 3", hint: "Where did those 50 go? And where does the tile look?" },
      { text: "0, because nobody uses the table anymore", hint: "Nobody emptied the table. What's still in it?" },
    ],
    why: "Nothing fails, so nothing looks wrong. The old rows are still there, and the tile counts them. The number has just stopped meaning \"people who joined\". That's the risk of reading a table you don't own: its owner can change what goes into it, without knowing that you're reading.",
  },

  sim: {
    intro: "Three apps use one table of customers. You want to rename a column, from `name` to `full_name`. Each app uses the column you choose for it, and their requests never stop.",
    goals: [
      ["broke", "Break an app that you didn't touch."],
      ["clean", "Start again. Do the same rename in steps, with no failed request and no blank name."],
      ["owner", "Give the table an owner, and do the rename in one go."],
      ["down", "Take the owner down, and see who stops."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "Three apps that use one table of customers",
          readouts: [
            ["failed", "Failed requests"],
            ["blank", "Names that came out blank"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          const OLD = "name";
          const NEW = "full_name";
          const PEOPLE = ["Ada Moss", "Omar Reyes", "Mei Lin", "Tom Berg", "Noor Aziz", "Lena Fox", "Kofi Asare", "Rosa Diaz", "Yuki Mori", "Sam Okoro", "Eva Novak", "Raj Patel", "Nina Holm", "Leo Costa", "Zoe Katz", "Amir Khan", "Maya Levin", "Hugo Roux", "Tara Singh", "Ivan Petrov"];
          const ROWS = 4; //    the newest customers: the ones on screen, and the ones the readers ask for
          const TRIP = 0.45; // seconds from an app to the table

          /* turn says how far down an app's line turns. They differ, so no two lines lie on top of each other. */
          const apps = [
            { name: "Shop", verb: "writes", every: 1.6, turn: 0.4, good: (who) => `Saved ${who}`, bad: "Not saved" },
            { name: "Emails", verb: "reads", every: 1.1, turn: 0.2, good: (who) => `Hi ${who},`, bad: "Not sent" },
            { name: "Invoices", verb: "reads", every: 1.3, turn: 0.6, good: (who) => `For ${who}`, bad: "No invoice" },
          ];
          /* The table: cols holds the names of its two places for a column, or null where there is none.
             A row is { id, v: [value in the first place, value in the second] }. */
          let luck, cols, rows, met, steps, failed, blank, lost, renamed, flying, hush, pending, told;
          const service = {}; // on, down, back (just brought back up), col (the column it asks for): see start()

          /* ----- the picture ----- */
          const words = { font: "500 14.5px/1.3 var(--body)" };
          const title = { font: "700 17px/1.2 var(--display)" };
          const box = { position: "relative", border: "2px solid var(--ink)", borderRadius: "6px", background: "var(--raised)" };
          const corner = { position: "absolute", top: "-10px", right: "-8px", boxShadow: "none" };
          for (const a of apps) {
            const both = a.verb === "writes" ? [["both", "both"]] : [];
            a.pick = SD.segment({ label: a.verb, value: OLD, options: [[OLD, OLD], ...both, [NEW, NEW]], onchange: (v) => move(a, v) });
            a.pick.el.setAttribute("aria-label", `${a.name} ${a.verb}`);
            a.asks = h("p", { style: { margin: "0", ...words } }, a.verb === "writes" ? "asks the service to save" : "asks the service");
            a.out = h("p", { style: { margin: "auto 0 0", minHeight: "2.6em", ...words } });
            a.lamp = h("span", { style: corner });
            a.card = h("div", { style: { ...box, display: "flex", flexDirection: "column", gap: "6px" } }, h("b", { style: title }, a.name), a.pick.el, a.asks, a.out, a.lamp);
          }
          const cards = h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" } }, apps.map((a) => a.card));
          const fuse = h("button", { type: "button", onclick: () => cut(), style: { flex: "none", padding: "8px 12px" } });
          const bulb = h("span", { style: corner });
          const bar = h("div", { style: { ...box, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "7px 14px 7px 12px", marginTop: "auto", marginBottom: "46px" } }, h("div", null, h("b", { style: title }, "Customer service"), h("div", { style: words }, "owns the table")), fuse, bulb);
          const upper = h("div", { style: { display: "flex", flexDirection: "column" } }, cards, bar);

          const heads = [0, 1, 2].map(() => h("th", { scope: "col" }));
          const body = h("tbody");
          const table = h(
            "table.rows",
            { style: { tableLayout: "fixed", maxWidth: "none", margin: "0", background: "transparent", overflow: "visible", borderCollapse: "separate", borderSpacing: "0" } },
            h("caption", { style: { captionSide: "bottom", padding: "6px 0 0", ...words, color: "var(--soft)" } }, "The newest customers in the table"),
            h("colgroup", null, ["16%", "42%", "42%"].map((width) => h("col", { style: { width } }))),
            h("thead", null, h("tr", null, heads)),
            body,
          );
          const step = (label, onclick) => h("button", { type: "button", onclick, style: { width: "100%", fontSize: "16px", padding: "8px 6px", textAlign: "center" } }, label);
          const does = { rename: step("Rename in one go", () => rename()), add: step(`Add ${NEW}`, () => add()), drop: step(`Drop ${OLD}`, () => drop()), copy: step("Copy the names", () => copy()) };
          const desk = h("div", { role: "group", "aria-label": "Change the table", style: { display: "grid", gap: "8px", alignContent: "start" } }, Object.values(does));
          const lower = h("div", { style: { display: "grid" } }, h("div", null, table), desk);
          const wires = s("g");
          const dots = s("g");
          const svg = s("svg", { "aria-hidden": "true", style: { position: "absolute", inset: "0", width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" } }, wires, dots);
          const picture = h("div", { style: { position: "relative", paddingTop: "8px" } }, upper, lower, svg);
          rig.el.prepend(picture);
          const status = rig.el.querySelector(".status");
          rig.el.insertBefore(status, rig.out.el); // close to the buttons, so a phone shows both

          const narrow = () => picture.clientWidth < 680;
          function fit() {
            const wide = picture.clientWidth;
            if (!wide) return;
            const small = narrow();
            const tiny = wide < 304;
            cards.style.gap = tiny ? "4px" : small ? "7px" : "18px";
            upper.style.minHeight = small ? "318px" : "262px";
            Object.assign(lower.style, { gridTemplateColumns: small ? "minmax(0, 1fr)" : "minmax(0, 1.9fr) minmax(0, 1fr)", gap: small ? "10px" : "24px" });
            desk.style.gridTemplateColumns = small ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)";
            for (const a of apps) {
              a.card.style.padding = tiny ? "7px 2px 6px" : small ? "7px 5px 6px" : "10px 14px";
              a.pick.el.style.width = "100%";
              const choices = a.pick.el.querySelector("div"); // one above the other where a card is narrow
              Object.assign(choices.style, { flexFlow: small ? "column" : "row", width: small ? "100%" : "fit-content" });
              const edge = "2px solid var(--ink)";
              [...choices.children].forEach((b, i) => Object.assign(b.style, { padding: tiny ? "8px 0" : "8px 4px", fontSize: tiny ? "14px" : "15px", minWidth: "48px", borderTop: i && small ? edge : "0", borderLeft: i && !small ? edge : "0" }));
            }
            status.style.minHeight = wide < 430 ? "5.4em" : "2.7em"; // so nothing below it moves while the words change
            draw();
          }
          new ResizeObserver(fit).observe(picture);

          /* Where things are, in pixels inside the picture. */
          function spot(el) {
            const a = el.getBoundingClientRect();
            const b = picture.getBoundingClientRect();
            return { x: a.left - b.left + a.width / 2, top: a.top - b.top, end: a.bottom - b.top };
          }
          const uses = (a) => (a.use === "both" ? [OLD, NEW] : [a.use]);
          /** The corners of the line from an app to a column. A line to a column that isn't there stops short. */
          function route(a, col) {
            const from = spot(a.card);
            const place = cols.indexOf(col);
            const to = spot(heads[1 + (place >= 0 ? place : col === OLD ? 0 : 1)]);
            const beside = to.x + (apps.indexOf(a) - 1) * 17;
            const x = Math.abs(beside - from.x) < 9 ? from.x : beside; // straight down, without a kink
            const turn = from.end + (to.top - from.end) * a.turn;
            return { ok: place >= 0, at: [[from.x, from.end], [from.x, turn], [x, turn], [x, to.top - (place >= 0 ? 8 : 20)]] };
          }
          /** The same with an owner: from an app to the service, and from the service to its column. */
          function call(a) {
            const from = spot(a.card);
            return { ok: !service.down, at: [[from.x, from.end], [from.x, spot(bar).top - (service.down ? 18 : 8)]] };
          }
          function query() {
            const to = spot(heads[1 + Math.max(0, cols.indexOf(service.col))]);
            return { ok: true, at: [[to.x, spot(bar).end], [to.x, to.top - 8]] };
          }
          /** The lines of one app. Each has an edge in the background's color, so it shows which one passes over which. */
          function wire(ways, off) {
            const edges = [];
            const lines = [];
            for (const { ok, at } of ways) {
              const [x, y] = at[at.length - 1];
              const d = "M" + at.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L");
              const color = off ? "var(--soft)" : ok ? "var(--flow)" : "var(--fault)";
              edges.push(s("path", { d, fill: "none", stroke: "var(--panel)", "stroke-width": 14 }));
              lines.push(s("path", { d, fill: "none", stroke: color, "stroke-width": off ? 3 : 6, "stroke-linejoin": "round", "stroke-dasharray": off ? "3 7" : ok ? null : "9 6" }));
              lines.push(ok ? s("path", { d: `M${x - 9} ${y - 3}h18l-9 11z`, fill: color }) : s("path", { d: `M${x - 7} ${y - 1}l14 14m0 -14l-14 14`, fill: "none", stroke: color, "stroke-width": 4 }));
            }
            return [...edges, ...lines];
          }

          function draw() {
            for (const a of apps) {
              a.pick.el.hidden = service.on;
              a.asks.hidden = !service.on;
              a.lamp.className = "lamp" + ({ good: " on", blank: " warn", failed: " bad" }[a.state] || "");
              a.card.style.borderColor = a.state === "failed" ? "var(--fault)" : "var(--ink)";
              a.card.style.background = a.state === "failed" ? "var(--fault-ground)" : "var(--raised)";
              const [first, second] = a.said;
              a.out.replaceChildren(first, ...(second ? [h("br"), second] : []));
              a.out.style.fontWeight = a.state === "failed" || a.state === "blank" ? "700" : "";
            }
            bar.hidden = !service.on;
            bar.style.background = service.down ? "var(--fault-ground)" : "var(--raised)";
            bar.style.border = service.down ? "3px dashed var(--fault)" : "2px solid var(--ink)";
            bulb.className = "lamp" + (service.down ? "" : " on");
            fuse.textContent = service.down ? "Bring it back" : "Take it down";

            const pad = narrow() ? "5px 11px" : "7px 12px";
            const plate = (el, there) => Object.assign(el.style, { background: "var(--plate)", visibility: there ? "" : "hidden", padding: pad, whiteSpace: "nowrap" });
            heads.forEach((el, k) => {
              el.textContent = k ? cols[k - 1] || "" : "id";
              plate(el, !k || cols[k - 1]);
              if (k) Object.assign(el.style, { font: "600 15px/1.3 var(--mono)", color: "var(--plate-ink)" });
            });
            body.replaceChildren(
              ...rows.slice(0, ROWS).map((r) =>
                h(
                  "tr",
                  null,
                  [r.id, ...r.v].map((value, k) => {
                    const empty = k && !value;
                    const el = h("td", null, empty ? "empty" : String(value));
                    plate(el, !k || cols[k - 1]);
                    if (empty) Object.assign(el.style, r.hit === k ? { background: "var(--amber)", color: "#0f211a", fontWeight: "700" } : { color: "var(--plate-soft)" });
                    return el;
                  }),
                ),
              ),
            );
            const [first, second] = [cols.includes(OLD), cols.includes(NEW)];
            does.rename.disabled = !first || second || service.down;
            does.add.disabled = second;
            does.drop.disabled = !first;
            does.copy.disabled = !first || !second;
            for (const k of ["add", "drop", "copy"]) does[k].style.visibility = service.on ? "hidden" : ""; // they keep their place, so nothing below moves

            rig.out.set("failed", SD.num(failed), failed ? "bad" : "");
            rig.out.set("blank", SD.num(blank), blank ? "warn" : "");
            if (!picture.clientWidth) return;
            wires.replaceChildren(...(service.on ? [...apps.map((a) => wire([call(a)])), wire([query()], service.down)] : apps.map((a) => wire(uses(a).map((c) => route(a, c))))).flat());
          }

          /* ----- what it says. Every sentence stays up long enough to read it. ----- */
          const count = (n, one, many = one + "s") => `${SD.num(n)} ${n === 1 ? one : many}`;
          const list = (some) => (some[0].name === "Shop" ? "The " : "") + some.map((a) => a.name).join(", ").replace(/, (\w+)$/, " and $1");
          function say(text, seconds) {
            rig.say(text);
            hush = seconds;
            pending = null;
          }
          /** After every change the learner makes. */
          function changed(text) {
            steps++;
            told = new Set();
            for (const a of apps) a.run = 0;
            say(text, 1.3);
            draw();
          }
          /** Something new came out of the requests. Each piece of news is told once after a change. */
          function news(key, text) {
            if (told.has(key)) return;
            told.add(key);
            if (hush > 0) pending = text;
            else say(text, 2.5);
          }

          /* ----- the requests ----- */
          function send(a) {
            const ways = service.on ? [call(a)] : uses(a).map((c) => route(a, c));
            const r = { a, f: 0, leg: 0, ways, spots: ways.map(() => s("circle", { r: 6, fill: "#fff", stroke: "#0f211a", "stroke-width": 1.5 })) };
            flying.push(r);
            if (!SD.reduced()) dots.append(...r.spots);
            place(r);
          }
          function place(r) {
            r.ways.forEach(({ at }, k) => {
              const far = at.slice(1).map(([x, y], i) => Math.hypot(x - at[i][0], y - at[i][1]));
              let left = Math.min(1, r.f) * far.reduce((a, b) => a + b, 0);
              let i = 0;
              while (i < far.length - 1 && left > far[i]) left -= far[i++];
              const part = far[i] ? left / far[i] : 0;
              r.spots[k].setAttribute("cx", at[i][0] + (at[i + 1][0] - at[i][0]) * part);
              r.spots[k].setAttribute("cy", at[i][1] + (at[i + 1][1] - at[i][1]) * part);
            });
          }
          /** A request reaches the table, and gets whatever the table can give it at this moment. */
          function run(a) {
            const wants = service.on ? [service.col] : uses(a);
            const lacks = wants.find((c) => !cols.includes(c));
            if (lacks) return fails(a, lacks);
            if (a.verb === "writes") {
              const who = PEOPLE[met++ % PEOPLE.length];
              rows.unshift({ id: met, v: cols.map((c) => (wants.includes(c) ? who : "")) });
              return works(a, who);
            }
            const row = rows[Math.floor(luck() * ROWS)];
            const place = cols.indexOf(wants[0]);
            if (row.v[place]) return works(a, row.v[place]);
            a.state = "blank";
            a.said = [a.good("____")];
            a.run = 0;
            blank++;
            row.hit = place + 1;
            const why = row.old ? `Nobody ever filled in \`${NEW}\` for that customer.` : `The Shop saved that customer with only a \`${wants[0] === OLD ? NEW : OLD}\`.`;
            news("blank" + why, `**${a.name} left a name blank.** ${why} There's no error, so no alarm would ring.`);
          }
          function works(a, who) {
            a.state = "good";
            a.said = [a.good(who)];
            a.run++;
            if (apps.every((x) => x.run)) settled();
          }
          function fails(a, lacks) {
            a.state = "failed";
            a.said = [a.bad, !lacks ? "no answer" : picture.clientWidth > 760 ? `no such column: ${lacks}` : "no column"];
            a.run = 0;
            failed++;
            const out = apps.filter((x) => x.state === "failed");
            const key = "out" + list(out);
            if (!lacks) {
              if (out.length < 3) return news(key, `${list(out)} can't work without the service.`);
              reach("down");
              return news(key, "**All three apps stopped**, and the table is fine. Nobody but the service may touch it, so now they all need it to be up.");
            }
            const still = out.filter((x) => !x.touched);
            const many = still.length > 1;
            if (still.length) {
              reach("broke");
              return news(key, `**${list(still)} broke, and you didn't touch ${many ? "them" : "it"}.** ${many ? "They still use" : "It still uses"} \`${OLD}\`, and that column is gone.`);
            }
            news(key, `**${list([a])} broke.** It uses \`${lacks}\`, and there's no such column ${lacks === NEW ? "yet" : "anymore"}.`);
          }
          /** Every app has worked since the last change. Is the rename finished? */
          function settled() {
            if (!steps) return;
            if (service.on) {
              if (renamed) reach("owner");
              if (service.back) news("done", "The service is up again, and so are all three apps.");
              else if (renamed) news("done", "**Nobody noticed.** The apps ask for a customer and get a name back, as before. Only the service knows what the column is called.");
              return;
            }
            if (cols.includes(OLD)) return;
            const harm = [failed && `${count(failed, "request")} failed`, blank && `${count(blank, "name")} came out blank`, lost && `${count(lost, "name")} got lost`].filter(Boolean);
            if (harm.length) return news("done", `The rename is done. On the way, ${harm.join(", ").replace(/, (?=[^,]*$)/, " and ")}. Start again, and do it with none of that.`);
            if (renamed) return news("done", "That worked because everything stood still. Real apps don't all change in the same instant, so do it in steps.");
            reach("clean");
            news("done", `**Renamed, and nobody noticed.** It took ${steps} steps, with no failed request and no blank name.`);
          }

          /* ----- what the learner does ----- */
          function move(a, v) {
            if (v === a.use) return; // the same choice, pressed again
            a.use = v;
            a.touched = true;
            const lacks = uses(a).find((c) => !cols.includes(c));
            if (lacks) return changed(`${list([a])} ${a.verb} \`${lacks}\` now, and the table has no such column ${lacks === NEW ? "yet" : "anymore"}.`);
            const gaps = cols.includes(NEW) ? rows.filter((r) => !r.v[cols.indexOf(NEW)]).length : 0;
            const more = v === "both" && gaps ? ` ${count(gaps, "customer still has", "customers still have")} an empty \`${NEW}\`.` : "";
            if (a.verb === "reads") changed(`${a.name} reads \`${v}\` now.`);
            else changed(v === "both" ? `The Shop fills both columns for each new customer.${more}` : `The Shop fills only \`${v}\` for each new customer.`);
          }
          function add() {
            const alone = !cols.includes(OLD);
            cols = [cols[0], NEW];
            const early = apps.some((a) => uses(a).includes(NEW));
            changed(alone ? `The table has a \`${NEW}\` now, and it's empty in every row.` : `The table has a second column, and it's empty.${early ? "" : " Nobody uses it yet, so nobody noticed."}`);
          }
          function copy() {
            const gaps = rows.filter((r) => r.v[0] && !r.v[1]);
            for (const r of gaps) r.v[1] = r.v[0];
            changed(gaps.length ? `${count(gaps.length, "name")} copied. Every customer has a \`${NEW}\` now.` : `There was nothing to copy. Every customer has a \`${NEW}\` already.`);
          }
          function drop() {
            lost = rows.filter((r) => r.v[0] && !r.v[1]).length;
            cols = [null, cols[1]];
            for (const r of rows) r.v[0] = "";
            changed(`The column \`${OLD}\` is gone${lost ? `, and ${count(lost, "name")} went with it. There's no way back.` : ". This is the one step that you can't undo."}`);
          }
          function rename() {
            cols = [NEW, null];
            renamed = true;
            service.back = false;
            if (service.on) service.col = NEW;
            const late = apps.filter((a) => uses(a).includes(OLD)).length;
            changed(service.on ? "The service renamed the column, and changed its own query with it." : `The column is called \`${NEW}\` now.${late ? ` ${count(late, "app still asks", "apps still ask")} for \`${OLD}\`.` : ""}`);
          }
          function cut() {
            service.back = service.down;
            service.down = !service.down;
            changed(service.down ? "The customer service is down. The table isn't." : "The customer service is starting again.");
          }
          const owned = rig.add(
            SD.toggle({
              label: "Give the table an owner",
              on: false,
              onchange(on) {
                start(on);
                rig.say(on ? "The apps ask a customer service now, and nobody else touches the table. They don't choose a column anymore." : "The three apps use the table directly again.");
              },
            }),
          );

          function start(on) {
            luck = SD.random(4);
            Object.assign(service, { on, down: false, back: false, col: OLD });
            cols = [OLD, null];
            met = ROWS + 2;
            rows = PEOPLE.slice(0, met).map((who, i) => ({ id: i + 1, v: [who, ""], old: true })).reverse();
            steps = failed = blank = lost = hush = 0;
            renamed = false;
            pending = null;
            told = new Set();
            for (const r of flying || []) r.spots.forEach((c) => c.remove());
            flying = [];
            apps.forEach((a, i) => {
              Object.assign(a, { use: OLD, touched: false, state: "good", run: 0, wait: 0.3 + 0.4 * i, said: [a.good(a.verb === "writes" ? rows[0].v[0] : rows[i].v[0])] });
              a.pick.set(OLD, true);
            });
            draw();
          }
          function reset() {
            owned.set(false, true);
            start(false);
            rig.say("Everything works. The Shop saves new customers, and the other two read their names.");
          }
          function tick(dt) {
            if (hush > 0 && (hush -= dt) <= 0 && pending) say(pending, 2.5);
            for (const a of apps) {
              if ((a.wait -= dt) > 0) continue;
              a.wait += a.every;
              send(a);
            }
            let landed = false;
            for (const r of [...flying]) {
              r.f += dt / TRIP;
              if (r.f < 1) {
                place(r);
                continue;
              }
              if (service.on && !service.down && !r.leg) {
                Object.assign(r, { f: 0, leg: 1, ways: [query()] });
                continue;
              }
              flying.splice(flying.indexOf(r), 1);
              r.spots.forEach((c) => c.remove());
              if (service.down) fails(r.a);
              else run(r.a);
              landed = true;
            }
            if (landed) draw();
          }
          reset();
          return { tick, reset };
        },
      ),
  },

  why: {
    lead: "When several apps use one table, nobody can change it alone. So give each table one owner, and let the other apps ask the owner.",
    body: [
      "Rename one column in a shared table, and apps break that you haven't touched. Each of them has the column's name in its own code. The database doesn't know who that is, so it can't warn you.",
      "An **owner** is the one app that writes to a table and changes its shape. The others ask it. What it promises to answer is its **contract**, and behind that promise it can rename what it likes. In the simulation, the owner does it in one step, and nobody notices.",
      "When apps already share a table, change it in steps. Add the new column, write both, copy the old rows, and move each reader. Then stop writing the old column, and drop it last. That's called **expand and contract**, and here \"contract\" means shrink. Everything works after each step, so each app can move on its own day.",
      "The quiet mistake is the worse one. A missing column gives an error, and somebody sees it. A blank name doesn't. So before you move a reader, count the rows where the new column is empty.",
      "There's a price. The apps used to need only the database. Now they need the owner too. An app that can't live with that keeps its own copy, and the owner sends it every change.",
    ],
    draw: {
      caption: "One owner, and the others ask it. Cross out any line that goes around the owner.",
      board: {
        cols: 3,
        rows: 3,
        small: { cols: 2, rows: 3 },
        nodes: {
          shop: { name: "Shop", at: [0, 0], small: [0, 0] },
          emails: { name: "Emails", at: [0, 1], small: [0, 1] },
          invoices: { name: "Invoices", at: [0, 2], small: [0, 2] },
          service: { name: "Customer service", sub: "the owner", at: [1, 1], small: [1, 1], state: "ok" },
          table: { name: "Customers", sub: "one table", at: [2, 1], small: [1, 2] },
        },
        links: [
          { id: "shop", from: "shop", to: "service", way: "jog", shift: [0, -22], label: "asks" },
          { id: "emails", from: "emails", to: "service" },
          { id: "invoices", from: "invoices", to: "service", way: "jog", shift: [-14, 22] },
          { id: "own", from: "service", to: "table", label: "reads, writes", smallLabel: "" },
          { id: "around", from: "invoices", to: "table", way: "across", shift: [14, 0], kind: "bad", label: "never" },
        ],
      },
    },
    words: [
      ["Data owner", "The one app that writes to a table and changes its shape."],
      ["Contract", "What the owner promises to answer, and in which shape. It can change everything behind that."],
      ["Expand and contract", "Changing something shared in three parts: add the new, move everyone, remove the old."],
      ["Migration", "A script that changes a table, such as adding a column."],
      ["Join", "One query over two tables at once. It needs both of them in one database."],
    ],
    gave: "Every question to the owner is one more trip, and while it's down, so is everyone who needs it. You also lose the join. A list of customers with unpaid invoices now takes two questions, and some code to put the answers together. For two small apps that you run by yourself, one shared table and careful steps can be the better deal.",
    line: "Each table has one owner. Other apps ask it, or keep a copy that it feeds. If two apps already share a table, I change it in steps. I add the new column, write both, copy the old rows, and move each reader. Then I stop writing the old one, and drop it last. What I give up is the join, and everyone needs the owner to be up.",
    sources: [
      ["Microsoft on sharing a data store", "https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations"],
      ["One database for each service", "https://microservices.io/patterns/data/database-per-service.html"],
      ["Martin Fowler on expand and contract", "https://martinfowler.com/bliki/ParallelChange.html"],
      ["Cloudflare's service bindings", "https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/"],
    ],
  },

  code: {
    intro: "Here are three things from the simulation, in your own code: reading someone else's table, a rename in one go, and asking the owner.",
    items: [
      {
        ref: "n8builds-admin:lib/waitlist.ts:74-92",
        q: "Another of your apps owns these tables. It renames `confirmed_at` to `confirmed_on`, changes its own code and deploys. Which line here breaks?",
        right: [80],
        hint: "The database only knows names. Which line asks for that column by its name?",
        why: [
          "Line 80 asks for `confirmed_at`, and that column is gone. The query fails the next time it runs, though nobody changed a line here.",
          "What's good is that this app can only read these tables, because its own code refuses anything but a `SELECT`. What's missing is a warning: its tests run on a copy of the tables, and that copy is kept up to date by hand.",
        ],
        verdict: "partly",
        gave: "The other app can't change these tables alone anymore. In return, this page works even while that app is down, because it only needs the database.",
      },
      {
        ref: "open-ping:scripts/check-migrations.mjs:21-34",
        q: "open-ping runs this check over every new migration, which is a script that changes its tables. Which line would refuse a rename in one go?",
        right: [28],
        hint: "The check looks for words. Which word would a script like that have in it?",
        why: [
          "Line 28 refuses any script that renames something, and line 27 does the same for dropping. The comment at the top of the file says why: an older version of open-ping may still be running on the newer tables.",
          "So a new version may add a column, and both versions keep working. It's the first half of expand and contract, checked by a test.",
        ],
        verdict: "well",
        gave: "Nothing is ever removed. A column that nobody uses anymore stays in the table for good.",
      },
      {
        ref: "n8builds-admin:lib/app-stats.ts:83-95",
        q: "Here the dashboard doesn't read an app's tables. It asks the app for its numbers. One day the app sends an answer in another shape. Which line notices?",
        right: [90],
        hint: "The answer arrives on line 87. What has to happen before anyone uses it?",
        why: [
          "Line 90 checks the answer against the agreed shape, which carries a version number. If it doesn't fit, this app's tile says so, and the rest of the page is fine.",
          "That's a contract. The app can rename every column it has, as long as this answer stays the same.",
        ],
        verdict: "well",
        gave: "The dashboard gets only the numbers that the app chose to send. For any other number, that app has to change first.",
      },
    ],
    missing: "No migration in your projects renames or drops a column, so there's no whole rename in steps to point at. portfolio-rank has the last step: a cleanup script that drops six old tables, to be run only after the release that stopped using them is live. The steps before it are the ones in the simulation.",
  },

  load: {
    q: "The dashboard shows numbers from about 4 of your other apps. Say it becomes a company's dashboard, with 100 times as many apps behind it. Which part gives out first?",
    hint: "The dashboard knows what each app's table or answer looks like. What has to happen each time an app changes one?",
    right: "you",
    why: [
      "**Your week** gives out first, at about 16 apps. No machine is in trouble yet. But whenever an app changes a table or an answer that the dashboard reads, someone has to check that it still fits. Today only one of the four has a contract that the code checks.",
      "Bigger machines don't help with that. A contract does, because each app can test its own promise without asking you.",
    ],
    next: [
      "Give every app a contract with a version number, as one of them has today, and stop reading tables. Then an app can change a table without telling you.",
      "Turn it around. Each app sends its numbers once an hour, and the dashboard keeps them in a table of its own. A visit then needs one query, however many apps there are, and no app has to be up.",
      "Show when each app last sent something. An app that has stopped sending looks fine, as you saw in the first question.",
    ],
    model: {
      name: "n8builds-admin",
      calm: "It all fits today, with room to spare.",
      base: { label: "Say this many apps stand behind the dashboard:", unit: "apps", grows: "the apps", value: 4, min: 2, max: 8, step: 1 },
      notes: "Assumes that every other week, each app changes a table or an answer that the dashboard reads. Checking one change takes an hour, and you have 8 hours a week for that. One visit is one request that calls each app once, and the dashboard counts as a call too. An app hangs on 1 visit in 1,000, and 1 slow visit in 10 is too many.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 4 },
        nodes: {
          browser: { name: "Browser", at: [0, 0], small: [0, 0], outside: true },
          dash: { name: "Dashboard", sub: "asks every app", at: [1, 0], small: [0, 1], state: "ok" },
          asks: { name: "Calls per visit", at: [2, 0], small: [1, 1], fill: 0 },
          wait: { name: "Slowest app", at: [3, 0], small: [1, 2], fill: 0 },
          db: { name: "Databases", at: [3, 1], small: [1, 3], fill: 0 },
          you: { name: "Your week", at: [2, 1], small: [0, 3], fill: 0 },
        },
        links: [
          { id: "open", from: "browser", to: "dash" },
          { id: "ask", from: "dash", to: "asks" },
          { id: "app", from: "asks", to: "wait" },
          { id: "read", from: "wait", to: "db" },
          { id: "check", from: "you", to: "db", kind: "thin" },
        ],
      },
      flow: [
        { link: "open", next: [1] },
        { link: "ask", next: [2] },
        { link: "app", next: [3] },
        { link: "read", next: [] },
      ],
      parts: {
        you: {
          name: "Your week",
          what: "checks their changes",
          use: (apps) => (apps * 0.5) / 8,
          sub: (apps) => `${SD.num(apps * 0.5, 1)} of 8 hours`,
          broke: "Every app keeps changing, and each change could break what the dashboard reads. Checking them takes more hours than you have.",
          fix: "Give every app a contract",
        },
        asks: {
          name: "The calls per visit",
          what: "32 Workers allowed",
          use: (apps) => (apps + 1) / 32,
          sub: (apps) => `${SD.num(apps + 1)} of 32`,
          no: "One request may call 32 Workers at most, so this does give out, past 31 apps. But something else runs out at half that.",
          broke: "One request may call 32 Workers at most. The calls after that fail, so those apps have no numbers.",
          fix: "Load the page in parts",
        },
        wait: {
          name: "The slowest app",
          what: "gets 5 seconds",
          use: (apps) => (1 - 0.999 ** apps) / 0.1,
          sub: (apps, u) => `${SD.num(u * 10, 1)}% of visits wait`,
          no: "With more apps, the chance grows that one of them hangs and the page waits its 5 seconds. That gets bad at about 100 apps. What goes wrong before that?",
          broke: "With this many apps, at least 1 visit in 10 finds one that hangs, and waits the full 5 seconds for it.",
          fix: "Let the apps send their numbers in",
        },
        db: {
          name: "The databases",
          what: "one for each app",
          use: () => 0.05,
          sub: () => "as busy as before",
          no: "Each app brings its own database, so none of them gets busier. That's one more good thing about having owners.",
          broke: "The databases can't keep up with the questions.",
          fix: "Keep a copy",
        },
      },
    },
  },

  recall: [
    {
      q: "Two live apps read the same table. You rename a column, then update and ship your own app. What happens to the other one?",
      choices: [
        { text: "It works until its own next release", hint: "Its code didn't change. Does the question it sends still have an answer?" },
        { text: "It fails at its next query", right: true },
        { text: "The database refuses the rename while an app uses it", hint: "How would a database know which apps have that name in their code?" },
        { text: "It picks up the new name by itself", hint: "The old name is written in that app's code. Who changes it there?" },
      ],
      why: "Every app that reads a column has its name in its own code. The database doesn't know who they are, so it can't warn you. That's why one team can't change a shared table alone.",
    },
    {
      q: "You have to rename a column that two live apps use, and no request may fail. What's the first step?",
      choices: [
        { text: "Rename it at night, then ship both apps", hint: "How long is it between the rename and the second app's release? What fails in that time?" },
        { text: "Ship both apps with the new name", hint: "What do they find when they ask for a column that isn't there yet?" },
        { text: "Add a second column with the new name", right: true },
        { text: "Copy the table, and rename the column in the copy", hint: "New rows keep coming. With two tables, which one would they go to?" },
      ],
      why: "Add the new column, write both, copy the old rows, and move each reader. Then stop writing the old column, and drop it last. Until that drop, old code and new code both work.",
    },
    {
      q: "You added a new column and copied every old value into it. An hour later, some rows have it empty. What went wrong?",
      choices: [
        { text: "The app that saves new rows still fills only the old one", right: true },
        { text: "The app that reads those rows still uses the old column", hint: "Can reading a row leave something empty?" },
        { text: "The copy stopped halfway, and nobody noticed", hint: "Every old value was copied. So which rows can be empty?" },
      ],
      why: "Make the writer fill both columns first, and copy after that. Otherwise every row that comes after the copy has a gap. Nothing fails, so count the empty ones before you move a reader.",
    },
    {
      q: "The customers belong to one service, and every other app asks it. The service goes down, and its database is fine. Who's affected?",
      choices: [
        { text: "Nobody, because no data was lost", hint: "The data is there. Who's allowed to read it?" },
        { text: "Only the apps that save customers", hint: "How do the others get a customer now?" },
        { text: "Every app that needs a customer", right: true },
      ],
      why: "With an owner, everyone depends on its being up. An app that can live with older data keeps its own copy, and carries on with that.",
    },
    {
      q: "Customers belong to one service and invoices to another. You need a list of customers who haven't paid. How do you get it?",
      choices: [
        { text: "Join the two tables in one query, as before", hint: "One query needs both tables in one database. Who's allowed to touch them now?" },
        { text: "Ask both services, and put the list together in code", right: true },
        { text: "Let the invoice service read the customers table directly", hint: "On the day the customers table changes, who breaks?" },
        { text: "Merge the two services, so that one query can do it", hint: "Merging two services is a lot of work for one list. What can the two of them already answer?" },
      ],
      why: "One owner for each table means no join across owners. For a short list, two questions and a little code will do. If you need it all day, keep a copy of the fields you use, and have the owners send you each change.",
    },
  ],

  exercise: {
    kind: "sketch",
    q: "The Shop owns the customers. The Newsletter needs their addresses, and has to go out even when the Shop is down. The Help desk needs the address a customer changed a second ago. Draw it. Point each arrow away from the one that asks or sends.",
    parts: ["Shop", "Customers table", "Queue", "Newsletter", "Newsletter's copy", "Help desk"],
    need: [
      ["Shop", "Customers table", "The Shop owns the table, so nobody else touches it."],
      ["Shop", "Queue", "Every change goes out as a message. The Shop doesn't wait for whoever needs it."],
      ["Queue", "Newsletter", "The messages wait here if the Newsletter is down."],
      ["Newsletter", "Newsletter's copy", "It sends from its own copy, so it works while the Shop is down."],
      ["Help desk", "Shop", "It needs the newest address, and only the owner has that."],
    ],
    avoid: [
      ["Newsletter", "Customers table", "That's the shared table again, so the Shop can't change it alone. The Newsletter has something of its own to read."],
      ["Help desk", "Customers table", "That's the shared table again, so the Shop can't change it alone. The owner can answer this question."],
    ],
    hint: "Two apps need the same data for different reasons. Which one can live with an address that's a minute old, and which one can't?",
    point: "Ask the owner when you need the newest value. Keep a copy when you have to work without the owner. Either way, only the Shop touches the table, so it can change the table on its own day.",
  },

  say: {
    question: "Two services need the same data. Do they share a database?",
    push: "Asking the other service adds 50 ms to every page.",
    points: [
      "One service owns the table, and the other one doesn't touch it.",
      "What goes wrong when they share: one team changes a column, and the other team's app breaks.",
      "The other service asks through a contract, so the owner can still change its own table.",
      "What you do about the 50 ms: ask once for everything the page needs, or keep a copy.",
      "How old that copy may be, as a number.",
      "What you give up: no join across the two, and you need the owner to be up or live with older data.",
      "How you'd notice trouble, such as an alert when the copy falls behind.",
    ],
    model: [
      "No. One service owns the table, and the other one asks it. If both used the table, neither could change it alone. One team renames a column, and the other team's app fails at its next query, though nobody there changed anything.",
      "They can still sit on the same database server. What matters is that each table has one app that writes to it and changes its shape. The other service gets a contract: these questions, answered in this shape.",
      "For the 50 ms, I'd first count the questions. One that brings back everything costs a page 50 ms. Twenty in a row cost a full second. If even one is too much, the second service keeps a copy of the few fields it needs, and the owner sends it each change. We'd agree that the copy may be a minute old.",
      "What I give up is the join, and a copy that's sometimes a little wrong. So I'd measure how far the copy is behind, and get an alert at 5 minutes.",
    ],
  },
};
