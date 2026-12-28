SD.snippet(
  "standard:ring",
  "ring.ts",
  `
const SPOTS = 100; // on the ring, for each database

const ring = databases
  .flatMap((db) => range(SPOTS).map((i) => ({ at: hash(\`\${db.name}#\${i}\`), db })))
  .sort((a, b) => a.at - b.at);

function databaseFor(key: string) {
  const at = hash(key);
  const next = ring.find((spot) => spot.at >= at);
  return (next ?? ring[0]).db; // past the last spot, start again at the first
}

// Only the busy customer's orders go through these two functions. They're in 8 pieces.
async function saveOrder(order: Order) {
  const piece = hash(order.id) % 8;
  await databaseFor(\`\${order.customer}#\${piece}\`).insert(order);
}

async function newestOrders(customer: string) {
  const pieces = await Promise.all(
    range(8).map((piece) => databaseFor(\`\${customer}#\${piece}\`).newest(customer, 20)),
  );
  return pieces.flat().sort(newestFirst).slice(0, 20);
}
`,
);

SD.lessons.sharding = {
  title: "Sharding",
  ask: "How do you split data that no longer fits in one place?",
  from: "A standard example.",
  minutes: 40,

  guess: {
    scene: "Your customers are spread over 4 databases, numbered 0 to 3. The rule is short: divide the customer's number by 4, and what's left over is the database. Customer 37 is in database 1, because 37 divided by 4 leaves 1. The databases are filling up, so you add a fifth and divide by 5.",
    q: "How many of your customers does the app now look for in the wrong database?",
    hint: "Work out where customer 37 is now, and where the new rule looks for it. Then do the same for 38.",
    choices: [
      { text: "4 out of 5", right: true },
      { text: "1 out of 5", hint: "That's how many you'd want to move, to fill the new one. Work out where the new rule looks for customer 37, then for 38." },
      { text: "About half", hint: "Write down customers 1 to 20. For how many of them do both sums leave the same?" },
      { text: "None, because only new customers go to the fifth", hint: "The sum is all the app has. What does it do when customer 37 comes back tomorrow?" },
    ],
    why: "The two sums leave the same only for 4 customers in every 20. The other 80% have to be copied to a different database, while people are using them. Most of them don't even go to the new one. They move from one old database to another.",
  },

  sim: {
    intro: "Each dot is a customer, in the color of the database that holds it. A rule decides which one that is. Add a database and watch who has to move.",
    goals: [
      ["most", "Add a database and make most of the customers move."],
      ["few", "Add one and move fewer than a third of them, with no database left holding more than a third."],
      ["hot", "Overload one database so badly that adding another doesn't save it."],
      ["cool", "Get it back under its limit without turning the busy customer down."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "A hundred customers spread over a few databases",
          readouts: [
            ["average", "The average database is"],
            ["ask", "One read of the busy customer asks"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          const LETTERS = "ABCDEF";
          const PAINT = ["#4a94e0", "#ffdf70", "#6a4ec4", "#ffffff", "#f59ac6", "#17826f"]; // far enough apart for every kind of color vision
          const PALE = [2, 5]; //       the ones dark enough to need a white letter
          const INK = "#0f211a";
          const START = 4;
          const BUSY = 14; //           the customer who can get busy
          const TRAFFIC = 1.8; //       everyone's requests together would fill 1.8 databases
          const READS = 0.1; //         and this share of them are reads
          const POINTS = { left: 0, one: 1, many: 24 };

          /* ----- the model ----- */

          /** Where a name lands on the ring, from 0 to 1. The ending was chosen to give a typical ring. */
          function spot(name) {
            let x = 2166136261;
            for (const c of name + "~20768") x = Math.imul(x ^ c.charCodeAt(0), 16777619);
            x = Math.imul(x ^ (x >>> 15), 2246822507);
            x = Math.imul(x ^ (x >>> 13), 3266489909);
            return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
          }
          let count = START; // databases
          let share = 1; //     the busy customer's part of all requests, in percent
          let parts = 1; //     and how many pieces it's in
          let points = []; //   the ring, in order: [{ at, db }]
          let dots = []; //     customers, and the pieces of the busy one: { customer, piece, at, db }
          const home = (d) => (points.length ? (points.find((p) => p.at >= d.at) || points[0]).db : (d.customer + d.piece) % count);
          function lay() {
            points = [];
            for (let db = 0; db < count; db++) for (let i = 0; i < POINTS[rule.value]; i++) points.push({ at: spot(LETTERS[db] + i), db });
            points.sort((a, b) => a.at - b.at);
          }
          /** The share of one database's limit that a dot uses. Every read of the busy customer asks every piece. */
          const weight = (d) => TRAFFIC * (d.customer === BUSY ? (share / 100) * (READS + (1 - READS) / parts) : (1 - share / 100) / 99);
          const busyDots = () => dots.filter((d) => d.customer === BUSY);
          function measure() {
            const load = Array(count).fill(0);
            const held = Array.from({ length: count }, () => new Set());
            const busyPart = Array(count).fill(0);
            for (const d of dots) {
              load[d.db] += weight(d);
              held[d.db].add(d.customer);
              if (d.customer === BUSY) busyPart[d.db] += weight(d);
            }
            const most = Math.max(...held.map((x) => x.size));
            const top = load.indexOf(Math.max(...load));
            return { load, held: held.map((x) => x.size), busyPart, most, fullest: held.findIndex((x) => x.size === most), top, over: load[top] > 1, average: load.reduce((a, b) => a + b, 0) / count };
          }
          const percent = (x) => `${Math.round(x * 100)}%`;

          /* ----- the ring ----- */

          const MID = 165;
          const BAND = 150;
          const xy = (turn, r) => [MID + r * Math.sin(turn * 2 * Math.PI), MID - r * Math.cos(turn * 2 * Math.PI)];
          const stripes = `stripes-${Math.random().toString(36).slice(2)}`; // an id of its own
          const band = s("g");
          const crowd = s("g");
          const big = s("text", { x: MID, y: MID + 4, "text-anchor": "middle", fill: "var(--ink)", style: "font: 800 50px/1 var(--display)" });
          const small = s("text", { x: MID, y: MID + 28, "text-anchor": "middle", fill: "var(--ink)", style: "font: 600 17px/1 var(--display)" });
          const ring = s(
            "svg",
            { viewBox: "0 0 330 330", role: "img", style: "display: block; width: 100%; max-width: 370px; max-height: 90vw; margin: 0 auto" },
            s("defs", null, s("pattern", { id: stripes, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s("rect", { width: 2.4, height: 6, fill: INK }))),
            band,
            big,
            small,
            crowd,
          );
          const badge = (db, attrs) => [
            s("circle", { r: 13, fill: PAINT[db], stroke: INK, "stroke-width": 2, ...attrs }),
            s("text", { x: attrs.cx, y: attrs.cy + 6, "text-anchor": "middle", fill: PALE.includes(db) ? "#fff" : INK, style: "font: 700 17px/1 var(--display)" }, LETTERS[db]),
          ];
          function drawBand() {
            band.replaceChildren();
            if (!points.length) return band.append(s("circle", { cx: MID, cy: MID, r: BAND, fill: "none", stroke: "var(--soft)", "stroke-width": 2, "stroke-dasharray": "2 7" }));
            band.append(s("circle", { cx: MID, cy: MID, r: BAND, fill: "none", stroke: INK, "stroke-width": 19 }));
            points.forEach((p, i) => {
              const from = i ? points[i - 1].at : points[points.length - 1].at - 1;
              const [x1, y1] = xy(from, BAND);
              const [x2, y2] = xy(p.at, BAND);
              band.append(s("path", { d: `M${x1} ${y1}A${BAND} ${BAND} 0 ${p.at - from > 0.5 ? 1 : 0} 1 ${x2} ${y2}`, fill: "none", stroke: PAINT[p.db], "stroke-width": 15 }));
            });
            if (rule.value !== "one") return;
            for (const p of points) {
              const [cx, cy] = xy(p.at, BAND);
              const [ax, ay] = xy(p.at - 0.024, BAND);
              band.append(s("path", { d: "M-5 -6L5 0L-5 6Z", fill: INK, transform: `translate(${ax} ${ay}) rotate(${(p.at - 0.024) * 360})` }), ...badge(p.db, { cx, cy }));
            }
          }

          /* Everyone's place: as near the ring as they fit, and always the same place. */
          const people = Array.from({ length: 100 }, (_, i) => ({ customer: i + 1, piece: 0, at: spot(`c${i + 1}`) }));
          const size = (d) => (d.customer === BUSY ? 5.8 + 13 * Math.sqrt(Math.max(0, weight(d) / TRAFFIC - 0.01)) : 5.8);
          {
            const taken = [{ xy: xy(spot(`c${BUSY}`), 124), r: 15.5 }];
            for (const p of [...people].sort((a, b) => a.at - b.at)) {
              for (p.r = 133; p.r > 60; p.r -= 2) {
                const [x, y] = xy(p.at, p.r);
                if (p.customer === BUSY || taken.every((t) => Math.hypot(t.xy[0] - x, t.xy[1] - y) > t.r + 6.6)) break;
              }
              if (p.customer !== BUSY) taken.push({ xy: xy(p.at, p.r), r: 5.8 });
            }
          }
          function put(d, hop = 0) {
            const r = d.customer === BUSY ? 139 - size(d) : d.r;
            const [x, y] = xy(d.at, r - hop);
            d.el.setAttribute("transform", `translate(${x} ${y})`);
          }
          function addDot(d) {
            d.face = s("circle", { stroke: INK });
            d.el = s("g", null, d.face, d.customer === BUSY ? (d.mark = s("circle", { fill: `url(#${stripes})` })) : null);
            dots.push(d);
            crowd.append(d.el);
          }

          /* ----- how busy each database is ----- */

          const LIMIT = 66; // where the limit sits along the bar, in percent of its width
          const rows = [...LETTERS].map((_, db) => {
            const fill = h("div", { style: { position: "absolute", left: 0, top: "5px", bottom: "5px", border: `2px solid ${INK}`, borderRadius: "0 4px 4px 0", boxSizing: "border-box" } });
            const part = h("div", { style: { position: "absolute", left: 0, top: "5px", bottom: "5px", background: `repeating-linear-gradient(-45deg, ${INK} 0 2.4px, transparent 2.4px 6px)` } });
            const wall = h("div", { style: { position: "absolute", left: `${LIMIT}%`, top: 0, bottom: 0, width: "3px", background: "var(--ink)" } });
            const bar = h("div", { style: { position: "relative", height: "32px", background: "linear-gradient(color-mix(in srgb, var(--ink) 12%, transparent) 0 0) center / 100% 22px no-repeat" } }, fill, part, wall);
            const name = s("svg", { viewBox: "0 0 30 30", width: 29, height: 29, role: "img", "aria-label": LETTERS[db], style: "display: block" }, badge(db, { cx: 15, cy: 15 }));
            const busyness = h("td", { style: { textAlign: "right", fontWeight: 700 } });
            const holds = h("td", { style: { textAlign: "right" } });
            const el = h("tr", null, h("th", { scope: "row", style: { padding: 0, width: "38px" } }, name), h("td", { style: { padding: 0 } }, bar), busyness, holds);
            return { el, fill, part, busyness, holds, name };
          });
          const head = (text, style) => h("th", { scope: "col", style: { font: "600 15px/1.25 var(--display)", padding: "0 0 3px", ...style } }, text);
          const legend = h("p", { style: { font: "500 15px/1.4 var(--body)", margin: "8px 0 0" } });
          const table = h(
            "div",
            { style: { flex: "1 1 300px" } },
            h(
              "table",
              { style: { width: "100%", borderCollapse: "collapse", font: "500 17px/1.2 var(--display)", fontVariantNumeric: "tabular-nums", tableLayout: "fixed" } },
              h("thead", null, h("tr", null, h("th", { style: { width: "38px" } }, h("span.visually-hidden", null, "Database")), head(h("div", { style: { display: "flex", textAlign: "left" } }, h("span", { style: { width: `${LIMIT - 2}%` } }, "How busy"), "limit")), head("", { width: "56px" }), head("Customers", { width: "82px", textAlign: "right" }))),
              h("tbody", null, rows.map((r) => r.el)),
            ),
            legend,
          );
          rig.el.insertBefore(h("div", { style: { display: "flex", flexWrap: "wrap", gap: "14px 36px", alignItems: "center" } }, h("div", { style: { flex: "1 1 300px" } }, ring), table), rig.el.firstChild);

          let changed = new Set(); // customers who moved the last time a database was added
          function paint() {
            const m = measure();
            if (!moving.length) {
              // The last goal: a database was over its limit, and splitting got it back under.
              if (m.over) overAt = share;
              else if (parts === 1) overAt = null;
              else if (overAt !== null && share >= overAt) reach("cool");
            }
            for (const d of dots) {
              const sick = m.load[d.db] > 1;
              const quiet = changed.size > 0 && !changed.has(d.customer) && !sick;
              d.face.setAttribute("r", size(d));
              d.face.setAttribute("fill", PAINT[d.db]);
              d.face.setAttribute("stroke", sick ? "var(--fault)" : INK);
              d.face.setAttribute("stroke-width", sick ? 3 : 1.5);
              d.mark?.setAttribute("r", share > 1 ? size(d) : 0);
              d.el.style.opacity = quiet ? 0.3 : 1;
            }
            rows.forEach((r, db) => {
              const here = db < count;
              const load = here ? m.load[db] : 0;
              r.el.style.opacity = here ? 1 : 0.3;
              r.fill.style.display = here ? "" : "none";
              r.fill.style.width = `${Math.min(100, load * LIMIT)}%`;
              r.fill.style.background = load > 1 ? "var(--fault)" : PAINT[db];
              r.part.style.width = here && share > 1 ? `${Math.min(100, m.busyPart[db] * LIMIT)}%` : 0;
              r.busyness.textContent = here ? percent(load) : "";
              r.holds.textContent = here ? m.held[db] : "";
            });
            legend.replaceChildren(
              share > 1 ? h("span", { style: { display: "inline-block", width: "22px", height: "13px", marginRight: "8px", border: `2px solid ${INK}`, background: `repeating-linear-gradient(-45deg, ${INK} 0 2.4px, #fff 2.4px 6px)` } }) : "",
              share > 1 ? "is the busy customer's part" : "Everyone sends the same number of requests.",
            );
            rig.out.set("average", `${percent(m.average)} busy`);
            rig.out.set("ask", parts === 1 ? "1 piece" : `${parts} pieces`, parts > 1 ? "warn" : "");
            const shown = moving.length || changed.size;
            big.textContent = shown ? changed.size : count;
            small.textContent = shown ? "of 100 moved" : "databases";
            ring.setAttribute("aria-label", `${shown ? `${changed.size} of 100 customers moved. ` : ""}${m.held.map((n, db) => `${LETTERS[db]} holds ${n}`).join(", ")}.`);
            add.textContent = count === LETTERS.length ? `Go back to ${START} databases` : "Add a database";
            add.disabled = moving.length > 0;
            return m;
          }

          /* ----- moving ----- */

          let moving = []; // [{ dot, to, start }]
          let clock = 0;
          let before; //      how things stood when the button was pressed
          let overAt = null; // how busy the busy customer was when a database was last over its limit
          const HOP = 0.45;

          function addDatabase() {
            if (count === LETTERS.length) return fresh();
            before = measure();
            changed = new Set();
            count++;
            lay();
            drawBand();
            clock = 0;
            moving = dots
              .map((dot) => ({ dot, to: home(dot), was: dot.db }))
              .filter((m) => m.to !== m.dot.db)
              .sort((a, b) => a.dot.at - b.dot.at)
              .map((m, i) => ({ ...m, start: i * 0.04 }));
            before.shuffled = new Set(moving.filter((m) => m.to !== count - 1).map((m) => m.dot.customer)).size;
            before.from = [...new Set(moving.map((m) => LETTERS[m.was]))].sort();
            const name = LETTERS[count - 1];
            rig.say(
              rule.value === "left"
                ? `Now every number is divided by ${count}.`
                : rule.value === "one"
                  ? `${name} lands on the ring, and takes the customers between the point before it and its own.`
                  : `${name} lands in 24 places, and takes the few customers just before each one.`,
            );
            paint();
            if (SD.reduced()) finish();
          }
          function land(m) {
            m.dot.db = m.to;
            m.landed = true;
            changed.add(m.dot.customer);
          }
          function finish() {
            if (!moving.length) return;
            for (const m of moving) {
              land(m);
              put(m.dot);
            }
            moving = [];
            settle();
          }
          function settle() {
            const m = paint();
            const name = LETTERS[count - 1];
            const moved = changed.size;
            if (moved >= 50) reach("most");
            if (moved > 0 && moved <= 33 && m.most <= 33) reach("few");
            if (before.over && m.over) {
              reach("hot");
              return rig.say(over(m, m.top === before.top ? " still" : " now"));
            }
            if (before.over) return rig.say(`**That was enough.** The busiest database is at ${percent(m.load[m.top])} now. Make the busy customer busier, and ${count === LETTERS.length ? `go back to ${START} databases to try again` : "add another"}.`);
            if (rule.value === "left") rig.say(`**${moved} of 100 moved.** Every number is divided by ${count} now, so most answers changed. ${before.shuffled} of those customers only went from one old database to another.`);
            else if (rule.value === "one") rig.say(`**${moved} of 100 moved**, all of them out of ${names(before.from)}. ${name}'s one point cuts one gap in two, and nobody else got any relief. ${LETTERS[m.fullest]} still holds ${m.most}.`);
            else rig.say(`**${moved} of 100 moved**, all of them to ${name}: a few each from ${names(before.from)}. The fullest one holds ${m.most}.`);
          }

          /* ----- what it says ----- */

          const names = (list) => list.join(", ").replace(/, (\w+)$/, " and $1");
          function over(m, when = "") {
            const name = LETTERS[m.top];
            const here = busyDots().filter((d) => d.db === m.top).length;
            const which = here < parts ? `${here} of the busy customer's ${parts} pieces` : `${parts === 2 ? "Both" : `All ${parts}`} of the busy customer's pieces`;
            if (parts > 1) return `**${name} is${when} over its limit.** ${which} landed there.`;
            if (when) return `**${name} is${when} over its limit.** One customer lives in one database, however many you add, and this one sends ${percent(m.busyPart[m.top])} of what a database can take.`;
            return `**${name} is over its limit**, and the average database is only ${percent(m.average)} busy. Everyone who lives in ${name} waits too.`;
          }
          function tellBusy() {
            changed = new Set();
            const m = paint();
            for (const d of busyDots()) put(d);
            if (m.over) return rig.say(over(m));
            if (parts === 1) return rig.say(share > 1 ? `Every request of the busy customer goes to ${LETTERS[busyDots()[0].db]}, because that's where it lives.` : "Everyone sends the same number of requests.");
            const [was, now] = [percent(TRAFFIC / count), percent(m.average)];
            rig.say(`Each write goes to 1 of the ${parts} pieces, but **each read has to ask ${parts === 2 ? "both" : `all ${parts}`}**.${was === now ? "" : ` With 1 read in 10 requests, that takes the average database from ${was} to ${now} busy.`}`);
          }
          function setShare(to) {
            finish(); // a move that's under way ends as it would have
            share = to;
            tellBusy();
          }
          function split(into) {
            finish();
            parts = into;
            for (const d of busyDots().filter((x) => x.piece >= parts)) d.el.remove();
            dots = dots.filter((d) => d.customer !== BUSY || d.piece < parts);
            for (let piece = busyDots().length; piece < parts; piece++) {
              const d = { customer: BUSY, piece, at: spot(`c${BUSY}#${piece}`) };
              addDot(d);
              d.db = home(d);
            }
            tellBusy();
          }

          /** Four databases, with everyone where the rule puts them. */
          function fresh() {
            count = START;
            moving = [];
            changed = new Set();
            lay();
            drawBand();
            for (const d of dots) {
              d.db = home(d);
              put(d);
            }
            const m = paint();
            if (rule.value === "left") rig.say("Divide a customer's number by 4. What's left says where it lives: 0 is A, 1 is B, 2 is C, 3 is D. So 37 lives in B.");
            else if (rule.value === "one") rig.say(`Each database has one point on the ring, and a customer belongs to the next point clockwise. The gaps came out uneven, so **${LETTERS[m.fullest]} holds ${m.most} of the 100**.`);
            else rig.say(`Now each database has 24 points. Its big gaps and small gaps even out, so the fullest one holds only ${m.most}.`);
          }

          const add = rig.button("Add a database", addDatabase, true);
          const rule = rig.add(
            SD.segment({
              label: "How a customer finds its database",
              value: "left",
              options: [["left", "What's left after dividing"], ["one", "Ring, 1 point each"], ["many", "Ring, 24 points each"]],
              onchange: fresh,
            }),
          );
          const busy = rig.add(SD.slider({ label: "Requests from the busy customer", min: 1, max: 60, value: 1, show: (v) => `${v}%`, onchange: setShare }));
          const pieces = rig.add(SD.slider({ label: "Split the busy customer into", min: 1, max: 8, value: 1, show: (v) => (v === 1 ? "1 piece" : `${v} pieces`), onchange: split }));
          busy.el.style.width = pieces.el.style.width = "min(296px, 100%)";

          for (const p of [...people.filter((x) => x.customer !== BUSY), people[BUSY - 1]]) addDot(p);
          fresh();
          if (matchMedia("(max-width: 620px)").matches) rig.status.style.minHeight = "6.8em"; // room for the longest words, so the sliders stay put

          return {
            tick(dt) {
              if (!moving.length) return;
              clock += dt;
              let landed = false;
              for (const m of moving) {
                const t = (clock - m.start) / HOP;
                if (t >= 0.5 && !m.landed) {
                  land(m);
                  landed = true;
                }
                if (t > 0) put(m.dot, t < 1 ? 26 * Math.sin(Math.PI * t) : 0);
              }
              if (clock > moving[moving.length - 1].start + HOP) {
                moving = [];
                settle();
              } else if (landed) paint();
            },
            reset() {
              moving = [];
              rule.set("left", true);
              busy.set(1);
              pieces.set(1);
              share = 1;
              split(1);
              fresh();
            },
          };
        },
      ),
  },

  why: {
    lead: "A rule turns a key into a database. The rule decides how much has to move when you add one. The key decides whether they share the work.",
    body: [
      "Splitting rows over several databases is called **sharding**, and each database is a **shard**. The value you split by, here the customer, is the **shard key**.",
      "Dividing by the number of databases spreads people evenly, but every answer depends on that number. Go from 4 to 5, and 80 of 100 customers have to move. 60 of those only go from one old database to another.",
      "A **hash ring** leaves that number out. A hash turns any name into a place on a circle, the same place every time. Each database gets points there, and a customer belongs to the next point clockwise. A new database only takes customers from the gaps it lands in, so about 1 in 5 move when you add the fifth. With one point each, one database in the simulation held 47 of the 100. With many points each, big and small gaps even out.",
      "No rule helps with one customer who sends half of your requests. That customer lives in one database, so adding more changes nothing. You have to split the customer. Then writes spread out, and every read has to ask all the pieces.",
      "So choose the key by the question you ask most. When a query names the customer, it goes to one database. When it doesn't, it has to ask them all.",
    ],
    draw: {
      caption: "The rule turns the key into one database. A question without the key has to ask every one of them.",
      board: {
        cols: 3,
        rows: 3,
        small: { cols: 2, rows: 3 },
        nodes: {
          app: { name: "App", at: [0, 1], small: [0, 0], outside: true },
          rule: { name: "The rule", sub: "hash of the key", at: [1, 1], small: [0, 1] },
          a: { name: "Database A", at: [2, 0], small: [1, 0] },
          b: { name: "Database B", at: [2, 1], small: [1, 1] },
          c: { name: "Database C", at: [2, 2], small: [1, 2] },
        },
        links: [
          { id: "ask", from: "app", to: "rule", label: "customer 37", smallLabel: "key 37" },
          { id: "up", from: "rule", to: "a", kind: "thin", way: "down", smallWay: "jog", smallShift: [-14, 0], label: "no key: ask all", smallLabel: "" },
          { id: "one", from: "rule", to: "b", label: "one place", smallLabel: "" },
          { id: "down", from: "rule", to: "c", kind: "thin", way: "down", label: "no key: ask all", smallLabel: "no key" },
        ],
      },
    },
    words: [
      ["Shard key", "The value that decides which database a row lives in."],
      ["Consistent hashing", "The ring. Adding a fifth database moves about 1 key in 5, and the rest stay put."],
      ["Virtual nodes", "The many points each database gets, so that the gaps come out even."],
      ["Hot key", "One key with so much traffic that its database is full while the others have room."],
      ["Scatter-gather", "Asking every database and putting the answers together. You wait for the slowest one."],
    ],
    gave: "Joins and transactions across databases, and any rule that has to see every row, such as \"each email address is used once\". Moving customers becomes a project, and people keep using the app while it runs. So split late. Delete what you don't need first, move old rows out, or get a bigger machine.",
    line: "I'd split by customer, because nearly every query names one, so it goes to one database. I'd place them with a hash ring, so adding the fifth moves about a fifth of the data and not most of it. I'd give up cheap questions across all customers, and one huge customer still has to be split by hand.",
    sources: [
      ["Cassandra's docs", "https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html"],
      ["MongoDB on choosing a key", "https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/"],
      ["DynamoDB on splitting a busy key", "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html"],
      ["D1's limits", "https://developers.cloudflare.com/d1/platform/limits/"],
    ],
  },

  code: {
    intro: "Three short pieces: a rule you've already written, the ring from the simulation, and a table you'd have to split one day.",
    items: [
      {
        ref: "portfolio-rank:scripts/remeasure-shard.mjs:290-310",
        q: "portfolio-rank can measure its whole list on 4 machines at once. `shardOf` picks the machine with the simple rule: hash the address, divide by the number of machines, keep what's left. With 5 machines, most sites change machine. Which line shows why nothing has to be copied?",
        right: [294, 293],
        hint: "Where does a machine get its sites from: what it kept last time, or somewhere else?",
        why: [
          "Line 294. Every machine starts with the whole list and picks out its own part, each time it runs. The results go to one shared database. So nothing lives on a machine, and nothing has to move.",
          "That makes the simple rule the right one here. A ring would be more code for no gain.",
        ],
        verdict: "well",
        gave: "The 4 parts are about equal in sites, and not in minutes. The machine with the slow sites finishes last. And to run only the part that failed again, you keep the same number of machines, because part 3 of 4 and part 3 of 5 are different lists.",
      },
      {
        ref: "standard:ring",
        q: "Now something does live there. You add a fifth database to this ring. Which line makes sure that most customers stay where they are?",
        right: [9, 4, 8],
        hint: "Look for what decides who holds a key. Does the number of databases come into it?",
        why: [
          "Line 9 takes the next spot clockwise, and nothing here divides by how many databases there are. The new one adds 100 spots. A customer only moves if one of them lands between its own place and the spot it used before. Lines 4 and 8 help too. A spot comes from the database's name and a customer's place from its own, so neither ever shifts.",
          "The bottom half splits the busy customer. Look at the price on lines 20 to 23. Saving an order goes to 1 of 8 pieces, and reading the newest 20 asks all 8 and waits for the slowest.",
        ],
        gave: "Every copy of your app needs the same ring. One that hasn't heard about the fifth database yet looks for the moved customers in the old place.",
      },
      {
        ref: "mailroom:migrations/0001_init.sql:3-18",
        q: "Every email mailroom sends is a row here. Say the table outgrows one database, and you split it. Which line says most clearly which column to split by?",
        right: [16, 18, 5],
        hint: "One line is a promise that has to hold across the whole table. A database can only check the rows it has.",
        why: [
          "Line 16 stops the same email going out twice, and a unique index only sees its own database. Split by `app`, and two copies of a request still meet in the same place. Line 18 agrees: an app's history is read by app and date.",
          "Then look at what gets harder. The list of addresses that bounced is shared by every app, and so are the caps on the whole account. A delivery report doesn't name an app. mailroom finds its row by message, on line 17, and that would mean asking every database. It would have to work out the app from the sender first. The owner's list of the latest sends still has to ask them all.",
        ],
        verdict: "partly",
        gave: "Nothing yet. One database is right at this size, and it's what makes those shared rules simple.",
      },
    ],
    missing: "portfolio-rank splits its work, and none of your projects splits its data. Each table lives whole in one database, and at their size that's the right choice. The nearest was the hosted open-ping, planned with a database for each customer and dropped before it went live. So you've never moved customers from one database to another while they were using the app. Say so in an interview, then say what would make you start: the biggest table filling half of what one database can hold.",
  },

  load: {
    q: "Say mailroom is a product that sends 10,000 emails a day, and you've split it. Each app has its own database, and they all share one more for the account's caps and the addresses that bounced. Now everything grows 100 times. Which database gives out first?",
    hint: "The shared one hears about every email. But how much does it have to do for each, and how much does it have to keep?",
    right: "big",
    why: [
      "The split isn't even. open-ping has 18% of the monthly allowance, so its database gets 18% of the rows, and fills up at about **21 times** the traffic. One database for everything would have filled at just under 4 times. So 11 databases bought you about 5.5 times the room, and not 11.",
      "The shared one can't be split by app. Its work follows the total, at 5 short queries an email. It has room until about 170 times, and after that more app databases don't help.",
    ],
    next: [
      "Keep less. With 30 days of history in place of 400, every database holds about 8 times less, and nothing has to move.",
      "Then split the biggest app again, by a hash of each email's `idem_key`. An email without one can go anywhere. Two copies of a request still meet in one place. By month they might not: a retry just after midnight on the 1st looks in the new month's database, finds nothing, and sends the email twice. The price is that the app's history has to ask every piece.",
      "Copy the list of bounced addresses into every app's database. It's read before each email and rarely changes. That takes 1 of the 5 queries off the shared one, and every new bounce has to be written 11 times.",
    ],
    model: {
      name: "mailroom, with a database for each app",
      calm: "Every database has room.",
      base: { label: "Say you send this many emails a day:", unit: "emails a day", grows: "the emails", value: 10000, min: 1000, max: 20000, step: 1000 },
      notes: "Assumes each app sends its part of today's monthly caps. A send is 300 bytes, kept for 400 days, with two events of 400 bytes, kept for 180. The busiest second is ten times the average, and a query takes 1 ms.",
      board: {
        cols: 3,
        rows: 3,
        small: { cols: 2, rows: 3 },
        nodes: {
          apps: { name: "11 apps", at: [0, 1], small: [0, 0], outside: true },
          mail: { name: "mailroom", sub: "picks by app", at: [1, 1], small: [0, 1], state: "ok" },
          shared: { name: "Shared", at: [1, 2], small: [0, 2], fill: 0 },
          big: { name: "open-ping", at: [2, 0], small: [1, 0], fill: 0 },
          next: { name: "The next app", at: [2, 1], small: [1, 1], fill: 0 },
          small: { name: "A small app", at: [2, 2], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "ask", from: "apps", to: "mail" },
          { id: "check", from: "mail", to: "shared", kind: "thin" },
          { id: "one", from: "mail", to: "big", way: "down", smallWay: "jog", smallShift: [-14, 0] },
          { id: "two", from: "mail", to: "next" },
          { id: "three", from: "mail", to: "small", way: "jog", shift: [14, 0] },
        ],
      },
      flow: [
        { link: "ask", next: [1, 2, 3, 4] },
        { link: "check", next: [] },
        { link: "one", next: [] },
        { link: "two", next: [] },
        { link: "three", next: [] },
      ],
      parts: {
        big: {
          name: "open-ping's database",
          what: "18% of the mail",
          use: (perDay) => (perDay * 0.18 * 264000) / 10e9,
          sub: (perDay, u) => `${SD.num(Math.min(10, u * 10), 1)} of 10 GB`,
          broke: "One D1 database holds 10 GB, and this one can't save another row. So open-ping can't send, while the other apps still can.",
          fix: "Keep 30 days, not 400",
        },
        next: {
          name: "The next app's database",
          what: "14% of the mail",
          use: (perDay) => (perDay * 0.14 * 264000) / 10e9,
          sub: (perDay, u) => `${SD.num(Math.min(10, u * 10), 1)} of 10 GB`,
          no: "It's close behind. But it has 14% of the mail, and somebody has more.",
          broke: "The same limit, a little later, because this app sends a little less. Whatever you change now, you change in 11 databases.",
          fix: "Make the same change here",
        },
        small: {
          name: "A small app's database",
          what: "6% of the mail",
          use: (perDay) => (perDay * 0.06 * 264000) / 10e9,
          sub: (perDay, u) => `${SD.num(Math.min(10, u * 10), 1)} of 10 GB`,
          no: "It writes a third of what open-ping writes, so it takes three times as much traffic to fill it.",
          broke: "Even a small app fills 10 GB in the end, if it keeps everything for 400 days.",
          fix: "And here",
        },
        shared: {
          name: "The shared database",
          what: "caps and bounces",
          use: (perDay) => (perDay * 5 * 10) / 86400 / 1000,
          sub: (perDay, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000 a second`,
          no: "It hears about every email, but it only answers 5 short questions and keeps almost nothing. At 100 times it's a bit over half busy.",
          broke: "One database runs one query at a time. At 1 ms each, that's 1,000 a second.",
          fix: "Give each app its own copy of the list",
        },
      },
    },
  },

  recall: [
    {
      q: "You pick a database with `id % 8`, and now you add a ninth. How much of the data has to move?",
      choices: [
        { text: "Most of it, about 8 rows in 9", right: true },
        { text: "About 1 row in 9, only what the new one takes", hint: "That's what a hash ring moves. What happens to the answer of `id % 8` when the 8 becomes a 9?" },
        { text: "About half of it", hint: "Take ids 72 to 143. For how many of them do `id % 8` and `id % 9` agree?" },
        { text: "None. Old rows can stay where they are", hint: "The sum is all the app has when it looks for an old row." },
      ],
      why: "The two sums agree for only 8 ids in every 72. On a hash ring, about 1 row in 9 would move.",
    },
    {
      q: "Your data is split by customer. One customer alone sends more requests than a database can take. You go from 4 databases to 8. What changes for that customer?",
      choices: [
        { text: "Nothing. All its requests still go to one database", right: true },
        { text: "Its load is cut in half", hint: "The rule gives one answer for one customer. How many databases is that?" },
        { text: "It has room, because its neighbors moved away", hint: "That helps the others. Is it enough, if this customer alone is too much?" },
      ],
      why: "One key lives in one place. You have to split that customer into pieces, and then its reads have to ask every piece.",
    },
    {
      q: "Orders are split over 6 databases by customer. Which of these has to ask all 6?",
      choices: [
        { text: "The 20 newest orders in the whole shop", right: true },
        { text: "Everything customer 37 ordered this month", hint: "It names the customer. How many databases hold that customer?" },
        { text: "How much customer 37 has spent since they joined", hint: "It needs many rows. Where do they all live?" },
        { text: "Saving a new order for customer 37", hint: "The key is right there in the order." },
      ],
      why: "The key says where to look. A question without it goes to every database, and it's as slow as the slowest of them.",
    },
    {
      q: "4 databases share a hash ring with one point each, and one of them holds half of the customers. What do you change?",
      choices: [
        { text: "Give each one many points on the ring", right: true },
        { text: "Add databases until it evens out", hint: "Whose customers does a new point take? How many neighbors get relief?" },
        { text: "Use `id % 4`, which splits evenly", hint: "It does today. What does it cost on the day you add a fifth?" },
      ],
      why: "A few random points rarely cut a circle evenly. With many for each database, the big gaps and small gaps even out.",
    },
    {
      q: "Sensor readings are split by month, with one database for each. Where do today's writes go?",
      choices: [
        { text: "All to one database", right: true },
        { text: "Evenly over all of them", hint: "Take ten readings from today. Which month are they from?" },
        { text: "To the one with the most room", hint: "The date decides, and not how full it is." },
      ],
      why: "Every new row has this month's date, so one database does all the writing while the rest wait. Split by sensor, or by sensor and month.",
    },
  ],

  exercise: {
    kind: "calc",
    q: "You have 12 TB of data. One machine holds 2 TB, and you never want one more than 60% full. You keep 3 copies of everything, so that losing a machine loses nothing. How many machines do you need?",
    unit: "machines",
    answer: 30,
    hint: "First, how much is there to store once you count the copies? Then, how much may you put on one machine?",
    steps: ["3 copies of 12 TB is **36 TB** to store.", "60% of 2 TB is **1.2 TB** for each machine.", "36 divided by 1.2 is **30 machines**."],
    point: "The data alone would fit on 6. The copies make that 18, and the spare room makes it 30. The spare room buys you time: on a ring, machine 31 takes about 1.2 TB from the other 30, and that has to be copied while they work.",
  },

  say: {
    question: "Your biggest table no longer fits in one database. How do you split it?",
    push: "One customer is half of your traffic. What happens to your design?",
    points: [
      "First, what you'd try before splitting, such as deleting old rows or getting a bigger machine.",
      "The key, and why: it's in nearly every query, so a query goes to one database.",
      "How a key finds its database, and that adding one moves about 1 in N, where `id % N` moves nearly everything.",
      "What gets harder: questions without the key, joins, and rules that need to see every row.",
      "One customer always lives in one database, so more databases don't help with a busy one.",
      "You split that customer into pieces, and its reads then ask every piece.",
      "How you'd notice, with a number, such as an alert when the fullest database passes 70%. The average hides it.",
    ],
    model: [
      "First I'd check that I have to. Moving rows older than a few months to cheap storage might be enough, and it's a small job. Splitting is a big one, and it's hard to undo.",
      "If I do split, I'd split by customer, because nearly every query names one. Then each query goes to one database. I'd place customers with a hash ring and about 100 points for each database. Going from 4 to 5 then moves about a fifth of the data. With the id modulo 4, it would move four fifths.",
      "What I lose is anything across customers. A list of the newest orders has to ask every database and wait for the slowest. Joins and unique rules only work inside one of them.",
      "A customer with half of the traffic breaks this, because they live in one database however many I add. I'd split that customer into about 8 pieces by order id. Writes spread out, and reads ask all 8. I'd find them with an alert on the fullest database at 70%, because the average would look fine.",
    ],
  },
};
