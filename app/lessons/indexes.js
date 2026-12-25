SD.lessons.indexes = {
  title: "Indexes",
  ask: "How does a database find one row in a million?",
  from: "From mailroom and portfolio-rank.",
  minutes: 40,

  guess: {
    scene: "An emails table has 3 million rows, from eight apps. There's one index on it, which is a list of the rows sorted by app and then by time. A page shows the newest 50 emails, whichever app they came from.",
    q: "How many rows does the database read to show those 50?",
    hint: "Picture that list on paper. Where on it are the 50 newest emails?",
    choices: [
      { text: "50", hint: "That's how many it shows. To read only those, it has to know where they are. Is there one place on that list to look?" },
      { text: "400, which is the newest 50 from each app", hint: "That's how you'd do it by hand. But the question doesn't mention apps, and the database doesn't come up with that plan for you." },
      { text: "About half of them, because it stops once it has the newest 50", hint: "How would it know that the next row isn't newer?" },
      { text: "All 3 million", right: true },
    ],
    why: "The index is sorted by app first, so the newest emails sit at the end of eight different stretches, and nothing says which. So the database reads the whole table to find those 50. On a test machine, with all of it in memory, SQLite took more than half a second. With an index on time, it took less than a thousandth of a second.",
  },

  sim: {
    intro: "Here is a table of emails from five apps, and three indexes you could keep on it. Ask for 20 emails, and watch how many rows get read to find them.",
    goals: [
      ["scan", "Read more than a million rows to show 20."],
      ["jump", "Show the same 20 by reading fewer than 50."],
      ["deep", "Read 100,000 rows with the right index there. Then show the same page with fewer than 50."],
      ["spare", "Add an email with all three indexes on. Then make adding one cheaper, without slowing any question down."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "An emails table, three indexes on it, and the rows each question reads",
          readouts: [
            ["read", "Rows read to show 20"],
            ["time", "Time, at 1 million rows a second"],
            ["writes", "Places to write each new email"],
          ],
        },
        (rig) => {
          const { h, s, num } = SD;
          const SPEED = 1e6; // rows the database reads in a second
          const SIZES = [1e3, 1e4, 1e5, 1e6, 2e6, 5e6, 1e7];
          const SKIP = 99980; // rows before page 5,000, at 20 a page
          const BARS = 100;

          /* ----- the table -----
             Which app sent an email, and where it sits in each sorted order, are worked
             out from its number. So ten million rows need no memory. */
          const GYM = 2; //        of Bank, Clinic, Gym, News and Shop
          const COLORS = ["#8cc3f5", "#c8b0ff", "#ffe48a", "#7fd8c0", "#f0a9c4"];
          const SENT = [2, 4, 3, 1, 0, 4, 2, 3, 0, 4, 1, 3, 2, 0, 4, 3, 1, 2, 4, 0];
          const slots = COLORS.map((_, a) => SENT.flatMap((x, i) => (x === a ? [i] : [])));
          const app = (i) => SENT[i % 20];
          const before = (a, i) => Math.floor(i / 20) * slots[a].length + slots[a].filter((x) => x < i % 20).length;

          /** The numbers 0 to size - 1 in an order with no pattern in it. */
          function mixed(size, key) {
            const bits = Math.max(1, Math.ceil(Math.log2(Math.max(2, size)) / 2));
            const mask = 2 ** bits - 1;
            const stir = (x, k) => (Math.imul(x + key + k * 977, 0x5bd1e995) >>> 13) & mask;
            const on = (x) => {
              let [l, r] = [x >>> bits, x & mask];
              for (let k = 0; k < 4; k++) [l, r] = [r, l ^ stir(r, k)];
              return l * 2 ** bits + r;
            };
            const back = (x) => {
              let [l, r] = [x >>> bits, x & mask];
              for (let k = 3; k >= 0; k--) [l, r] = [r ^ stir(l, k), l];
              return l * 2 ** bits + r;
            };
            const within = (step) => (x) => {
              do x = step(x);
              while (x >= size);
              return x;
            };
            return { at: within(on), find: within(back) };
          }

          /** Four orders of the same rows. at(place) gives a row, find(row) gives its place. Rows are numbered from oldest to newest. */
          function orders(n) {
            const count = slots.map((_, a) => before(a, n));
            const start = count.map((_, a) => count.slice(0, a).reduce((x, y) => x + y, 0));
            const ids = mixed(n, 11);
            const inside = count.map((c, a) => mixed(c, 100 + a));
            const block = (p) => start.findLastIndex((x) => p >= x);
            const nth = (a, k) => Math.floor(k / slots[a].length) * 20 + slots[a][k % slots[a].length];
            return {
              table: ids,
              pair: { at: (p) => nth(block(p), p - start[block(p)]), find: (i) => start[app(i)] + before(app(i), i) },
              time: { at: (p) => p, find: (i) => i },
              app: { at: (p) => nth(block(p), inside[block(p)].at(p - start[block(p)])), find: (i) => start[app(i)] + inside[app(i)].find(before(app(i), i)) },
              end: (a) => start[a] + count[a],
            };
          }

          /* ----- how a question is answered ----- */
          const ASK = [
            ["gym", "The gym's newest 20", "WHERE app = 'gym' ORDER BY time DESC LIMIT 20"],
            ["all", "Everyone's newest 20", "ORDER BY time DESC LIMIT 20"],
            ["deep", "Everyone's page 5,000", "ORDER BY time DESC LIMIT 20 OFFSET 99980"],
            ["after", "Carry on from page 4,999", "WHERE time < :last_seen ORDER BY time DESC LIMIT 20"],
          ];
          /** The 20 rows a question wants. */
          function wanted(q, n) {
            const out = [];
            if (q === "gym") for (let i = n - 1; out.length < 20; i--) app(i) === GYM && out.push(i);
            else if (q === "all") for (let i = n - 1; out.length < 20; i--) out.push(i);
            else if (n > SKIP) for (let i = n - 1 - SKIP; out.length < 20; i--) out.push(i);
            return out;
          }
          /** Halves a sorted list until it finds the first place that passes. Keeps every place it looked. */
          function halve(n, passes) {
            const looks = [];
            let [low, high] = [0, n];
            while (low < high) {
              const middle = Math.floor((low + high) / 2);
              looks.push(middle);
              if (passes(middle)) high = middle;
              else low = middle + 1;
            }
            return { at: low, looks };
          }
          /** Every way to answer q with these indexes. The database takes the one that reads least. */
          function best(q, n, o, on) {
            const ways = [{ by: "table", kind: "scan", looks: [], from: 0, to: n }];
            if (q === "gym" && on.pair) {
              const { at, looks } = halve(n, (p) => app(o.pair.at(p)) > GYM);
              ways.push({ by: "pair", kind: "range", looks, from: at - 20, to: at });
            }
            if (q === "gym" && on.app) {
              const { at, looks } = halve(n, (p) => app(o.app.at(p)) >= GYM);
              ways.push({ by: "app", kind: "block", looks, from: at, to: o.end(GYM) });
            }
            if (q === "gym" && on.time) {
              let from = n;
              for (let got = 0; got < 20; ) app(o.time.at(--from)) === GYM && got++;
              ways.push({ by: "time", kind: "walk", looks: [], from, to: n });
            }
            if (q === "all" && on.time) ways.push({ by: "time", kind: "last", looks: [], from: n - 20, to: n });
            if (q === "deep" && on.time) ways.push({ by: "time", kind: "offset", looks: [], from: Math.max(0, n - SKIP - 20), to: n });
            if (q === "after" && on.time) {
              const { at, looks } = halve(n, (p) => o.time.at(p) >= n - SKIP);
              ways.push({ by: "time", kind: "after", looks, from: at - 20, to: at });
            }
            for (const w of ways) w.read = w.looks.length + w.to - w.from;
            return ways.reduce((a, b) => (b.read <= a.read ? b : a)); // at 100,000 rows, page 5,000 costs the same both ways
          }

          /* ----- the picture: one strip for the table and one for each index ----- */
          const abs = (style) => ({ position: "absolute", ...style });
          const pct = (x) => `${(x * 100).toFixed(3)}%`;
          const mine = Math.random().toString(36).slice(2, 8);
          const chance = SD.random(7);
          const inBar = Array.from({ length: BARS }, chance);
          function strip(id, label, on) {
            const change = on === undefined ? null : SD.toggle({ label, on, onchange: () => changed(id) });
            const dull = s("g", { opacity: 0.4 });
            const bright = s("g", { "clip-path": `url(#lit-${mine}-${id})` });
            const lit = s("rect", { x: 0, y: 0, width: 0, height: 40 });
            const svg = s("svg", { viewBox: `0 0 ${BARS} 40`, preserveAspectRatio: "none", "aria-hidden": "true", style: abs({ left: 0, top: "15px", width: "100%", height: "42px" }) }, s("clipPath", { id: `lit-${mine}-${id}` }, lit), dull, bright);
            const marks = h("div");
            /* Rings: white discs, then a hole in each. Rings that touch join into one shape. */
            const twenty = (size, color) => Array.from({ length: 20 }, () => h("div", { style: abs({ top: `${7 - size / 2}px`, width: `${size}px`, height: `${size}px`, marginLeft: `${-size / 2}px`, borderRadius: "50%", background: color }) }));
            const discs = twenty(11, "var(--plate-ink)");
            const holes = twenty(6, "var(--plate)");
            const head = h("div", { style: abs({ top: "13px", width: "3px", marginLeft: "-1.5px", height: "46px", background: "var(--plate-ink)" }) });
            const flag = h("div", { style: abs({ top: "-3px", padding: "0 7px", borderRadius: "4px", background: "var(--amber)", color: "#0f211a", font: "700 14.5px/20px var(--display)", whiteSpace: "nowrap" }) }, "new");
            const stem = h("div", { style: abs({ top: "14px", width: "3px", marginLeft: "-1.5px", height: "44px", background: "var(--amber)" }) });
            const places = h("span");
            const used = h("b", { style: { color: "var(--plate-ink)" } });
            const full = h(
              "div",
              null,
              h("div", { style: { position: "relative", height: "61px" } }, svg, marks, discs, holes, head, stem, flag),
              h("div", { style: { display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 12px", font: "500 14.5px/1.3 var(--body)", color: "var(--plate-soft)" } }, places, used),
            );
            const none = h("div", { style: { height: "29px", display: "grid", placeItems: "center", font: "500 15px/1.3 var(--body)" } }, "Not kept");
            const box = h("div", { style: { flex: "999 1 290px", borderRadius: "6px", padding: "6px 12px 7px", border: "2px solid transparent" } }, full, none);
            const name = change ? change.el : h("div", { style: { font: "600 16px/1.25 var(--display)" } }, label, h("small", { style: { display: "block", font: "500 14.5px/1.3 var(--body)" } }, "in order of id, and the ids are random"));
            return {
              el: h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 16px", marginTop: "8px" } }, h("div", { style: { flex: "1 1 214px" } }, name), box),
              get on() {
                return !change || change.on;
              },
              set: (v) => change?.set(v, true),
              /** Draws one bar for each hundredth of the rows. It shows one row from that part: its app, and how new it is. */
              draw(order, n) {
                const paths = COLORS.map(() => "");
                for (let b = 0; b < BARS; b++) {
                  const i = order.at(Math.floor(((b + inBar[b]) * n) / BARS));
                  paths[app(i)] += `M${b + 0.1} 40V${(37 - (36 * i) / n).toFixed(1)}h0.8V40z`;
                }
                for (const g of [dull, bright]) g.replaceChildren(...paths.map((d, a) => s("path", { d, fill: COLORS[a] })));
              },
              /** Puts a ring over each row the question wants. */
              want(at, n) {
                this.at = at;
                this.n = n;
                for (const set of [discs, holes])
                  set.forEach((d, k) => {
                    d.hidden = at[k] === undefined;
                    if (!d.hidden) d.style.left = pct((at[k] + 0.5) / n);
                  });
                const sorted = [...at].sort((a, b) => a - b);
                const runs = sorted.filter((p, k) => p !== sorted[k - 1] + 1).length;
                const near = sorted.at(-1) - sorted[0] < n / 100;
                this.runs = runs;
                this.where = !runs ? "no such page" : runs === 1 ? "the 20 are side by side" : near ? "the 20 are close together" : `the 20 are in ${runs} places`;
                places.textContent = this.where;
                this.tell("");
              },
              /** Lights the rows from one place to another, and fills the rings of the ones it found. */
              light(from, to, edge) {
                const n = this.n || 1;
                lit.setAttribute("x", (from / n) * BARS);
                lit.setAttribute("width", to > from ? Math.max(0.5, ((to - from) / n) * BARS) : 0);
                head.hidden = edge === undefined;
                if (edge !== undefined) head.style.left = pct(edge / n);
                holes.forEach((d, k) => (d.hidden = !this.at || !(this.at[k] < from || this.at[k] >= to)));
              },
              look: (p, n) => marks.append(h("div", { style: abs({ left: pct(p / n), top: "13px", width: "2px", marginLeft: "-1px", height: "46px", background: "var(--plate-ink)", opacity: 0.65 }) })),
              write(place) {
                flag.hidden = stem.hidden = place === undefined;
                if (place === undefined) return;
                stem.style.left = flag.style.left = pct(place);
                flag.style.transform = place > 0.9 ? "translateX(-90%)" : place < 0.1 ? "translateX(-10%)" : "translateX(-50%)";
              },
              tell(text) {
                used.textContent = text;
                box.setAttribute("role", "img");
                box.setAttribute("aria-label", `${label}: ${this.on ? `${this.where}. ${text}` : "not kept"}`);
              },
              clear() {
                marks.replaceChildren();
                this.light(0, 0);
                this.write();
                this.tell("");
                full.hidden = !this.on;
                none.hidden = this.on;
                box.style.background = this.on ? "var(--plate)" : "transparent";
                box.style.color = this.on ? "var(--plate-ink)" : "var(--soft)";
                box.style.borderColor = this.on ? "transparent" : "color-mix(in srgb, var(--soft) 50%, transparent)";
                box.style.borderStyle = this.on ? "solid" : "dashed";
              },
            };
          }
          const strips = {
            table: strip("table", "The emails table"),
            pair: strip("pair", "Index on app, then time", true),
            time: strip("time", "Index on time", false),
            app: strip("app", "Index on app alone", false),
          };
          const INDEXES = ["pair", "time", "app"];
          const kept = () => Object.fromEntries(INDEXES.map((k) => [k, strips[k].on]));
          const places = () => 1 + INDEXES.filter((k) => strips[k].on).length;

          /* ----- the question goes above the picture, and Ask right under it ----- */
          const which = SD.segment({ label: "What to ask", value: "gym", options: ASK.map(([q, words]) => [q, words]), onchange: () => changed("question") });
          const sql = h("code", { style: { flex: "1 1 240px", fontSize: "15px", lineHeight: 1.35 } });
          const key = h("p.small", { style: { margin: "12px 0 0", maxWidth: "none" } });
          const bar = h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 16px", marginTop: "12px" } }, h("button.go", { type: "button", onclick: () => ask() }, "Ask"), sql);
          for (const el of [which.el, key, ...Object.values(strips).map((x) => x.el), bar]) rig.el.insertBefore(el, rig.out.el);
          const size = rig.add(SD.slider({ label: "Rows in the table:", min: 0, max: SIZES.length - 1, value: 0, show: (v) => num(SIZES[v]), onchange: () => changed("size") }));
          rig.button("Add an email", () => write());

          /* ----- what happens ----- */
          let n; //       rows in the table
          let order; //   the four orders of them
          let run; //     the question being answered now
          let slow; //    the rows that took more than a million reads to show
          let skipped; // page 5,000 was read the slow way
          let dearest; // one email was written with every index on

          const took = (rows) => (rows >= SPEED ? `${num(rows / SPEED, 1)} s` : rows >= SPEED / 1000 ? `${num((rows / SPEED) * 1000)} ms` : "under 1 ms");
          function count(rows) {
            rig.out.set("read", num(rows), rows >= 1e5 ? "bad" : "");
            rig.out.set("time", rows ? took(rows) : "0 ms", rows >= SPEED ? "bad" : "");
          }
          function show() {
            n = SIZES[size.value];
            order = orders(n);
            run = null;
            const rows = wanted(which.value, n);
            for (const [k, x] of Object.entries(strips)) {
              x.draw(order[k], n);
              x.want(rows.map(order[k].find), n);
              x.clear();
            }
            sql.textContent = `SELECT * FROM emails ${ASK.find(([q]) => q === which.value)[2]}`;
            key.textContent = `Each bar stands for ${num(n / BARS)} rows and shows one of them. Taller is newer. The color is the app, and the gym is yellow.${rows.length ? " The rings are on the 20 rows you want." : ""}`;
            count(0);
            rig.out.set("writes", String(places()));
          }
          const short = () => `${num(n)} rows only fill ${num(n / 20)} pages. **Make the table bigger.**`;
          function changed(what) {
            rig.stop();
            show();
            if (what === "question" || what === "size") {
              if (!strips.table.runs) rig.say(`There is no page 5,000. ${short()}`);
              else if (what === "size") rig.say(`${num(n)} rows now. Ask again.`);
              else if (which.value === "after") rig.say("These are the same 20 rows as page 5,000. But this question says where the last page ended. **Does that help?**");
              else rig.say("The rings show the 20 rows this question wants. You can see them, and the database can't. **Is there an index where they sit side by side?**");
            } else if (strips[what].on) rig.say("That's one more sorted list to keep, and every new email has to be written into it. Ask again and see if it helps.");
            else rig.say("Gone, and each new email is one write cheaper. Ask again and see if you miss it.");
          }

          function ask() {
            rig.stop();
            show();
            if (which.value === "after" && !strips.table.runs) return rig.say(`There is no page 4,999 to carry on from. ${short()}`);
            run = { ...best(which.value, n, order, kept()), looked: 0, done: 0, clock: 0 };
            if (run.kind === "scan" && run.read >= SPEED) rig.say("Nothing says where those 20 rows are. So it starts at the first row and reads.");
            if (SD.reduced()) while (run) step(0.05);
          }
          /** Reading happens at the real speed, slowed down when it would be too quick to see. */
          function step(dt) {
            const x = strips[run.by];
            run.clock += dt;
            while (run.looked < run.looks.length && run.clock >= 0.04) {
              run.clock -= 0.04;
              x.look(run.looks[run.looked++], n);
              count(run.looked);
            }
            if (run.looked < run.looks.length) return;
            const all = run.to - run.from;
            run.done = Math.min(all, run.done + dt * Math.min(SPEED, all / 0.6));
            const done = Math.round(run.done);
            count(run.looked + done);
            if (run.kind === "scan" || run.kind === "block") x.light(run.from, run.from + done, run.from + done);
            else x.light(run.to - done, run.to, run.to - done);
            if (run.done < all) return;
            x.light(run.from, run.to);
            const way = run;
            run = null;
            finish(way);
          }
          function finish(way) {
            const { kind, read, looks } = way;
            const q = which.value;
            const x = strips[way.by];
            const rows = way.to - way.from;
            x.tell(looks.length ? `${looks.length} looks, then ${num(rows)} rows` : `read ${num(rows)} rows`);
            if (!x.runs) return rig.say(`It read all ${num(n)} rows, and there is no page 5,000. ${short()}`);

            if (kind === "scan" && n < SPEED) rig.say(`**It read all ${num(n)} rows to show 20.** That took ${{ 1000: "a thousandth", 10000: "a hundredth", 100000: "a tenth" }[n]} of a second, so nobody would notice. Now make the table bigger.`);
            else if (kind === "scan") {
              const why = q === "gym" ? "Nothing keeps the gym's rows together, so it looks at everyone's." : strips.pair.on ? `The index you have is sorted by app first, so those 20 are in ${strips.pair.runs} different places in it.` : "No index keeps those 20 side by side, so there's nowhere to jump to.";
              rig.say(`**It read all ${num(n)} rows to show 20.** ${why} It can't stop early either, because the next row might be newer.`);
            } else if (kind === "range") rig.say(`It halves the list until it finds the end of the gym's rows. That's ${looks.length} looks, and then 20 rows in a row. **${read} out of ${num(n)}.** Ten times the rows would take 3 or 4 more looks.`);
            else if (kind === "last") rig.say(`This index is in order of time, so the newest 20 are at the end of it. **It read 20 rows out of ${num(n)}.**`);
            else if (kind === "block") rig.say(`The index finds the gym's rows, all ${num(rows)} of them. In there they're in no order of time, so it reads every one and sorts.`);
            else if (kind === "walk") rig.say(`With no index for the gym's newest, the quickest way left is to walk back from the newest row until it has 20 from the gym. That's ${num(rows)} rows, because the gym writes a lot. **For an app that last wrote a year ago, it would walk back a year.**`);
            else if (kind === "offset") rig.say(`**The right index, and it still read ${num(rows)} rows.** Page 5,000 has no address. So it starts at the newest row, counts past ${num(SKIP)} of them, and throws those away.`);
            else rig.say(`The same 20 rows as page 5,000, and it looked at ${read}. This question says where to start, so the index can jump there. **What you lose:** you can go to the next page, but never straight to page 5,000.`);

            const same = q === "after" ? "deep" : q; // two questions, and the same 20 rows
            if (read > 1e6) {
              slow.add(same);
              reach("scan");
            }
            if (slow.has(same) && n > 1e6 && read < 50) reach("jump");
            if (kind === "offset") skipped = true;
            if (kind === "after" && skipped) reach("deep");
          }

          function write() {
            rig.stop();
            show();
            const on = kept();
            const total = places();
            const every = { pair: true, time: true, app: true };
            const worse = ASK.find(([q]) => best(q, n, order, on).read > best(q, n, order, every).read);
            const spots = { table: order.table.find(Math.floor(n * 0.37)) / n, pair: order.end(GYM) / n, time: 1, app: (order.end(GYM - 1) + order.end(GYM)) / 2 / n };
            rig.story(async (t) => {
              let done = 0;
              for (const k of ["table", ...INDEXES]) {
                if (!strips[k].on) continue;
                strips[k].write(spots[k]);
                strips[k].tell(`write ${++done}`);
                await t.wait(0.45);
              }
              if (total === 4) {
                dearest = true;
                return rig.say("**One email, 4 writes.** At 500 emails a second that's 2,000 writes a second, whether anybody asks a question or not. Is every one of these indexes earning its place?");
              }
              if (!dearest) return rig.say(`One email from the gym, written in ${total} ${total === 1 ? "place" : "places"}. Every index is one more. **Turn them all on and add another.**`);
              if (worse) return rig.say(`${total} writes, so it's cheaper. But "${worse[1]}" would now read ${num(best(worse[0], n, order, on).read)} rows, up from ${best(worse[0], n, order, every).read}. **Put that index back, and try dropping another.**`);
              rig.say(`**${total} writes, and no question reads a single row more.** The index on app alone did nothing, because the longer one already starts with app.`);
              reach("spare");
            });
          }

          function reset() {
            size.set(0);
            which.set("gym", true);
            strips.pair.set(true);
            strips.time.set(false);
            strips.app.set(false);
            slow = new Set();
            skipped = dearest = false;
            show();
            rig.say("You can see the 20 rows you want, and the database can't. **Press Ask, and watch it look for them.**");
          }
          reset();
          return { tick: (dt) => run && step(dt), reset };
        },
      ),
  },

  why: {
    lead: "An index is a second copy of a few columns, kept in sorted order. It helps when the rows you want sit side by side in that order, and it costs one more write for every row you add.",
    body: [
      "Without one that fits, the database reads every row. That's a **full scan**. With 1,000 rows nobody notices. With 5 million it takes five seconds, and the question hasn't changed.",
      "With one that fits, it jumps. It looks in the middle, throws half away and looks again. That's about 23 looks for 5 million rows, and ten times the rows only takes 3 or 4 more. On disk the list is a **B-tree**: blocks of a few hundred entries, with blocks above them that say which one to open. So all those looks only open about three blocks.",
      "The order of the columns decides what an index can answer. **App, then time** keeps one app's rows together, with the newest last. It's no help for everyone's newest, because those are at the end of five different stretches. So the column you filter on goes first, and the one you sort by goes after it.",
      "Even the right index reads 100,000 rows for page 5,000. `OFFSET 99980` tells the database to read those rows and throw them away. Starting after the last row you saw lets it jump. What you lose is the page number: there's a next page, and no way to go straight to page 5,000.",
    ],
    draw: {
      caption: "Two questions, one index. One of them can use it.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          one: { name: "One app's newest", sub: "say, the gym", at: [0, 0], small: [0, 0] },
          index: { name: "Index", sub: "app, then time", at: [1, 0], small: [0, 1] },
          table: { name: "Emails", sub: "5 million rows", at: [2, 0], small: [0, 2] },
          all: { name: "Everyone's newest", sub: "from any app", at: [0, 1], small: [1, 0] },
        },
        links: [
          { from: "one", to: "index", label: "23 looks" },
          { from: "index", to: "table", label: "20 rows" },
          { from: "all", to: "table", kind: "bad", way: "across", smallWay: "down", label: "no help from the index, so it reads all 5 million", smallLabel: "reads all" },
        ],
      },
    },
    words: [
      ["Full scan", "Reading every row, because nothing says where to look."],
      ["Composite index", "An index on two or more columns. It helps from the left: on app, then time, it finds an app fast, and a time only inside one app. With few apps, some databases try each one in turn."],
      ["Keyset paging", "Asking for the rows after the last one you saw. Also called seek, or paging with a cursor. Sort by time and then id, or two rows with the same time can fall between two pages."],
      ["Covering index", "One that holds every column the question needs, so the database never opens the table. SQLite's guide puts it at about twice as fast."],
      ["Query plan", "The database's own note on how it will answer. `EXPLAIN` shows it, and it tells you whether it jumps or scans."],
    ],
    gave: "Every index is written again for every new row, whether or not anyone asks. With all three on, one email took four writes. One published test found that the first index made adding rows about 100 times slower. So a small table is often better off without, and so is one that's written all day and read once a week.",
    line: "I'd start from the questions the pages ask. Each slow one gets an index that keeps its rows side by side: the column I filter on first, then the one I sort by. Everyone's newest needs its own index, on time. Every index adds a write to each insert, so I'd add those two and drop any that's only the start of a longer one.",
    sources: [
      ["SQLite's guide to its query planner", "https://www.sqlite.org/queryplanner.html"],
      ["Use The Index, Luke on paging", "https://use-the-index-luke.com/no-offset"],
      ["and on adding rows", "https://use-the-index-luke.com/sql/dml/insert"],
      ["Turso's pricing", "https://turso.tech/pricing"],
      ["and what it counts as a row read", "https://docs.turso.tech/help/usage-and-billing"],
    ],
  },

  code: {
    intro: "mailroom keeps every email it sends in one table. First its indexes, then the page that reads them. The last piece is from portfolio-rank.",
    items: [
      {
        ref: "mailroom:migrations/0001_init.sql:3-18",
        q: "Two of these indexes start with the app. Which one gives you one app's newest 50 emails without sorting anything?",
        right: [18],
        hint: "Both of them put one app's emails side by side. What order are they in after that?",
        why: [
          "Line 18. One app's emails are in order of time there, so the database jumps to the end of them and reads 50. Line 16 keeps an app's emails together too, but in order of key. And it leaves out every email without a key, so the database can't use it for this list at all.",
          "Each index is there for one question. Line 16 asks if this key was used before, line 17 asks which email a bounce report belongs to, and line 18 asks what an app sent lately.",
        ],
        verdict: "partly",
        gave: "Up to three more writes for every email, one for each index. And line 18 has little to do yet. No page asks for one app's list, so for now it mostly speeds up an alert that goes out now and then.",
      },
      {
        ref: "mailroom:src/admin.ts:88-95",
        q: "The owner's page wants the newest 100 emails, whichever app they came from. Which line makes the database read the whole table?",
        right: [92],
        hint: "Two questions are written here. Hold each one against the index you just picked.",
        why: [
          "Line 92. No index starts with the time, so the database reads every email from the last 400 days to find 100. And this is the question the page asks. The quick one, on line 91, is the one that no page uses.",
          "It doesn't even need a new index. Here the `id` counts up, so the table is already in order of time, and `ORDER BY id DESC` reads only the rows it shows. On 3 million made-up rows, that took SQLite from over half a second to under a thousandth. The list is the same, except that two emails sent at the same moment might swap places.",
        ],
        verdict: "skips",
        gave: "One person opens this page. Even 400 days of mail at today's cap is only about 31,000 emails, and reading those takes well under a tenth of a second. So leaving it is a fair trade until the mail grows.",
      },
      {
        ref: "portfolio-rank:lib/tiers-db.mjs:67-73",
        q: "A vote changes two rows in this table, and its indexes have to follow. Which index could go, because another one already does its work?",
        right: [68],
        hint: "Read what each index is sorted by, one column at a time from the left. Does one of them start exactly like another?",
        why: [
          "Line 71 starts with the same two columns in the same order. So it can answer everything line 68 can. SQLite's guide says never to keep two indexes where one is the start of the other. In the simulation, the index on app alone was the same case.",
          "On 200,000 made-up rows, the lists were just as quick without line 68, and changing a rating took about a fifth less time.",
        ],
        verdict: "partly",
        gave: "The shorter index is a little smaller, so counting every member is slightly quicker with it. That's all it buys.",
      },
    ],
    missing: "None of them tells you which query has grown slow. portfolio-rank adds up the rows its whole account reads in a month, so it can see that something grew, but not what. And mailroom's lists have no second page. They stop at 200 rows. If you add one, copy comms-hub's call history, where the next page starts after the last call on the screen.",
  },

  load: {
    q: "portfolio-rank shows how many votes there are. It used to count every vote each time it drew its ranking page. Say it still did, and 100 times the visitors come. Which of these runs out first?",
    hint: "Ten times the visitors add ten times the votes. What else happens ten times as often, and how much does it read or write each time?",
    right: "reads",
    why: [
      "**Rows read.** 10 times the visitors is 10 times the votes to count, and 10 times the pages counting them. That's 100 times the reads. With 1,000 visitors a month it starts at 1% of the plan, and just over 10 times the visitors use all of it.",
      "An index can't save this one. It helps you jump to a few rows, and a count needs every row. What works is a **running count**: each vote adds one to a number, and the page reads that number. portfolio-rank keeps one now, in its `vote_totals` table.",
    ],
    next: [
      "Keep a running count. The page reads a few rows where it used to read 12,000, twice. Each vote costs one more write, which is the same trade an index makes.",
      "Draw the page every 5 minutes at most, where it was every minute. That's up to 5 times fewer counts. But each one still reads every vote, so it only buys time.",
      "Put rows read next to visitors on one chart. When reads grow faster than visitors do, something is reading a whole table.",
    ],
    model: {
      name: "portfolio-rank, counting every vote",
      calm: "Nothing is close to its limit yet.",
      base: { label: "Say this many people visit in a month:", unit: "visitors a month", value: 1000, min: 500, max: 5000, step: 500 },
      notes: "Assumes each visitor votes once and opens the ranking page once, and that a year of votes is in the table. Drawing the page reads every vote twice, for the total and for the stars each site won. It's drawn at most once a minute. A vote writes 25 rows and takes 600 bytes, with every index and counter it touches. The limits are the ones in Turso's plan at $4.99 a month, billed yearly.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          people: { name: "Visitors", at: [0, 0], small: [0, 0], outside: true },
          site: { name: "The site", sub: "counts every vote", at: [1, 0], small: [0, 1], state: "ok" },
          reads: { name: "Rows read", at: [2, 0], small: [1, 1], fill: 0 },
          writes: { name: "Rows written", at: [1, 1], small: [0, 2], fill: 0 },
          size: { name: "Database size", at: [2, 1], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "visit", from: "people", to: "site" },
          { id: "count", from: "site", to: "reads" },
          { id: "vote", from: "site", to: "writes", kind: "thin" },
          { id: "keep", from: "writes", to: "size", kind: "thin" },
        ],
      },
      flow: [
        { link: "visit", next: [1, 2] },
        { link: "count", next: [] },
        { link: "vote" },
        { link: "keep", next: [] },
      ],
      parts: {
        reads: {
          name: "Rows read",
          what: "2.5 billion a month",
          use: (people) => (2 * 12 * people * Math.min(people, 43200)) / 2.5e9,
          sub: (people, u) => `${SD.num(u * 2.5, u < 0.1 ? 2 : 1)} of 2.5 billion`,
          broke: "The plan includes 2.5 billion. After that each billion more costs a dollar, once extra usage is switched on. And all that reading is to show a few numbers.",
          fix: "Keep a running count",
        },
        writes: {
          name: "Rows written",
          what: "25 million a month",
          use: (people) => (people * 25) / 25e6,
          sub: (people, u) => `${SD.num(u * 25, u < 0.1 ? 2 : 1)} of 25 million`,
          no: "Each visitor adds one vote, and say that writes 25 rows with every index and counter. At 100 times the visitors it's 2.5 million rows, out of 25 million.",
          broke: "The plan includes 25 million rows written a month. After that, a million more costs a dollar.",
          fix: "Drop the indexes nobody needs",
        },
        size: {
          name: "Database size",
          what: "9 GB",
          use: (people) => (people * 12 * 600) / 9e9,
          sub: (people, u) => (u * 9000 < 1000 ? `${SD.num(u * 9000)} MB of 9 GB` : `${SD.num(u * 9, 1)} of 9 GB`),
          no: "A vote is small. At 100 times the visitors, a year of them is about 720 MB, out of 9 GB.",
          broke: "The plan includes 9 GB. After that, each GB costs $0.75 a month.",
          fix: "Move old votes somewhere cheaper",
        },
      },
    },
  },

  recall: [
    {
      q: "A table of people has one index, on country and then sign-up date. Which list is all in one place in that index?",
      choices: [
        { text: "The newest 20 people in Norway", right: true },
        { text: "The newest 20 people in the world", hint: "The index is sorted by country first. Where in it would the newest people be?" },
        { text: "Everyone who signed up last Monday", hint: "Did they all sign up in the same country?" },
        { text: "Everyone called Anna, newest first", hint: "Is the name in the index at all?" },
      ],
      why: "An index helps from the left. Norway's rows sit together, in order of date, so the database jumps to the end of them and reads 20. The other lists are spread over every country.",
    },
    {
      q: "Page 1 of a list loads at once, and page 5,000 is slow. The list has the right index. What's going on?",
      choices: [
        { text: "It reads every row before that page and throws them away", right: true },
        { text: "The oldest rows are kept somewhere slower than the new ones", hint: "Some systems do that. But what does \"skip 99,980 rows\" ask any database to do?" },
        { text: "The index only covers the newest rows", hint: "An index holds every row. How does the database find page 5,000 in it?" },
      ],
      why: "Page 5,000 has no address, so the database counts its way there. If the question starts after the last row seen, it can jump. You give up going to a page by its number.",
    },
    {
      q: "A table has an index on user, then date. A teammate adds one on user alone, to make a page quicker. What do you say?",
      choices: [
        { text: "The first one starts with user already, so this only adds a write", right: true },
        { text: "Good idea, because a smaller index is always the quicker one to search", hint: "Maybe by a hair. What can the new one answer that the old one can't?" },
        { text: "It's fine, because the table is small", hint: "Then does it need another index at all?" },
      ],
      why: "An index that's only the start of a longer one can be dropped. The longer one answers the same questions, and each new row is one write cheaper.",
    },
    {
      q: "A query was quick for a year, and now it takes four seconds. Nobody changed the code. What do you look at first?",
      choices: [
        { text: "How many rows it reads, next to how many it shows", right: true },
        { text: "The size of the server", hint: "One twice as fast turns four seconds into two. What happens next year?" },
        { text: "Which columns have no index yet, so that each of them can get one", hint: "Which of those would this query use? And what would the others cost you?" },
      ],
      why: "The table grew, and a full scan grows with it. The query plan shows it: millions of rows read to show a few.",
    },
    {
      q: "A table takes 5,000 new rows a second. Someone reads one report from it a week. How many indexes should it have?",
      choices: [
        { text: "As few as you can get away with", right: true },
        { text: "One for each column the report uses", hint: "Each one is written 5,000 times a second. What does it save, once a week?" },
        { text: "One for each column in the table, to be safe", hint: "How many writes a second does that make?" },
      ],
      why: "Every index is written for every new row. One slow report a week is cheaper than 5,000 more writes a second.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "A delivery company keeps its parcels in one table, and it's getting slow. You choose the indexes. Which set do you pick?",
    facts: [
      "The table holds the last month: 100 million parcels from 400 depots. At the busiest, 200 new ones arrive every second.",
      "Each depot has a screen with its own newest 50 parcels. Together, those are opened 50 times a second.",
      "The help desk has a list of lost parcels, oldest first. About 300 are lost at any time.",
      "Once a month, someone counts the parcels sent to each city.",
    ],
    options: [
      { text: "One index for each column: depot, status, date and city", reply: "That's 800 more writes a second, and a depot's screen is still slow. By depot, it finds 250,000 parcels and has to sort them all. By date, it reads about 20,000 before it has met 50 of its own." },
      { text: "One on depot, then date. One on status, then date", reply: "Each one keeps a screen's rows side by side. The monthly count reads the whole table, and once a month that's fine." },
      { text: "Those two, and one on city for the monthly count", reply: "It feels complete. But a count needs every row, so there's nothing to jump to. You'd pay for up to 200 more writes a second, all month, to make one count a bit quicker." },
    ],
    best: 1,
    points: [
      "Named the question that each index answers.",
      "Put the column you filter on first and the one you sort by after it.",
      "Counted the cost: two indexes are 400 more writes in the busiest second.",
      "Said why the monthly count can stay slow.",
      "Said how you'd notice the next one, such as a query that reads far more rows than it shows.",
    ],
    model: [
      "Two screens are read all day, so each gets an index that keeps its rows together. **Depot, then date** puts one depot's parcels in a row with the newest at the end, so its screen reads 50. **Status, then date** does the same for the 300 lost ones.",
      "With an index on depot alone, each opening would read 250,000 rows and sort them. 50 times a second, that's 12.5 million rows a second.",
      "The price is 400 more writes in the busiest second, and the one on status is written again each time a status changes. If the database can index only some of the rows, I'd put just the lost parcels in that one, and then it costs next to nothing. mailroom does the same with `message_id`: emails that don't have one aren't in that index.",
      "I'd leave the monthly count alone. It needs every row, so an index can't make it jump. At a million rows a second it takes under two minutes, and I'd run it at night.",
      "To catch the next one, I'd log any query that reads 1,000 rows for each one it shows.",
    ],
  },

  say: {
    question: "This list used to load fast, and now it takes four seconds. What do you look at?",
    push: "Why not just add an index on everything?",
    points: [
      "Asks the database how it runs the query, and compares rows read with rows shown.",
      "Says why it got slow with no change to the code: the table grew, and a full scan grows with it.",
      "Names the index that fits, with the column you filter on first and the one you sort by after it.",
      "Gives a number, such as 4 million rows read to show 50.",
      "Knows that deep pages are slow even with the right index, and starts after the last row seen.",
      "Says what each index costs: one more write for every new row.",
      "Says how you'd notice the next one, such as an alert on queries that read far more than they show.",
    ],
    model: [
      "First I'd ask the database how it runs the query. `EXPLAIN` tells me if it jumps or reads the whole table. If it reads 4 million rows to show 50, that's my four seconds. Nobody changed the code. The table grew.",
      "Then I'd add the one index that keeps those 50 rows side by side. For one customer's newest orders, that's customer, then date. If only the deep pages are slow, the index is fine and the paging isn't, so I'd start each page after the last row seen.",
      "I wouldn't index everything. Each index is one more write for every new row, so five of them turn 200 inserts a second into 1,200 writes. And one on customer plus one on date still isn't the one on both.",
      "To catch the next one early, I'd log every query that takes over half a second, or reads 1,000 rows for each one it shows.",
    ],
  },
};
