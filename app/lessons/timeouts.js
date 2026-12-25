SD.lessons.timeouts = {
  title: "Timeouts",
  ask: "How long do you wait for something slow?",
  from: "From n8builds-admin.",
  minutes: 40,

  guess: {
    scene: "n8builds-admin's front page asks 17 sources at the same moment, such as GitHub, an error tracker and your own apps. Each one has 6 seconds to answer and fills one tile, and all the tiles are drawn as one grid. Today, sixteen answer almost at once. The error tracker has hung: it takes the question and never answers. No older number is stored for it.",
    q: "When do you see the sixteen numbers that are ready?",
    hint: "The grid is drawn once. What does the page have to know before it can draw it?",
    choices: [
      { text: "Almost at once, with a gap where the last one goes", hint: "A limit for each tile seems to promise that. But when does the page find out that there's a gap?" },
      { text: "After 6 seconds, all together", right: true },
      { text: "One by one, as each of them gets ready", hint: "That needs a page that sends every tile by itself. This one draws a single grid." },
      { text: "Never, because one answer never comes", hint: "That's what would happen with no limit at all. What does each tile get here?" },
    ],
    why: "The page draws the grid when it knows about all 17. It only knows about the last one when the 6 seconds are over. So a limit on one source is really a limit on the whole page. Without it, you'd look at gray boxes for as long as the error tracker stays silent.",
  },

  sim: {
    intro: "Here's a smaller copy of that page. Every visitor's page asks six sources at the same moment, and each line is a question waiting for its answer. Break one source, then decide how long the page waits for it.",
    goals: [
      ["stuck", "Keep a visitor looking at a blank page for more than 10 seconds."],
      ["quick", "Leave the error tracker hung, and get 5 pages in a row out in under a second. Only its number may be old."],
      ["cut", "Throw away a good answer from a source that's working."],
      ["back", "Get the page to stop asking the hung source. Then bring it back, and get its fresh number."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "A page that asks six sources, and what each visitor sees",
          readouts: [
            ["took", "This page took", "seconds"],
            ["cut", "Good answers thrown away"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          const LIMITS = [0.1, 0.2, 0.3, 0.5, 0.7, 1, 2, 3, 5, Infinity];
          const REST = 10; // seconds that a source is left alone
          const KEPT = 40; // earlier answers marked on each line
          const BARS = 24; // visitors in the chart
          const TALL = 3; //  seconds at the top of the chart. A longer wait is drawn as a broken bar

          /* What each source is: its tile, how it's named in a sentence, the seconds a healthy
             answer usually takes, how much that varies, its number, and how fast that grows. */
          const all = [
            ["Sign-ups", "The database", 0.04, 0.3, 19, 0.15],
            ["Emails", "The email service", 0.07, 0.3, 38, 0.3],
            ["Errors", "The error tracker", 0.15, 0.25, 7, 0.25],
            ["Stars", "GitHub", 0.19, 0.25, 64, 0.1],
            ["Builds", "The build server", 0.21, 0.25, 12, 0.1],
            ["Visitors", "The visitor counter", 0.28, 0.3, 214, 0.8],
          ].map(([name, who, usual, spread, start, rate]) => ({ name, who, usual, spread, start, rate }));
          const bad = all[2];

          let tight = false; // on the smallest phones, the words in the picture get shorter
          let luck, drip, now, visitor, waited, shown, left, took, inRow, good, cut, history, hush, pending, fixedAt, told, was;

          /* ----- the picture ----- */
          const ROW = 30;
          const abs = (style) => ({ position: "absolute", ...style });
          const small = { font: "500 14.5px/1.3 var(--body)", whiteSpace: "nowrap" };
          const marks = s("path", { fill: "none", stroke: "var(--ink)", "stroke-opacity": 0.45, "stroke-width": 2, "vector-effect": "non-scaling-stroke" });
          const line = h("div", { style: abs({ top: "-4px", bottom: "-4px", width: "0", marginLeft: "-1.5px", borderLeft: "3px dashed var(--ink)" }) });
          const flag = h("span", { style: abs({ bottom: "3px", font: "600 15px/1.2 var(--display)", whiteSpace: "nowrap" }) });
          const lanes = all.map((_, i) => {
            const mid = ROW * i + ROW / 2;
            const bar = h("div", { style: abs({ left: "0", top: `${mid - 4}px`, height: "8px" }) });
            const lamp = h("span", { style: abs({ top: `${mid - 8}px`, marginLeft: "-8px", width: "16px", height: "16px", boxShadow: "none" }) });
            const note = h("span", { style: abs({ left: "0", top: `${mid - 10}px`, paddingRight: "8px", background: "var(--panel)", ...small }) });
            const rail = h("div", { style: abs({ left: "0", right: "0", top: `${mid - 1}px`, height: "2px", background: "color-mix(in srgb, var(--ink) 22%, transparent)" }) });
            return { bar, lamp, note, rail };
          });
          const track = h(
            "div",
            { style: { position: "relative", height: `${ROW * all.length}px`, marginLeft: "6px" } },
            lanes.map((l) => l.rail),
            s("svg", { viewBox: `0 0 1000 ${ROW * all.length}`, preserveAspectRatio: "none", "aria-hidden": "true", style: abs({ inset: "0", width: "100%", height: "100%" }) }, marks),
            line,
            lanes.map((l) => [l.bar, l.lamp, l.note]),
          );
          const cells = all.map(() => {
            const lamp = h("span");
            const value = h("b", { style: { font: "700 17px/1 var(--display)", fontVariantNumeric: "tabular-nums" } });
            const age = h("span", { style: small });
            return { lamp, value, age, el: h("div", { style: { height: `${ROW}px`, display: "flex", alignItems: "center", gap: "6px" } }, lamp, value, age) };
          });
          const tiles = h("div", { style: { padding: "0 7px" } }, cells.map((c) => c.el));
          const clock = h("b", { style: { font: "700 30px/1.1 var(--display)", fontVariantNumeric: "tabular-nums" } });
          const blank = h("div", { style: abs({ inset: "0", display: "grid", placeContent: "center", textAlign: "center" }) }, h("span", { style: small }, "blank for"), clock, h("span", { style: small }, "seconds"));
          const sheet = h("div", { style: { position: "relative", background: "var(--raised)", border: "2px solid var(--ink)", borderRadius: "6px", margin: "-2px 0" } }, tiles, blank);
          const whose = h("span", { style: { alignSelf: "end", padding: "0 0 5px", font: "600 15px/1.2 var(--display)", whiteSpace: "nowrap" } });
          const end = h("span");
          const picture = h(
            "div",
            {
              role: "img",
              "aria-label": "Six lines, one for each source. They grow until the answer comes. Beside them is the page the visitor sees.",
              style: { display: "grid", gridTemplateColumns: "clamp(62px, 13%, 104px) minmax(0, 1fr) clamp(120px, 24%, 190px)", columnGap: "clamp(8px, 2%, 18px)" },
            },
            h("span"),
            h("div", { style: { position: "relative", height: "26px", marginLeft: "6px" } }, flag),
            whose,
            h("div", null, all.map((p) => h("div", { style: { height: `${ROW}px`, display: "flex", alignItems: "center", font: "600 15px/1 var(--display)" } }, p.name))),
            track,
            sheet,
            h("span"),
            h("div", { style: { display: "flex", justifyContent: "space-between", padding: "4px 0 0 2px", ...small } }, h("span", null, "0"), end),
            h("span"),
          );
          const bars = Array.from({ length: BARS }, () => h("div", { style: { flex: "1 1 0" } }));
          const chart = h(
            "figure",
            { style: { margin: "14px 0 0", padding: "8px 14px 10px", background: "var(--plate)", color: "var(--plate-soft)", borderRadius: "6px" } },
            h("figcaption", { style: { display: "flex", justifyContent: "space-between", gap: "12px", marginBottom: "6px", ...small } }, h("span", { style: { whiteSpace: "normal" } }, "How long each visitor waited"), h("span", null, `top is ${TALL} s`)),
            h("div", { style: { display: "flex", alignItems: "flex-end", gap: "3px", height: "54px" } }, bars),
          );
          rig.el.prepend(picture, h("p", { style: { margin: "2px 0 0", color: "var(--soft)", font: small.font } }, "The small marks show how long earlier answers took."), chart);
          const status = rig.el.querySelector(".status");
          new ResizeObserver(() => {
            const wide = picture.clientWidth;
            tight = track.clientWidth < 90;
            status.style.minHeight = wide < 300 ? "6.75em" : wide < 560 ? "5.4em" : "2.7em"; // so the controls stay put while the words change
          }).observe(picture);

          const NICE = [1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120, 200, 300, 600, 1e4];
          const nice = (n) => NICE.find((x) => x >= n);
          const secs = (t) => (t === 1 ? "1 second" : `${SD.num(t, 1)} seconds`);
          const old = (t) => (t < 100 ? `${Math.round(t)} s old` : `${Math.round(t / 60)} min old`);

          function show() {
            const top = nice(Math.max(1, limit() === Infinity ? 0 : limit() * 1.15, shown ? took : waited));
            const x = (t) => `${Math.min(100, (100 * t) / top)}%`;
            all.forEach((p, i) => {
              const { bar, lamp, note } = lanes[i];
              const rests = p.state === "rests";
              bar.hidden = lamp.hidden = rests;
              note.textContent = !rests ? "" : tight ? "not asked" : `not asked: ${Math.max(0, Math.ceil(p.until - now))} s`;
              const t = p.state === "asked" ? waited : p.end;
              bar.style.width = lamp.style.left = x(t);
              bar.style.background = p.state === "missed" ? "var(--fault)" : "var(--flow)";
              lamp.className = "lamp" + ({ came: " on", missed: " bad" }[p.state] || "");
              lamp.style.background = p.state === "asked" ? "var(--raised)" : "";
              const cell = cells[i];
              cell.lamp.className = "lamp" + (p.state === "came" ? " on" : p.value === null ? "" : " warn");
              cell.lamp.style.cssText = "width:13px;height:13px;box-shadow:none";
              cell.value.textContent = p.value === null ? "?" : SD.num(p.value);
              cell.age.textContent = p.state === "came" ? "" : p.value === null ? "no number yet" : old(p.age);
            });
            marks.setAttribute("d", all.map((p, i) => p.state === "rests" ? "" : p.seen.filter((t) => t <= top).map((t) => `M${((1000 * t) / top).toFixed(1)} ${ROW * i + 8}v${ROW - 16}`).join("")).join(""));
            const open = limit() === Infinity;
            line.hidden = flag.hidden = open;
            if (!open) {
              const at = (100 * limit()) / top;
              line.style.left = flag.style.left = `${at}%`;
              flag.style.transform = `translateX(-${at}%)`;
              flag.textContent = `${tight ? "" : "limit: "}${LIMITS[wait.value]} s`;
            }
            end.textContent = `${top} s`;
            whose.textContent = `Visitor ${visitor} sees`;
            tiles.style.visibility = shown ? "visible" : "hidden";
            blank.hidden = shown;
            clock.textContent = waited.toFixed(1);
            clock.style.color = waited > 10 ? "var(--fault)" : "";
            const list = (shown ? history : [...history, waited]).slice(-BARS);
            bars.forEach((b, i) => {
              const t = list[i - BARS + list.length] || 0;
              const color = t > 10 ? "#ff8d7c" : t >= 1 ? "#ffc65c" : "#ffe48a";
              b.style.height = `${Math.min(100, (100 * t) / TALL)}%`;
              b.style.background = t > TALL * 1.15 ? `linear-gradient(${color} 0 7px, transparent 7px 11px, ${color} 11px)` : color;
            });
            rig.out.set("took", shown ? took : waited, waited > 10 ? "bad" : (shown ? took : waited) >= 1 ? "warn" : "");
            rig.out.set("cut", `${SD.num(cut)} of ${SD.num(good)}`, cut ? "warn" : "");
          }

          /* ----- what it says. Something the learner just did stays up for a moment. ----- */
          function tell(text) {
            if (hush > 0) pending = text;
            else rig.say(text);
          }
          function answer(text) {
            hush = 1.6;
            told = false;
            pending = null;
            rig.say(text);
          }

          /* ----- the model ----- */
          const limit = () => LIMITS[wait.value];
          const gauss = () => Math.sqrt(-2 * Math.log(1 - luck())) * Math.cos(2 * Math.PI * luck());
          function takes(p) {
            const g = gauss();
            if (p === bad && health.value === "hung") return Infinity;
            return p === bad && health.value === "slow" ? 3 * Math.exp(0.1 * g) : p.usual * Math.exp(p.spread * g);
          }
          /** The next visitor opens the page. */
          function open() {
            visitor++;
            waited = 0;
            shown = false;
            for (const p of all) {
              p.news = "";
              p.end = 0;
              if (p.until > now) {
                p.state = "rests";
                p.skipped++;
                continue;
              }
              p.test = p.until > 0;
              p.until = 0;
              p.state = "asked";
              p.sick = p === bad && health.value !== "fine";
              p.takes = takes(p);
              if (p.test) tell(`The ${REST} seconds are over, so this visitor's question to ${p.who.replace("The", "the")} is a test.`);
            }
          }
          function came(p) {
            p.state = "came";
            p.end = p.takes;
            p.value = p.count;
            p.at = now;
            p.misses = 0;
            p.seen = [...p.seen, p.takes].slice(-KEPT);
            if (!p.sick) good++;
            if (p.test) p.news = "back";
          }
          function missed(p, dt) {
            p.state = "missed";
            p.end = waited - dt < limit() ? limit() : waited;
            p.misses++;
            if (!p.sick) {
              good++;
              cut++;
              reach("cut");
            }
            if (rest.on && (p.test || p.misses >= 3)) {
              p.news = p.test ? "still" : "rests";
              if (p.sick || !p.test) p.why = p.sick ? "sick" : "limit"; // a test that fails only because of the limit keeps the first reason
              p.until = now + REST;
              p.misses = 0;
              if (!p.test) p.skipped = 0;
            }
          }
          /** Every source has answered or run out of time, so the page goes out. */
          function send() {
            shown = true;
            left = 1.3;
            took = Math.max(0.02, ...all.map((p) => p.end));
            history.push(took);
            for (const p of all) p.age = now - p.at;
            const stale = all.filter((p) => p.state !== "came");
            inRow = health.value === "hung" && took < 1 && stale.length === 1 && stale[0] === bad ? inRow + 1 : 0;
            if (inRow === 5) reach("quick");
            if (bad.news === "back" && health.value === "fine" && bad.why === "sick" && bad.skipped) reach("back");
            const text = words(stale);
            if (text) tell(text);
          }
          /** What there is to say about the page that just went out. Nothing, if the learner changed
              something while it was open and the change is still the news. */
          function words(stale) {
            const news = (k) => all.find((p) => p.news === k);
            const row = inRow > 1 && inRow <= 5 ? ` That's **${inRow} quick pages in a row**.` : "";
            const gap = bad.value === null ? "" : `${bad.value} errors.${bad.count > bad.value ? ` By now there are ${bad.count}.` : ""}`;
            const back = news("back");
            if (back) return back === bad && bad.why === "sick" && fixedAt !== null ? `**${bad.who} answered**, so the page asks it every time again. It had been working for ${secs(Math.max(1, Math.round(now - fixedAt)))} before anyone noticed.` : `**${back.who} answered** in time, so the page asks it every time again.`;
            const still = news("still");
            if (still) return still.sick ? `**Still no answer in time.** One visitor waited ${secs(took)} to find that out. Nobody else will for ${REST} seconds.` : `**${still.who} works, but it needs more than ${secs(limit())}.** So the page leaves it alone for another ${REST} seconds.`;
            const shut = news("rests");
            if (shut) return shut.why === "sick" ? `${shut.who} missed 3 times in a row. For the next ${REST} seconds the page doesn't ask it, so nobody waits for it.` : `**${shut.who} works, and your limit has shut it out.** It missed 3 times in a row, so the page stopped asking.`;
            const lost = stale.filter((p) => p.state === "missed" && !p.sick);
            if (lost.length > 1) return `**${lost.length} sources were working**, but they needed more than ${secs(limit())}. The page threw their answers away and showed old numbers.`;
            if (lost.length) return `**${lost[0].who} was working.** It needed more than ${secs(limit())}, so the page threw its answer away and showed an old number.`;
            if (bad.state === "rests" && health.value !== "fine") return `Nobody waits for ${bad.who.replace("The", "the")} now.${gap && ` The page says ${gap}`}${row}`;
            if (bad.state === "rests" && bad.why === "sick") return `${bad.who} works again, but the page doesn't know. It isn't asking.`;
            if (all.some((p) => p.state === "rests")) return "**Some sources are left alone, and there's nothing wrong with them.** Your limit was too short for them.";
            if (bad.state === "missed" && health.value !== "fine") {
              if (took > limit() + 0.1) return ""; // it had waited longer than that before it got this limit
              const every = limit() >= 1 && health.value === "hung" && !rest.on;
              return `${every ? "Every visitor now waits" : "This page went out after"} ${secs(limit())}${gap && `, and ${every ? "sees" : "says"} ${gap}`}${gap ? "" : "."}${row}`;
            }
            if (bad.sick) return `The other five answers came within ${secs(Math.ceil(10 * Math.max(...all.map((p) => (p === bad ? 0 : p.end)))) / 10)}. The page waited **${secs(took)}** for the sixth.`;
            return health.value === "fine" ? "Everything works. A page takes as long as the slowest of its six answers, which is about a third of a second." : "";
          }

          /* ----- what the learner does ----- */
          const health = rig.add(
            SD.segment({
              label: "The error tracker is",
              value: "fine",
              options: [["fine", "Fine"], ["slow", "Slow"], ["hung", "Hung"]],
              onchange(v) {
                if (v === was) return; // the same choice, pressed again
                was = v;
                fixedAt = v === "fine" ? now : null;
                if (bad.state === "asked") {
                  bad.takes = v === "hung" ? Infinity : waited + (v === "slow" ? 3 : bad.usual);
                  if (v !== "fine") bad.sick = true;
                }
                if (v === "hung") answer("The error tracker now takes the question and never answers.");
                else if (v === "slow") answer("The error tracker now needs about 3 seconds for an answer.");
                else answer(bad.until > now ? "**The error tracker is back.** The page doesn't know that yet, because it isn't asking." : "The error tracker works again.");
              },
            }),
          );
          const wait = rig.add(
            SD.slider({
              label: "Time limit:",
              min: 0,
              max: LIMITS.length - 1,
              value: LIMITS.length - 1,
              show: (i) => (LIMITS[i] === Infinity ? "none" : secs(LIMITS[i])),
              onchange() {
                good = cut = inRow = 0;
                answer(limit() === Infinity ? "Without a limit, the page waits for as long as it takes." : `The page now gives up on a source after **${secs(limit())}**, and shows the last number it had.`);
              },
            }),
          );
          const rest = rig.add(
            SD.toggle({
              label: `After 3 misses, stop asking for ${REST} seconds`,
              on: false,
              onchange(on) {
                for (const p of all) {
                  p.misses = 0;
                  p.until = 0;
                  p.test = false;
                }
                answer(!on ? "The page asks every source, for every visitor." : limit() === Infinity ? "It counts misses. But without a limit nothing is ever a miss, so it can't help yet." : `When a source misses 3 times in a row, the page leaves it alone for ${REST} seconds.`);
              },
            }),
          );

          function reset() {
            luck = SD.random(4);
            drip = SD.random(9);
            now = visitor = took = inRow = good = cut = hush = 0;
            told = false;
            history = [];
            pending = fixedAt = null;
            for (const p of all) Object.assign(p, { count: p.start, value: null, at: 0, age: 0, seen: [], misses: 0, until: 0, test: false, skipped: 0, why: "" });
            health.set("fine", true);
            was = "fine";
            wait.set(LIMITS.length - 1);
            rest.set(false, true);
            rig.say("Everything works. A page takes as long as the slowest of its six answers, which is about a third of a second.");
            open();
            show();
          }
          function tick(dt) {
            now += dt;
            for (const p of all) p.count += drip() < p.rate * dt ? 1 : 0;
            if (hush > 0 && (hush -= dt) <= 0 && pending) {
              rig.say(pending);
              pending = null;
            }
            if (shown) {
              if ((left -= dt) <= 0) open();
              return show();
            }
            waited += dt;
            for (const p of all) {
              if (p.state !== "asked") continue;
              if (p.takes <= waited && p.takes <= limit()) came(p);
              else if (waited >= limit()) missed(p, dt);
            }
            if (all.every((p) => p.state !== "asked")) send();
            else if (waited > 10) {
              reach("stuck");
              const here = all.filter((p) => p.state === "came").length;
              tell(`**More than 10 seconds**${here === 5 ? ", with five good answers already here" : ""}. Nobody told the page when to stop waiting.`);
            } else if (waited > 1.2 && !told) {
              told = true;
              tell(all.filter((p) => p.state === "came").length === 5 ? "Five answers are in. The page is blank anyway, because it waits for all six." : "The page is blank, because it waits for the last answer.");
            }
            show();
          }
          reset();
          return { tick, reset };
        },
      ),
  },

  why: {
    lead: "Having no time limit is a decision too. It lets the slowest thing you depend on decide how fast your page is.",
    body: [
      "A **timeout** is how long you wait for one answer before you go on without it. In the simulation, five good answers sit there unseen because of the sixth. Every call to something you don't control needs a limit, or its worst day becomes yours.",
      "Pick the number from how long healthy answers take. The small marks on each line of the simulation are that measurement. Put the limit past nearly all of them, so that about 1 good answer in 1,000 is thrown away. Much shorter, and you break things that work.",
      "Then decide what goes in the gap. The last number, with its age, beats a blank. A 0 is the worst choice, because \"no errors\" and \"nobody knows\" would look the same.",
      "A limit alone still makes every visitor pay for a dead source. A **circuit breaker** remembers. After a few misses in a row it stops asking, and after a pause it lets one question through as a test. The price is that when the source comes back, the page is the last to know.",
      "And giving up isn't the same as stopping the work. Your side moves on, but the request can stay open behind you, holding memory and a connection, until you cancel it.",
    ],
    draw: {
      caption: "One page, its sources, a limit on the wait, and the last answers for the gap. When a source keeps missing, cross out its line for a while.",
      board: {
        cols: 3,
        rows: 3,
        small: { cols: 2, rows: 3 },
        nodes: {
          browser: { name: "Browser", at: [0, 1], small: [0, 0], outside: true },
          page: { name: "Page", sub: "waits 0.7 s", at: [1, 1], small: [0, 1] },
          last: { name: "Last answers", sub: "with their age", at: [1, 2], small: [0, 2] },
          a: { name: "Visitors", sub: "0.3 s", at: [2, 0], small: [1, 0], outside: true },
          b: { name: "Errors", sub: "cut at 0.7 s", at: [2, 1], small: [1, 1], outside: true, state: "down" },
          c: { name: "Emails", sub: "0.1 s", at: [2, 2], small: [1, 2], outside: true },
        },
        links: [
          { from: "browser", to: "page", label: "one page", smallLabel: "one page" },
          { id: "a", from: "page", to: "a", way: "jog", shift: [-16, 0] },
          { id: "b", from: "page", to: "b", kind: "bad" },
          { id: "c", from: "page", to: "c", way: "jog", shift: [16, 0] },
          { id: "gap", from: "last", to: "page", kind: "thin", label: "fills the gap", labelSide: -1, smallLabel: "" },
        ],
      },
    },
    words: [
      ["Timeout", "How long you wait for one call before you go on without it."],
      ["Deadline", "The moment the whole request has to be done. Every call inside it gets only the time that's left."],
      ["Circuit breaker", "Stops the calls to something that keeps failing, and lets one through now and then to see if it's back."],
      ["Graceful degradation", "Showing a bit less, such as an old number, when the full page would come too late or not at all."],
    ],
    gave: "You throw away some good answers, and the page needs a second version for when one is missing. That version runs rarely, so it's the one with the bugs nobody has seen. A short limit is also wrong when nobody is waiting. A nightly report can take 10 minutes, as long as it still ends.",
    line: "Everything I call gets a time limit. I measure healthy calls, and set it where about 1 good answer in 1,000 is lost. When it runs out, I show the last value and how old it is. After a few misses in a row I stop asking for a while, so nobody waits for something I know is dead.",
    sources: [
      ["AWS on timeouts", "https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter"],
      ["Google's SRE book", "https://sre.google/sre-book/addressing-cascading-failures/"],
      ["Microsoft on circuit breakers", "https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker"],
      ["Cloudflare's limits", "https://developers.cloudflare.com/workers/platform/limits/"],
    ],
  },

  code: {
    intro: "Here are three places where n8builds-admin waits for someone else. Each one waits in its own way.",
    items: [
      {
        ref: "n8builds-admin:lib/overview.ts:224-233",
        q: "GitHub hasn't answered, and the 6 seconds are up. Which line lets the page go on without it?",
        right: [232, 227, 226],
        hint: "There are two promises here: the answer, and an alarm clock. Something has to take whichever comes first.",
        why: [
          "`Promise.race` gives back whichever finishes first. When the timer on line 227 wins, the tile says **Still loading**. That's honest: it doesn't say 0, and it doesn't turn green.",
          "The race ends the waiting, and not the work. Nobody tells GitHub to stop, so the request stays open behind the page. A comment just above, at `cachedSource`, says the late answer is stored for the next visit. No line makes sure of that.",
        ],
        verdict: "partly",
        gave: "The tiles come as one grid, so one hung source holds up the other 16 for the full 6 seconds. In return, the row of things that need your attention is complete the moment you see it.",
      },
      {
        ref: "n8builds-admin:lib/cloudflare-usage.ts:293-307",
        q: "This call to Cloudflare gives up in another way. When its time is over, the request itself is closed. Which line does that?",
        right: [302],
        hint: "The limit is handed to `fetch` itself, together with the address and the question.",
        why: [
          "`AbortSignal.timeout` cancels the request, so nothing is left open behind the page.",
          "Now look at the number. The front page gives up after 6 seconds, and this call goes on for 10. The last 4 only help if the late answer is kept for the next visit, and no line makes sure of that. When one limit sits inside another, make the inner one shorter, unless you keep late answers on purpose.",
        ],
        verdict: "partly",
        gave: "A canceled request can't bring a late answer. The race in the last question might, and then the next visitor would get it.",
      },
      {
        ref: "n8builds-admin:app/(dashboard)/layout.tsx:8-25",
        q: "The menu shows how many setup steps are left, and one of those steps has to ask GitHub. GitHub hangs, and nothing is stored. Which line leaves the whole dashboard blank, even the pages that need nothing from GitHub?",
        right: [10],
        hint: "This code draws the frame around every page, menu included. Which line waits for something that another company has to answer?",
        why: [
          "The layout is the frame around every page, and line 10 waits for all the setup steps before the frame is sent. One of them reads GitHub's billing report, and that call has no limit.",
          "The front page does start in the meantime, and its tiles are ready after 6 seconds at most. You can't see them, because the frame they go in isn't there yet. A limit only helps when everything around it has one too.",
        ],
        verdict: "skips",
        gave: "The count in the menu is right from the first moment. A menu that comes at once, with the count a second later, would cost less.",
      },
    ],
    missing: "n8builds-admin never stops asking. While a source is down, every visit with nothing stored asks again and waits again. The circuit breaker you can point at is in portfolio-rank's nightly job, where nobody is waiting. After 5 failures in a row, that part stops for the night, and the next part still runs. And nothing in n8builds-admin says where its 6 seconds come from, though it can log how long each call to GitHub takes.",
  },

  load: {
    q: "The front page watches 10 repos. Say it becomes a company's dashboard, with 100 times as many. It's the first visit, so nothing is stored yet. Which part gives out first?",
    hint: "The page asks GitHub about 5 questions for each repo. How many can it ask at the same time?",
    right: "limit",
    why: [
      "The **6 seconds** run out first, at about 27 repos. With nothing stored, the page makes 57 calls to GitHub today, and about 5 more for each new repo. It runs in a Cloudflare Worker, and a Worker keeps at most six connections waiting at once. So the calls stand in line, and the last ones get no answer in time.",
      "Nothing is down here, and nothing is slow. There's just more work than fits. A time limit can't fix that. It only decides when you give up.",
    ],
    next: [
      "Collect on a schedule. A job asks GitHub and saves the numbers in a table, and the page reads that table. Then the page is quick with any number of repos.",
      "Let each run take only some of the repos, the ones that have waited longest. No run gets too long, and one slow repo doesn't hold up the rest.",
      "Show the age of each number. Once a job collects them, an old number is the only sign that the job has stopped.",
    ],
    model: {
      name: "n8builds-admin",
      calm: "It fits today. The answers from GitHub take less than half of the 6 seconds.",
      base: { label: "Say you watch this many repos:", unit: "repos", grows: "the repos", value: 10, min: 5, max: 20, step: 1 },
      notes: "Assumes that nothing is stored, that a call to GitHub takes 0.25 seconds, and that a repo adds 35 bytes to the nightly row. The calls are counted from the code: 5 for each repo and 7 more on the page, and 1 for each repo and 2 more in the nightly job. GitHub's own limit on calls isn't counted.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 4 },
        nodes: {
          you: { name: "You", at: [0, 0], small: [0, 0], outside: true },
          page: { name: "Front page", sub: "nothing stored", at: [1, 0], small: [0, 1], state: "ok" },
          limit: { name: "Time limit", at: [2, 0], small: [0, 2], fill: 0 },
          github: { name: "GitHub", at: [3, 0], small: [1, 2], outside: true },
          calls: { name: "Calls in one go", at: [1, 1], small: [1, 1], fill: 0 },
          job: { name: "Nightly job", at: [3, 1], small: [1, 3], fill: 0 },
          row: { name: "Nightly row", at: [2, 1], small: [0, 3], fill: 0 },
        },
        links: [
          { id: "open", from: "you", to: "page" },
          { id: "ask", from: "page", to: "limit" },
          { id: "github", from: "limit", to: "github" },
          { id: "count", from: "page", to: "calls", kind: "thin" },
          { id: "read", from: "job", to: "github", kind: "thin" },
          { id: "save", from: "job", to: "row", kind: "thin" },
        ],
      },
      flow: [
        { link: "open", next: [1, 2] },
        { link: "ask", next: [3] },
        { link: "count", next: [] },
        { link: "github", next: [] },
      ],
      parts: {
        limit: {
          name: "The 6-second limit",
          what: "6 s for GitHub",
          use: (repos) => (((5 * repos + 7) / 6) * 0.25) / 6,
          sub: (repos, u) => `${SD.num(u * 6, 1)} of 6 s`,
          broke: "The calls to GitHub wait in line, six at a time. The last ones run out of time, so their tiles say \"Still loading\" on a day when nothing is wrong.",
          fix: "Collect on a schedule",
        },
        calls: {
          name: "The calls in one go",
          what: "10,000 allowed",
          use: (repos) => (5 * repos + 7) / 10000,
          sub: (repos) => `${SD.num(5 * repos + 7)} of 10,000`,
          no: "One visit may make 10,000 calls on Cloudflare's paid plan, and 1,000 repos need about 5,000. That still fits. But how long do they take?",
          broke: "One visit, or one run of a job, may make 10,000 calls on Cloudflare's paid plan. The ones after that fail.",
          fix: "Ask for a few repos at a time",
        },
        job: {
          name: "The nightly job",
          what: "15 minutes allowed",
          use: (repos) => (((repos + 2) / 6) * 0.25) / 900,
          sub: (repos, u) => (u * 900 < 60 ? `${SD.num(u * 900, 1)} s of 15 min` : `${SD.num(u * 15, 1)} of 15 min`),
          no: "A scheduled run may take 15 minutes. This one makes one call for each repo, so 1,000 repos take under a minute.",
          broke: "A scheduled run may take 15 minutes. After that it's stopped, and the night's numbers are lost.",
          fix: "Split it into several runs",
        },
        row: {
          name: "The nightly row",
          what: "one row for all repos",
          use: (repos) => (repos * 35) / 2e6,
          sub: (repos) => `${SD.num((repos * 35) / 1000, 1)} KB of 2 MB`,
          no: "All the repos do share one row a night, and a row can hold 2 MB. At 1,000 repos that's about 35 KB.",
          broke: "One row holds 2 MB at most, so the night's numbers can't be saved.",
          fix: "Give each repo its own row",
        },
      },
    },
  },

  recall: [
    {
      q: "A page calls five services, one after another. Each call has a limit of 2 seconds. What's the longest a visitor can wait?",
      choices: [
        { text: "2 seconds, because that's the limit", hint: "2 seconds is the limit for one call. What does the page do when the first one has run out?" },
        { text: "10 seconds", right: true },
        { text: "As long as the slowest service takes", hint: "What does the limit do to the slowest service?" },
      ],
      why: "Limits on calls in a row add up. Make the calls at the same time, and the longest wait is 2 seconds. Or give the whole page one deadline, and let each call have what's left of it.",
    },
    {
      q: "You're adding a time limit to a call. Where does the number come from?",
      choices: [
        { text: "From how long people wait before they leave", hint: "People's patience tells you how fast the page should be. Does it tell you how long this service needs when it's fine?" },
        { text: "From the average time a call takes, doubled", hint: "An average hides the slow ones. How many good answers would you throw away?" },
        { text: "From how long nearly all healthy calls take", right: true },
        { text: "As high as possible, so that no good answer is lost", hint: "Who is waiting while that limit runs?" },
      ],
      why: "Measure healthy calls, and find the time that 999 in 1,000 stay under. Then you throw away about 1 good answer in 1,000, and you can say why.",
    },
    {
      q: "A service has been down for an hour. Every page still waits a full second for it before it gives up. What do you add?",
      choices: [
        { text: "A shorter limit, such as a tenth of a second", hint: "With a shorter limit, every page would still pay. And what happens to good answers once the service is back?" },
        { text: "A second try, in case the first one was bad luck", hint: "What does a second try at something dead cost the visitor?" },
        { text: "Stop asking for a while, and test it now and then", right: true },
      ],
      why: "That's a circuit breaker. A few misses in a row open it, and then nobody waits. Now and then one request goes through, so the page notices when the service is back.",
    },
    {
      q: "Your code stops waiting for a call after 2 seconds and shows the page. What is that call doing now?",
      choices: [
        { text: "It may still be running, unless you canceled it", right: true },
        { text: "Nothing, because giving up ends it", hint: "You gave up in your code. Who told the other side?" },
        { text: "It's asking again by itself, until it gets an answer", hint: "Nothing tries again unless someone wrote that. What happens to the first request?" },
      ],
      why: "A timer next to a call only ends your waiting. The request keeps a connection and memory until it finishes or you cancel it. When a service hangs, those can pile up.",
    },
    {
      q: "A dashboard has a tile with the number of errors in your apps. The error tracker doesn't answer in time. What should the tile show?",
      choices: [
        { text: "0, so that the page looks normal", hint: "What would you do if you saw 0 errors?" },
        { text: "The last count", hint: "How would you know that the count is from this morning?" },
        { text: "The last count, and how old it is", right: true },
        { text: "Nothing: leave the tile out until it answers", hint: "Would you notice that a tile is gone?" },
      ],
      why: "A 0 says there are no errors, when nobody knows. An old count is useful as long as it says that it's old.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "A page calls five services at the same time. You're setting the time limit for them. How long should it wait?",
    facts: [
      "You measured healthy calls. Half take under 120 ms, 99 in 100 take under 400 ms, and 999 in 1,000 take under 900 ms. The slowest took 6 seconds.",
      "All five behave like that, and the page gets 50,000 views a day.",
      "When a call runs out of time, the page can show the last value and how old it is.",
    ],
    options: [
      { text: "400 ms, because 99 in 100 is plenty", reply: "Each call loses 1 good answer in 100, and there are five calls. So about 1 page in 20 has a gap on a day when nothing is wrong. That's 2,500 pages a day." },
      { text: "900 ms, because 999 in 1,000 make it", reply: "About 1 page in 200 has a gap on a good day. When a service hangs, a visitor waits 0.9 seconds, until you stop asking it." },
      { text: "2 seconds, because people will wait that long", reply: "It saves less than 1 good answer in 1,000 more. The price comes on the day a service hangs, when every page takes 2 seconds." },
      { text: "6 seconds, so that no healthy call is ever cut off", reply: "It saves the rarest good answers. But when one service hangs, every page is blank for 6 seconds, and you can show an old value at 0.9." },
    ],
    best: 1,
    points: [
      "Took the number from the measurements, and not from a feeling.",
      "Worked out what five calls do together: about 1 page in 200 has a gap.",
      "Said what the visitor sees in the gap.",
      "Said what every visitor waits when a service hangs.",
      "Said when you'd stop asking, such as after a few misses in a row.",
      "Said what would make you change the number.",
    ],
    model: [
      "I'd wait 900 ms. With five calls that each miss 1 time in 1,000, about 1 page in 200 has a gap on a good day. That's 250 of the 50,000, and those show the last value with its age.",
      "At 400 ms it would be 2,500 pages a day, to save half a second on a day when a service hangs. Above 900 ms I'd save almost no more answers, and every visitor would wait longer on that day. After 3 misses in a row I'd stop asking for 30 seconds, so only a few people pay the 900 ms.",
      "I'd count how often each limit runs out, and look again when it's more than 1 in 1,000. Either the service has become slower, or my number is wrong.",
    ],
  },

  say: {
    question: "Your page calls five services. One of them gets slow. What do your users see, and what do you want them to see?",
    push: "You picked a time limit. Why that number, and not half of it or double?",
    points: [
      "Without a limit, the page is as slow as the slowest service, or never comes at all.",
      "The five calls run at the same time, each with its own limit.",
      "A number for the limit, and that it comes from measuring healthy calls.",
      "What the user sees in the gap: the last value and how old it is, or the page without that part.",
      "After a few misses it stops asking for a while, and then tests with one request.",
      "What that gives up: a few good answers are thrown away, and the page is late to notice that the service is back.",
      "How you'd notice, such as an alert on the share of calls that run out of time.",
    ],
    model: [
      "With no limits, my users see a blank page for as long as the slow service takes, even though the other four answered at once. I want them to see the page in under a second, with four fresh parts and one that says how old it is.",
      "So I make the five calls at the same time and give each one a limit. I'd measure healthy calls first. If 999 in 1,000 finish within 900 ms, that's my limit. Half of that would throw away good answers all day. Double would save almost none, and it would make everyone wait longer when a service hangs.",
      "In the gap goes the last value with its age. I'd never show a zero, because that looks like an answer. After 3 misses in a row I stop calling that service for 30 seconds, and then let one request test it. The price is that I notice up to 30 seconds late when it's back.",
      "I'd count how often each limit runs out, for each service, and alert when it's well above 1 in 1,000. That tells me it's slow before a user does.",
    ],
  },
};
