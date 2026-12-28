SD.snippet(
  "standard:upstream",
  "nginx.conf",
  `
upstream shop {
    least_conn;

    server 10.0.0.1:3000 max_fails=3 fail_timeout=10s;
    server 10.0.0.2:3000 max_fails=3 fail_timeout=10s;
    server 10.0.0.3:3000 max_fails=3 fail_timeout=10s;
    server 10.0.0.4:3000 max_fails=3 fail_timeout=10s;
}

server {
    listen 80;

    location / {
        proxy_pass http://shop;
        proxy_connect_timeout 1s;
        proxy_read_timeout 10s;
        proxy_next_upstream error timeout http_500 http_503;
    }
}
`,
);

SD.snippet(
  "standard:health",
  "health.ts",
  `
// "I'm running."
app.get("/health", (c) => c.text("ok"));

// "I'm running, and what I need answers too."
// The load balancer asks every server this, every 5 seconds.
app.get("/health/deep", async (c) => {
  try {
    await db.query("SELECT 1");
    await cache.ping();
    return c.text("ok");
  } catch {
    return c.text("not ready", 503);
  }
});
`,
);

SD.lessons.balancing = {
  title: "Load balancing",
  ask: "Who takes the next request?",
  from: "A standard example.",
  minutes: 40,

  guess: {
    scene: "Four servers share your traffic. A load balancer stands in front of them and takes turns: A, B, C, D, and then A again. A request takes about 50 ms. Now C gets sick. It still answers, but every request it gets takes 4 seconds.",
    q: "Your dashboard shows the typical request: the one in the middle, if you line them all up from fastest to slowest. What does it show now?",
    hint: "Take 100 requests. How many of them go to C? Now line them up and find the one in the middle.",
    choices: [
      { text: "About 50 ms, as if nothing happened", right: true },
      { text: "About 1 second", hint: "That's the average, with 1 slow request in every 4. Nobody waits that long. Which request stands in the middle of the line?" },
      { text: "About 4 seconds", hint: "That's what you wait if you get C. How many of 100 requests get C?" },
      { text: "About 60 ms, a little slower than before", hint: "Is a request at A, B or D any slower than it was?" },
    ],
    why: "25 of every 100 requests take 4 seconds or more, and the one in the middle still takes about 50 ms. So the dashboard looks fine while a quarter of your visitors wait. That's why people also watch the slowest 1 in 100.",
  },

  sim: {
    intro: "Each dot is a request. 180 arrive every second, and a server can finish 80, working on 4 at a time. The rest wait in its line. You're watching at a quarter of the real speed.",
    goals: [
      ["tail", "Make the slowest 1 in 100 at least 20 times slower than the typical request."],
      ["route", "Leave C slow, and fix that by changing only who gets the next one."],
      ["sink", "Make a broken server take two thirds of all the requests."],
      ["eager", "Get a health check to throw out servers that work, until the rest can't keep up."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "Four servers behind a load balancer",
          readouts: [
            ["typical", "Typical request"],
            ["slowest", "Slowest 1 in 100"],
            ["errors", "Errors in every 100"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          const RATE = 180; //      requests a second
          const WORK = 0.05; //     seconds one takes, on average
          const SICK = 4; //        seconds one takes when C is slow
          const SEATS = 4; //       a server works on this many at once, so it can finish 80 a second
          const EVERY = 0.5; //     seconds between two checks of a server
          const PATIENCE = 0.25; // seconds a check waits for its answer
          const LOST = 0.05; //     the share of those answers that get lost on the way
          const BACK = 5; //        good answers in a row before a server may come back
          const LAST = 400; //      how many requests the numbers look back
          const LONG = 0.5; //      seconds after which a request counts as slow
          const SLOWER = 4; //      the screen runs this many times slower than real time

          /* ----- the model, in real seconds ----- */

          let dice, luck, clock, nextOne, turn, servers, recent, asked, since, failed, thrown;
          const wait = (mean) => -Math.log(1 - dice()) * mean;
          const inHand = (srv) => srv.line.length + srv.seats.filter(Boolean).length;
          const trouble = (srv) => (srv.name === "C" ? sick.value : "none");
          const inLine = () => servers.filter((srv) => !srv.out);

          function begin(srv) {
            for (let i = 0; i < SEATS && srv.line.length; i++) {
              if (srv.seats[i]) continue;
              const r = srv.line.shift();
              r.ends = clock + (trouble(srv) === "slow" ? SICK : r.check ? 0.002 : WORK / 2 + wait(WORK / 2));
              srv.seats[i] = r;
            }
          }
          /** Who gets the next one. When every server is out, all of them count again. */
          function choose() {
            const from = inLine().length ? inLine() : servers;
            if (rule.value === "turns") {
              do turn = (turn + 1) % servers.length;
              while (!from.includes(servers[turn]));
              return servers[turn];
            }
            let pick = from;
            if (rule.value === "two" && from.length > 2) {
              const a = Math.floor(dice() * from.length);
              pick = [from[a], from[(a + 1 + Math.floor(dice() * (from.length - 1))) % from.length]];
            }
            const least = Math.min(...pick.map(inHand));
            pick = pick.filter((srv) => inHand(srv) === least);
            return pick[Math.floor(dice() * pick.length)];
          }
          function arrive() {
            nextOne = clock + wait(1 / RATE);
            const srv = choose();
            const r = { at: clock, server: srv };
            recent.push(r);
            if (recent.length > LAST) recent.shift();
            if (trouble(srv) !== "fails") {
              srv.line.push(r);
              return begin(srv);
            }
            Object.assign(r, { took: 0.001, error: true });
            failed++;
            sparks.push({ server: srv, age: 0, bad: true });
          }
          function finish(srv, i) {
            const r = srv.seats[i];
            srv.seats[i] = null;
            sparks.push({ server: srv, age: 0.35, seat: i, check: r.check, long: clock - r.at >= LONG, x: r.x, y: r.y });
            if (!r.check) r.took = clock - r.at;
            else if (asked.delete(r)) answer(srv, true);
            begin(srv);
          }
          /** A check is one more request, so it waits in the server's line like the others. */
          function ask(srv) {
            srv.next += EVERY;
            if (trouble(srv) === "fails") {
              sparks.push({ server: srv, age: 0, check: true });
              return answer(srv, false, "error");
            }
            const c = { check: true, at: clock, server: srv, due: clock + PATIENCE, lost: luck() < LOST };
            asked.add(c);
            if (c.lost) return void sparks.push({ server: srv, age: 0, check: true });
            srv.line.push(c);
            begin(srv);
          }
          function answer(srv, good, why) {
            srv.good = good ? srv.good + 1 : 0;
            srv.bad = good ? 0 : srv.bad + 1;
            if (srv.out && srv.good >= BACK) {
              srv.out = false;
              told.back(srv);
            } else if (!srv.out && srv.bad >= check.value) {
              srv.out = true;
              if (trouble(srv) === "none") thrown.add(srv);
              told.out(srv, why);
            }
          }
          /** Plays everything that happens in the next stretch of time, one event after another. */
          function advance(seconds) {
            const until = clock + seconds;
            for (;;) {
              let when = nextOne;
              let act = arrive;
              for (const srv of servers) {
                srv.seats.forEach((r, i) => {
                  if (r && r.ends < when) [when, act] = [r.ends, () => finish(srv, i)];
                });
                if (check.value && srv.next < when) [when, act] = [srv.next, () => ask(srv)];
              }
              for (const c of asked) {
                if (c.due < when) [when, act] = [c.due, () => (asked.delete(c), answer(c.server, false, c.lost ? "lost" : "late"))];
              }
              if (when > until) break;
              clock = when;
              act();
            }
            clock = until;
          }
          /** Something was changed, so the numbers start again. The lines stay. */
          function recount(same) {
            recent = [];
            if (!same) [since, failed] = [clock, 0]; // since C or the check was changed
            thrown = new Set();
            also = [];
            summed = beaten = false;
          }
          function startChecks() {
            luck = SD.random(1414); // loses two answers close together, so nobody has to wait long for bad luck
            asked = new Set();
            servers.forEach((srv, i) => Object.assign(srv, { out: false, good: 0, bad: 0, next: clock + EVERY * (0.4 + i / 4) }));
          }
          function fresh() {
            dice = SD.random(7);
            clock = nextOne = 0;
            turn = 3;
            servers = ["A", "B", "C", "D"].map((name) => ({ name, line: [], seats: Array(SEATS).fill(null) }));
            sparks = [];
            startChecks();
            recount();
          }

          /* ----- the picture ----- */

          const LANE = 58;
          const INK = "#0f211a";
          const COLOR = { fine: "#ffffff", long: "#f3a51d", bad: "var(--fault)", check: "#bfe0ff" };
          const text = (font, attrs, words) => s("text", { fill: "var(--ink)", style: `font: ${font}/1 var(--display)`, ...attrs }, words);
          const gate = s("rect", { x: 1.5, y: 4, height: 4 * LANE - 8, rx: 3, fill: "var(--raised)", stroke: "var(--ink)", "stroke-width": 2.25 });
          const gateWords = s("g");
          const lanes = ["A", "B", "C", "D"].map((name, i) => {
            const y = i * LANE;
            return {
              pipe: s("line", {}),
              box: s("rect", { y: y + 4, height: LANE - 8, rx: 3, fill: "var(--raised)" }),
              bulb: s("circle", { cy: y + 6, r: 6.5, stroke: "var(--ink)", "stroke-width": 2 }),
              name: text("800 19px", {}, name),
              seats: Array.from({ length: SEATS }, () => s("circle", { r: 8.5, fill: "color-mix(in srgb, var(--ink) 17%, transparent)" })),
              state: text("700 15px", {}),
              bar: s("rect", { y: y + 22, height: 14, rx: 2 }),
              share: text("600 15px", {}),
              more: text("600 15px", {}),
            };
          });
          const crowd = s("g");
          const picture = s(
            "svg",
            { role: "img", style: "display: block; width: 100%; overflow: visible" },
            lanes.map((l) => l.pipe),
            gate,
            gateWords,
            lanes.map((l) => [l.box, l.bulb, l.name, l.seats, l.state, l.bar, l.share, l.more]),
            crowd,
          );
          const sample = (fill, check) => s("svg", { viewBox: "-8 -8 16 16", width: 16, height: 16, "aria-hidden": "true", style: "vertical-align: -2px; margin-right: 6px" }, dot(check, fill));
          const legend = h(
            "p",
            { style: { font: "500 15px/1.4 var(--body)", margin: "6px 0 0", maxWidth: "none", display: "flex", flexWrap: "wrap", gap: "2px 20px" } },
            [["fine", "a request"], ["long", "half a second or more"], ["bad", "an error"], ["check", "a health check"]].map(([look, words]) => h("span", null, sample(COLOR[look], look === "check"), words)),
          );
          rig.el.insertBefore(h("div", null, picture, legend), rig.el.firstChild);

          function dot(check, fill) {
            return check
              ? s("path", { d: "M-6.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M-3.4 0H3.4M0-3.4V3.4", fill, stroke: INK, "stroke-width": 1.5 })
              : s("circle", { r: 6, fill, stroke: INK, "stroke-width": 1.5 });
          }

          let at; // where things are, worked out from the width
          function fit(width) {
            const wide = width > 560;
            const box = wide ? 206 : 136;
            const door = wide ? 118 : 30;
            const left = width - box - (wide ? 186 : 8);
            rig.el.querySelector(".status").style.minHeight = wide ? "3.1em" : "6.8em"; // so the controls stay where they are
            // Three numbers in a row, or two and a slim one below, and never a gap.
            const slim = width < 440;
            rig.out.el.style.gridTemplateColumns = `repeat(${slim ? 2 : 3}, 1fr)`;
            rig.out.el.lastChild.style.cssText = slim ? "grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: baseline; padding-block: 6px" : "";
            at = { wide, door, left, row: wide ? 29 : 21, step: 14.5, room: Math.floor((left - door - 16) / 14.5), seat: (k) => left + 20 + k * 21, end: left + box };
            picture.setAttribute("viewBox", `0 0 ${width} ${4 * LANE}`);
            gate.setAttribute("width", door - 1.5);
            gateWords.replaceChildren(
              ...(wide
                ? [
                    text("700 17px", { x: door / 2, y: 2 * LANE - 14, "text-anchor": "middle" }, "Load"),
                    text("700 17px", { x: door / 2, y: 2 * LANE + 6, "text-anchor": "middle" }, "balancer"),
                    text("500 14.5px", { x: door / 2, y: 2 * LANE + 28, "text-anchor": "middle", fill: "var(--soft)" }, "180 a second"),
                  ]
                : [text("700 16px", { x: 0, y: 0, "text-anchor": "middle", transform: `translate(${door / 2 + 6} ${2 * LANE}) rotate(-90)` }, "Load balancer")]),
            );
            const set = (el, attrs) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
            lanes.forEach((l, i) => {
              const y = i * LANE;
              set(l.pipe, { x1: door, x2: left, y1: y + at.row, y2: y + at.row });
              set(l.box, { x: left, width: box });
              set(l.bulb, { cx: left + box });
              set(l.name, { x: left + 104, y: y + at.row + 7 });
              l.seats.forEach((c, k) => set(c, { cx: at.seat(k), cy: y + at.row }));
              set(l.state, wide ? { x: left + 130, y: y + at.row + 6 } : { x: left + 12, y: y + 47 });
              set(l.bar, { x: left + box + 18 });
              l.bar.style.display = wide ? "" : "none";
              set(l.share, wide ? { y: y + at.row + 5 } : { x: left + box - 10, y: y + 47, "text-anchor": "end" });
              set(l.more, { x: door + 8, y: y + at.row + 24 });
            });
          }

          let sparks = []; // checks on their way, and requests that fail at once
          const pools = { true: [], false: [] };
          function draw(seconds) {
            if (!at) return;
            const still = SD.reduced();
            const near = still ? 1 : 1 - Math.exp(-seconds * 17);
            const used = { true: 0, false: 0 };
            const put = (thing, x, y, fill, see = 1) => {
              if (thing.x === undefined) [thing.x, thing.y] = still ? [x, y] : [at.door, y];
              thing.x += (x - thing.x) * near;
              thing.y += (y - thing.y) * near;
              const kind = !!thing.check;
              const el = (pools[kind][used[kind]] ||= crowd.appendChild(dot(kind, fill)));
              used[kind]++;
              el.setAttribute("transform", `translate(${thing.x.toFixed(1)} ${thing.y.toFixed(1)})`);
              el.setAttribute("fill", fill);
              el.style.opacity = see;
              el.style.display = "";
            };
            const color = (r) => (r.check ? COLOR.check : clock - r.at >= LONG ? COLOR.long : COLOR.fine);
            const all = !inLine().length;
            servers.forEach((srv, i) => {
              const l = lanes[i];
              const y = i * LANE + at.row;
              for (let k = Math.min(srv.line.length, at.room) - 1; k >= 0; k--) put(srv.line[k], at.left - 14 - k * at.step, y, color(srv.line[k]));
              srv.seats.forEach((r, k) => r && put(r, at.seat(k), y, color(r)));
              const state = srv.out ? "out" : { none: "", slow: "slow", fails: "fails" }[trouble(srv)];
              const open = srv.out && !all;
              const broken = trouble(srv) === "fails";
              if (l.state.textContent !== state) l.state.textContent = state;
              l.state.setAttribute("fill", state === "fails" ? "var(--fault)" : "var(--ink)");
              l.pipe.setAttribute("style", open ? "stroke: var(--soft); stroke-width: 3; stroke-dasharray: 3 8" : "stroke: var(--flow); stroke-width: 10");
              l.box.setAttribute("style", `stroke: ${broken ? "var(--fault)" : "var(--ink)"}; stroke-width: ${broken ? 3.5 : 2.25}; ${srv.out ? "stroke-dasharray: 6 5; fill: color-mix(in srgb, var(--raised) 45%, var(--panel))" : ""}`);
              l.bulb.setAttribute("fill", srv.out ? "var(--plate)" : { none: "var(--lamp)", slow: "var(--amber)", fails: "var(--fault)" }[trouble(srv)]);
              const more = srv.line.length > at.room ? `${SD.num(srv.line.length)} waiting` : "";
              if (l.more.textContent !== more) l.more.textContent = more;
            });
            for (const x of sparks) {
              x.age += seconds;
              const i = servers.indexOf(x.server);
              if (i < 0 || x.age > 0.6) continue;
              const back = x.bad ? Math.max(0, x.age - 0.2) : 0; // an error goes back to where it came from
              const color = x.check ? COLOR.check : x.bad && back ? COLOR.bad : x.long ? COLOR.long : COLOR.fine;
              put(x, x.seat === undefined ? at.left - 9 - back * Math.min(330, 1.8 * (at.left - at.door)) : at.seat(x.seat), i * LANE + at.row - (back ? 13 : 0), color, Math.min(1, (0.6 - x.age) / 0.2));
            }
            sparks = sparks.filter((x) => x.age <= 0.6);
            for (const kind of [true, false]) for (let i = used[kind]; i < pools[kind].length; i++) pools[kind][i].style.display = "none";
          }

          /* ----- the last 400 requests, side by side ----- */

          const TOP = 24;
          const FLOOR = 96;
          const bars = Array.from({ length: 100 }, () => s("rect", {}));
          const cut = s("path", { fill: "none", stroke: "var(--plate)", "stroke-width": 3 });
          const errorBand = s("rect", { y: FLOOR + 2, height: 19, rx: 2, fill: "#ff6f5b" });
          const errorWords = text("700 14px", { y: FLOOR + 16, fill: INK, "text-anchor": "middle" });
          const label = (words, anchor) => text("600 14.5px", { y: 14, fill: "#f1f8f4", "text-anchor": anchor }, words);
          const limit = s("line", { x1: 0, y1: TOP, y2: TOP, stroke: "#9fbcad", "stroke-width": 1, "stroke-dasharray": "2 5" });
          const marks = { typical: [label("typical", "middle"), s("line", {})], slowest: [label("slowest 1 in 100", "end"), s("line", {})] };
          for (const [, line] of Object.values(marks)) line.setAttribute("style", "stroke: #f1f8f4; stroke-width: 1.5");
          const chart = s(
            "svg",
            { role: "img", style: "height: auto" },
            limit,
            text("500 14.5px", { x: 0, y: 14, fill: "#9fbcad" }, "1 second"),
            bars,
            cut,
            errorBand,
            errorWords,
            Object.values(marks).flat(),
          );
          const title = h("figcaption");
          rig.el.insertBefore(h("figure.scope", null, title, chart), rig.el.querySelector(".status"));
          let wide = 0; // the chart's width
          function fitChart(width) {
            wide = width;
            chart.setAttribute("viewBox", `0 0 ${width} ${FLOOR + 22}`);
            limit.setAttribute("x2", width);
            marks.typical[0].setAttribute("x", width * 0.505 + (width < 400 ? 3 : 0));
            marks.typical[0].setAttribute("text-anchor", width < 400 ? "end" : "middle");
            marks.slowest[0].setAttribute("x", width);
          }
          new ResizeObserver(() => {
            const full = picture.getBoundingClientRect().width;
            if (!full) return;
            fit(full);
            fitChart(full - 28);
            draw(0);
            measure();
          }).observe(picture);

          const clear = (t) => (t < 0.9995 ? `${Math.max(1, Math.round(t * 1000))} ms` : `${SD.num(t, 1)} s`);
          function measure() {
            const list = recent.map((r) => ({ t: r.took ?? clock - r.at, bad: r.error, c: r.server.name === "C" })).sort((a, b) => a.t - b.t);
            const n = list.length;
            const pick = (p) => list[Math.floor(p * n)]?.t ?? 0;
            const m = { n, typical: pick(0.5), slowest: pick(0.99), errors: n ? (100 * list.filter((x) => x.bad).length) / n : 0, toC: list.filter((x) => x.c).length };
            rig.out.set("typical", n < 20 ? "..." : clear(m.typical));
            rig.out.set("slowest", n < 20 ? "..." : clear(m.slowest), n >= 20 && m.slowest >= LONG ? "warn" : "");
            rig.out.set("errors", n < 20 ? "..." : String(Math.round(m.errors)), m.errors ? "bad" : "");
            title.textContent = `The last ${n} requests, fastest to slowest`;
            servers.forEach((srv, i) => {
              const share = n < 20 ? 0 : (100 * recent.filter((r) => r.server === srv).length) / n;
              const l = lanes[i];
              l.share.textContent = n < 20 ? "" : `${share && share < 1 ? SD.num(share, 1) : Math.round(share)} in 100`;
              if (!at?.wide) return;
              l.bar.setAttribute("width", share);
              l.bar.setAttribute("fill", trouble(srv) === "fails" ? "var(--fault)" : "var(--ink)");
              l.share.setAttribute("x", at.end + 18 + (share ? share + 7 : 0));
            });
            picture.setAttribute("aria-label", servers.map((srv) => `${srv.name} has ${inHand(srv)} in hand${srv.out ? " and is out" : ""}`).join(", ") + ".");
            chart.setAttribute("aria-label", `Typical ${clear(m.typical)}, slowest 1 in 100 ${clear(m.slowest)}, ${Math.round(m.errors)} errors in every 100.`);
            const w = wide / 100;
            const tall = (t) => Math.max(1.5, Math.min(1, t) * (FLOOR - TOP));
            let over = 100;
            bars.forEach((b, i) => {
              const x = list[Math.floor((i / 100) * n)];
              if (x && x.t > 1) over = Math.min(over, i);
              const height = x ? tall(x.t) : 0;
              for (const [k, v] of Object.entries({ x: i * w, y: FLOOR - height, width: w * 0.76, height, fill: x && x.t >= LONG ? COLOR.long : "#d5e8de" })) b.setAttribute(k, v);
            });
            let zigzag = "";
            for (let x = over * w - 3, up = 0; over < 100 && x < wide + 6; x += 6, up ^= 1) zigzag += `${zigzag ? "L" : "M"}${x} ${TOP + 9 + up * 5}`;
            cut.setAttribute("d", zigzag);
            errorBand.setAttribute("width", (m.errors / 100) * wide);
            errorWords.setAttribute("x", (m.errors / 200) * wide);
            errorWords.textContent = (m.errors / 100) * wide > 70 ? `${Math.round(m.errors)} errors` : "";
            for (const [id, p, t] of [["typical", 0.505, m.typical], ["slowest", 0.9938, m.slowest]]) {
              const line = marks[id][1];
              for (const k of ["x1", "x2"]) line.setAttribute(k, p * wide);
              line.setAttribute("y1", TOP - 5);
              line.setAttribute("y2", Math.max(TOP - 5, FLOOR - tall(t) - 3));
            }
            judge(m);
            return m;
          }

          /* ----- goals, and what to say ----- */

          let words = []; // what to say next: [the words, how many seconds they stay]
          let hold = 0;
          let summed = false; // whether the numbers since the last change have been summed up
          let beaten = false; // whether the check has brought everything down
          let also = []; //      who else went out after the first good one, and why
          const say = (what, stay = 5) => words.push([what, stay]);
          function talk(seconds) {
            hold -= seconds;
            if (hold > 0 || !words.length) return;
            const [what, stay] = words.shift();
            rig.say(typeof what === "function" ? what() : what);
            hold = stay;
          }
          const together = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0]);
          const told = {
            out(srv, why) {
              if (beaten) return;
              const took = SD.num(clock - since, 1);
              const quick = check.value === 1;
              if (trouble(srv) === "fails") return say(`${quick ? "One bad answer" : "Three bad answers in a row"}, and C is out. That took ${took} seconds, and ${failed} ${failed === 1 ? "request" : "requests"} got an error first.`);
              if (trouble(srv) === "slow") return say(`C is out after ${took} seconds. ${quick && why === "lost" ? "Its answer got lost on the way, and this time that was good luck." : "The check stood in C's line like any other request, so its answer came too late."}`);
              if (thrown.size > 1) return void also.push({ name: srv.name, lost: quick && why === "lost", had: inHand(srv) });
              const left = inLine().map((x) => x.name).filter((name) => name !== "C" || sick.value === "none");
              words = [];
              hold = 0;
              const how = !quick ? `Three answers in a row got lost or came late, with ${inHand(srv)} requests in hand` : why === "lost" ? "Its answer got lost on the way" : `It had ${inHand(srv)} requests in hand, so it answered too late`;
              say(`${srv.name} is out, and nothing is wrong with it. ${how}. ${left.length ? `${together(left)} can finish ${left.length * 80} requests a second, and ${RATE} arrive.` : "It was the last one, so all four get requests again."}`);
            },
            /** How the rest went, once it's over. */
            rest() {
              const lost = also.filter((x) => x.lost).map((x) => `${x.name}'s`);
              const late = also.filter((x) => !x.lost);
              const how = [
                lost.length ? `${together(lost)} ${lost.length > 1 ? "answers" : "answer"} got lost too` : "",
                late.length > 1 ? `${together(late.map((x) => x.name))} were so busy that they answered too late` : late.length ? `${late[0].name} had ${late[0].had} requests in hand and answered too late` : "",
              ].filter(Boolean);
              return `Then ${how.join(", and ")}. ${inLine().length ? "The rest can't keep up." : "With nobody left, all four get requests again."}`;
            },
            back(srv) {
              thrown.delete(srv);
              also = also.filter((x) => x.name !== srv.name);
              if (!beaten && !words.length) say(`${srv.name} gave ${BACK} good answers in a row, so it's back.`, 3);
            },
          };
          function judge(m) {
            const slow = sick.value === "slow";
            const rest = recent.filter((r) => trouble(r.server) === "none").map((r) => r.took ?? clock - r.at).sort((a, b) => a - b);
            const swamped = rest.length > 60 && rest[Math.floor(rest.length * 0.9)] > LONG;
            if (m.n >= 150 && !m.errors && m.slowest >= 20 * m.typical) reach("tail");
            if (slow && !check.value && rule.value !== "turns" && m.n >= 300 && m.slowest < LONG) reach("route");
            if (m.n >= 200 && sick.value === "fails" && 3 * m.toC >= 2 * m.n) reach("sink");
            if (check.value && thrown.size && swamped && !beaten) {
              beaten = summed = true;
              reach("eager");
              if (also.length) say(told.rest(), 7);
              const [who, them] = sick.value === "none" ? ["Nothing was wrong with any server", "they"] : ["Only C was sick", "A, B and D"];
              say(check.value === 1 ? `${who}, and the check brought everything down. Choose Never until ${them} catch up, and then try 3 in a row.` : `${who}, and even 3 in a row brought everything down. A server with a long line answers late every time. Choose Never until ${them} catch up.`);
            }
            const onlyC = inLine().length === 3 && servers[2].out;
            if (summed || m.n < 260 || (check.value && (words.length || m.errors || m.slowest >= LONG || !onlyC))) return;
            // Requests from a long line that's nearly gone still count. Wait until they don't.
            const old = { none: m.slowest >= LONG / 2, slow: rule.value === "turns" ? m.typical >= 0.1 : m.slowest >= LONG };
            if (!check.value && old[sick.value]) return;
            summed = true;
            const toC = `It got ${m.toC || "none"} of the last ${m.n} requests`;
            const about = (t) => `about ${SD.num(Math.round(t * 100) * 10)} ms`; // the words stay while the numbers move
            const ends = `the slowest 1 in 100 takes ${about(m.slowest)}`;
            if (check.value) return say(`A, B and D share C's work now. Nobody gets an error, and ${ends}.`);
            if (sick.value === "none") return say(`The typical request takes ${about(m.typical)}, and ${ends}. Now make C slow.`);
            if (slow && rule.value === "turns") return say(`The typical request still takes ${about(m.typical)}. But C gets 1 in 4, and its line never ends.`);
            if (slow) return say(`C has requests piling up, so the others look better. ${toC}, and ${ends}.`);
            if (rule.value === "turns") return say(`1 in 4 requests goes to C, and every one of those is an error.`);
            if (rule.value === "least") return say(`C fails so fast that it always looks free. ${toC}. The typical request is an error now, and it looks very fast.`);
            say(`C is one of the two about half of the time, and then it always looks free. ${toC}.`);
          }
          function change(what, same) {
            recount(same);
            words = [];
            hold = 0;
            say(what, 2.6);
          }

          /* ----- controls ----- */

          const rule = rig.add(
            SD.segment({
              label: "Who gets the next one",
              value: "turns",
              options: [["turns", "Turns"], ["least", "Least busy"], ["two", "Best of 2"]],
              onchange: (v) => change({ turns: "The balancer takes turns: A, B, C, D, and then A again.", least: "Each request goes to the server with the fewest in hand, waiting or being worked on.", two: "The balancer picks two servers at random. The one with fewer in hand gets the request." }[v], true),
            }),
          );
          const sick = rig.add(
            SD.segment({
              label: "What's wrong with C",
              value: "none",
              options: [["none", "Nothing"], ["slow", "Slow"], ["fails", "Fails at once"]],
              onchange: (v) => {
                const c = servers[2];
                if (v === "fails") {
                  sparks.push(...c.line.slice(0, at?.room).filter((r) => !r.check).map((r) => ({ server: c, age: 0.16, bad: true, x: r.x, y: r.y })));
                  for (const r of c.line) if (r.check) asked.delete(r);
                  Object.assign(c, { line: [], seats: Array(SEATS).fill(null) });
                }
                if (v === "none") for (const r of c.seats) if (r) r.ends = Math.min(r.ends, clock + wait(WORK));
                change({ none: `C works again.${c.line.length > 20 ? " But the requests in its line come first." : ""}`, slow: "C still answers, but it needs 4 seconds for every request.", fails: "C is broken. It answers every request with an error, in about a millisecond." }[v]);
              },
            }),
          );
          const check = rig.add(
            SD.segment({
              label: "Health check: throw a server out after",
              value: 0,
              options: [[0, "Never"], [1, "1 failure"], [3, "3 in a row"]],
              onchange(v) {
                startChecks();
                change(v ? `Twice a second, the balancer asks each server if it's well. ${v === 1 ? "One bad answer" : "Three bad answers in a row"}, and it's out. About 1 answer in 20 gets lost on the way.` : "Nobody checks the servers, so all four get requests.");
              },
            }),
          );

          const start = "All four servers work. Make C slow, and watch the typical request and the slowest 1 in 100.";
          fresh();
          rig.say(start);
          let drawn = 0;
          let rest = 0;
          return {
            tick(dt) {
              advance(dt / SLOWER);
              talk(dt);
              if ((rest -= dt) <= 0) {
                rest = 0.12;
                measure();
              }
              const now = performance.now();
              if (now - drawn < (SD.reduced() ? 300 : 15)) return;
              draw(Math.min(0.1, (now - drawn) / 1000));
              drawn = now;
            },
            reset() {
              rule.set("turns", true);
              sick.set("none", true);
              check.set(0, true);
              fresh();
              words = [];
              hold = 0;
              rig.say(start);
              measure();
              draw(0);
            },
          };
        },
      ),
  },

  why: {
    lead: "The balancer has to guess who's free. Every way of guessing can be fooled, so somebody also has to check who's well.",
    body: [
      "Taking turns is called **round robin**. It's fair to the servers and unfair to your visitors. When one of four servers is slow, 1 request in 4 is slow, and the one in the middle looks the same as before. You only see it at the slow end, often measured as the slowest 1 in 100, or **p99**.",
      "Sending each request to the least busy server fixes that, and nobody has to know that C is sick. Its requests pile up, so the others look better. In the simulation, C goes from 1 request in 4 to almost none.",
      "But a server can break in a way that makes it fast. One that fails at once never has anything in hand, so it always looks free. In the simulation it gets 3 of every 4 requests. Google's engineers call this **sinkholing**. One cure is to count each recent error as a request that's still running.",
      "A **health check** asks each server if it's well. But a check is one more request. Its answer can get lost, and a busy server answers late. Act on one bad answer, and you throw out servers that work. The rest get their requests, become busy, answer late, and go out too.",
      "So wait for a few in a row. When 1 answer in 20 gets lost, three in a row happens once in 8,000. The price is time. AWS's balancer asks every 30 seconds unless you change it, and acts on the second failure. A broken server can keep its place for about a minute.",
    ],
    draw: {
      caption: "A server that fails at once is always free, so it gets most of the traffic. The check on the side tells the balancer that it's broken.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          people: { name: "Visitors", at: [0, 0], small: [0, 0], outside: true },
          gate: { name: "Load balancer", sub: "least busy wins", at: [1, 0], small: [0, 1] },
          good: { name: "A, B and D", sub: "50 ms a request", at: [2, 0], small: [1, 1] },
          bad: { name: "C", sub: "fails in 1 ms", at: [2, 1], small: [1, 2], state: "down" },
        },
        links: [
          { id: "in", from: "people", to: "gate", label: "100 requests", smallLabel: "100 requests" },
          { id: "some", from: "gate", to: "good", label: "26", smallLabel: "26" },
          { id: "most", from: "gate", to: "bad", kind: "bad", way: "down", shift: [-26, 14], labelSide: 1, label: "74", smallLabel: "74" },
          { id: "ask", from: "gate", to: "bad", kind: "thin", way: "down", shift: [26, -14], labelSide: -1, label: "health check", smallLabel: "check" },
        ],
      },
    },
    words: [
      ["Round robin", "Taking turns. It's what nginx and AWS's balancer do unless you change it."],
      ["Least connections", "The next request goes to the server with the fewest in hand."],
      ["p99", "99 of 100 requests are faster than this. The slow end is also called tail latency."],
      ["Sinkhole", "A broken server that fails so fast that it draws in most of the traffic."],
      ["Fail open", "When every server looks sick, send to all of them anyway. AWS's balancer does that."],
    ],
    gave: "Time, or servers. A patient check leaves a broken server in line for longer. A quick one throws out good ones, and then the rest need room for their work. And the balancer is one more thing that can break, so you need two of those as well.",
    line: "I'd send each request to the least busy server. With turns, one slow server out of ten makes 1 request in 10 slow, and the typical one still looks fine. I'd take a server out after 3 failed checks in a row. And I'd watch the errors of each server, because one that fails fast looks free.",
    sources: [
      ["nginx's balancing rules", "https://nginx.org/en/docs/http/ngx_http_upstream_module.html"],
      ["AWS on health checks", "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html"],
      ["Google on sharing work between servers", "https://sre.google/sre-book/load-balancing-datacenter/"],
      ["Google on failures that spread", "https://sre.google/sre-book/addressing-cascading-failures/"],
      ["D1's limits", "https://developers.cloudflare.com/d1/platform/limits/"],
      ["Workers' limits", "https://developers.cloudflare.com/workers/platform/limits/"],
    ],
  },

  code: {
    intro: "A standard nginx config, a standard health check, and a piece of open-ping that already shares out work.",
    items: [
      {
        ref: "standard:upstream",
        q: "Server 3 starts to answer every request with a 500, in one millisecond. `max_fails=3` is there to take it out. Which line makes nginx count a 500 as a failure?",
        right: [17],
        hint: "`max_fails` counts failed tries. Which line lists what a failed try is?",
        why: [
          "Line 17. To nginx, a 500 is an answer like any other, unless you list it here. Without it, server 3 never fails, and line 2 sends it most of the traffic. That's what happens to C in the simulation.",
          "With it, 3 failures within 10 seconds take the server out for the next 10. Then it gets visitors again, and they find out whether it works. Nothing here asks a server if it's well.",
        ],
        gave: "nginx also passes a failed request on to the next server. The visitor sees a page and no error, and the servers that work get more to do. A `POST` that was already sent isn't passed on, because it may have gone through.",
      },
      {
        ref: "standard:health",
        q: "Four servers run this, and they share one database. Which line can fail on all four at the same moment, so that the balancer takes them all out?",
        right: [8, 9],
        hint: "What do all four servers have in common?",
        why: [
          "Line 8, and line 9 if they share the cache too. When the database is slow for a few seconds, all four fail the check together. The balancer has nobody left, although every server works. Pages that don't need the database go down with the rest.",
          "So point the balancer at `/health`, and your alerts at `/health/deep`. You still hear about the database, and your visitors keep what works.",
        ],
        gave: "The short check says ok even when a server has lost its own way to the database. So count each server's real errors as well.",
      },
      {
        ref: "open-ping:src/worker/scheduler.ts:130-144",
        q: "open-ping checks its sites with six of these workers. One site doesn't answer, and its worker waits 30 seconds for it. Which line decides who checks the next site?",
        right: [139, 138],
        hint: "When does a worker find out which site is next: before it starts, or each time it's free?",
        why: [
          "Line 139. Nobody gets a share in advance. A worker takes the next site when it's free, so a slow site holds up one worker, and the other five do the rest.",
          "That's least busy turned around. The workers ask for work, and nobody has to guess who's free. Six equal lists would be taking turns: every site behind the slow one would wait 30 seconds.",
        ],
        verdict: "well",
        gave: "The six share one counter because they run inside one copy of the Worker. Servers can't share a variable, so they'd need a queue that they all take from.",
      },
    ],
    missing: [
      "None of your projects runs a load balancer. Cloudflare can run a Worker in many copies, and it decides which one gets a request. So you've never chosen who gets the next one, or taken a broken server out.",
      "comms-hub comes closest. Its backup checks the main Worker every 5 minutes, and sends you an email after two failures in a row. It's the same patience, but the check only tells you. It moves no traffic.",
      "Say so in an interview, and then say what you'd set on servers of your own: least busy, a short check, and 3 failures in a row.",
    ],
  },

  load: {
    q: "Workers scale by themselves, so there's nothing for you to balance. Say 1,000 jobs at a company report to open-ping once a minute, to say they still run. Now it's 100 times as many. Which part gives out first?",
    hint: "Which of these can there be many of, and which is there only one of?",
    right: "speed",
    why: [
      "The copies share the reports, and every copy asks the same database. One report takes 14 queries, in 5 trips. At 1 ms a query, the database can take about 71 reports a second, and 1,000 jobs already send 17. So at about **4 times** the traffic it can't keep up.",
      "Look for this whenever something is said to grow by itself: what does every copy wait for? Here it's one database. Next that database runs out of room, at about 17 times. Then comes the scheduled run, which has to fit into one copy, however many there are.",
    ],
    next: [
      "Ask only when something changed. 6 of the 14 queries look up incidents, alerts and settings, and most reports only say that a job still runs. open-ping already skips those 6 when a site it checks itself is still up.",
      "Let each job wait a random few seconds before it reports. Jobs on a timer all start on the minute, so the busiest second is far worse than this.",
      "Put a queue in front, and let about the same 14 queries save up to 100 reports at once. A report then counts a few seconds late.",
      "Split the jobs over several databases. Only your dashboard and the scheduled run have to see them all.",
    ],
    model: {
      name: "open-ping, with jobs that report to it",
      calm: "Every part has room.",
      base: { label: "Say this many jobs report once a minute:", unit: "jobs", grows: "the jobs", value: 1000, min: 200, max: 3000, step: 100 },
      notes: "Assumes the paid plan, 14 queries a report at 1 ms each, and reports spread evenly over the minute. A job's hourly and daily totals take about 0.6 MB, and a job takes about 5 KB of the run's memory.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          jobs: { name: "Jobs", at: [0, 0], small: [0, 0], outside: true },
          copies: { name: "Worker copies", at: [1, 0], small: [0, 1], fill: 0 },
          speed: { name: "Database speed", at: [2, 0], small: [1, 1], fill: 0 },
          size: { name: "Database size", at: [3, 0], small: [1, 2], fill: 0 },
          run: { name: "Scheduled run", at: [2, 1], small: [1, 0], fill: 0 },
        },
        links: [
          { id: "ask", from: "jobs", to: "copies" },
          { id: "query", from: "copies", to: "speed" },
          { id: "keep", from: "speed", to: "size", kind: "thin" },
          { id: "read", from: "run", to: "speed", kind: "thin" },
        ],
      },
      flow: [
        { link: "ask", next: [1, 3] },
        { link: "query", next: [2] },
        { link: "keep", next: [] },
        { link: "read", next: [], chance: 0.15 },
      ],
      parts: {
        speed: {
          name: "Database speed",
          what: "14 queries for each report",
          use: (jobs) => ((jobs / 60) * 14) / 1000,
          sub: (jobs, u) => `${SD.num(Math.min(100, u * 100))}% busy`,
          broke: "Every copy asks the same database, and it runs one query at a time. At 1 ms each, that's 1,000 a second. More copies only make its line longer.",
          fix: "Save 100 reports at once",
        },
        size: {
          name: "Database size",
          what: "64 days of hourly totals",
          use: (jobs) => (jobs * 0.6e6) / 10e9,
          sub: (jobs, u) => `${SD.num(Math.min(10, u * 10), 1)} of 10 GB`,
          no: "Each job keeps about 2,000 small rows, so this fills up too, at about 17 times. But the database stops keeping up long before it's full.",
          broke: "One D1 database holds 10 GB. After that there's no room for the next hour's totals.",
          fix: "Keep hourly totals for 8 days",
        },
        run: {
          name: "The scheduled run",
          what: "finds late jobs",
          use: (jobs) => (jobs * 5000) / 128e6,
          sub: (jobs, u) => `${SD.num(Math.min(128, u * 128))} of 128 MB`,
          no: "There's only one of it, so you looked in the right place. It reads every job into the memory of one copy. But it takes about 26 times the jobs to fill that.",
          broke: "One run reads every job into the memory of one copy, which is 128 MB. More copies don't help, because only one run works at a time.",
          fix: "Read only the jobs that are late",
        },
        copies: {
          name: "The copies of the Worker",
          what: "share the reports",
          use: () => 0.1,
          sub: () => "many at once",
          no: "This is the one part that grows by itself. The reports can go to many copies, and Cloudflare has no general limit on requests a second.",
          broke: "Many copies can share the reports.",
          fix: "Leave it to Cloudflare",
        },
      },
    },
  },

  recall: [
    {
      q: "You have ten servers, and the balancer takes turns. One server has become very slow. Which number on your dashboard shows it first?",
      choices: [
        { text: "The slowest 1 in 100", right: true },
        { text: "The typical request", hint: "Line up 100 requests. 10 of them went to the slow server. Where does the one in the middle come from?" },
        { text: "How many requests arrive each second", hint: "Do fewer people visit because one server is slow?" },
      ],
      why: "10 in 100 requests are slow, and they all stand at the slow end. The one in the middle still comes from a server that's fine.",
    },
    {
      q: "A server breaks and answers every request with an error in 1 ms. The balancer sends each request to the least busy server. What happens?",
      choices: [
        { text: "The broken server gets most of the requests", right: true },
        { text: "The broken server gets fewer and fewer of the requests", hint: "That's what happens to a slow one. How many requests does this one have in hand, 1 ms after it got one?" },
        { text: "Every server gets the same share as before", hint: "That would be taking turns. Who has the fewest in hand here?" },
      ],
      why: "It never has anything in hand, so it always looks the least busy. Something else has to notice the errors.",
    },
    {
      q: "Each server's health check runs a query on the database they all share. The database hangs for 20 seconds. What does the balancer see?",
      choices: [
        { text: "Every server failing at the same moment", right: true },
        { text: "A broken database, and servers that are fine", hint: "The balancer never talks to the database. Who does it ask, and what do they answer?" },
        { text: "One broken server, so the others take over", hint: "Which of the servers can still reach the database?" },
      ],
      why: "The check reports on something they share, so they all fail together, although every server works. The balancer's check should only be about the server itself.",
    },
    {
      q: "Your balancer takes a server out after one failed check. Why is that risky on your busiest day?",
      choices: [
        { text: "Busy servers answer late, go out, and leave the rest with more", right: true },
        { text: "The checks themselves use up the room that your visitors need", hint: "A check is one small request every few seconds. How much room does that take?" },
        { text: "The balancer is too busy to check everyone", hint: "It's the servers that are busy. What happens to a check that arrives at a busy server?" },
      ],
      why: "A check waits in line like any other request. Throw out one server for being busy, and the next one gets busier. Ask for a few failures in a row.",
    },
    {
      q: "Cloudflare runs 50 copies of your Worker in a busy hour, and your site is still slow. What do you look at first?",
      choices: [
        { text: "The one thing that all 50 copies wait for", right: true },
        { text: "How evenly the requests are spread over the copies", hint: "Say they're spread perfectly, and it's still slow. What else does each request need?" },
        { text: "Whether you can get 100 copies", hint: "What happens to a database when twice as many copies ask it?" },
      ],
      why: "More copies only help with work that a copy can do alone. If they all ask one database, that database decides how fast you are.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "A shop runs 5 servers behind a load balancer, and you set up the health check. When does the balancer take a server out?",
    facts: [
      "At the busiest time 1,000 requests arrive every second. One server can do 300.",
      "The balancer takes turns, and it checks each server every 5 seconds.",
      "On a busy day, 1 answer in 100 comes too late, and nothing is wrong.",
      "Last month one server hung for 10 minutes. It took requests and never answered them.",
      "All 5 servers use the same database.",
    ],
    options: [
      { text: "After 1 failed check", reply: "A server that hangs is out within 5 seconds. But 5 servers give 60 answers a minute, so a good one goes out about every 2 minutes. When two are out at once, the other 3 get 333 requests each, and they can do 300." },
      { text: "After 3 failed checks in a row", reply: "A server that hangs keeps its place for 10 to 15 seconds, and a good one almost never goes out by mistake." },
      { text: "After 10 failed checks in a row", reply: "You won't throw out a good one. But a server that hangs stays for 45 to 50 seconds, and it gets 200 requests a second. That's up to 10,000 requests that nobody answers." },
      { text: "After 1 failed check, and the check also asks the database", reply: "It finds more kinds of trouble. But all 5 share that database. When it's slow for a moment, all 5 fail together, and the whole shop is gone." },
    ],
    best: 1,
    points: [
      "Worked out how many servers you can lose. 1,000 requests need 4 servers, so one may go and two may not.",
      "Said how long a server that hangs stays in line: 3 checks, 5 seconds apart, is 10 to 15 seconds.",
      "Said what that costs. With turns it gets 200 requests a second, so that's up to 3,000 requests.",
      "Said how often a good server would go out by mistake.",
      "Kept the database out of the balancer's check, and gave the reason.",
      "Named something else that helps, such as sending to the least busy server, or a sixth server.",
    ],
    model: [
      "I'd take a server out after 3 failed checks in a row. One that hangs is then gone after 10 to 15 seconds. With turns it gets 200 requests a second, so that costs up to 3,000 requests. That's what I give up.",
      "After a single failure, a late answer would throw out a good server about every 2 minutes. I can lose one, because the other 4 can do 1,200 requests a second. I can't lose two. Three late answers in a row are 1 in a million, unless they're late for the same reason.",
      "The check only asks the server itself. If it asked the database, all 5 would fail together. I'd also send requests to the least busy server. One that hangs then fills up after a few requests and gets no more.",
    ],
  },

  say: {
    question: "You have ten servers and one is slow. What do your users see, and what do you do?",
    push: "It isn't slow now. It's returning errors in one millisecond.",
    points: [
      "With turns, 1 request in 10 is slow, and the typical request doesn't change.",
      "Where you'd see it: the slowest 1 in 100, and each server's numbers on their own.",
      "What you do right now: take it out, after checking that the other nine have room.",
      "What you change: send to the least busy server, and add a health check with a few failures in a row.",
      "A server that fails at once always looks free, so least busy sends it most of the traffic.",
      "How you'd catch that: count the errors of each server, or let the check see them.",
      "What you give up, such as the seconds before a broken server goes out.",
    ],
    model: [
      "If the balancer takes turns, 1 request in 10 is slow and the rest are fine. The typical request looks normal. So I'd look at the slowest 1 in 100, and then at each server on its own, where one out of ten stands out.",
      "First I'd take that server out. The other nine each get about 11% more, so I'd check that they have the room. Then I'd find out what's wrong with it. After that I'd send each request to the least busy server, because a slow one has requests piling up and gets fewer.",
      "A server that fails in a millisecond turns that around. It's always free, so it would get most of the traffic. I'd run a health check every 5 seconds and take a server out after 3 failures in a row. A short check can still say ok while real requests fail. So I'd also want an alert when one server's errors go far above the others'.",
      "What I give up is 10 to 15 seconds in which people still reach the broken server. Acting on one failure is faster. But on a busy day it can throw out good servers, until the rest can't keep up.",
    ],
  },
};
