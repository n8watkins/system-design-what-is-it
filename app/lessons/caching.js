SD.lessons.caching = {
  title: "Caching",
  ask: "When is an old answer good enough?",
  from: "From portfolio-rank and n8builds-admin.",
  minutes: 40,

  guess: {
    scene: "A page takes 2 seconds to build, so you keep a copy of it for 60 seconds. It gets 500 views a second, and everyone gets the copy. Then the 60 seconds are up.",
    q: "How many builds start before the first one is finished?",
    hint: "Follow the second visitor, a moment after the copy is gone. What do they find?",
    choices: [
      { text: "Just 1", hint: "The next visitor comes 2 milliseconds later. Is there a new copy yet?" },
      { text: "About 500", hint: "That's what one second brings. How long does the first build take?" },
      { text: "About 1,000", right: true },
      { text: "About 30,000", hint: "That's everyone who came in those 60 seconds, and they got the copy. Who comes after it's gone?" },
    ],
    why: "Until the first build is done there's no copy, so everyone who comes starts a build of their own. That's 500 a second for 2 seconds. One of them was needed. The other 999 make the same page again, all at once, on a database that has had nothing to do for a minute.",
  },

  sim: {
    intro: "A shop has one busy page, with a price on it. The database needs a second to build that page, and it can do 20 at once. Past that they slow each other down, and at 100 it falls over. The first three numbers cover the last 10 seconds, and the fourth counts from the last price change.",
    goals: [
      ["pile", "Keep a copy, and bring the database down anyway."],
      ["calm", "Let the copy run out in front of the same crowd, with nobody waiting."],
      ["old", "Change the price, and catch someone getting the old one 8 seconds later."],
      ["short", "Get a new price to everyone within 5 seconds, with nobody waiting."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "Visitors, a copy of one page, and the database that builds the page",
          board: {
            cols: 3,
            rows: 1,
            small: { cols: 2, rows: 2 },
            nodes: {
              people: { name: "Visitors", at: [0, 0], small: [0, 0], outside: true },
              copy: { name: "The copy", at: [1, 0], small: [1, 0] },
              data: { name: "Database", at: [2, 0], small: [1, 1] },
            },
            links: [
              { id: "ask", from: "people", to: "copy" },
              { id: "build", from: "copy", to: "data" },
            ],
          },
          readouts: [
            ["hits", "Got the copy", "in 100"],
            ["wait", "Longest wait", "seconds"],
            ["errors", "Got an error", "people"],
            ["old", "Saw the old price", "people"],
          ],
        },
        (rig) => {
          const { h } = SD;
          const { board } = rig;
          const WORK = 1; //    seconds one build takes when the database has room
          const ROOM = 20; //   builds it does at full speed. With more open, they share it
          const MOST = 100; //  builds it can have open. At this many it falls over
          const REST = 5; //    seconds until it's back
          const CROWD = 60; //  visitors a second that are sure to do that, if they all start a build
          const TRIP = 0.45; // seconds from the visitors to the copy
          const TIMES = [0, 1, 2, 3, 5, 10, 20, 30];
          const PRICES = [20, 25, 30, 35, 40, 45];

          /* ----- the model ----- */
          let random, now, nextAt, sample, coming, copy, builds, backAt, price, log;
          let ranOut; //  what has happened since the copy ran out, or null while it's good
          let change; //  what has happened since the price last changed
          let brokeAt = 0; // the smallest crowd that brought the database down
          let told; //    what it has said since you last touched something

          const keep = () => TIMES[lasts.value];
          const waiting = () => builds.flatMap((b) => b.who);
          /** Whether someone who comes now gets the copy. */
          const usable = () => copy && (!ranOut || mode.value === "old");
          const brief = (t) => `${SD.num(t, t < 10 ? 1 : 0)} s`;
          const secs = (t) => brief(t).replace("s", brief(t) === "1 s" ? "second" : "seconds");
          const many = (n, one, more) => `${SD.num(n)} ${n === 1 ? one : more}`;
          const once = (key, text) => {
            if (told.has(key)) return;
            told.add(key);
            rig.say(text);
          };

          function run(dt) {
            now += dt;
            if (backAt && now >= backAt) {
              backAt = 0;
              if (ranOut) ranOut.crowd = rate.value;
              if (!copy) rig.say(`**The database is back.** ${keep() && mode.value !== "all" ? "The next person starts a build, and the others wait for it" : "Everyone who comes starts a build again"}.`);
            }
            const speed = Math.min(1, ROOM / Math.max(1, builds.length)) / WORK;
            for (const b of builds) b.done += dt * speed;
            const ready = builds.filter((b) => b.done >= 1);
            if (ready.length) builds = builds.filter((b) => b.done < 1);
            for (const b of ready) finish(b);
            if (copy && !ranOut && now - copy.at >= keep()) {
              ranOut = { at: now, whole: true, crowd: rate.value, started: 0, old: 0, waited: 0, lost: 0, falls: 0 };
              once(
                "out",
                `**The copy has run out.** ${
                  backAt
                    ? `The database is down, so everyone who comes now gets ${mode.value === "old" ? "the old copy" : "an error"}.`
                    : {
                        all: "Everyone who comes now finds nothing, so they each start a build.",
                        one: "The next person starts a build, and everyone after them waits for it.",
                        old: "One build is starting, and people get the old copy until it's done.",
                      }[mode.value]
                }`,
              );
            }
            while (nextAt <= now) {
              const p = { at: nextAt + TRIP, dot: (sample += Math.min(1, 12 / rate.value)) >= 1 };
              if (p.dot) {
                sample -= 1;
                board.send("ask", { time: TRIP });
              }
              coming.push(p);
              nextAt -= Math.log(1 - random()) / rate.value;
            }
            while (coming.length && coming[0].at <= now) visit(coming.shift());
          }

          /** Someone gets to the copy. */
          function visit(p) {
            if (usable()) {
              copy.served++;
              if (ranOut) {
                ranOut.old++;
                if (!builds.length && !backAt) start(null);
              }
              return answer(p, copy.price, "copy");
            }
            for (const x of [ranOut, change]) if (x) x.lost++; // no copy for them, so they wait or get an error
            if (backAt) return fail(p);
            for (const x of [ranOut, change]) if (x) x.waited++;
            if (builds.length && keep() && mode.value !== "all") builds[0].who.push(p);
            else start(p);
          }
          function start(p) {
            builds.push({ done: 0, who: p ? [p] : [] });
            if (ranOut) ranOut.started++;
            if (p) p.went = true;
            if (!p || p.dot) board.send("build", { time: 0.3 });
            if (builds.length >= MOST) fall();
          }
          function answer(p, shown, from) {
            log.push({ t: now, from, wait: now - p.at });
            const look = { back: true, text: String(shown), tone: shown === price ? "good" : "warn" };
            const home = () => board.send("ask", { ...look, time: TRIP });
            if (p.dot) p.went ? board.send("build", { ...look, time: 0.3, then: home }) : home();
            if (shown === price) return;
            change.old++;
            if (now - change.at < 8 || change.late) return;
            change.late = true;
            rig.say(`**It's 8 seconds later, and people still get the old price.** That's ${SD.num(change.old)} of them so far. ${backAt ? "The database went down, and the old copy is all there is." : "Nothing is broken. This is what a copy costs."}`);
            reach("old");
          }
          function fail(p) {
            log.push({ t: now, from: "error", wait: now - p.at });
            if (change) change.errors++;
            if (p.dot) board.send("ask", { back: true, time: TRIP, text: "!", tone: "bad" });
          }
          function fall() {
            for (const p of waiting()) fail(p);
            builds = [];
            backAt = now + REST;
            told.clear();
            if (change) change.down = true;
            if (!keep()) return rig.say(`**The database is down.** ${rate.value} people a second each want their own build, ${rate.value > ROOM ? `and it can do ${ROOM} at once` : "and that's all it can do. They don't come evenly, so they pile up"}. Keep a copy, or turn the visitors down.`);
            if (!copy) return rig.say(`**The database is down, and there's still no copy.** The crowd knocks it over before the first build is done. Turn the visitors down until there's a copy.`);
            brokeAt = Math.min(brokeAt || ranOut.crowd, ranOut.crowd);
            rig.say(
              ranOut.falls
                ? `**Down again.** It came back, and the crowd knocked it over before a single build was done. So there's still no new copy, and next time everyone starts a build again.`
                : `**The database is down.** The copy ran out, and ${ranOut.started} builds started within ${secs(now - ranOut.at)}. It can do ${ROOM} at once. The copy had been hiding that.`,
            );
            /* From here it counts what happens until there's a new copy. */
            Object.assign(ranOut, { falls: ranOut.falls + 1, started: 0, old: 0, waited: 0 });
            reach("pile");
          }
          function finish(b) {
            for (const p of b.who) answer(p, price, "build");
            if (!keep()) return;
            const [before, out] = [copy, ranOut];
            copy = { price, at: now, served: 0, most: keep() }; // most is the longest it was ever allowed to last
            ranOut = null;
            if (!before) hello();
            else if (before.price !== price) settle(before);
            else if (out) recap(out);
          }

          /* ----- what it says, from what it counted ----- */
          const hello = () => once("first", `**There's a copy now.** Everyone gets it right away, until it's ${secs(keep())} old.`);
          /** A copy ran out, and here's the next one. */
          function recap(out) {
            const old = `${many(out.old, "person", "people")} got the old copy meanwhile`;
            const waited = `${many(out.waited, "person", "people")} waited for it`;
            if (out.falls)
              return once("back", `**It's back.** ${out.started > 1 ? `${out.started} builds started before the first one was done, and this time it held` : `One build was enough, and ${out.waited ? waited : old}`}.`);
            if (!out.whole) return out.news && hello();
            if (!out.lost && rate.value >= (brokeAt || CROWD)) {
              once("recap", `**The copy ran out, and nobody noticed.** One build ran, and ${old}. ${!brokeAt ? "If they'd all started a build, the database would be down." : rate.value > brokeAt ? "A smaller crowd than this brought the database down." : "This is the crowd that brought the database down."}`);
              return reach("calm");
            }
            if (!out.lost) return once("recap", `**One build, and nobody waited.** ${old[0].toUpperCase()}${old.slice(1)}. ${brokeAt ? `But the database went down with ${brokeAt} visitors a second, and this is ${rate.value}.` : "Now try it with a crowd that can bring the database down."}`);
            if (out.started === 1) return once("recap", `**One build, and ${waited}.** The database hardly noticed. They did.`);
            once(
              "recap",
              `**The copy ran out, and ${out.started} builds started before the first one was done.** One was enough.${out.started > ROOM ? ` The database can do ${ROOM} at once, so they all slowed down.` : ""}`,
            );
          }
          /** A copy with the new price took the place of one with an old price. */
          function settle(before) {
            const took = now - change.at;
            const worst = keep() + WORK; // the copy's time, and one build
            const seen = `**Everyone has the new price after ${secs(took)}`;
            if (change.lost) {
              const fate = !change.errors ? "had to wait" : !change.waited ? "got an error" : "had to wait or got an error";
              return rig.say(`${seen}.** But ${many(change.lost, "person", "people")} ${fate}.`);
            }
            if (Math.max(took, now - before.at, worst) <= 5) {
              rig.say(`${seen}, and nobody waited.** It costs a build every ${secs(worst)}, and a copy that lasts 30 seconds needs one every ${30 + WORK}. But the last copy still answered ${many(before.served, "person", "people")}.`);
              return reach("short");
            }
            const late = many(change.old, "person", "people");
            rig.say(
              `${seen}.** ${
                change.down
                  ? `The database was down, and ${late} got the old one meanwhile.`
                  : before.most > keep()
                    ? `That copy could last ${secs(before.most)} until you cut the time, and ${late} got the old price from it. With ${secs(keep())} it can take about ${secs(worst)}.`
                    : took <= 5
                      ? `That was luck. Change it at a worse moment, and it takes about ${secs(worst)}.`
                      : `${late} got the old one. With a copy that lasts ${secs(keep())}, it can take about ${secs(worst)}.`
              }`,
            );
          }

          /* ----- the picture: the time the copy has left, who is waiting, and what is being built ----- */
          const text = (el, words, color = "") => {
            if (el.textContent !== words) el.textContent = words;
            if (el.style.color !== color) el.style.color = color;
          };
          const big = () => h("b", { style: { display: "block", font: "700 20px/1.25 var(--display)" } });
          const small = () => h("span", { style: { display: "block", font: "500 14.5px/1.35 var(--body)" } });
          const faint = "color-mix(in srgb, var(--plate-ink) 22%, transparent)";

          const leftBig = big();
          const leftSmall = small();
          const left = h("i", { style: { display: "block", height: "100%", borderRadius: "5px" } });
          const clock = h(
            "div",
            { style: { gridColumn: "1 / -1" } },
            h("div", { style: { display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: "0 16px", marginBottom: "6px" } }, leftBig, leftSmall),
            h("div", { "aria-hidden": "true", style: { height: "12px", borderRadius: "6px", background: faint, padding: "2px" } }, left),
          );

          const tray = (radius) => {
            const cells = Array.from({ length: MOST }, () => h("i", { style: { aspectRatio: "1", borderRadius: radius, visibility: "hidden", border: "2px solid transparent" } }));
            const grid = h("div", { style: { display: "grid", gap: "3px", transform: "scaleY(-1)" } }, cells); // so the pile grows from the floor up
            const box = h("div", { "aria-hidden": "true", style: { padding: "5px", borderRadius: "6px", border: "2px solid var(--plate-soft)", marginTop: "7px" } }, grid);
            const [title, line] = [big(), small()];
            return { cells, grid, box, title, line, el: h("div", { style: { minWidth: 0 } }, title, line, box) };
          };
          const crowd = tray("50%");
          const work = tray("3px");
          const plate = h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "15px 18px", marginTop: "14px", padding: "13px 16px 16px", borderRadius: "6px", background: "var(--plate)", color: "var(--plate-ink)" } }, clock, crowd.el, work.el);
          rig.el.insertBefore(plate, rig.out.el);
          const status = rig.el.querySelector(".status");

          function layout() {
            const narrow = plate.clientWidth < 590;
            for (const t of [crowd, work]) t.grid.style.gridTemplateColumns = `repeat(${narrow ? 10 : 20}, minmax(0, 1fr))`;
            /* Room for the longest thing it says, about 1,760 pixels of text, so the controls don't move under your finger. */
            if (status.clientWidth) status.style.minHeight = `${Math.ceil(1760 / status.clientWidth) * 1.35}em`;
          }

          const paint = (cell, look, color) => {
            const key = look + color;
            if (cell.key === key) return;
            cell.key = key;
            Object.assign(cell.style, { visibility: look ? "" : "hidden", background: look, borderColor: color });
          };
          /** People are pale when they come, and darken as they wait. */
          const tint = (t) => (t < 1.5 ? `color-mix(in srgb, var(--amber) ${Math.round(t * 6) * 11}%, #fff3c4)` : `color-mix(in srgb, #d0480f ${Math.min(10, Math.round((t - 1.5) * 6)) * 10}%, var(--amber))`);

          function draw() {
            const k = keep();
            const age = copy ? now - copy.at : 0;
            const good = copy && !ranOut;
            const shown = copy && `$${copy.price}`;
            const old = copy && copy.price !== price;

            text(leftBig, !k ? "No copy is kept" : !copy ? "No copy yet" : `The copy says ${shown}`, old ? "#ffc65c" : "");
            text(leftSmall, !k ? "Every visitor gets their own build" : !copy ? "The first finished page is kept" : good ? `${Math.floor(age)} s old, runs out in ${Math.ceil(k - age)} s` : `${Math.floor(age)} s old, and it has run out`, copy && !good ? "#ffc65c" : "");
            left.style.width = good ? `${Math.max(0, 100 - (100 * age) / k)}%` : "0%";
            left.style.background = old ? "var(--amber)" : "var(--lamp)";

            const line = waiting();
            text(crowd.title, `${line.length} waiting`);
            const refused = backAt && !usable();
            text(crowd.line, line.length ? `Longest: ${brief(now - line[0].at)}` : refused ? "They get an error" : "Nobody has to", refused ? "#ff8d7c" : "");
            crowd.cells.forEach((c, i) => paint(c, line[i] ? tint(now - line[i].at) : "", "transparent"));

            const n = builds.length;
            text(work.title, backAt ? "It's down" : many(n, "build", "builds"), backAt ? "#ff8d7c" : n > ROOM ? "#ffc65c" : "");
            text(work.line, backAt ? `Back in ${Math.ceil(backAt - now)} s` : `Room for ${ROOM}`);
            work.cells.forEach((c, i) => {
              const b = builds[i];
              const color = i < ROOM ? "var(--lamp)" : "var(--amber)";
              const done = b && Math.min(100, Math.round(b.done * 10) * 10);
              paint(c, b ? `linear-gradient(180deg, ${color} ${done}%, transparent ${done}%)` : "", b ? color : "transparent");
            });
            work.box.style.borderColor = backAt ? "#ff8d7c" : "var(--plate-soft)";

            board.set("people", { sub: `${rate.value} a second` });
            board.set("copy", { state: !copy ? "idle" : old || !good ? "busy" : "ok", sub: !k ? "nothing kept" : !copy ? "empty" : good ? `${shown}, ${Math.floor(age)} s old` : `${shown}, ran out` });
            board.set("data", backAt ? { state: "down", sub: "down" } : { state: n > ROOM ? "busy" : "ok", sub: `price is $${price}` });
          }
          function count() {
            while (log.length && log[0].t < now - 10) log.shift();
            const got = (from) => log.filter((x) => x.from === from).length;
            const slow = Math.max(0, ...log.map((x) => x.wait), ...waiting().map((p) => now - p.at));
            rig.out.set("hits", log.length ? Math.round((100 * got("copy")) / log.length) : 0);
            rig.out.set("wait", slow, slow > 2 ? "bad" : slow > 0.5 ? "warn" : "");
            rig.out.set("errors", got("error"), got("error") ? "bad" : "");
            rig.out.set("old", change?.old || 0, change?.old ? "warn" : "");
          }

          /* ----- what the learner does ----- */
          /** With news, the words stop being true when there's a new copy, so it says that too. */
          function touch(words, news = false) {
            if (ranOut) Object.assign(ranOut, { whole: false, news });
            told = new Set();
            rig.say(words);
          }
          const rate = rig.add(
            SD.slider({
              label: "Visitors a second:",
              min: 5,
              max: 100,
              step: 5,
              value: 10,
              onchange(v) {
                if (ranOut) ranOut.crowd = Math.max(ranOut.crowd, v);
                touch(
                  `${v} people a second${
                    usable()
                      ? `. They all get the copy, so ${backAt ? "nobody notices that the database went down" : "the database hasn't noticed"}`
                      : backAt
                        ? ", and they get an error until the database is back"
                        : !keep()
                          ? ", and each one gets their own build"
                          : `, and ${mode.value === "all" ? "each one starts a build" : "they wait"} until there's a ${copy ? "new " : ""}copy`
                  }.`,
                  !usable(),
                );
              },
            }),
          );
          const lasts = rig.add(
            SD.slider({
              label: "Keep a copy for:",
              min: 0,
              max: TIMES.length - 1,
              value: 0,
              show: (i) => `${TIMES[i]} second${TIMES[i] === 1 ? "" : "s"}`,
              onchange(i) {
                const good = copy && now - copy.at < TIMES[i];
                if (good || !i) ranOut = null;
                if (!i) copy = null;
                if (copy) copy.most = Math.max(copy.most, TIMES[i]);
                touch(
                  !i
                    ? `Nothing is kept now, so everyone gets ${backAt ? "an error until the database is back" : "their own build"}.`
                    : good
                      ? `A copy lasts ${secs(TIMES[i])} now. Watch what happens when it runs out.`
                      : `The next finished page is kept for ${secs(TIMES[i])}.`,
                  true,
                );
              },
            }),
          );
          const mode = rig.add(
            SD.segment({
              label: "When the copy runs out:",
              value: "all",
              options: [["all", "Everyone builds"], ["one", "One builds, others wait"], ["old", "One builds, others get the old copy"]],
              onchange: (v) =>
                touch(
                  !keep()
                    ? "Nothing is kept, so there's no copy that could run out."
                    : {
                        all: "When the copy runs out, everyone who comes starts a build, until the first one is done.",
                        one: "When the copy runs out, only one person starts a build. Everyone who comes meanwhile waits for that one.",
                        old: "When the copy runs out, one build runs in the background. Everyone who comes meanwhile gets the old copy.",
                      }[v],
                ),
            }),
          );
          rig.button(
            "Change the price",
            () => {
              do price = PRICES[(PRICES.indexOf(price) + 1) % PRICES.length];
              while (price === copy?.price);
              const line = waiting().length;
              change = { at: now, old: 0, waited: line, lost: line, errors: 0, down: !!backAt, late: false };
              rig.say(
                !copy
                  ? `The price is $${price} now, and no copy says anything else.`
                  : `The price is $${price} now. The copy still says $${copy.price}, and ${ranOut ? "it has run out" : `it's good for ${secs(Math.ceil(keep() - (now - copy.at)))} more`}.`,
              );
            },
            true,
          );

          function fresh() {
            random = SD.random(5);
            now = nextAt = sample = backAt = 0;
            [coming, builds, log] = [[], [], []];
            copy = ranOut = change = null;
            price = PRICES[0];
            told = new Set();
            rig.say("10 people a second open this page. Nothing is kept, so the database builds it again for each of them, and each of them waits for that.");
            draw();
            count();
          }
          new ResizeObserver(() => plate.clientWidth && layout()).observe(plate);
          layout();
          fresh();
          let sinceDraw = 0;
          let sinceCount = 0;
          return {
            tick(dt) {
              run(dt);
              if ((sinceDraw += dt) > 0.03) {
                sinceDraw = 0;
                draw();
              }
              if ((sinceCount += dt) > 0.2) {
                sinceCount = 0;
                count();
              }
            },
            reset() {
              rate.set(10);
              lasts.set(0);
              mode.set("all", true);
              fresh();
            },
          };
        },
      ),
  },

  why: {
    lead: "A cache is a copy of an answer, kept close by. Most people get the copy, so the slow work is done once for all of them. The price is that the copy can be old.",
    body: [
      "The share of people who get the copy is the **hit rate**. At 99 in 100, the database does a hundredth of the work. It also means the site can't do without the copy any more. In the simulation, the database could never take that crowd, and nobody knows until the copy runs out.",
      "How long a copy is good for is its **time to live**, or TTL. It's a promise about how old an answer can get. On a busy page a few seconds is enough. With 60 visitors a second and a copy that lasts 2 seconds, one build answers well over 100 people.",
      "The bad moment is when it runs out. Everyone who comes before the first build is done starts one too, so multiply the visitors a second by the seconds a build takes. That's a **cache stampede**. If one builds and the rest wait, the database is safe. If the rest get the old copy, nobody waits either. Cloudflare does that only when your headers ask for it, and the web server NGINX only when you turn it on.",
      "You can also throw the copy out when the price changes, and then it can last for hours. That's called **invalidation**, and two things go wrong with it. The same page is often kept in several places, and the one you forgot brings the old price back. And a copy you delete is a copy that runs out in front of everyone, so mark it as old and let one request replace it.",
    ],
    draw: {
      caption: "Write how much gets past the cache next to how much comes in. Then show what happens when something changes.",
      board: {
        cols: 3,
        rows: 2,
        breakAt: 760,
        small: { cols: 2, rows: 3 },
        nodes: {
          people: { name: "Visitors", at: [0, 0], small: [0, 0], outside: true },
          cache: { name: "Cache", sub: "good for 2 seconds", at: [1, 0], small: [0, 1], state: "ok" },
          data: { name: "App, database", sub: "1 build at a time", at: [2, 0], small: [0, 2], state: "ok" },
          owner: { name: "Shop owner", sub: "changes a price", at: [1, 1], small: [1, 2], outside: true },
        },
        links: [
          { from: "people", to: "cache", label: "60 a second" },
          { from: "cache", to: "data", label: "1 every 3 seconds", smallLabel: "1 every 3 s" },
          { from: "owner", to: "data", label: "1. save it", smallLabel: "", way: "across", kind: "thin" },
          { from: "owner", to: "cache", label: "2. mark the copy as old", smallLabel: "2. mark old", smallWay: "down", labelSide: -1, kind: "thin" },
        ],
      },
    },
    words: [
      ["Hit rate", "The share of requests the copy answers. The rest are misses, and each miss does the slow work."],
      ["Time to live", "How long a copy is good for. People say TTL."],
      ["Cache stampede", "A copy runs out, and everyone who wanted it does the slow work at the same moment."],
      ["Stale-while-revalidate", "Give people the old copy while one request makes the new one. In a page's `Cache-Control` header it comes with a number: how long that's allowed."],
      ["Invalidation", "Removing a copy, or marking it as old, because the real thing changed."],
    ],
    gave: "Someone will see an old answer, and you've decided how old. A mistake in a copy also stays until the copy runs out. A cache is the wrong choice when an old answer costs money, like the total at a checkout. It's no help either when hardly anyone asks for the same thing twice.",
    line: "I'd keep the finished page for a few seconds, so the database builds it about 20 times a minute instead of 60 times a second. When it runs out, one request makes the new one and the rest get the old copy, so they don't all land on the database at once. The price is an answer that's a few seconds old. I'd watch the hit rate, because whatever the copy stops answering lands on the database.",
    sources: [
      ["Wikipedia, on cache stampedes", "https://en.wikipedia.org/wiki/Cache_stampede"],
      ["RFC 5861, on using old copies", "https://www.rfc-editor.org/rfc/rfc5861"],
      ["MDN, on Cache-Control", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control"],
      ["Cloudflare, on revalidation", "https://developers.cloudflare.com/cache/concepts/revalidation/"],
      ["NGINX, on its cache", "https://nginx.org/en/docs/http/ngx_http_proxy_module.html"],
    ],
  },

  code: {
    intro: "portfolio-rank keeps single answers in its database and whole pages at Cloudflare. n8builds-admin keeps most of the tiles on its front page.",
    items: [
      {
        ref: "portfolio-rank:lib/cache.ts:161-179",
        q: "An answer has run out, and 50 people ask for it at the same moment, on several servers. Which line lets only one of them do the work again?",
        right: [165],
        hint: "One of these checks only works inside a single server. Find the one that all the servers share.",
        why: [
          "Line 165 writes a row in the database that says \"I'm on it\", and only one server can. That's a **lease**, a lock that runs out by itself. Here it lasts 10 minutes, in case the server that took it dies. Line 177 does the same inside one server, which saves a trip to the database.",
          "All 50 get the old answer on line 178, together with the time it was made. This is the third setting from the simulation, and the page can say how old the answer is.",
          "One flaw: line 169 gives the lease back without checking who holds it. A refresh that takes more than 10 minutes could give back somebody else's.",
        ],
        verdict: "partly",
        gave: "When the new answer fails, the lease stays taken for the rest of the 10 minutes. So the old one lives on for that long. In return, a source that's down isn't asked again by every visitor.",
      },
      {
        ref: "portfolio-rank:worker/edge-cache.ts:233-249",
        q: "Each page is stored under a **key**: its address, plus a fingerprint of the stylesheets and scripts in the version that asked for it. During a deploy the old version still answers some requests. It makes a brand-new page for a key that belongs to the new version. Which check turns that page away?",
        right: [242],
        hint: "Every line in that list turns something away. Which one compares the key with the version that's answering?",
        why: [
          "Line 242 only lets a version store pages under its own fingerprint. You learned that with v0.13.0. For about a minute, the old version answered under the new version's key. One of its pages was kept for a day, and the stylesheet it needed was gone. That page was also marked as old, which line 241 turns away too.",
          "A key has to hold everything that changes the answer. That can be the address, the language or the version. Leave one out, and somebody gets a copy that was made for somebody else.",
        ],
        verdict: "well",
        gave: "A deploy that changes a stylesheet or a script has a new fingerprint, so it starts with an empty cache. For a while, every first visit to a page is a build.",
      },
      {
        ref: "n8builds-admin:lib/overview.ts:154-164",
        q: "You deploy one of your projects, and 5 minutes later you look at this tile. The next morning you open the page again. You get the kept tile once more while a new one is made, and it says the deploy was 5 minutes ago. Which line is to blame?",
        right: [163],
        hint: "An old tile is fine here. Find the words in it that were only true when it was made.",
        why: [
          "`timeAgo` runs while the tile is made, so \"5 min. ago\" is stored as words, and they're wrong a minute later. If the tile held the time, and the page turned it into words, even an old copy would tell the truth.",
          "Your Cloudflare page does it that way. It keeps the time next to the numbers, and it says how long ago they were updated. The tiles on the front page don't.",
        ],
        verdict: "partly",
        gave: "The page opens right away, even when GitHub is slow. The price is a tile that can be from yesterday, and nothing on it says so.",
      },
    ],
    missing: "Neither project counts how often people get the copy. portfolio-rank's notes say to look it up by hand once a week, and to worry when it's under half for the profiles. So if it dropped tomorrow, nothing would tell you until you looked. In an interview, say you'd put that number on a chart, with an alert.",
  },

  load: {
    q: "Say people open 500 pages a day on portfolio-rank. Half of those are its 5 main pages, and half are spread over 3,381 profiles. Each month your plans include some requests, some rows read, and some CPU time for building pages. Now the views grow 100 times. What runs out first?",
    hint: "A copy only helps when a second person asks for the same page while it's still good. How often does that happen on each kind of page?",
    right: "quiet",
    why: [
      "**The quiet pages.** Every profile is cleared each night, because ranks and grades can move. 250 views over 3,381 profiles means nearly every view is that profile's first of the day, and there's no copy for it.",
      "The main pages hardly notice. Each of them is built at most once in 5 minutes. That's never more than 288 times a day, whether 1,000 people open it or 10,000. The more people share a copy, the less each of them costs.",
      "And nothing breaks. By about 11 times the views, you've used up the CPU time that comes with your plan. At 100 times, the extra CPU time costs at least $0.40 a month, and the extra requests cost about $5.",
    ],
    next: [
      "Clear only the profiles that changed. The rank and the votes are what keep moving. Load those in the browser, as the page already does with your likes, and the rest of the page can stay much longer.",
      "Make a build cheaper. One takes about 350 ms of CPU time today, and your own notes aim for under 100.",
      "Chart the hit rate for each kind of page. One number for the whole site mixes the busy pages with the quiet ones, so you couldn't see which kind got worse.",
    ],
    model: {
      name: "portfolio-rank",
      calm: "Nothing is close to its limit yet. But most pages here are built for one person, and nobody else gets that copy.",
      base: { label: "Say people open this many pages a day:", unit: "pages a day", value: 500, min: 100, max: 1500, step: 100 },
      notes: "Assumes half the views go to the 5 main pages and half are spread evenly over 3,381 profiles. A profile is built once after each night's clearing and then kept all day, which is the best case. A build is 350 ms of CPU time, measured on profiles. It reads 8 rows for a profile and, say, 500 for a main page. Your limits page says the plan includes 30 million ms and 10 million requests a month. Everything on your account shares those, and this counts only these pages, so in real life less is left. The bar on the quiet pages shows how much they take of what the busy ones leave. Your notes count 45 requests for each visitor, most of them for pictures. At 2 or 3 pages each, that's about 18 a view.",
      board: {
        cols: 4,
        rows: 2,
        breakAt: 760,
        small: { cols: 2, rows: 3 },
        nodes: {
          people: { name: "Visitors", at: [0, 0], small: [0, 0], outside: true },
          asked: { name: "Requests", at: [1, 0], small: [1, 0], fill: 0 },
          busy: { name: "Busy pages", at: [2, 0], small: [0, 1], fill: 0 },
          quiet: { name: "Quiet pages", at: [2, 1], small: [1, 1], fill: 0 },
          rows: { name: "Database", at: [3, 0], small: [0, 2], fill: 0 },
        },
        links: [
          { id: "open", from: "people", to: "asked" },
          { id: "list", from: "asked", to: "busy", smallWay: "step", smallShift: [-30, 0], kind: "thin" },
          { id: "profile", from: "asked", to: "quiet", way: "down", kind: "thin" },
          { id: "read", from: "busy", to: "rows", kind: "thin" },
          { id: "look", from: "quiet", to: "rows", way: "across", smallWay: "down", kind: "thin" },
        ],
      },
      flow: [
        { link: "open", next: [1, 2] },
        { link: "list", chance: 0.2, next: [3] },
        { link: "profile", chance: 0.4, next: [4] },
        { link: "read", next: [] },
        { link: "look", next: [] },
      ],
      parts: (() => {
        const WORK = 350 * 30; // ms of CPU time in a month, for one build a day
        const each = (n) => n / 2 / 5; // views a day on one main page
        const mains = (n) => (5 * each(n)) / (1 + each(n) / 288); // good for 5 minutes, then until the next visit
        const profiles = (n) => 3381 * (1 - Math.exp(-n / 2 / 3381)); // how many get at least one visit in a day
        const builds = (f) => (n) => `${SD.num(f(n))} builds a day`;
        return {
          asked: {
            name: "The request allowance",
            what: "10 million a month",
            use: (n) => (n * 18 * 30) / 10e6,
            pays: true,
            sub: (n, u) => (u <= 1 ? `${SD.num(u * 10, 1)} of 10 million` : `$${((u - 1) * 10 * 0.3).toFixed(2)} a month`),
            no: "This one does run out, at about 37 times the views. Something else goes sooner.",
            broke: "A copy is a request too, and your plan includes 10 million a month. After that, a million more costs $0.30. Nobody waits any longer for it.",
            fix: "Pay for the extra requests",
          },
          busy: {
            name: "CPU time for busy pages",
            what: "CPU for 5 pages",
            use: (n) => (mains(n) * WORK) / 30e6,
            pays: true,
            sub: builds(mains),
            no: "At 100 times, 25,000 views a day go to these 5 pages. But each one is built at most once in 5 minutes, so that's never more than 1,440 builds a day.",
            broke: "5 pages can't need more than 1,440 builds a day.",
            fix: "Keep them for longer",
          },
          quiet: {
            name: "CPU time for quiet pages",
            what: "CPU for 3,381 profiles",
            use: (n) => (profiles(n) * WORK) / (30e6 - mains(n) * WORK), // of what the busy pages leave
            pays: true,
            sub: builds(profiles),
            broke: "Your plan includes 30 million ms a month, and that's used up now. The pages still open, and a million ms more costs $0.02.",
            fix: "Clear only the profiles that changed",
          },
          rows: {
            name: "The rows read",
            what: "500 million rows",
            use: (n) => ((profiles(n) * 8 + mains(n) * 500) * 30) / 500e6,
            sub: (n, u) => `${SD.num(u * 500)} of 500 million`,
            no: "A profile reads about 8 rows, and the 5 main pages are built at most 1,440 times a day between them. Even at 100 times that's under 30 million rows a month, and Turso's free plan includes 500 million.",
            broke: "Turso's free plan includes 500 million rows read a month.",
            fix: "Read fewer rows for each page",
          },
        };
      })(),
    },
  },

  recall: [
    {
      q: "You keep a copy of a page for 10 minutes. It gets 200 views a second and takes 3 seconds to build. Nobody has thought about the moment the copy runs out. What happens then?",
      choices: [
        { text: "About 600 builds start before the first one is done", right: true },
        { text: "200 builds start, one for each view in that second", hint: "That's one second's worth. How long does it take until there's a new copy?" },
        { text: "One build starts, and everyone else waits until it's done", hint: "Something has to tell the others to wait. Did anyone set that up?" },
        { text: "Not much, because it's only once in 10 minutes", hint: "Once can be enough. How many people come while the page is being built?" },
      ],
      why: "Everyone who comes before the first build is done finds no copy, and starts one too. 200 a second for 3 seconds is 600. Let one of them build, and give the rest the old copy.",
    },
    {
      q: "A cache in front of your database answers 99 requests in 100. After a change it answers 95. What does the database notice?",
      choices: [
        { text: "Five times the work", right: true },
        { text: "About 4% more work", hint: "Look at it from the other side. How many in 100 got through to the database before, and how many do now?" },
        { text: "Almost nothing", hint: "95 in 100 still sounds good. What about the requests that get past the cache?" },
      ],
      why: "It used to get 1 request in 100, and now it gets 5. When a cache does its job well, a small drop in the hit rate is a big jump in the work behind it.",
    },
    {
      q: "A cache keeps your page for 5 minutes. After that it may still give people the old copy for up to a day, while one request makes a new one. Nobody visits all night. What does the first visitor in the morning see?",
      choices: [
        { text: "Last night's page", right: true },
        { text: "A page from the last 5 minutes", hint: "Who would have asked for a new one during the night?" },
        { text: "A new page, after a wait", hint: "That's what happens when old copies aren't allowed. What does this setup give people instead?" },
      ],
      why: "A new copy is only made when somebody asks. portfolio-rank's home page works like this. On a busy page nobody notices. On a quiet one the first visitor gets hours-old news, so put the time it was made on the page.",
    },
    {
      q: "Your page starts with \"Hi, Anna\". You put a cache in front of it that stores each page under its address. What goes wrong first?",
      choices: [
        { text: "The next visitor gets a page that greets them as Anna", right: true },
        { text: "Nothing, because the page knows who's signed in", hint: "The cache answers before your code runs. What does it look at to choose a copy?" },
        { text: "Nobody gets the copy, because every page is different", hint: "You know that they're different. What does the cache compare?" },
      ],
      why: "A cache gives the same copy to everyone who asks for the same key, and here the key is only the address. Keep what belongs to one person out of the shared page, and load it on its own.",
    },
    {
      q: "You swap a picture for one with a new file name, and delete the old file. A cache keeps your pages for up to 8 days. What do some visitors see?",
      choices: [
        { text: "A page with a broken picture, for up to 8 days", right: true },
        { text: "The old picture, until the page is built again", hint: "A kept page only holds the picture's address. What's at that address now?" },
        { text: "The new picture, because pictures load on their own", hint: "They do. Which address does the kept page give the browser?" },
      ],
      why: "The kept page still points at the old file. So whatever a copy points at has to live longer than the copy can. This happened on portfolio-rank, and now it keeps old pictures for 14 days.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "A shop's product page shows a description, a price and how many are left. It gets 200 views a second. What do you keep a copy of, and for how long?",
    facts: [
      "Building the page takes the database 100 ms, and it can do 10 at once.",
      "The description hardly ever changes, and the price changes about once a week.",
      "The number left changes a few times a minute, with every sale.",
    ],
    options: [
      { text: "Keep nothing, so it's always right", reply: "200 a second at 100 ms each is 20 builds at once, and the database can do 10. And the number left is already old by the time someone has read it." },
      { text: "Keep the page for an hour, and clear it when something changes", reply: "It works for the price. But every sale changes the number left, so you'd clear the page a few times a minute. If one clearing gets lost, the wrong price stays for an hour." },
      { text: "Keep the page for 5 seconds, and read both numbers again at the checkout", reply: "The page can be 5 seconds behind, and the one place where that costs money looks for itself." },
      { text: "Keep the description for an hour, and read the price and the number on every view", reply: "A good answer if those two are cheap to read. That's still 200 reads a second, so say what one costs, and what happens on a day with ten times the visitors." },
    ],
    best: 2,
    points: [
      "Said how old each part of the page may be, and why.",
      "Worked out what your choice leaves for the database to do, as a number.",
      "Said what happens at the moment the copy runs out.",
      "Checked the price again where being wrong costs money.",
      "Said how you'd notice that the cache has stopped helping.",
    ],
    model: [
      "The description can be hours old and the price a few seconds. The number left is a guess by the time anyone has read it. So I'd keep the whole page for 5 seconds. That's about 17,000 builds a day, where keeping nothing would be 17 million.",
      "When the copy runs out, one request makes the new page and the rest get the old one. Otherwise about 20 builds start at once, which is twice what the database can do.",
      "At the checkout I read the price and the number from the database. If the price has changed in those seconds, I show the new one and say so. That's what I give up: a few people see a price that has just changed.",
      "I'd watch the number of builds a minute, which should be 12. At 200 the hit rate would still be 98 in 100, but the database would be doing 17 times the work.",
    ],
  },

  say: {
    question: "Your home page is slow and you want to add a cache. Walk me through it.",
    push: "A customer changed their name and still sees the old one. What happened, and what do you do about it?",
    points: [
      "What's slow, how often it's read and how often it changes, before adding anything.",
      "What you keep, where, and under which key. Nothing about one person goes into a shared copy.",
      "How long you keep it, as a number, with a reason.",
      "What happens when it runs out in front of a crowd: one build, and the rest get the old copy.",
      "What it costs: for that long, people can see something old.",
      "The old name was in a copy. Clear every copy that holds it when it's saved, and know all the places that keep one.",
      "How you'd notice trouble, such as a hit rate that drops from 99 to 95 in 100.",
    ],
    model: [
      "First I'd find out what's slow. Say the page takes 2 seconds because of one big query. It's read 50 times a second, and what's on it changes a few times an hour. That's a good page to cache. If it were different for every person, it wouldn't be.",
      "I'd keep the finished page for a minute, stored under its address. The name and the basket load on their own, so the copy is the same for everyone. The database goes from 50 builds a second to about 1 a minute.",
      "When the copy runs out, about 100 people would start a build before the first one is done. So one request makes the new page, and the rest get the old copy meanwhile.",
      "The price is that someone can see a page that's a minute old. For a home page that's fine. For a total at the checkout I'd ask the database.",
      "The customer's name was in a copy somewhere. It could be in the browser, in a cache in front of the site, or in the app itself. When a name is saved, I'd clear every copy that holds it, and show the person what they just typed right away. Better still, I'd keep names out of shared pages.",
      "I'd put the hit rate on a chart with an alert. A drop from 99 in 100 to 95 sounds small, but it's five times the work for the database.",
    ],
  },
};
