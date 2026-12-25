SD.lessons.queues = {
  title: "Queues",
  ask: "What do you do when more arrives than you can handle?",
  from: "From mailroom.",
  minutes: 40,

  guess: {
    scene: "Every email you send brings back a **delivery report** that says what became of it. 50 of them arrive each second, all day long. Your **workers**, the programs that handle them, can do 40 a second, and the rest get lost. So you put a **queue** in front, where reports wait their turn.",
    q: "An hour later, how long does a new report wait in the queue?",
    hint: "Every second, 50 go in and 40 come out. How many are in there after an hour?",
    choices: [
      { text: "About 15 minutes, and it's still growing", right: true },
      { text: "A few seconds, because the queue evens things out", hint: "It evens out a busy spell. When does this one end?" },
      { text: "About a minute, and it stays at that", hint: "For the wait to stay the same, how many would have to come out each second?" },
      { text: "No time at all, now that nothing gets lost", hint: "Nothing is lost. So where are the ones the workers haven't gotten to yet?" },
    ],
    why: "10 more arrive each second than you can handle. After an hour that's 36,000 reports, and at 40 a second they take 15 minutes to get through. Nothing is lost and nothing fails. All the queue did was hide that you're too slow.",
  },

  sim: {
    intro: "A **digest** is one email to a lot of people, so its delivery reports come back all at once. Say a worker needs 200 ms for each one, a fifth of a second. The last 20 ms of that is in the database, which does one at a time. This sender never tries again, so a report that nobody takes is gone.",
    goals: [
      ["lost", "Send a digest and lose some of its reports."],
      ["kept", "Send it again and lose none."],
      ["behind", "Find a steady rate where the queue never catches up."],
      ["flat", "Keep adding workers until one more changes nothing."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "Delivery reports, a queue you can switch on, workers, and one database",
          scope: { series: [["in", "Arriving", "#8cc4ff"], ["out", "Handled", "#ffe48a"]], points: 300, max: 50, unit: " a second" },
        },
        (rig) => {
          const { h, s } = SD;
          const WORK = 0.18; //  seconds a worker spends on a report by itself
          const WRITE = 0.02; // seconds the database then needs, one report at a time
          const DIGEST = 300; // reports from one digest
          const RUSH = 150; //   how many of those arrive in a second
          const CREW = 20; //    the most workers you can have
          const PITCH = 10; //   pixels from one square to the next
          const TIE = 1e-6; //   two things this close together happen at the same moment

          /* ----- the model. It plays one event after another, so every speed comes out of it ----- */
          let now, arriveAt, rush, line, first, desk, writeUntil, crew, lost, slowest, done, writing;

          const waiting = () => line.length - first;
          const gap = () => 1 / (rate.value + (rush > 0 ? RUSH : 0));
          const handled = (seconds) => done.filter((t) => t > now - seconds + TIE).length / seconds;
          const take = (w, at) => Object.assign(w, { state: "work", until: now + WORK, at });
          function free(w) {
            if (w.leaving) crew.splice(crew.indexOf(w), 1);
            else if (waiting()) take(w, line[first++]);
            else w.state = "idle";
          }
          function hire(n) {
            for (const w of crew) w.leaving = false;
            while (crew.length < n) {
              const w = { state: "idle", work: 0, line: 0, busy: 0, stuck: 0 };
              crew.push(w);
              free(w);
            }
            for (const w of [...crew].reverse().slice(0, crew.length - n)) {
              if (w.state === "idle") crew.splice(crew.indexOf(w), 1);
              else w.leaving = true;
            }
          }
          function run(until) {
            for (;;) {
              let t = until;
              let what = null;
              for (const w of crew) if (w.state === "work" && w.until < t) [t, what] = [w.until, w];
              if (desk.length && writeUntil < t) [t, what] = [writeUntil, "written"];
              /* A worker who is done just as a report arrives is free to take it. */
              if (arriveAt < t - TIE) [t, what] = [arriveAt, "a report"];
              t = Math.max(t, now);
              for (const w of crew) if (w.state !== "idle") w[w.state] += t - now;
              if (desk.length) writing += t - now;
              now = t;
              if (!what) return;
              if (what === "a report") {
                if (rush > 0 && (rush -= RUSH / (rate.value + RUSH)) <= 0) {
                  rush = 0;
                  touch(told ? "" : poked);
                }
                const w = crew.find((x) => x.state === "idle");
                if (w) take(w, now);
                else if (queue.on) line.push(now);
                else lost++;
                arriveAt = now + gap();
              } else if (what === "written") {
                const w = desk.shift();
                slowest = Math.max(slowest, now - w.at);
                done.push(now);
                free(w);
                if (desk.length) writeUntil = now + WRITE;
              } else {
                what.state = "line";
                desk.push(what);
                if (desk.length === 1) writeUntil = now + WRITE;
              }
            }
          }

          /* ----- the picture: one square for each report ----- */
          const block = (big, small, body, style) => h("div", { style: { minWidth: 0, ...style } }, big, small, body);
          const big = () => h("b", { style: { display: "block", font: "700 20px/1.25 var(--display)" } });
          const small = () => h("span", { style: { display: "block", font: "500 14.5px/1.35 var(--body)", marginBottom: "7px" } });
          const text = (el, words, color = "") => {
            if (el.textContent !== words) el.textContent = words;
            if (el.style.color !== color) el.style.color = color;
          };
          const pipe = (w, tall, d) => s("svg", { width: w, height: tall, "aria-hidden": "true", style: "display: block" }, s("path", { d, fill: "#8cc4ff" }));

          const pileBig = big();
          const pileSmall = small();
          const squares = s("svg", { "aria-hidden": "true", style: "display: block; width: 100%" });
          const empty = h("span", { style: { position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", padding: "0 12px", font: "500 15px/1.35 var(--body)", color: "var(--plate-soft)" } });
          const tray = h("div", { style: { position: "relative", padding: "2px 5px", borderRadius: "6px" } }, squares, empty); // as tall as the two boxes beside it
          const pile = block(pileBig, pileSmall, tray);

          const crewBig = big();
          const crewSmall = small();
          const cells = Array.from({ length: CREW }, () => h("i", { style: { borderRadius: "3px" } }));
          const crewBlock = block(crewBig, crewSmall, h("div", { "aria-hidden": "true", style: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gridAutoRows: "22px", gap: "6px 5px", height: "106px" } }, cells));

          const dataSmall = small();
          dataSmall.style.whiteSpace = "nowrap";
          const bar = h("i", { style: { display: "block", height: "100%", borderRadius: "4px" } });
          const dataBox = h(
            "div",
            { style: { height: "106px", border: "2px solid var(--plate-ink)", borderRadius: "6px", padding: "9px 10px 10px", display: "flex", flexDirection: "column", justifyContent: "space-between", font: "500 14.5px/1.35 var(--body)" } },
            "One at a time, 20 ms each",
            h("div", { style: { height: "8px", borderRadius: "4px", background: "color-mix(in srgb, var(--plate-ink) 22%, transparent)" } }, bar),
          );
          const dataBlock = block(Object.assign(big(), { textContent: "Database" }), dataSmall, dataBox);

          const across = () => pipe(26, 106, "M0 49 H13 V41 L26 53 L13 65 V57 H0 Z");
          const [toCrew, toData] = [across(), across()];
          const down = pipe(24, 24, "M8 0 H16 V11 H24 L12 24 L0 11 H8 Z");
          const picture = h("div", { style: { display: "grid", alignItems: "end", gap: "10px 8px", padding: "13px 16px 16px", borderRadius: "6px", background: "var(--plate)", color: "var(--plate-ink)" } }, pile, toCrew, down, crewBlock, toData, dataBlock);
          rig.el.insertBefore(picture, rig.el.firstChild);
          const status = rig.el.querySelector(".status");

          let columns = [];
          let rows = 10;
          let narrow = false;
          let room = 0;
          function layout() {
            narrow = picture.clientWidth < 590;
            rows = narrow ? 12 : 10;
            picture.style.gridTemplateColumns = narrow ? "128px 26px minmax(0, 1fr)" : "minmax(0, 1fr) 26px 139px 26px 128px";
            picture.style.columnGap = narrow ? "5px" : "8px";
            pile.style.gridColumn = down.style.gridColumn = narrow ? "1 / -1" : "";
            toCrew.style.display = narrow ? "none" : "block";
            down.style.display = narrow ? "block" : "none";
            down.style.marginLeft = "8px";
            /* Room for the longest thing it says, so the controls don't move under your finger. */
            status.style.minHeight = narrow ? "6.8em" : "4.1em";
            const width = squares.clientWidth;
            const tall = rows * PITCH - 2;
            const count = Math.max(1, Math.floor((width + 2) / PITCH));
            room = count * rows;
            squares.setAttribute("height", tall);
            columns = Array.from({ length: count }, (_, i) => {
              const x = narrow ? i * PITCH + 4 : width - i * PITCH - 4;
              return { full: -1, el: s("line", { x1: x, x2: x, y1: tall, y2: tall, "stroke-width": 8, "stroke-dasharray": "8 2" }) };
            });
            squares.replaceChildren(...columns.map((c) => c.el));
            draw();
          }

          const people = (n) => `${n} worker${n === 1 ? "" : "s"}`;
          const age = (t) => (t < 90 ? `${Math.round(t)} second${Math.round(t) === 1 ? "" : "s"}` : t < 7200 ? `${Math.round(t / 60)} minutes` : `${Math.round(t / 3600)} hours`);
          /** Fresh reports are pale. They darken as they wait. */
          const tint = (t) => (t < 10 ? `color-mix(in srgb, var(--amber) ${Math.round(t * 10)}%, #fff3c4)` : `color-mix(in srgb, #c25a12 ${Math.min(100, Math.round((t - 10) * 2))}%, var(--amber))`);

          let drawnAt = 0;
          function draw() {
            const n = queue.on ? waiting() : lost;
            columns.forEach((c, i) => {
              const full = Math.max(0, Math.min(rows, n - i * rows));
              const color = !full ? "" : queue.on ? tint(now - line[first + i * rows + (full >> 1)]) : "#ff6f5b";
              if (full !== c.full) c.el.setAttribute("y2", rows * PITCH - full * PITCH);
              c.el.style.display = full ? "" : "none";
              if (color && color !== c.color) c.el.setAttribute("stroke", color);
              /* The far end fades when there are more than fit. */
              c.el.setAttribute("opacity", n > room && i > columns.length - 4 ? (columns.length - i) / 4 : 1);
              Object.assign(c, { full, color });
            });
            tray.style.border = queue.on ? "2px solid var(--plate-soft)" : "2px dashed var(--plate-soft)";
            toCrew.style.visibility = down.style.visibility = queue.on ? "" : "hidden";
            text(empty, n ? "" : queue.on ? "The line is empty" : "No queue");
            text(pileBig, `${SD.num(n)} ${queue.on ? "waiting" : "turned away"}`, !queue.on && n ? "#ff8d7c" : "");
            text(pileSmall, queue.on ? (n ? `The oldest has waited ${age(now - line[first])}` : "They wait here when all are busy") : "Nowhere to wait when all are busy");

            const passed = now - drawnAt;
            drawnAt = now;
            crew.forEach((w) => {
              const k = passed > 0 ? 0.2 : 0;
              w.busy += k * (Math.min(1, w.work / (passed || 1)) - w.busy);
              w.stuck += k * (Math.min(1, w.line / (passed || 1)) - w.stuck);
              w.work = w.line = 0;
            });
            cells.forEach((c, i) => {
              const w = crew[i];
              const a = w ? Math.round(w.busy * 20) * 5 : 0;
              const b = w ? Math.min(100, a + Math.round(w.stuck * 20) * 5) : 0;
              const look = w ? `linear-gradient(0deg, var(--lamp) ${a}%, var(--amber) ${a}% ${b}%, transparent ${b}%)` : "none";
              if (look === c.look) return;
              c.look = look;
              c.style.background = look;
              c.style.border = w ? "2px solid var(--plate-soft)" : "2px dotted color-mix(in srgb, var(--plate-ink) 22%, transparent)";
            });
            text(crewBig, people(workers.value));
            text(crewSmall, `Doing ${Math.round(handled(2))} a second`);

            share += (passed > 0 ? 0.12 : 0) * (Math.min(1, writing / (passed || 1)) - share);
            stuck += (passed > 0 ? 0.12 : 0) * (Math.max(0, desk.length - 1) - stuck);
            writing = 0;
            const full = share > 0.97;
            const used = Math.round(share * 20) * 5;
            text(dataSmall, full ? `Full${stuck > 0.8 ? `, ${Math.round(stuck)} in line` : ""}` : `${used}% busy`, full ? "#ffc65c" : "");
            bar.style.width = `${used}%`;
            bar.style.background = full ? "var(--amber)" : "var(--lamp)";
          }
          let share = 0;
          let stuck = 0;

          /* ----- what the learner does ----- */
          rig.button("Send a digest", sendDigest, true);
          const queue = rig.add(SD.toggle({ label: "Put a queue in front", on: false, onchange: () => fresh() }));
          const rate = rig.add(
            SD.slider({
              label: "Steady arrivals:",
              min: 5,
              max: 80,
              step: 5,
              value: 10,
              show: (v) => `${v} a second`,
              onchange: () => {
                arriveAt = Math.min(arriveAt, now + gap());
                touch("rate");
              },
            }),
          );
          const workers = rig.add(
            SD.slider({
              label: "Workers:",
              min: 1,
              max: CREW,
              value: 6,
              onchange: (n) => {
                touch(n > crew.filter((w) => !w.leaving).length ? "more" : "fewer");
                hire(n);
              },
            }),
          );

          /* ----- what it says, from what it measured since you last touched something ----- */
          let touched, before, poked, told, measured, trend, settled, flat, digest, sent, best, last;
          const speeds = new Map(); // workers: how many a second they handled with a line waiting

          function touch(what) {
            touched = now;
            before = queue.on ? waiting() : lost;
            poked = what;
            told = !what;
            measured = trend = settled = flat = false;
          }
          function fresh() {
            now = drawnAt = rush = first = lost = slowest = writing = share = stuck = best = 0;
            [line, desk, crew, done] = [[], [], [], []];
            digest = false;
            hire(workers.value);
            arriveAt = gap();
            touch("");
            rig.scope.clear();
            draw();
            rig.say(
              queue.on
                ? `Now a report that finds everyone busy waits in line. ${sent ? "Send the same digest again." : "Send a digest and see."}`
                : `${rate.value} reports arrive each second, and there ${workers.value === 1 ? "is" : "are"} ${people(workers.value)} to take them. There's no queue, so a report that finds everyone busy is turned away.`,
            );
          }
          function sendDigest() {
            if (!digest) slowest = best = 0;
            digest = sent = true;
            rush += DIGEST;
            arriveAt = Math.min(arriveAt, now + gap());
            touch("");
            const able = Math.min(workers.value / (WORK + WRITE), 1 / WRITE) * (DIGEST / RUSH);
            rig.say(
              queue.on
                ? `${DIGEST} reports in ${DIGEST / RUSH} seconds. None are turned away. They wait in line, and the workers carry on at their own speed.`
                : `${DIGEST} reports in ${DIGEST / RUSH} seconds, and ${people(workers.value)} can take ${SD.num(able)} in that time.`,
            );
          }

          function judge() {
            const calm = now - touched;
            const n = workers.value;
            if (digest) best = Math.max(best, Math.round(handled(2)));
            if (rush) return;
            if (digest && queue.on && !waiting()) {
              digest = false;
              told = measured = trend = settled = true;
              rig.say(`**None lost.** The slowest one waited ${age(slowest)}, and the workers never went faster than ${best} a second. A queue turns a spike into a wait.`);
              return reach("kept");
            }
            if (digest && !queue.on && calm > 1) {
              digest = false;
              told = true;
              poked = "";
              rig.say(`**${SD.num(lost)} reports are gone.** The sender won't try again, so you'll never know which of those emails didn't arrive.`);
              return reach("lost");
            }
            /* Soon after a slider stops, so that what's on the screen is never about the old numbers.
               A digest with no queue has its own result coming, and that comes first. */
            if (!told && calm > 0.5 && (queue.on || !digest)) {
              told = true;
              if (!queue.on) before = lost;
              const what = poked === "rate" ? `${rate.value} reports arrive each second` : `there ${n === 1 ? "is" : "are"} ${people(n)}`;
              rig.say(`Now ${what}. Watch ${!queue.on ? "how many are turned away" : poked === "rate" ? "the line" : "how many get handled"}.`);
            }
            if (!queue.on) {
              if (!trend && calm > 4 && lost - before >= 9) {
                trend = true;
                rig.say(`**${rate.value} arrive each second, and ${people(n)} can't take them all.** The rest are turned away, every second of the day.`);
              } else if (!trend && calm > 3 && poked && lost === before) {
                trend = true;
                rig.say(`${rate.value} arrive each second, and ${people(n)} can take them all. None are turned away.`);
              }
              return;
            }
            const left = waiting();
            if (!measured && calm > 3.2 && left > n) {
              measured = true;
              const speed = Math.round(handled(2));
              const twin = [...speeds].find(([k, v]) => k !== n && Math.abs(v - speed) <= 1);
              if (twin) {
                flat = true;
                rig.say(`**${n} workers handle ${speed} a second, and so did ${twin[0]}.** The database needs 20 ms for each one, so ${speed} is its limit. More workers only make a longer line there.`);
                reach("flat");
              } else if (last && last !== n) rig.say(`${people(n)} can handle ${speed} a second. With ${last} it was ${speeds.get(last)}.`);
              speeds.set(n, speed);
              last = n;
            }
            if (!settled && calm > 2.5 && !left && poked) {
              settled = measured = trend = true;
              rig.say(
                before
                  ? `**The line is gone.** ${rate.value} arrive each second, and ${people(n)} can keep up.`
                  : poked === "more"
                    ? "The line is empty, so the extra workers have nothing to do. Turn up the arrivals and try again."
                    : `${rate.value} arrive each second, and ${people(n)} can keep up. None have to wait.`,
              );
            }
            if (!trend && calm > 6.5 && left > n) {
              trend = true;
              const growth = (left - before) / calm;
              const speed = Math.round(handled(2));
              const extra = speed - rate.value;
              if (growth > 1) {
                if (!flat) rig.say(`**${rate.value} arrive each second and ${speed} are handled.** The line grows by ${-extra} a second, and nobody gets an error. After an hour, a new report would wait ${age((-extra * 3600) / speed)}.`);
                reach("behind");
              } else if (flat) return;
              else if (growth > -1) rig.say(`${rate.value} arrive each second and ${speed} are handled. There's nothing to spare, so the line never gets any shorter.`);
              else if (left > extra * 2) rig.say(`${rate.value} arrive each second and ${speed} are handled. That's ${extra} to spare, so the line will be gone in about ${age(left / extra)}.`);
            }
          }

          new ResizeObserver(() => picture.clientWidth && layout()).observe(picture);
          fresh();
          let sinceDraw = 0;
          let sincePush = 0;
          return {
            tick(dt) {
              run(now + dt);
              if (first > 4000) [line, first] = [line.slice(first), 0];
              while (done.length && done[0] < now - 5) done.shift();
              if ((sinceDraw += dt) > 0.05) {
                sinceDraw = 0;
                draw();
              }
              if ((sincePush += dt) > 0.1) {
                sincePush = 0;
                rig.scope.push({ in: rate.value + (rush ? RUSH : 0), out: handled(1) });
                judge();
              }
            },
            reset() {
              queue.set(false, true);
              sent = false;
              rate.set(10);
              workers.set(6);
              speeds.clear();
              last = 0;
              fresh();
            },
          };
        },
      ),
  },

  why: {
    lead: "A queue turns \"too many right now\" into \"a bit later\". It can't help when more keeps arriving than you can handle.",
    body: [
      "It works because of bursts. A digest brings hundreds of reports in a few seconds, and then it's quiet. Without a queue you need enough workers for the busiest second. With one, you need a bit more than the average, and the line takes care of the rest.",
      "The line only gets shorter if you have some speed to **spare**. Say 25 arrive each second and you can handle 30. If the workers are down for an hour, 90,000 are waiting when they come back. You clear 5 of those a second, so it takes 5 hours.",
      "When more arrives than you can handle, the wait grows for as long as that lasts. And nothing tells you, because nothing fails. So the number to watch is how long the oldest message has waited. A thousand waiting may be a second's work or a day's.",
      "Adding workers helps until something behind them is full. After that they stand in line there, and each one gets slower. Before you add more, find out what they're waiting for.",
    ],
    draw: {
      caption: "Write a rate on every line. Where more goes in than comes out, something is piling up.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        boxWidth: 130,
        breakAt: 760,
        nodes: {
          from: { name: "Email provider", sub: "sends reports", at: [0, 0], small: [0, 0], outside: true },
          queue: { name: "Queue", sub: "takes the spike", at: [1, 0], small: [0, 1], state: "busy", fill: 0.6 },
          work: { name: "Workers", sub: "6 of them", at: [2, 0], small: [0, 2], state: "ok" },
          data: { name: "Database", sub: "limit: 50", at: [3, 0], small: [1, 2], state: "ok", fill: 0.6 },
          dead: { name: "Dead-letter queue", sub: "kept failing", at: [1, 1], small: [1, 1] },
        },
        links: [
          { from: "from", to: "queue", label: "160 a second" },
          { from: "queue", to: "work", label: "30 a second" },
          { from: "work", to: "data", label: "30 a second", smallLabel: "30" },
          { from: "queue", to: "dead", kind: "thin" },
        ],
      },
    },
    words: [
      ["Backlog", "The messages that are waiting. Ask how old the oldest one is."],
      ["Consumer", "Another name for a worker: the code that takes messages off a queue and handles them. The side that puts them in is the producer."],
      ["Acknowledge", "To tell the queue you're done with a message, so it doesn't hand it out again. People say \"ack\"."],
      ["Dead-letter queue", "Where a message goes after too many failed tries, so it isn't lost and doesn't hold up the rest."],
      ["At least once", "What many queues promise, Cloudflare's too: every message arrives, and now and then one arrives twice. So handling it twice has to be harmless."],
    ],
    gave: "You give up the answer. Whoever sent the message only hears that it's in line, and has to look somewhere else later to see if it worked. You also get one more thing to run, messages that can arrive twice, and a place where being too slow doesn't show.",
    line: "The reports come in bursts and nobody is waiting for them, so I'd put a queue in front. Then I size the workers for a bit more than the average. It costs me a delay, and a repeat now and then. It also hides overload, so I'd put an alert on how long the oldest message has waited.",
    sources: [
      ["Microsoft, on queues for load leveling", "https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling"],
      ["Google's SRE book, on overload", "https://sre.google/sre-book/addressing-cascading-failures/"],
      ["Cloudflare Queues limits", "https://developers.cloudflare.com/queues/platform/limits/"],
      ["Queues delivery guarantees", "https://developers.cloudflare.com/queues/reference/delivery-guarantees/"],
      ["Dead-letter queues", "https://developers.cloudflare.com/queues/configuration/dead-letter-queues/"],
    ],
  },

  code: {
    intro: "Delivery reports reach mailroom through a queue. The emails it sends don't go through one.",
    items: [
      {
        ref: "mailroom:src/index.ts:216-226",
        q: "The queue hands over 25 reports in one batch. The third says an email **bounced**, which means the address didn't accept it. mailroom has to tell an app about that, and the app takes a minute to answer. Which line makes the other 22 wait?",
        right: [219, 217],
        hint: "Nothing here is slow by itself. Look for the place where it stops until something else has finished.",
        why: [
          "The loop waits for each report before it starts the next one. So one slow app holds up reports that belong to all the others. Nothing here puts a limit on that, so it can last until Cloudflare stops the run after 15 minutes.",
          "The rest is done well. Line 220 marks each report as done by itself, and line 223 sends back only the one that failed. It also waits longer after each try: 2 minutes, then 4, then 8. That gives a struggling app some room.",
        ],
        verdict: "partly",
        gave: "One at a time is easy to follow and easy on the database. The price is that the slowest app sets the pace for everyone.",
      },
      {
        ref: "mailroom:deployments/n8builds/wrangler.jsonc:45-56",
        q: "One of your apps is broken for a whole day. Each time mailroom tells it about a bounce, that fails, and the report goes back in the queue. Which line decides where those reports end up?",
        right: [53],
        hint: "First it tries again, up to a limit. What happens after the last try?",
        why: [
          "After 8 more tries, over about 4 hours, a report moves to the **dead-letter queue**, a second queue for the ones that keep failing. Without this line, Cloudflare would delete it. mailroom has already stored the report and stopped mailing a dead address, so only one thing is lost: the app never hears.",
          "But nothing reads that queue yet, and your README says so. It also says a report stays there until you look, and Cloudflare's documentation says 4 days. So you have 4 days to notice, and nothing tells you to look.",
        ],
        verdict: "partly",
        gave: "Finding out in time. A failure can be deleted before anyone has seen it. An alert when something lands there would fix that.",
      },
      {
        ref: "mailroom:src/send.ts:217-239",
        q: "Sending goes the other way, and there's no queue. An app asks for an email and waits for the answer. Which line is it waiting on?",
        right: [219],
        hint: "Look for the call that leaves mailroom.",
        why: [
          "The app waits until the email provider takes the email or refuses it, so it hears that answer at once. A queue could only say \"it's in line\". For a sign-in page, the real answer is worth the wait.",
          "The price comes with a digest. If an app asks for 500 emails at once, every one its caps allow goes to the provider within seconds. Nothing here slows them down, and whatever gets refused is the app's job to send again.",
        ],
        verdict: "partly",
        gave: "Smooth bursts, and tries that repeat by themselves. In return, every app hears what really happened, and mailroom never has to store the text of an email.",
      },
    ],
  },

  load: {
    q: "Say nothing limits how much you send, and a digest to 1,000 people brings 1,000 reports back within a minute. At 100 times that, which part can't keep up first?",
    hint: "100,000 reports in a minute is about 1,700 a second. Turn that into each part's own unit.",
    right: "speed",
    why: [
      "**The database.** 1,700 reports a second, with 2 queries for each, is more than 3,000 queries a second. One D1 database can do about 1,000 if each takes a millisecond.",
      "And yet no report is lost. They wait in the queue, and the database gets through all of them in 200 seconds. The last one is a bit over two minutes late, and nobody was waiting for it.",
      "What suffers is everything else that uses that database. Each email you send in those minutes needs about 12 queries, and every one of them stands in the same line.",
    ],
    next: [
      "Limit how many workers run at once, so the reports never take more than half of the database. They'll wait longer, and that's fine.",
      "Write several reports with each query. mailroom gets up to 25 at a time and writes them one by one.",
      "Put an alert on how long the oldest report has waited. That's how you'd find out the line has stopped getting shorter.",
    ],
    model: {
      name: "The report queue",
      calm: "A digest to 1,000 people is nothing. It's over in a minute, and everything has room to spare.",
      base: { label: "Say a digest goes to this many people:", unit: "reports in the busiest minute", value: 1000, min: 200, max: 3000, step: 200 },
      notes: "Assumes one report for each email, all within a minute. For each report: 20 ms of a worker's time, 2 queries at 1 ms, and 400 bytes kept for 180 days, with one digest a day. The simulation was 10 times slower than this, so that you could watch it.",
      board: {
        cols: 4,
        rows: 2,
        breakAt: 760,
        small: { cols: 2, rows: 3 },
        nodes: {
          from: { name: "Email provider", at: [0, 0], small: [0, 0], outside: true },
          queue: { name: "Queue", at: [1, 0], small: [0, 1], fill: 0 },
          work: { name: "Workers", at: [2, 0], small: [0, 2], fill: 0 },
          speed: { name: "Database", at: [3, 0], small: [1, 2], fill: 0 },
          size: { name: "Storage", at: [3, 1], small: [1, 1], fill: 0 },
        },
        links: [
          { id: "report", from: "from", to: "queue" },
          { id: "batch", from: "queue", to: "work" },
          { id: "write", from: "work", to: "speed" },
          { id: "keep", from: "speed", to: "size", kind: "thin" },
        ],
      },
      flow: [{ link: "report" }, { link: "batch" }, { link: "write" }, { link: "keep", next: [] }],
      parts: {
        queue: {
          name: "The queue",
          what: "5,000 a second",
          use: (n) => n / 60 / 5000,
          sub: (n) => `${SD.num(n / 60)} of 5,000 a second`,
          no: "1,700 a second go in, and one queue takes 5,000 a second. It's made for this.",
          broke: "One queue takes up to 5,000 messages a second.",
          fix: "Split the reports over two queues",
        },
        work: {
          name: "The workers",
          what: "up to 250 at once",
          use: (n) => ((n / 60) * 0.02) / 250,
          sub: (n) => `${SD.num(Math.max(1, (n / 60) * 0.02))} of 250`,
          no: "One worker does 50 reports a second at 20 ms each, so you'd need about 33. Cloudflare can run up to 250 at once.",
          broke: "Cloudflare runs up to 250 workers at once for one queue.",
          fix: "Make each report quicker to handle",
        },
        speed: {
          name: "The database",
          what: "1,000 queries a second",
          use: (n) => ((n / 60) * 2) / 1000,
          sub: (n) => `needs ${SD.num((n / 60) * 2)} of 1,000`,
          broke: "The reports wait in the queue, which is what it's for. But every email you're sending uses the same database, and it does one query at a time.",
          fix: "Run fewer workers at once",
        },
        size: {
          name: "Storage",
          what: "10 GB in one database",
          use: (n) => (n * 180 * 400) / 10e9,
          sub: (n) => `${SD.num((n * 180 * 400) / 1e9, 1)} of 10 GB`,
          no: "100,000 reports a day at 400 bytes, kept for 180 days, is about 7 GB. That's close, and it still fits in 10.",
          broke: "One D1 database holds 10 GB, and the reports stay for 180 days.",
          fix: "Keep the reports for a month",
        },
      },
    },
  },

  recall: [
    {
      q: "40 jobs arrive every second, all day, and your workers can do 30. You put a queue in front. What happens?",
      choices: [
        { text: "The wait grows for as long as that goes on", right: true },
        { text: "It evens out once the queue has had time to settle", hint: "Every second, 40 go in and 30 come out. What would make it settle?" },
        { text: "The senders slow down to match the workers", hint: "The queue takes whatever it's given. Who would tell the senders to slow down?" },
        { text: "Jobs start to get lost right away", hint: "What does a queue do with a job that nobody can take yet?" },
      ],
      why: "A queue helps with a burst that ends. When too much keeps arriving, you have to handle more, or take in less.",
    },
    {
      q: "You double the workers behind a queue, and it goes no faster. What do you look at first?",
      choices: [
        { text: "What the workers are waiting for, such as the database", right: true },
        { text: "Whether the queue itself is big enough to hold the work", hint: "Would a bigger queue make anything come out of it faster?" },
        { text: "Whether double was enough", hint: "Double the workers gave you nothing. What would four times give you?" },
      ],
      why: "More workers help until something behind them is full. After that they only make a longer line there.",
    },
    {
      q: "Your workers were down for an hour. 20 jobs arrive each second, and the workers can do 30. How long until the line is gone?",
      choices: [
        { text: "About two hours", right: true },
        { text: "About 40 minutes", hint: "That's right if nothing new arrives while they catch up. What happens to the new ones?" },
        { text: "About an hour, the same as they were down", hint: "How many are waiting, and how many of those can they clear each second on top of the new ones?" },
      ],
      why: "An hour at 20 a second is 72,000 jobs. The workers do 30 a second, and 20 of those are new, so 10 are left for the old ones. That's 7,200 seconds.",
    },
    {
      q: "You can put one alert on a queue. Which number do you choose?",
      choices: [
        { text: "How long the oldest message has waited", right: true },
        { text: "How many messages are waiting", hint: "Is 1,000 a lot? What would you need to know to say?" },
        { text: "How many errors the workers have", hint: "The queue is falling behind and every job works. How many errors is that?" },
        { text: "How many messages arrive each second", hint: "Twice as many arrive today. Is that a problem?" },
      ],
      why: "A thousand waiting can be a second's work or a day's. The age tells you what the people behind those messages feel.",
    },
    {
      q: "One message fails every time you try it. What should happen to it in the end?",
      choices: [
        { text: "It moves to a separate queue, and someone is told", right: true },
        { text: "It's tried again for as long as it takes to work", hint: "It fails every time. What does it cost to keep trying?" },
        { text: "It's thrown away, so the others can go on", hint: "How would you find out what was in it?" },
      ],
      why: "That's a dead-letter queue. It only works if somebody looks in it, so put an alert on it too.",
    },
  ],

  exercise: {
    kind: "sketch",
    q: "mailroom sends each email while the app waits. Draw a version where the emails go through a queue. After too many failed tries, the queue puts an email somewhere else. Show where it goes, who finds out, and what writes down that an email was sent. Draw each line the way the message goes.",
    parts: ["App", "Queue", "Worker", "Email provider", "Database", "Dead-letter queue", "Alert"],
    need: [
      ["App", "Queue", "The app hands the email over and is free again. All it hears is that the email is in line."],
      ["Queue", "Worker", "The worker takes the next one when it's ready, so a digest can't flood it."],
      ["Worker", "Email provider", "This is the slow step, and now nobody waits for it."],
      ["Worker", "Database", "Only the worker knows it was sent, so the worker writes it down. It checks here first too, because a queue can hand it the same email twice."],
      ["Queue", "Dead-letter queue", "After the last try, the email is kept here."],
      ["Dead-letter queue", "Alert", "A queue that nobody reads is a slow way to lose things."],
    ],
    hint: "Follow one email from the app to the inbox. Then follow one that fails every time.",
    point: "The app used to hear \"sent\", or the reason it wasn't. Now it hears \"in line\", and the real answer is in the database. You'd also have to store the text of each email while it waits, which mailroom doesn't do today. For a digest that's a good trade. For a sign-in link it may not be.",
  },

  say: {
    question: "In your email service, delivery reports go through a queue before anything handles them. Why is it there, and what does it cost you?",
    push: "What happens if the workers are down for an hour?",
    points: [
      "The reports come in bursts, with a number, such as 1,000 in a minute after a digest.",
      "Nobody is waiting for them, so you can size the workers for a bit more than the average.",
      "What it costs: a delay, and a sender who never hears that handling it failed.",
      "The same report can arrive twice, so handling it twice has to be harmless.",
      "It can't fix being too slow. The wait only grows, and no error tells you.",
      "An hour down: how many are waiting, and how long it takes with the speed you have to spare.",
      "An alert on how long the oldest message has waited, and one on the dead-letter queue.",
    ],
    model: [
      "The reports come in bursts. Say we send a million emails a day. That's about 12 reports a second on average, and hundreds a second right after a big digest. Nobody is waiting for them. So I let them stand in line. Then I need workers for a bit more than the average, which is far fewer than the peak would take.",
      "It costs me a few things. A report is handled later. The same one can arrive twice, so I store each with its own id and ignore repeats. And a queue hides overload: if I'm always too slow, nothing fails and the line just grows.",
      "If the workers are down for an hour, nothing is lost. About 43,000 reports are waiting when they come back. Say the workers can do 20 a second. 12 of those are new, so 8 are left for the old ones, and it takes an hour and a half to catch up.",
      "If that's too slow I'd add workers, but only until the database behind them is full. And a queue doesn't keep things forever. Cloudflare's can keep them for up to 14 days, so an hour is fine.",
      "I'd get an alert when the oldest report has waited 5 minutes, and another when anything lands in the dead-letter queue.",
    ],
  },
};
