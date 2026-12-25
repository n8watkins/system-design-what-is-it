SD.lessons.failover = {
  title: "Failover",
  ask: "When do you switch to the backup, and when do you switch back?",
  from: "From comms-hub.",
  minutes: 40,

  guess: {
    scene: "Your app texts one login code a second through a phone company. That's the main route. A second company is the backup. Now the main route fails 1 time in 3. After any failure, your app switches to the backup. From there it tests the main route once a second, and after any good test it switches back.",
    q: "How many times does it switch in a minute?",
    hint: "How long does it take until something fails, when 1 in 3 does? And how long until a test works?",
    choices: [
      { text: "Once. It moves to the backup and stays there", hint: "2 of every 3 tests work. What does the rule do after a good one?" },
      { text: "Twice: away, and back when the route is fixed", hint: "How would the rule know that it's fixed? It only knows the last test." },
      { text: "About 6 times, so every 10 seconds", hint: "With 1 failure in 3, how likely is it that 10 texts in a row go well?" },
      { text: "About 27 times", right: true },
    ],
    why: "With 1 failure in 3, the app gets about 3 seconds on the main route. A good test comes after about 1.5. That's two switches every 4.5 seconds, or **about 27 a minute**. The main route was never down. The rule believes every single sign, so it can't sit still.",
  },

  sim: {
    intro: "An app sends 2 login codes a second. The main route can send 5 a second, and the backup only 1. You set the rule for switching, and the app follows it for one minute, which plays in 15 seconds. It can't see what's wrong with the main route. It only sees answers that are good, bad or missing. A switch takes 2 seconds, and nothing goes out in that time.",
    goals: [
      ["twice", "Send someone the same code twice, although the main route lost nothing."],
      ["flap", "Switch more than six times in one minute."],
      ["calm", "Play the flaky minute with two switches at most, and nobody waiting longer than 10 seconds."],
      ["over", "Take the main route down. Switch only twice, and still have 40 people waiting at once."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "One minute of login codes, sent over a main route or its backup",
          readouts: [
            ["switches", "Switches"],
            ["twice", "Sent twice"],
            ["waiting", "Waiting now", "people"],
            ["longest", "Longest wait", "seconds"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          /* The model counts in twentieths of a second, so every time is a whole number. */
          const at = (seconds) => Math.round(seconds * 20);
          const END = at(60);
          const EVERY = at(0.5); //      between two new codes
          const GAP = { main: at(0.2), backup: at(1) }; // between two texts on a route
          const TRIP = at(0.3); //       until an answer comes, when all is well
          const PATIENCE = at(5); //     how long the app waits for one
          const SWITCH = at(2); //       how long a switch takes
          const SECOND = at(1); //       between two tests of the main route
          const SPEED = 4; //            so the minute plays in 15 seconds
          const TROUBLE = {
            slow: {
              when: [[5, 35]],
              share: 1 / 4,
              bad: "answer too late",
              words: "**Slow:** every text goes out, but 1 answer in 4 takes 10 seconds. The app stops waiting after 5, and sends the text again.",
            },
            flaky: {
              when: [[5, 35]],
              share: 1 / 3,
              bad: "failed",
              words: "**Flaky:** 1 text in 3 fails right away. It goes back to the front of the line and is sent again.",
            },
            /* A route that was down often falls over again, so this one comes back for 3 seconds, twice. */
            down: {
              when: [[5, 18], [21, 28], [31, 38]],
              share: 1,
              bad: "no answer",
              words: "**Down:** no text goes out, and no answer comes. The app stops waiting after 5 seconds.",
            },
          };

          let now, left, running, texts, line, asked, marks, stays, crowd, route, ready, free, row, run, good, switches, twice, most, luck, tests, told, hold;
          const trouble = () => TROUBLE[kind.value];
          const ill = () => trouble().when.some(([from, until]) => now >= at(from) && now < at(until));
          const waiting = () => texts.filter((x) => x.got > now).length;
          const longest = () => Math.max(0, ...texts.map((x) => Math.min(x.got, now) - x.born)) / 20;
          const longestText = () => SD.num(longest(), longest() < 10 ? 1 : 0);

          /* ----- the model ----- */
          function step() {
            now++;
            if (now % EVERY === 0 && now < END) {
              const x = { born: now, got: Infinity };
              texts.push(x);
              line.push(x);
            }
            asked.sort((a, b) => a.due - b.due || a.x.born - b.x.born);
            while (asked.length && asked[0].due <= now) answer(asked.shift());
            if (route === "backup" && now >= ready && now % SECOND === 0) test();
            if (now >= ready && line.length && free[route] <= now) send(line.shift());
            const people = waiting();
            if (people > most.people) most = { people, now };
            if (now % EVERY === 0) crowd.push(people);
            if (kind.value === "down" && route === "backup" && people >= 30) once("line", "**The switch worked, and the line still grows.** 2 codes come in each second, and the backup sends 1.");
            if (now === END) finish();
          }
          function send(x) {
            free[route] = now + GAP[route];
            const mark = { now, route, state: "asked" };
            marks.push(mark);
            const bad = route === "main" && ill() && luck[now >> 1] < trouble().share;
            const out = !bad || kind.value === "slow"; // a late answer still means that the text went out
            if (route === "backup" && x.got < Infinity) {
              mark.state = "twice";
              twice++;
              reach("twice");
              once("twice", "**Someone just got the same code twice.** The main route had sent it, but its answer was late. The backup can't know that.");
            }
            if (out) x.got = Math.min(x.got, now + TRIP);
            asked.push({ x, mark, route, bad, due: now + (bad && kind.value !== "flaky" ? PATIENCE : TRIP) });
          }
          function answer({ x, mark, route: by, bad }) {
            if (mark.state === "asked") mark.state = bad ? "bad" : "good";
            if (!bad) {
              if (by === "main") row = 0;
              return;
            }
            line.push(x); // whoever has waited longest goes first
            line.sort((a, b) => a.born - b.born);
            if (route !== "main" || now < ready) return;
            run = Math.max(run, ++row);
            if (row >= leave.value) change("backup");
          }
          function test() {
            const bad = ill() && tests[now / SECOND] < trouble().share;
            marks.push({ now, test: true, state: bad ? "bad" : "good" });
            good = bad ? 0 : good + 1;
            if (good >= back.value) change("main");
          }
          function change(to) {
            const n = row; // how many it took. The learner may have moved the slider since
            stays.at(-1).until = now;
            [route, ready, row, good] = [to, now + SWITCH, 0, 0];
            stays.push({ route, from: ready });
            switches++;
            if (switches > 6) {
              reach("flap");
              once("flap", "**That's more than six switches already.** Each one takes 2 seconds, and nothing goes out in that time.");
            }
            if (to === "main") return;
            if (kind.value === "flaky") once("left", `**${n === 1 ? "One failure" : `${n} failures in a row`}, so the app left.** A switch takes 2 seconds, and nothing goes out in that time.`);
            if (kind.value !== "down") return;
            const took = Math.round((now - at(5)) / 20);
            if (switches === 1) once("left", `**It took ${took} seconds to notice.** The app waits 5 for an answer${n === 1 ? "" : `, and the rest went on counting to ${n}`}.`);
            else once("dawn", "**The main route was up for 3 seconds, and the app believed it.** Then it had to notice all over again.");
          }

          /* ----- what it says ----- */
          /** Says something once a minute, and gives you 4 seconds to read it before the next one. */
          function once(id, words) {
            if (told[id] || now < hold) return;
            told[id] = true;
            hold = now + at(4 * SPEED);
            rig.say(words);
          }
          function finish() {
            running = false;
            const atMost = Math.ceil(longest());
            const people = (n) => (n === 1 ? "1 person" : `${n} people`);
            const times = switches === 1 ? "1 switch" : `${switches} switches`;
            if (kind.value === "slow") {
              if (twice) return rig.say(`**${people(twice)} got the same code twice.** Every text had gone out the first time. The app took a late answer for a failed one.`);
              if (switches) return rig.say(`The app left a route that was only slow, and ${people(most.people)} had to wait for the backup.`);
              return rig.say(`**It stayed, and that was right.** 1 answer in 4 came too late, but never more than ${run} in a row. Every text had gone out.`);
            }
            if (kind.value === "flaky") {
              if (switches > 2) return rig.say(`**${times} in a minute.** For ${switches * 2} of the 60 seconds nothing went out at all. Someone waited ${longestText()} seconds for a code.`);
              if (atMost > 10) return rig.say(`**Only ${times}**, but ${people(most.people)} waited at once. The backup sends 1 a second, and 2 come in.`);
              reach("calm");
              return rig.say(switches ? `**${times}**, and nobody waited more than ${atMost} seconds.` : `**It stayed.** 1 text in 3 failed, and sending it again was enough. Nobody waited more than ${atMost} seconds.`);
            }
            if (switches > 2) return rig.say(`**${times}.** The main route came up for 3 seconds at a time, and the app believed it. Someone waited ${longestText()} seconds.`);
            if (switches < 2 || most.people < 40) return rig.say(`At worst, ${people(most.people)} waited at once.`);
            reach("over");
            const right = stays.at(-1).from > at(38); // the route was well for good by then
            rig.say(`**Two switches, ${right ? "both right, " : ""}and ${people(most.people)} still waited at once.** 2 codes come in each second, and the backup sends 1. No rule changes that.`);
          }

          /* ----- the picture: two routes over time, and the line of people under them ----- */
          const RED = "#ff6f5b";
          const AMBER = "#ffc65c";
          const BLUE = "#9fd0ff";
          const DIM = "color-mix(in srgb, var(--plate-ink) 24%, var(--plate))";
          const Y = { truth: 22, main: 78, backup: 108, name: 153, line: 183, top: 196, floor: 256 };
          const ROOM = 70; // people the picture has room for
          const stroke = (color, width, more) => s("path", { style: { stroke: color, strokeWidth: width, fill: "none", ...more } });
          const truth = s("g");
          const rails = stroke("var(--plate-soft)", 1, { opacity: 0.5 });
          const hops = stroke("var(--lamp)", 2, { strokeDasharray: "3 4", opacity: 0.8 });
          const used = stroke("var(--lamp)", 5);
          const bars = { asked: stroke("var(--plate-soft)", 2), good: stroke("var(--lamp)", 2), bad: stroke(RED, 2), twice: stroke(BLUE, 4) };
          const dots = { good: s("path", { style: { fill: "var(--lamp)" } }), bad: s("path", { style: { fill: RED } }) };
          const area = s("path", { style: { fill: `color-mix(in srgb, ${AMBER} 60%, var(--plate))` } });
          const peak = s("text", { style: { fill: "var(--plate-ink)" } });
          const seconds = s("g", { style: { fill: "var(--plate-soft)", textAnchor: "middle" } });
          const hand = stroke("var(--plate-ink)", 1, { opacity: 0.6 });
          const name = (y, bold, rest) => s("text", { x: 0, y, style: { fill: "var(--plate-soft)" } }, s("tspan", { style: { fill: "var(--plate-ink)", fontWeight: 700 } }, bold), rest);
          const svg = s(
            "svg",
            { role: "img", style: { display: "block", width: "100%", font: "500 14px/1 var(--body)" } },
            name(14, "Main route", ", up to 5 a second"),
            name(Y.name, "Backup", ", 1 a second"),
            name(Y.line, "People waiting for a code"),
            truth, rails, hops, used, Object.values(bars), Object.values(dots), area, peak, seconds, hand,
          );
          const key = (color, text) =>
            h("span", { style: { display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" } }, h("i", { style: { width: "11px", height: "11px", borderRadius: "2px", background: color } }), text);
          const legend = h("div", { style: { display: "flex", flexWrap: "wrap", gap: "1px 16px", font: "500 14.5px/1.45 var(--body)", color: "var(--plate-soft)" } });
          const panel = h("div", { style: { background: "var(--plate)", color: "var(--plate-ink)", borderRadius: "6px", padding: "11px 14px 8px", marginTop: "14px", display: "grid", gap: "9px" } }, legend, svg);
          const status = rig.el.querySelector(".status");
          rig.el.insertBefore(panel, status);
          rig.out.el.style.marginTop = "0";

          let width = 800;
          const x = (t) => Number(((t / END) * width).toFixed(1));
          const bar = (t, y, long) => `M${x(t)} ${y}v${long}`;
          const dot = (t, y, r) => `M${x(t) - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
          function fit() {
            width = Math.max(200, panel.clientWidth - 28);
            svg.setAttribute("viewBox", `0 0 ${width} ${Y.floor + 21}`);
            rails.setAttribute("d", `M0 ${Y.main}h${width}M0 ${Y.backup}h${width}M0 ${Y.floor}h${width}`);
            for (const id of ["asked", "good", "bad"]) bars[id].style.strokeWidth = width < 520 ? 1.4 : 2.2;
            seconds.replaceChildren(...[10, 20, 30, 40, 50].map((t) => s("text", { x: x(at(t)), y: Y.floor + 17 }, `${t} s`)));
            status.style.minHeight = width < 260 ? "6.75em" : width < 520 ? "5.4em" : "2.7em"; // so the buttons don't move under a finger
            plan();
            if (texts) paint();
          }
          /** What's really wrong with the main route, and when. The app never sees this strip. */
          function plan() {
            const parts = [];
            let from = 0;
            for (const [a, b] of [...trouble().when.map((w) => w.map(at)), [END, END]]) {
              if (a > from) parts.push([from, a, "fine", DIM]);
              if (b > a) parts.push([a, b, kind.value, kind.value === "down" ? RED : AMBER]);
              from = b;
            }
            truth.replaceChildren(
              ...parts.flatMap(([a, b, word, color]) => {
                const box = s("rect", { x: x(a) + 0.5, y: Y.truth, width: Math.max(1, x(b) - x(a) - 1), height: 20, rx: 2, style: { fill: color } });
                if (x(b) - x(a) < word.length * 7.5 + 8) return [box];
                return [box, s("text", { x: (x(a) + x(b)) / 2, y: Y.truth + 15, style: { textAnchor: "middle", fontWeight: 600, fill: word === "fine" ? "var(--plate-soft)" : "#13261e" } }, word)];
              }),
            );
            SD.swap(legend, h("b", { style: { color: "var(--plate-ink)" } }, "Bars are texts, dots are tests"), key("var(--lamp)", "good answer"), key(RED, trouble().bad), kind.value === "slow" ? key(BLUE, "sent twice") : null);
          }
          function paint() {
            const small = width < 520;
            const d = { asked: "", good: "", bad: "", twice: "" };
            const t = { good: "", bad: "" };
            for (const m of marks) {
              if (m.test) t[m.state] += dot(m.now, Y.main, small ? 1.8 : 3.4);
              else d[m.state] += bar(m.now, m.route === "main" ? Y.main - 26 : Y.backup + 8, 18);
            }
            for (const id of Object.keys(d)) bars[id].setAttribute("d", d[id]);
            for (const id of Object.keys(t)) dots[id].setAttribute("d", t[id]);
            let on = "";
            let hop = "";
            stays.forEach((stay, i) => {
              const y = Y[stay.route];
              const until = Math.min(stay.until ?? now, now);
              if (until >= stay.from) on += `M${x(stay.from)} ${y}H${x(until)}`;
              if (stay.until === undefined) return;
              const next = stays[i + 1];
              const share = Math.min(1, (now - stay.until) / SWITCH);
              hop += `M${x(stay.until)} ${y}L${x(stay.until + SWITCH * share)} ${y + (Y[next.route] - y) * share}`;
            });
            used.setAttribute("d", on);
            hops.setAttribute("d", hop);
            const high = (people) => Y.floor - (Math.min(ROOM, people) / ROOM) * (Y.floor - Y.top);
            const now2 = Math.max(0, now);
            area.setAttribute("d", `M0 ${Y.floor}${crowd.map((n, i) => `L${x(i * EVERY)} ${high(n).toFixed(1)}`).join("")}L${x(now2)} ${high(waiting()).toFixed(1)}V${Y.floor}z`);
            peak.textContent = most.people >= 10 ? `${most.people} at once` : "";
            const edge = x(most.now);
            peak.setAttribute("x", edge);
            peak.setAttribute("y", high(most.people) - 5);
            peak.style.textAnchor = edge > width - 60 ? "end" : "middle";
            hand.setAttribute("d", running ? `M${x(now2)} ${Y.truth}V${Y.floor}` : "");
            rig.out.set("switches", String(switches), switches > 6 ? "bad" : "");
            rig.out.set("twice", String(twice), twice ? "bad" : "");
            rig.out.set("waiting", String(waiting()), waiting() >= 40 ? "bad" : "");
            rig.out.set("longest", longestText(), longest() > 10 ? "bad" : "");
            svg.setAttribute("aria-label", `${switches} switches after ${Math.round(now2 / 20)} seconds. ${twice} codes were sent twice, and at most ${most.people} people waited at once.`);
          }

          /* ----- what the learner does ----- */
          rig.button(
            "Play the minute",
            () => {
              begin();
              running = true;
              rig.say(`All is well for 5 seconds. Then the main route ${kind.value === "down" ? "goes down" : `gets ${kind.value}`}.`);
            },
            true,
          );
          const kind = rig.add(
            SD.segment({
              label: "What goes wrong with the main route",
              value: "slow",
              options: [["slow", "Slow"], ["flaky", "Flaky"], ["down", "Down"]],
              onchange(v) {
                plan();
                begin();
                rig.say(TROUBLE[v].words);
              },
            }),
          );
          const rule = (words) => {
            hold = now + at(3 * SPEED);
            rig.say(`${running ? "From now on, the app" : "The app will"} ${words}`);
          };
          const leave = rig.add(
            SD.slider({
              label: "Leave after:",
              min: 1,
              max: 10,
              value: 3,
              show: (v) => (v === 1 ? "1 failure" : `${v} failures in a row`),
              onchange: (v) => rule(`${running ? "leaves" : "leave"} ${v === 1 ? "after a single failure." : `when ${v} answers in a row are bad or missing.`}`),
            }),
          );
          const back = rig.add(
            SD.slider({
              label: "Go back after:",
              min: 1,
              max: 15,
              value: 1,
              show: (v) => (v === 1 ? "1 good test" : `${v} good in a row`),
              onchange: (v) => rule(`${running ? "tests" : "test"} the main route once a second while it's away, and ${running ? "goes" : "go"} back after ${v === 1 ? "one good test." : `${v} good ones in a row.`}`),
            }),
          );

          function begin() {
            const random = SD.random(2); // the same minute every time, whatever the rule is
            luck = Array.from({ length: END / 2 + 40 }, () => random());
            tests = Array.from({ length: 65 }, () => random());
            [now, left, row, run, good, switches, twice, ready, hold] = [-1, 0, 0, 0, 0, 0, 0, 0, 0];
            [texts, line, asked, marks, crowd] = [[], [], [], [], []];
            [route, free, stays] = ["main", { main: 0, backup: 0 }, [{ route: "main", from: 0 }]];
            [most, told, running] = [{ people: 0, now: 0 }, {}, false];
            paint();
          }
          function reset() {
            begin();
            rig.say("Choose what goes wrong, set the rule, and press **Play the minute**.");
          }
          reset();
          new ResizeObserver(fit).observe(panel);
          return {
            tick(dt) {
              if (!running) return;
              for (left += dt * SPEED * 20; running && left >= 1; left--) step();
              paint();
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "A backup helps only if you notice in time, switch once, and the backup can carry the load. Leaving and coming back are two decisions, and each needs a rule of its own.",
    body: [
      "In the simulation's slow minute, every text goes out. Only some of the answers are late, and from outside, slow and dead look the same. So a rule that leaves after one late answer goes to the backup, and the backup sends the same code again. On the main route a key prevents that: an id that travels with the text, so that a repeat is noticed. The other company has never seen the key.",
      "Going back and forth is called **flapping**. Ten switches of 2 seconds cost a third of a minute. Going back later stops it, but then everyone waits for the small backup. Leaving later works better. A dead route gives you five failures in a row right away. A route that fails 1 time in 3 needs about 360 texts to get there by chance. For trouble that lasts longer than that, count a share, such as 30 of the last 100.",
      "Going back needs a number as well. In the simulation, the route that's down comes up twice before it stays up. A service that has just got up can fall over again when the whole crowd returns. So ask for several good tests in a row, and then send a small part of the traffic first.",
      "No rule makes the backup bigger. Two codes come in each second and one goes out, so the line grows for as long as the trouble lasts. Either the backup can carry the full load, or you decide today what goes first when it can't. A login code can't wait. A newsletter can.",
      "Use the backup while all is well, too. A path that only runs on the worst day has bugs that nobody has met yet. Send a small share of the real traffic through it every day, and you know that it works.",
    ],
    draw: {
      caption: "Put a number on the line to each route: how many bad answers before you leave, and how many good tests before you return. Write what each route can carry in its box.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          app: { name: "Your app", sub: "2 codes a second", at: [0, 0], small: [0, 0] },
          rule: { name: "The switch", sub: "counts answers", at: [1, 0], small: [0, 1] },
          main: { name: "Main route", sub: "5 a second", at: [2, 0], small: [1, 1], outside: true },
          backup: { name: "Backup", sub: "1 a second", at: [2, 1], small: [1, 2], outside: true },
          you: { name: "You", sub: "hear of each switch", at: [1, 1], small: [0, 2] },
        },
        links: [
          { from: "app", to: "rule" },
          { from: "rule", to: "main", label: "5 good tests", smallLabel: "5 good", shift: -12 },
          { from: "rule", to: "backup", label: "5 bad answers", smallLabel: "5 bad", way: "jog", shift: [14, 0] },
          { from: "rule", to: "you", label: "alert", kind: "thin" },
        ],
      },
    },
    words: [
      ["Failover", "Moving the work to a backup when the main one fails."],
      ["Failback", "Moving it back. Treat it as a second decision, with its own rule."],
      ["Flapping", "Going back and forth between two states, because every single sign is believed."],
      ["Threshold", "How many failures, or how many good tests, it takes before you act."],
      ["Hysteresis", "Two different limits, one for each direction, so that small changes don't flip you back and forth. A thermostat works this way."],
    ],
    gave: "You pay for a second company, and for testing it, on all the days when nothing is wrong. The rule has a price too. With five failures in a row, it takes 7 seconds in the simulation to notice a dead route. An app that sends one text an hour would need all afternoon, so it needs tests of its own. And where a switch can lose data, as with a database, AWS advises caution with switching automatically. A false alarm costs you that data for nothing.",
    line: "I leave after several failures in a row, because one slow answer doesn't mean the provider is down, and the request may have worked. I come back only after a run of good tests, and with a small share first. The backup has to carry the full load, or I've decided what waits. Some traffic goes through it every day, so I know it works.",
    sources: [
      ["Microsoft on health checks before a failover", "https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring"],
      ["AWS on backup paths that nobody uses", "https://builder.aws.com/content/3EuS9Sakq7L3VLQIF3qzfMfke1Y/avoiding-fallback-in-distributed-systems"],
      ["AWS on automatic failover", "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html"],
      ["Telnyx on what a number can send", "https://developers.telnyx.com/docs/messaging/messages/rate-limiting.md"],
      ["Telnyx on limits per carrier", "https://developers.telnyx.com/docs/messaging/10dlc/10dlc-rate-limits.md"],
    ],
  },

  code: {
    intro: "comms-hub has a backup for calls: a second, smaller Worker. It has none for texts, which are built and switched off for now. In each piece, look for what counts as a failure.",
    items: [
      {
        ref: "comms-hub:worker/src/texting/send.ts:156-172",
        q: "comms-hub sends texts through one phone company. Say you add a second one, for when the first doesn't answer in time. Which line no longer protects you from sending a text twice?",
        right: [165],
        hint: "How does the first company know that it has seen a text before? Does the second one know that too?",
        why: [
          "Line 165 gives each text a key. comms-hub counts on the phone company to remember it for 24 hours, so asking again there is safe. A second company has never seen that key, and sends the text again. That's the simulation's slow minute.",
          "Line 171 is honest about a missing answer. After 10 seconds the text counts as **unknown**. comms-hub then tells you that it may or may not have gone out, and that you can try again with the same key.",
        ],
        verdict: "well",
        gave: "With one company, nobody gets a text twice. When that company is down, nobody gets one at all.",
      },
      {
        ref: "comms-hub:failover/src/monitor.ts:112-131",
        q: "The backup Worker checks the main one every 5 minutes, and emails you after two failures in a row. All night, every second check fails. Which line keeps the count from ever getting to 2?",
        right: [126],
        hint: "Follow the count through one bad check and then one good one.",
        why: [
          "One good check, and line 126 forgets every failure before it. The count goes 1, 0, 1, 0, so the email never comes. Counting in a row can't see trouble that comes and goes.",
          "Count how many of the last 10 checks failed, and this night would show 5.",
          "After an alert, one good check is also enough for the email that says it's healthy again. That's the rule the simulation starts with: back at the first good sign.",
        ],
        verdict: "partly",
        gave: "Two in a row means that one slow answer never wakes you. The price is up to 10 minutes before you hear of a real outage.",
      },
      {
        ref: "comms-hub:failover/src/failover.ts:112-139",
        q: "comms-hub picks up a call to take a voicemail. The next event is `call.answered`, and it should start the greeting. But the main Worker fails on it, so the phone company sends it to the backup. Which line decides that the backup does nothing with it?",
        right: [139],
        hint: "Go down the list of event types. Which line does this one not get past?",
        why: [
          "Line 139 lets only new incoming calls through. This call has already been picked up, so its event is ignored.",
          "Ignored still means an answer of 200, and that tells the phone company that all is well. So nobody sends the event again, and the caller hears silence.",
          "The event says how far the call had got. With that, the backup could at least say sorry and hang up.",
        ],
        verdict: "partly",
        gave: "It's small on purpose. It has no database and imports nothing from the main Worker, so one bad change can't break both. The price is that it can start a call and end one, but it can't take over in the middle.",
      },
    ],
    missing: [
      "None of them has a rule for going back, such as five good tests in a row. In comms-hub the phone company decides. An event goes to the backup when the main Worker doesn't answer it with a 200. The next event from the same call may go to the main one again.",
      "portfolio-rank comes closest. When the main AI model is busy twice, that one request for a post goes to a second model. The next request starts with the main one again.",
      "And both of comms-hub's Workers run at Cloudflare and need the same phone company. When either of those companies is down, the backup is down too.",
    ],
  },

  load: {
    q: "Say comms-hub sends 60 texts a day from a toll-free number, a third of them to T-Mobile phones and a third to AT&T. Its old number, registered to one person, stays as the backup. Traffic grows 100 times. Then the toll-free number is blocked for a day, and everything goes through the backup. What gives out first?",
    hint: "One limit is for a day, one is for a minute and one is for a second. What do 6,000 texts a day come to in each of them?",
    right: "tmobile",
    why: [
      "T-Mobile takes 1,000 texts a day from a sender that's registered as one person. At 50 times you send 3,000 a day, and a third of them is 1,000. Past that, T-Mobile's day is full.",
      "The toll-free number can send 20 a second, so it was never close to a limit. And the backup looked fine, because on a normal day it does nothing. You'd meet its limit on the one day when you need it.",
    ],
    next: [
      "Make the backup as big as the main number: a second toll-free number, at another phone company.",
      "Send a share of the texts through it every day. Then you know that it works.",
      "Decide now what goes first when there isn't room for everything. A login code can't wait. A reminder for next week can.",
    ],
    model: {
      name: "comms-hub",
      calm: "Nothing is close to its limit yet.",
      base: { label: "Say you send this many texts a day:", unit: "texts a day", value: 60, min: 10, max: 200, step: 10 },
      notes: "Shows the day when the main number is blocked. Assumes that the busiest minute and the busiest second have ten times the average. comms-hub's own cap of 50 texts a day is lifted, and texting is switched on.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          hub: { name: "comms-hub", at: [0, 0], small: [0, 0], state: "ok" },
          account: { name: "Phone company", at: [1, 0], small: [1, 0], fill: 0 },
          main: { name: "Toll-free number", sub: "blocked today", at: [2, 1], small: [0, 1], state: "down" },
          old: { name: "The old number", sub: "the backup", at: [2, 0], small: [1, 1], state: "ok" },
          tmobile: { name: "T-Mobile", at: [3, 0], small: [1, 2], fill: 0, outside: true },
          att: { name: "AT&T", at: [3, 1], small: [0, 2], fill: 0, outside: true },
        },
        links: [
          { id: "send", from: "hub", to: "account" },
          { id: "backup", from: "account", to: "old", shift: -12, smallShift: 16 },
          { id: "blocked", from: "account", to: "main", kind: "off", way: "jog", shift: [14, 0], smallWay: "step", smallShift: [-16, 0] },
          { id: "tm", from: "old", to: "tmobile", shift: -12, smallShift: 16 },
          { id: "at", from: "old", to: "att", way: "jog", shift: [14, 0], smallWay: "step", smallShift: [-16, 0] },
        ],
      },
      flow: [
        { link: "send", next: [1] },
        { link: "backup", next: [2, 3] },
        { link: "tm", next: [] },
        { link: "at", next: [] },
      ],
      parts: {
        tmobile: {
          name: "The limit for a day",
          what: "1,000 a day",
          use: (texts) => texts / 3 / 1000,
          sub: (texts, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000 a day`,
          broke: "T-Mobile takes 1,000 texts a day from this sender, and today's 1,000 are used up.",
          fix: "Register it to a company",
        },
        att: {
          name: "The limit for a minute",
          what: "15 a minute",
          use: (texts) => ((texts / 3 / 1440) * 10) / 15,
          sub: (texts, u) => `${SD.num(Math.min(15, u * 15), 1)} of 15 a minute`,
          no: "It comes close. At 100 times, AT&T gets about 14 texts in the busiest minute, and it takes 15. Another limit is long gone by then.",
          broke: "AT&T takes 15 texts a minute from this sender, and more than that come in the busiest minutes.",
          fix: "Spread the texts over more minutes",
        },
        account: {
          name: "The limit for a second",
          what: "50 a second",
          use: (texts) => ((texts / 86400) * 10) / 50,
          sub: (texts, u) => `${SD.num(Math.min(50, u * 50), 1)} of 50 a second`,
          no: "It sounds small, and it's the biggest of the three. At 100 times, the busiest second has less than one text in it.",
          broke: "The phone company sends 50 texts a second for all your numbers together.",
          fix: "Ask for a higher limit",
        },
      },
    },
  },

  recall: [
    {
      q: "A text gets no answer for 5 seconds, so your app sends it again through another company. What can go wrong?",
      choices: [
        { text: "The person gets it twice", right: true },
        { text: "Nothing, because the key on the text stops a repeat", hint: "Which company has seen that key before?" },
        { text: "Nothing, because no answer means that it didn't go out", hint: "What else could have happened to the answer?" },
        { text: "The first company refuses the second text", hint: "Does the second text ever get to the first company?" },
      ],
      why: "The first company may have sent it and been slow to say so. A key only works where it's known, and the second company has never seen it.",
    },
    {
      q: "Your backup can carry half of the normal load. The main service goes down, and you switch within 5 seconds. What do people notice in the next hour?",
      choices: [
        { text: "They wait longer and longer", right: true },
        { text: "Very little, because the switch was so quick", hint: "How much comes in each second now, and how much goes out?" },
        { text: "A slow start, until the backup has caught up", hint: "With twice as much coming in as going out, when does it catch up?" },
        { text: "Every second request fails, and the rest are quick", hint: "That's what happens if you turn half of them away. What if you don't?" },
      ],
      why: "Twice as much comes in as goes out, so the line grows until the main service is back. A quick switch can't change that. Make the backup big enough, or decide beforehand what gets turned away.",
    },
    {
      q: "Your app sends one request a second to a service, and 1 in 5 fails. It leaves for the backup after five failures in a row. When does that happen?",
      choices: [
        { text: "After about 5 seconds", hint: "That's how long five requests take. Do all five fail?" },
        { text: "After about 25 seconds", hint: "In 25 requests about five fail. Do they come one right after the other?" },
        { text: "After about an hour", right: true },
        { text: "Never, because most requests work", hint: "Multiply it out: 1 in 5, five times over. Is that zero?" },
      ],
      why: "Five in a row have a 1 in 3,125 chance, so it takes about an hour until they come up. For all that time, 1 request in 5 fails. If a second try isn't good enough, count how many of the last 100 failed.",
    },
    {
      q: "The main service was down for 20 minutes. Now one test has worked. When do you send people back?",
      choices: [
        { text: "After several good tests in a row, a few people first", right: true },
        { text: "Now, all of them, because the backup costs more", hint: "What does one good test prove? And what if it falls over again under the crowd?" },
        { text: "After exactly one hour, whatever the tests say", hint: "What if it isn't well after an hour? And if it's fine in five minutes?" },
        { text: "Never. The backup is the main service from now on", hint: "Can the backup carry the full load for good? And what's your backup then?" },
      ],
      why: "One good test can be luck, and a service that has just got up can fall over again when everyone returns. A run of good tests, and then a small share, is a cheap way to find out.",
    },
    {
      q: "You've paid for a backup provider for a year, and never sent anything through it. What's the biggest risk?",
      choices: [
        { text: "It fails on the day you need it", right: true },
        { text: "You've spent money on something you never used", hint: "That's the price of any insurance. What else can happen in a year when nobody looks?" },
        { text: "It's slower than the main one, so people complain", hint: "Slower would still be fine on that day. What would be worse?" },
      ],
      why: "Passwords expire, accounts get limits, and your own code changes. Send a small share through it every day, and you'd notice on a day when it doesn't matter.",
    },
  ],

  exercise: {
    kind: "sketch",
    q: "An app sends login codes through one company, and you add a second one as the backup. Draw where a code goes on a good day and on a bad one, and where it waits during a switch. Then draw what tells the sender to go back, and who hears about it. Point each arrow the way the code, the test or the news goes.",
    parts: ["App", "Queue", "Sender", "Main company", "Tester", "Backup company", "You"],
    need: [
      ["App", "Queue", "The app hands over the code and is done. During a switch, the codes wait here."],
      ["Queue", "Sender", "The sender takes the codes out and counts the answers. So one place decides which way they go."],
      ["Sender", "Main company", "Nearly every code goes this way while it works."],
      ["Sender", "Backup company", "All of them, after several failures in a row. And a few every day, so you know that it works."],
      ["Tester", "Main company", "While the codes go through the backup, this asks the main company every second if it's well."],
      ["Tester", "Sender", "After several good tests in a row, the sender goes back."],
      ["Sender", "You", "You hear of every switch, in both directions. Without that, the backup can run for weeks and nobody knows."],
    ],
    hint: "Draw the good day first. Then the main company goes down. Where do the codes wait, where do they go next, and what has to happen before they can go back?",
    point: "Three of these lines need a number: how many failures before you leave, how many good tests before you return, and how many codes a second the backup can carry. The first two decide how often you switch. The third decides how long the queue gets.",
  },

  say: {
    question: "Your provider goes down. How does your system carry on?",
    push: "It came back, but one request in five still fails. What does your system do now?",
    points: [
      "Said how it notices, with a number of failures or of seconds.",
      "Asked for more than one failure, because a single slow answer doesn't mean it's down.",
      "Said that a request without an answer may have worked, and what happens to it.",
      "Compared what the backup can carry with the normal load, in numbers, and said what waits.",
      "Gave coming back a rule of its own: a run of good tests, or a small share first.",
      "For one in five: counted a share of the last requests, since a few good ones in a row prove little.",
      "Named the price: a second provider to pay for and test, or some people who wait longer.",
    ],
    model: [
      "The app sees it first. Five requests in a row fail, or get no answer in 5 seconds, and it switches to a second provider. At 2 requests a second that takes about 7 seconds. I get an alert for every switch.",
      "New requests go to the backup. The ones without an answer may have worked, and the key I sent with them means nothing to the backup. So I ask the first provider about them, if it can tell me. If it can't, it depends on the work. Two login codes do no harm. Two charges do.",
      "The backup has to carry the full load. If it can only do half, the line grows for as long as the outage lasts, so I'd send what can't wait and hold the rest. A few percent of normal traffic goes through it every day, so I know that it works.",
      "One in five is the hard case. Five good tests in a row still come up after about 10 tests, so that rule would send me back too early. I'd count a share instead: at least 98 of the last 100 tests have to be good. Then I'd move 10% back first and watch it.",
      "If the backup can't keep up, I'd go back anyway and send the failed ones again. Three tries bring 1 in 5 down to 1 in 125. The price of all this is a second provider to pay for and test, and a few people who wait 7 seconds longer.",
    ],
  },
};
