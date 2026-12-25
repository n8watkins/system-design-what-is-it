SD.lessons.estimates = {
  title: "Estimates",
  ask: "How big is it, roughly?",
  from: "From mailroom.",
  minutes: 35,

  guess: {
    scene: "An email service sends 1 million emails a day. Before you choose a server, you want to know how fast that is.",
    q: "How many emails a second is that, on average?",
    hint: "How many seconds are in a day? Round it to something easy.",
    choices: [
      { text: "About 1 a second", hint: "At 1 a second, you'd send 86,400 in a whole day. How far is that from a million?" },
      { text: "About 12 a second", right: true },
      { text: "About 120 a second", hint: "At 120 a second, the million would be gone in under two and a half hours. What happens in the rest of the day?" },
      { text: "About 1,200 a second", hint: "1,200 a second is 72,000 a minute. How many minutes would a million take?" },
    ],
    why: "A day has 86,400 seconds, and a million divided by that is 11.6. In your head, call it 100,000 seconds and you get 10. That's close enough to decide with. A million sounds big, but a day is long.",
  },

  sim: {
    intro: "Say mailroom is a product now, and sends 10,000 emails a day. Each one takes about 15 **queries**, the small jobs a database does to read or save something. Is one database enough? First guess how busy it gets. Then be wrong on purpose, and see which mistakes matter.",
    goals: [
      ["guess", "Guess how many queries the busiest second gets, and be no more than 3 times off."],
      ["breaks", "Find a number that changes what you build when it's 10 times bigger."],
      ["holds", "Find one that changes nothing when it's 10 times bigger."],
      ["fits", "Send 10 times the mail and still need only one database."],
    ],
    build: (reach) =>
      SD.rig({ label: "Two rulers that show how close the database is to its limits, and four numbers that move them" }, (rig) => {
        const { h } = SD;
        const DAY = 86400; //        seconds
        const QUERIES = 15; //       for each email: a dozen to send it, and a few for its delivery report
        const SPEED = 1000; //       queries a second one D1 database can do, at 1 ms each
        const ROOM = 10e9; //        bytes one D1 database holds
        const LEFT = -4; //          the rulers run from 10,000 times under the limit
        const RIGHT = 3; //          to 1,000 times over it
        /* New numbers for each go: emails a day, bytes kept for each, days kept. In every one, storage is
           tight and speed isn't, because that's what this service is like. */
        const ROUNDS = [[10000, 1000, 400], [50000, 500, 200], [3000, 1000, 1000], [30000, 1000, 100]];
        let round = 0;
        let guessing = true;

        /* ----- the model ----- */
        const rows = [
          { id: "emails", label: `Emails a day, ${QUERIES} queries each`, tag: "a guess", show: (v) => SD.num(v) },
          { id: "peak", label: "Busiest second, against the average", tag: "a guess", show: (v) => `${v}×` },
          { id: "bytes", label: "Kept for each email", tag: "your choice", show: (v) => (v < 1000 ? `${v} bytes` : `${SD.num(v / 1000)} KB`) },
          { id: "days", label: "Days you keep it", tag: "your choice", show: (v) => `${SD.num(v)} days` },
        ];
        const by = Object.fromEntries(rows.map((r) => [r.id, r]));
        const value = (r, step = r.step) => (step < 0 ? r.base / 10 : step > 0 ? r.base * 10 : r.base);
        function work(estimate) {
          const [emails, peak, bytes, days] = rows.map((r) => value(r, estimate ? 0 : r.step));
          const average = (emails * QUERIES) / DAY;
          const size = emails * bytes * days;
          const databases = Math.max(1, Math.ceil(size / ROOM), Math.ceil(average / SPEED));
          return { emails, bytes, days, average, size, databases, speed: average * peak, queue: (average * peak) / databases > SPEED };
        }

        /* ----- numbers in words ----- */
        const about = (n) => SD.num(Number(n.toPrecision(2)), 2);
        const weight = (n) => (n >= 1e12 ? `${about(n / 1e12)} TB` : n >= 1e9 ? `${about(n / 1e9)} GB` : `${about(n / 1e6)} MB`);
        const need = (w, queue = "a queue") => `${w.queue ? `${queue} and ` : ""}${SD.num(w.databases)} database${w.databases > 1 ? "s" : ""}`;

        /* ----- the picture: two rulers with their limits in line ----- */
        const place = (n, limit) => ((Math.max(LEFT, Math.min(RIGHT, Math.log10(n / limit))) - LEFT) / (RIGHT - LEFT)) * 100;
        const WALL = `calc(18px + (100% - 36px) * ${place(1, 1) / 100})`;
        const abs = (style) => ({ position: "absolute", ...style });
        const SLIDE = "left 0.5s ease, width 0.5s ease";
        const LIMIT = "#ff8d7c";

        const TAG = { background: "var(--plate)", borderRadius: "4px", padding: "0 6px" };

        function ruler({ title, note, limit, marks, lane = 0 }) {
          const room = h("b", { style: { whiteSpace: "nowrap" } });
          const top = 26 + lane;
          const wide = [];
          const scale = h("div", { role: "img", style: { position: "relative", height: `${top + 42}px`, margin: "0 18px" } });
          scale.append(
            h("div", { style: abs({ left: `${place(1, 1)}%`, top: 0, bottom: "14px", width: "2px", marginLeft: "-1px", background: LIMIT }) }),
            h("div", { style: abs({ left: 0, right: 0, top: `${top + 8}px`, height: "3px", background: "var(--plate-ink)" }) }),
          );
          marks.forEach((text, i) => {
            const x = `${(i * 100) / (RIGHT - LEFT)}%`;
            const wall = i === -LEFT;
            if (!wall) scale.append(h("div", { style: abs({ left: x, top: `${top + 2}px`, width: "2px", marginLeft: "-1px", height: "16px", background: "var(--plate-ink)" }) }));
            const lean = i === 0 ? "translateX(-10px)" : i === marks.length - 1 ? "translateX(calc(-100% + 10px))" : "translateX(-50%)";
            const label = h("div", { style: abs({ left: x, top: `${top + 21}px`, transform: lean, whiteSpace: "nowrap", font: `${wall ? 700 : 500} 14.5px/1.4 var(--body)`, color: wall ? LIMIT : "var(--plate-soft)", ...(wall ? TAG : {}) }) }, text);
            if (i % 2) wide.push(label);
            scale.append(label);
          });
          const trail = h("div", { style: abs({ top: `${top + 6}px`, height: "7px", borderRadius: "4px", background: "var(--amber)", transition: SLIDE }) });
          const was = h("div", { style: abs({ top: `${top + 1}px`, width: "17px", height: "17px", marginLeft: "-8.5px", borderRadius: "50%", border: "2px dashed var(--plate-ink)", background: "var(--plate)" }) });
          const lamp = h("div", { style: abs({ top: `${top - 1}px`, width: "21px", height: "21px", marginLeft: "-10.5px", borderRadius: "50%", border: "2.5px solid var(--plate)", transition: SLIDE }) });
          const flag = h("div", { style: abs({ top: `${lane - 1}px`, whiteSpace: "nowrap", font: "700 17px/1.3 var(--display)", transition: SLIDE, ...TAG }) });
          scale.append(trail, was, lamp, flag);
          const edge = (x) => (x < 14 ? "translateX(-10px)" : x > 84 ? "translateX(calc(-100% + 10px))" : "translateX(-50%)");
          new ResizeObserver(() => wide.forEach((l) => (l.hidden = scale.clientWidth < 520))).observe(scale);
          const el = h(
            "div",
            { style: { marginTop: "12px" } },
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: "0 16px", padding: "0 18px 4px", font: "500 15.5px/1.35 var(--body)" } }, h("span", null, h("b", null, title), " ", note), room),
            scale,
          );
          return {
            el,
            scale,
            top,
            edge,
            /** Moves the lamp to a number, and leaves a ring where the estimate was. */
            set(now, before, text) {
              const shown = now !== null;
              for (const x of [trail, was, lamp, flag]) x.style.visibility = shown ? "" : "hidden";
              scale.setAttribute("aria-label", shown ? `${title} ${text}. ${spare(now / limit)}.` : `${title} Not shown until you guess.`);
              room.textContent = shown ? spare(now / limit) : "\u00a0";
              if (!shown) {
                lamp.style.left = flag.style.left = "0%";
                return;
              }
              const x = place(now, limit);
              const from = place(before, limit);
              const over = now > limit;
              lamp.style.left = flag.style.left = `${x}%`;
              lamp.style.background = over ? "#ff6f5b" : "var(--lamp)";
              flag.style.transform = edge(x);
              flag.style.color = room.style.color = over ? LIMIT : "";
              flag.textContent = text;
              was.style.left = `${from}%`;
              trail.style.left = `${Math.min(x, from)}%`;
              trail.style.width = `${Math.abs(x - from)}%`;
              was.style.visibility = Math.abs(x - from) < 1 ? "hidden" : "";
            },
          };
        }
        const spare = (used) => (used > 1 ? `${about(used)} times the limit` : `${about(1 / used)} times to spare`);

        const fast = ruler({ title: "How fast.", note: "Queries in the busiest second", limit: SPEED, lane: 22, marks: ["0.1", "1", "10", "100", "1,000", "10,000", "100,000", "1 million"] });
        const big = ruler({ title: "How big.", note: "Everything it keeps", limit: ROOM, marks: ["1 MB", "10 MB", "100 MB", "1 GB", "10 GB", "100 GB", "1 TB", "10 TB"] });
        const dot = h("div", { style: abs({ top: `${fast.top - 1}px`, width: "21px", height: "21px", marginLeft: "-10.5px", borderRadius: "50%", border: "4px solid #bfe0ff" }) });
        const said = h("div", { style: abs({ top: "-2px", whiteSpace: "nowrap", font: "600 15.5px/1.3 var(--display)", color: "#bfe0ff" }) }, "your guess");
        fast.scale.append(dot, said);

        const side = (text, width) => h("div", { style: { width, textAlign: "center", padding: "0 6px" } }, text);
        const plate = h(
          "div",
          {
            style: {
              color: "var(--plate-ink)",
              borderRadius: "6px",
              padding: "8px 0 8px",
              background: `linear-gradient(90deg, var(--plate) ${WALL}, color-mix(in srgb, #c0271a 42%, var(--plate)) ${WALL})`,
            },
          },
          h("div", { style: { display: "flex", font: "600 15px/1.3 var(--display)" } }, side("One database is enough", WALL), side("It isn't", `calc(100% - ${WALL})`)),
          fast.el,
          big.el,
        );

        const boxes = h("span", { style: { display: "inline-flex", flexWrap: "wrap", gap: "5px", alignItems: "center" } });
        const verdict = h("b", { style: { font: "700 18px/1.3 var(--display)" } });
        const built = h(
          "div",
          { style: { display: "flex", flexWrap: "wrap", gap: "6px 14px", alignItems: "center", minHeight: "50px", padding: "9px 18px", borderRadius: "6px", background: "var(--plate)", color: "var(--plate-ink)" } },
          h("span", { style: { font: "500 15.5px/1.35 var(--body)" } }, "What you have to build"),
          h("span", { style: { display: "flex", flexWrap: "wrap", gap: "6px 14px", alignItems: "center" } }, boxes, verdict),
        );
        function drawBuilt(w) {
          const box = (full) => h("span", { style: { width: "26px", height: "24px", border: "2px solid var(--plate-ink)", borderRadius: "4px", background: `linear-gradient(0deg, ${full > 0.9 ? "var(--amber)" : "var(--lamp)"} ${Math.round(full * 100)}%, transparent ${Math.round(full * 100)}%)` } });
          const most = 8;
          boxes.replaceChildren(
            ...(w?.queue ? [h("span", { style: { border: "2px solid var(--plate-ink)", borderRadius: "4px", padding: "0 7px", font: "600 14.5px/20px var(--display)" } }, "queue")] : []),
            ...(w ? Array.from({ length: Math.min(most, w.databases) }, () => box(w.size / w.databases / ROOM)) : []),
            ...(w && w.databases > most ? [h("span", { style: { font: "600 14.5px/1 var(--body)" } }, `and ${SD.num(w.databases - most)} more`)] : []),
          );
          verdict.textContent = w ? need(w) : "guess first";
          verdict.style.color = w && (w.queue || w.databases > 1) ? LIMIT : "";
        }

        /* ----- the four numbers ----- */
        const cells = { display: "flex", flex: "0 1 348px" };
        for (const r of rows) {
          r.buttons = [-1, 0, 1].map((step, i) =>
            h("button", { type: "button", onclick: () => choose(r, step), style: { flex: "1 1 0", justifyContent: "center", textAlign: "center", padding: "8px 4px", border: 0, borderLeft: i ? "2px solid var(--ink)" : 0 } }),
          );
          r.el = h(
            "div.segment",
            { role: "group", "aria-label": r.label, style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "3px 20px", width: "100%" } },
            h("span", { style: { flex: "1 1 230px" } }, r.label, " ", h("small", { style: { fontWeight: 500, fontSize: "15px", color: "var(--soft)", whiteSpace: "nowrap" } }, r.tag)),
            h("div", { style: { ...cells, flexDirection: "row", flexWrap: "nowrap", width: "auto" } }, r.buttons),
          );
        }
        const heads = h(
          "div",
          { style: { display: "flex", flexWrap: "wrap", gap: "0 20px" } },
          h("span", { style: { flex: "1 1 230px" } }),
          h("div", { style: cells }, ["10 times less", "As estimated", "10 times more"].map((t) => h("span", { style: { flex: "1 1 0", textAlign: "center", font: "500 14.5px/1.3 var(--body)" } }, t))),
        );
        const table = h("div", { style: { display: "grid", gap: "9px", marginTop: "16px" } }, heads, rows.map((r) => r.el));
        /* Whatever changes size comes after the buttons, so they never move under your finger. */
        for (const el of [plate, table, built]) rig.el.insertBefore(el, rig.el.querySelector(".status"));

        /* ----- what the learner does ----- */
        const guess = rig.add(
          SD.slider({
            label: "Your guess:",
            min: Math.log10(SPEED) + LEFT,
            max: Math.log10(SPEED) + RIGHT,
            step: 0.1,
            value: Math.log10(SPEED) + LEFT,
            show: (v) => `${about(10 ** v)} a second`,
            onchange: () => {
              check.disabled = false;
              drawGuess();
            },
          }),
        );
        const check = rig.button("Check my guess", reveal, true);
        const again = rig.button("New numbers", () => deal(round + 1));

        function drawGuess() {
          const x = place(10 ** guess.value, SPEED);
          dot.style.left = said.style.left = `${x}%`;
          said.style.transform = fast.edge(x);
        }
        function draw() {
          const w = guessing ? null : work();
          const was = work(true);
          for (const r of rows)
            r.buttons.forEach((b, i) => {
              b.textContent = r.show(value(r, i - 1));
              b.setAttribute("aria-pressed", String(r.step === i - 1));
            });
          fast.set(w && w.speed, was.speed, w ? `${about(w.speed)} a second` : "");
          big.set(w && w.size, was.size, w ? weight(w.size) : "");
          drawBuilt(w);
          guess.el.hidden = check.hidden = !guessing;
          table.style.display = guessing ? "none" : "grid";
          built.style.marginTop = guessing ? "2px" : "16px";
          again.hidden = guessing;
        }

        function deal(n) {
          round = n % ROUNDS.length;
          const [emails, bytes, days] = ROUNDS[round];
          Object.assign(by.emails, { base: emails, step: 0 });
          Object.assign(by.peak, { base: 10, step: 0 });
          Object.assign(by.bytes, { base: bytes, step: 0 });
          Object.assign(by.days, { base: days, step: 0 });
          guessing = true;
          guess.set(Math.log10(SPEED) + LEFT);
          check.disabled = true;
          dot.hidden = said.hidden = false;
          drawGuess();
          draw();
          rig.say(`${SD.num(emails)} emails a day, at ${QUERIES} queries each. The busiest second gets 10 times the average. **How many queries is that?** Move your guess, then check it.`);
        }

        function reveal() {
          guessing = false;
          draw();
          const { emails, speed } = work();
          const mine = 10 ** guess.value;
          const off = Number(Math.max(mine / speed, speed / mine).toPrecision(2)); // as it's shown, so the words and the goal agree
          const perSecond = (emails * QUERIES) / 100000;
          const sum = `In your head: ${SD.num(emails * QUERIES)} queries a day over about 100,000 seconds is ${about(perSecond)} a second, and 10 times that is ${about(perSecond * 10)}.`;
          if (off <= 3) {
            rig.say(`You said ${about(mine)} and it's **${about(speed)}**. That's close enough to decide with. Which of these four numbers could be 10 times bigger without changing what you build? Say it, then press it.`);
            reach("guess");
          } else rig.say(`You said ${about(mine)} and it's **${about(speed)}**, so you were ${about(off)} times too ${mine > speed ? "high" : "low"}. ${sum} Go on with these, or take new numbers and guess again.`);
        }

        function choose(r, step) {
          if (guessing) return;
          dot.hidden = said.hidden = true;
          r.step = step;
          draw();
          tell();
        }

        function tell() {
          const w = work();
          const was = work(true);
          const moved = rows.filter((x) => x.step);
          const same = w.databases === was.databases && w.queue === was.queue;
          if (!moved.length) return rig.say(`Back to your estimate: ${about(w.speed)} queries in the busiest second and ${weight(w.size)} kept. You need ${need(w)}.`);
          if (moved.length === 1 && moved[0].step < 0)
            return rig.say(
              moved[0].tag === "a guess"
                ? "There's less of it than you thought, and you'd build the same thing. Guessing too high was free. Now try 10 times more."
                : "You'd keep a tenth as much, and still build the same thing. So you'd give something up and get nothing for it. Now try 10 times more.",
            );
          if (moved.length === 1 && same) {
            rig.say(`The busiest second goes from ${about(was.speed)} to ${about(w.speed)} queries, and one database can do ${SD.num(SPEED)}. **You were 10 times wrong, and you'd build the same thing.** So don't spend the interview on this number.`);
            return reach("holds");
          }
          if (moved.length === 1) {
            const why = moved[0].id === "emails" ? "You don't choose how much mail there is. Which of these numbers do you choose?" : "At least this one is yours to choose.";
            rig.say(`Now it keeps ${weight(w.size)}, and one database holds 10 GB. **You need ${need(w)}.** ${why}`);
            return reach("breaks");
          }
          if (by.emails.step > 0 && w.databases === 1) {
            const lost = [
              by.days.step < 0 ? `you can't look up an email from more than ${SD.num(w.days)} days ago` : "",
              by.bytes.step < 0 ? `${SD.num(w.bytes)} bytes each is just an id, a time and a status, and not who it went to` : "",
            ].filter(Boolean);
            const queue = w.queue ? ` But the busiest second gets ${about(w.speed)} queries. The average is only ${about(w.average)}, so a **queue** in front, where they wait in line, can spread them out.` : "";
            rig.say(`10 times the mail, and one database is enough again. **What it cost:** ${lost.join(", and ")}.${queue}`);
            return reach("fits");
          }
          rig.say(
            `${weight(w.size)} kept, and ${about(w.speed)} queries in the busiest second. ${same ? "You'd still build the same thing." : `You need ${need(w, "a **queue**, where they wait in line,")}. More than one number has moved, so put one back to see which of them did it.`}`,
          );
        }

        deal(0);
        return {};
      }),
  },

  why: {
    lead: "You estimate to find out what a number forces you to build, and which of your guesses would change that if it's 10 times off.",
    body: [
      "Go one step at a time: how many a day, how many a second, how many in the busiest second, how much is kept. Round hard, and call a day 100,000 seconds. Say each guess out loud as you make it, so the interviewer can correct you.",
      "Then put each answer next to a limit. That step is easy to forget. 10,000 emails a day sounds busy, and it's one email every 9 seconds. Its busiest second came to 17 queries. One database can do 1,000 if each takes a millisecond, so you could be 50 times wrong there and build the same thing.",
      "Storage was the tight one. It used 4 GB of 10, so being 3 times wrong was enough to break it. Count how many times over you could go before the design changes. More than 10, and you can move on. Less than 10, and that's the number to find out.",
      "Some of the numbers are guesses about the world, such as how much mail there is. Others are choices, such as how long you keep it. When the answer is bad, change a choice. That's how 10 times the mail fits in one database again: you keep less, and you say what you lost.",
    ],
    draw: {
      caption: "One number, two paths, and a limit at the end of each. Rounded hard, so 17 queries became 15.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          day: { name: "10,000 emails", sub: "a day", at: [0, 0], small: [0, 0] },
          busy: { name: "1 email", sub: "in the busiest second", at: [1, 0], small: [0, 1] },
          speed: { name: "15 queries", sub: "limit: 1,000", at: [2, 0], small: [0, 2], state: "ok", fill: 0.02 },
          size: { name: "4 GB", sub: "limit: 10 GB", at: [2, 1], small: [1, 1], state: "busy", fill: 0.4 },
        },
        links: [
          { from: "day", to: "busy", label: "÷ 100,000 × 10" },
          { from: "busy", to: "speed", label: "× 15 queries" },
          { from: "day", to: "size", way: "down", smallWay: "across", label: "× 1 KB × 400 days", smallLabel: "× 1 KB × 400" },
        ],
      },
    },
    words: [
      ["Order of magnitude", "One step of 10 times. \"Within an order of magnitude\" means less than 10 times off."],
      ["Peak", "The busiest second. Always say whether a number is the peak or the average."],
      ["Headroom", "How far you are from a limit. 17 of 1,000 is nearly 60 times to spare."],
      ["Retention", "How long you keep something before you delete it. It decides storage as much as traffic does."],
    ],
    gave: "An estimate takes a minute, and it's wrong. It only knows what you thought of. If one app mails all of its users at 9 in the morning, the estimate won't show it unless you asked. So once the thing is running, measure it and compare. And if you can look the real number up, do that instead.",
    line: "10,000 emails a day is about one in the busiest second, so speed won't shape this design. Storage might: at 1 KB each for 400 days it's 4 GB, and one database holds 10. So the number I'd pin down first is how long we have to keep things.",
    sources: [
      ["D1's limits", "https://developers.cloudflare.com/d1/platform/limits/"],
      ["Email Service limits", "https://developers.cloudflare.com/email-service/platform/limits/"],
      ["Email Service pricing", "https://developers.cloudflare.com/email-service/platform/pricing/"],
      ["D1's pricing", "https://developers.cloudflare.com/d1/platform/pricing/"],
    ],
  },

  code: {
    intro: "mailroom needed three estimates. One shows its work, one disagrees with itself, and one was never written down.",
    items: [
      {
        ref: "mailroom:deployments/n8builds/wrangler.jsonc:59-66",
        q: "Say your apps send the same number of emails every day, all year. Which line decides how many that can be?",
        right: [66, 63],
        hint: "The two caps are counted over different times. Turn both into emails a day, so you can compare them.",
        why: [
          "2,500 in 32 days is about 78 a day in total. At 900 a day it's all gone before the third day is over. So the daily cap only matters on a very busy day, and this line decides the rest.",
          "The comments are the part to copy. Each cap sits next to the number it came from: 1,000 a day, and 3,000 a month. When one of those changes, you can see which line is out of date.",
        ],
        verdict: "well",
        gave: "About 500 emails a month that the plan already includes. The README calls them a buffer for what mailroom can't count, such as an app that sends on its own.",
      },
      {
        ref: "mailroom:README.md:35-39",
        q: "This is mailroom's own estimate of how much it can take. Which line isn't true for the account it runs on?",
        right: [37],
        hint: "Two of these lines talk about emails a day. Put them side by side.",
        why: [
          "The line above says the account stops at 1,000 a day. This one says thousands are fine. The database would manage: 5,000 emails a day at 15 queries each is under 1 query a second. The account wouldn't.",
          "Both numbers are there. The step between them is missing, so it's easy to read both and not see that they disagree. An estimate has to say which limit it was held up against.",
        ],
        verdict: "partly",
        gave: "Two short lines are easy to read. The price is that nobody can tell from them which limit comes first.",
      },
      {
        ref: "mailroom:src/index.ts:198-207",
        q: "This runs once a day. `SENDS_KEEP_MS` is 400 days, and `STATUS_KEEP_MS` is 180. Every email adds one row to `sends`. Which line decides how many of those rows there are?",
        right: [201],
        hint: "Rows pile up until something takes them away. One of these lines only empties two of the fields, and the row stays.",
        why: [
          "At today's cap of 78 emails a day, 400 days of them is at most about 31,000 rows. Guess 300 bytes for each. Each email also brings back a **delivery report** that says what became of it. Guess 400 bytes for that, kept for 180 days. It all comes to about 15 MB, and one database holds 10 GB.",
          "The 400 days comes from the privacy policies, and a comment in the code says so. That's a good reason to delete something. But the sum you just read isn't written down anywhere in the project, so nobody can say how much room is left without doing it again.",
        ],
        verdict: "skips",
        gave: "A warning. Nothing in the project watches the size, so you'd find out when the database was full. At 15 MB of 10 GB, that's a fair thing to leave out for now.",
      },
    ],
  },

  load: {
    q: "Your cap allows about 80 emails a day. Say you lift the cap, and the mail grows 100 times. Which of these limits do you pass first?",
    hint: "Turn 80 a day into the unit each limit uses. One of them is nearly used up already.",
    right: "plan",
    why: [
      "**The email allowance.** Your plan includes 3,000 a month, and 80 a day is already 2,400. You pass it at 1.3 times today's traffic.",
      "But look at what passing it costs. Every 1,000 more is $0.35, so 100 times the mail is about $83 a month. The next limit is the one that hurts. At about 4 times today's traffic, your busiest day passes 1,000 emails, and the provider refuses the rest.",
      "The database is nowhere near. At 100 times it holds about 1.5 GB of its 10.",
    ],
    next: [
      "Raise the cap on purpose, and write the new bill next to it. It's there so that email never costs you anything, and $83 is cheap for 8,000 emails a day.",
      "Grow a little each week. A new account starts with a low daily limit, and it goes up with how you send. That takes time, so start before you need it.",
      "Leave the database alone. It has room for over 600 times today's mail.",
    ],
    model: {
      name: "mailroom",
      calm: "Nothing has run out yet, but look how full the email allowance is.",
      base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 80, min: 10, max: 90, step: 10 },
      notes: "Assumes a 30-day month and a busiest day with 3 times the average. For each email: 10 rows written, 300 bytes kept for 400 days, and one delivery report of 400 bytes kept for 180 days. The 1,000 a day is from your own note in the config. The provider's documentation gives no number.",
      board: {
        cols: 4,
        rows: 2,
        breakAt: 760,
        small: { cols: 2, rows: 4 },
        nodes: {
          apps: { name: "Your apps", at: [0, 0], small: [0, 0], outside: true },
          mail: { name: "mailroom", sub: "its caps lifted", at: [1, 0], small: [0, 1], state: "ok" },
          daily: { name: "Daily limit", at: [2, 0], small: [0, 2], fill: 0 },
          people: { name: "Inboxes", at: [3, 0], small: [0, 3], outside: true },
          plan: { name: "Allowance", at: [0, 1], small: [1, 0], fill: 0 },
          writes: { name: "Writes", at: [1, 1], small: [1, 1], fill: 0 },
          size: { name: "Storage", at: [2, 1], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "ask", from: "apps", to: "mail" },
          { id: "send", from: "mail", to: "daily" },
          { id: "out", from: "daily", to: "people" },
          { id: "count", from: "mail", to: "plan", way: "step", shift: [-44, 0], smallWay: "jog", smallShift: [-16, 0], kind: "thin" },
          { id: "write", from: "mail", to: "writes", kind: "thin" },
          { id: "keep", from: "mail", to: "size", way: "step", shift: [44, 0], smallWay: "jog", smallShift: [16, 0], kind: "thin" },
        ],
      },
      flow: [
        { link: "ask", next: [1, 3, 4, 5] },
        { link: "send" },
        { link: "out", next: [] },
        { link: "count", next: [] },
        { link: "write", next: [] },
        { link: "keep", next: [] },
      ],
      parts: {
        plan: {
          name: "The email allowance",
          what: "3,000 emails a month",
          use: (perDay) => (perDay * 30) / 3000,
          pays: true,
          sub: (perDay) => (perDay * 30 <= 3000 ? `${SD.num(perDay * 30)} of 3,000` : `$${SD.num(((perDay * 30 - 3000) * 0.35) / 1000, perDay > 1000 ? 0 : 2)} a month`),
          broke: "The mail still goes out. Every 1,000 emails past the 3,000 costs $0.35, so look at the bill before you worry about it.",
          fix: "Raise your cap and pay for the rest",
        },
        daily: {
          name: "The daily limit",
          what: "1,000 emails a day",
          use: (perDay) => (perDay * 3) / 1000,
          sub: (perDay) => `${SD.num(Math.min(1000, perDay * 3))} of 1,000`,
          no: "A normal day is 80 emails, and even a day three times as busy is 240. This one does run out, at about 4 times today's traffic. Something else goes sooner.",
          broke: "On the busiest day the provider refuses the rest. The limit goes up over time, based on how you send, so don't count on it moving that day.",
          fix: "Grow slowly, so the limit goes up too",
        },
        writes: {
          name: "The write allowance",
          what: "50 million rows a month",
          use: (perDay) => (perDay * 10 * 30) / 50e6,
          sub: (perDay, u) => `${u * 50 < 0.1 ? "under 0.1" : SD.num(u * 50, 1)} of 50 million`,
          no: "Say each email writes 10 rows. At 100 times that's 2.4 million rows a month, and 50 million are included.",
          broke: "The plan includes 50 million rows written a month. After that, a million more costs $1.",
          fix: "Write fewer rows for each email",
        },
        size: {
          name: "Storage",
          what: "10 GB in one database",
          use: (perDay) => (perDay * 400 * 300 + perDay * 180 * 400) / 10e9,
          sub: (perDay, u) => `${u * 10 < 0.1 ? "under 0.1" : SD.num(u * 10, 1)} of 10 GB`,
          no: "One email a day adds up to about 190 KB in the end. At 8,000 emails a day that's about 1.5 GB, and one database holds 10.",
          broke: "One D1 database holds 10 GB at most. To go on, you'd split the mail over two of them, or keep less.",
          fix: "Keep less, for less time",
        },
      },
    },
  },

  recall: [
    {
      q: "In an interview, you need a guess for one number. Being 10 times too low wouldn't change your design. What do you do with it?",
      choices: [
        { text: "Say it out loud, and move on", right: true },
        { text: "Work it out properly, so the rest is built on something solid", hint: "What would you build differently once you had the exact number?" },
        { text: "Leave it out, because it doesn't matter", hint: "How would the interviewer know you'd thought about it?" },
      ],
      why: "Spend your time on the numbers that could change what you build. Saying this one out loud lets someone correct you.",
    },
    {
      q: "Your estimate says 30 GB, and one database holds 10. Which number can you change to make it fit?",
      choices: [
        { text: "How long you keep things", right: true },
        { text: "How many users there will be", hint: "Is that one yours to change?" },
        { text: "How busy the busiest second gets", hint: "Does that change how much is stored?" },
        { text: "Your guess for the size of a row", hint: "A better guess tells you how big the problem is. Does it make the data any smaller?" },
      ],
      why: "Some numbers in an estimate are guesses about the world, and some are your choices. Days kept is a choice, and it moves storage as much as traffic does.",
    },
    {
      q: "A service gets 5 million requests a day. How fast is that, on average?",
      choices: [
        { text: "About 60 a second", right: true },
        { text: "About 600 a second", hint: "Call a day 100,000 seconds. How many times does that go into 5 million?" },
        { text: "About 6,000 a second", hint: "At 6,000 a second, 5 million would be over in 14 minutes." },
      ],
      why: "5 million over 100,000 seconds is 50. The exact answer is 58, and both lead to the same design.",
    },
    {
      q: "The busiest second needs 20 queries, and the database can do 1,000. A teammate wants a second database, in case it gets too busy. What do you say?",
      choices: [
        { text: "Not yet. We could be 50 times wrong and still fit", right: true },
        { text: "Yes. The busiest second is always worse than the estimate", hint: "How much worse would it have to be?" },
        { text: "Yes. It's harder to add one later, when there's a lot of data in it", hint: "That can be true. What would tell you that the day is coming?" },
      ],
      why: "The room you have to spare is the argument. Say what would change your mind, such as passing 500 queries a second, and put an alert on it.",
    },
    {
      q: "A service may send 900 emails a day and 2,500 in any 32 days. It sends the same number every day. Which cap decides how high that number can go?",
      choices: [
        { text: "The 2,500, because it works out to 78 a day", right: true },
        { text: "The 900, because it's the smaller number", hint: "They're counted over different times. Put both in emails a day." },
        { text: "The 900, because it's the one that starts again every day", hint: "Say it sends 900 every day. When does it get to 2,500?" },
      ],
      why: "You can only compare limits in the same unit. The daily cap only matters on a very busy day.",
    },
  ],

  exercise: {
    kind: "calc",
    q: "A monitoring app checks 500 websites once a minute. Each check is saved as 100 bytes, and kept for a year. How much storage does a full year take?",
    unit: "GB",
    answer: 26,
    low: 20,
    high: 40,
    hint: "Do one day first. How many minutes does it have, and how many checks is that for 500 websites?",
    steps: [
      "A day has 1,440 minutes. Call it 1,500.",
      "500 websites times 1,500 is 750,000 checks a day.",
      "At 100 bytes each, that's 75 MB a day.",
      "A year is about 400 days if you round hard, which gives 30 GB. The exact answer is 26. Either way it's more than one 10 GB database.",
    ],
    point: "That's about 8 checks a second, which is nothing, and it still needs three databases. You don't need many users to run out of room. A timer and a long memory will do it. So change the number you choose. Keep each check for 30 days, and after that one line a day for each website. The year then fits in about 2 GB, and what you lose is the minute-by-minute history.",
  },

  say: {
    question: "A company sends 2 million emails a day and wants you to build the service that sends them. Estimate the traffic and the storage, and tell me what that means for the design.",
    push: "Which of your guesses matters most? Say it turns out 10 times too low.",
    points: [
      "Said each guess out loud, such as 10 times the average for the busiest second.",
      "About 20 emails a second on average, and about 200 in the busiest second.",
      "Storage with a number, such as 2 GB a day or 700 GB a year.",
      "What that forces: storage shapes the design long before speed does.",
      "Which guess matters most, and what fails if it's 10 times too low.",
      "What you give up to make it fit, such as the details of old emails.",
      "How you'd notice the estimate was wrong once it's running.",
    ],
    model: [
      "I'll say my guesses as I go, so stop me if one is off. 2 million a day over about 100,000 seconds is 20 a second. Email comes in bursts, so I'll guess 10 times that in the busiest second, which is 200.",
      "For storage, say 1 KB for each email. That's 2 GB a day, and about 700 GB in a year. The database I know best holds 10 GB, and does about 1,000 short queries a second. At 15 queries an email, the busiest second needs 3 of those databases. A year of history needs 70. So storage decides this design.",
      "I'd keep the full record for a month, which is 60 GB. I'd split the customers over 10 databases, so each is a little over half full. After that month I'd keep only daily totals. What we lose is the detail. Support can't say what happened to one email from last spring.",
      "The guess that matters most is what we keep for each email. If we have to keep the text, 1 KB becomes 10, and a month is 600 GB. Then I'd put the text in cheap file storage, and only the record in the database. If the busiest second is 10 times worse, I'd put a queue in front and leave the rest alone.",
      "Once it's live, I'd compare the real size with this estimate every week, and get an alert at 70% full.",
    ],
  },
};
