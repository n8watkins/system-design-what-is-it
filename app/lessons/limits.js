SD.lessons.limits = {
  title: "Rate limits",
  ask: "How do you stop one caller using it all up?",
  from: "From mailroom.",
  minutes: 40,

  guess: {
    scene: "Your email provider lets you send 900 emails in any 24 hours. So your code counts them, stops at 900, and starts the count again at midnight. Nothing has gone out all day. Then an app asks to send 900 at 11:55 pm, and 900 more at 12:05 am.",
    q: "How many does your code let through?",
    hint: "What does your count say at 12:05 am?",
    choices: [
      { text: "All 1,800", right: true },
      { text: "900, and the rest are refused", hint: "Something has to refuse them. Work out what your count says at 12:05 am." },
      { text: "900, plus a few more each hour as the first ones get old", hint: "That needs a count that looks back 24 hours from now. What does this one do at midnight?" },
    ],
    why: "At midnight the count went back to 0, so the second 900 looked like a new day's mail. That's 1,800 in ten minutes, twice what the provider allows in a day. And your count never went above 900, so nothing looked wrong.",
  },

  sim: {
    intro: "You may send 900 emails in any 24 hours. People ask for sign-in links around the clock, 10 an hour. A digest is one email to each of 800 readers. The chart shows two whole days at once, and every change draws them again.",
    goals: [
      ["locked", "Get a sign-in link refused because of a digest."],
      ["through", "Send that digest at the same time, get every sign-in link through, and stay within 900."],
      ["burst", "With two digests, get 1,200 emails out inside 24 hours."],
      ["back", "Leave both digests where they are, and get back within 900."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "Two days of email against an allowance of 900 in 24 hours",
          readouts: [
            ["refused", "Sign-in links refused"],
            ["cut", "Digest emails refused"],
            ["most", "Most sent in any 24 hours"],
            ["spare", "Held back, never used"],
          ],
        },
        (rig) => {
          const { h, s, num } = SD;
          const CAP = 900;
          const READERS = 800;
          const DAY = 1440; // everything is in minutes from Monday 0:00
          const END = 2 * DAY;
          const DRIP = CAP / DAY;
          let digests = []; // { at, got }: when it goes out, and the words that say how much of it did
          let brokeAt = []; // when the digests went out, the last time someone was locked out
          let burstAt = null;

          /* ----- the model: every minute of Monday and Tuesday ----- */
          function work() {
            const out = new Float64Array(END); //      sent in this minute
            const counted = new Float64Array(END); //  what the code has counted
            const real = new Float64Array(END); //     what went out in the last 24 hours
            const sent = digests.map((d) => ({ at: d.at, out: 0 }));
            const links = [];
            let count = 0;
            let day = 0;
            const send = (t, n) => {
              count += n;
              day += n;
              out[t] += n;
            };
            for (let t = 0; t < END; t++) {
              const old = t < DAY ? 0 : out[t - DAY];
              day -= old;
              if (forgets.value === "midnight" && t === DAY) count = 0;
              if (forgets.value === "each") count -= old;
              if (forgets.value === "drip") count = Math.max(0, count - DRIP);
              for (const d of sent) {
                if (d.at !== t) continue;
                d.out = Math.max(0, Math.min(READERS, Math.floor(CAP - hold.value - count)));
                send(t, d.out);
              }
              if (t % 6 === 3) {
                const ok = count + 1 <= CAP;
                if (ok) send(t, 1);
                links.push({ t, ok });
              }
              counted[t] = count;
              real[t] = day;
            }
            /* Room held back that nobody used: how many more digest emails would have fit
               before the count forgot them, without refusing one more sign-in link. */
            const more = new Float64Array(END);
            let spare = 0;
            for (const d of [...sent].sort((a, b) => a.at - b.at)) {
              let till = forgets.value === "midnight" && d.at < DAY ? DAY : Math.min(END, d.at + DAY);
              if (forgets.value === "drip") for (let t = d.at + 1; t < till; t++) if (counted[t] === 0) till = t;
              let fits = READERS - d.out;
              for (let t = d.at; t < till; t++) fits = Math.min(fits, Math.floor(CAP - counted[t] - more[t]));
              fits = Math.max(0, fits);
              for (let t = d.at; t < till; t++) more[t] += fits;
              spare += fits;
            }
            const lost = links.filter((l) => !l.ok);
            return { counted, real, sent, links, spare, refused: lost.length, first: lost[0]?.t, cut: sent.reduce((n, d) => n + READERS - d.out, 0), most: Math.round(Math.max(...real)) };
          }

          /* ----- the picture ----- */
          const TOP = 1800;
          const INK = "#f1f8f4";
          const SOFT = "#9fbcad";
          const BLUE = "#4796dd";
          const LAMP = "#ffe48a";
          const RED = "#ff6f5b";
          const AMBER = "#f3a51d";
          const words = (attrs, ...kids) => s("text", { fill: SOFT, ...attrs, style: { font: "500 14.5px/1 var(--body)", ...attrs?.style } }, ...kids);
          const svg = s("svg", { role: "img", style: { display: "block", width: "100%", overflow: "visible" } });
          const key = (mark, text) => h("span", { style: { display: "inline-flex", alignItems: "center", gap: "8px" } }, mark, text);
          const plate = h(
            "div",
            { style: { background: "var(--plate)", color: INK, borderRadius: "6px", padding: "11px 0 9px" } },
            h(
              "div",
              { style: { display: "flex", flexWrap: "wrap", gap: "2px 22px", padding: "0 14px 8px", font: "500 15px/1.4 var(--body)" } },
              key(h("span", { style: { width: "18px", height: "12px", background: "rgb(71 150 221 / 45%)", borderTop: `3px solid ${BLUE}` } }), "What your code has counted"),
              key(h("span", { style: { width: "18px", height: "3px", background: INK } }), "What went out in the last 24 hours"),
            ),
            svg,
          );
          const lanes = h("div", { style: { display: "grid", gap: "10px", marginTop: "10px" } });
          rig.el.prepend(plate, lanes);

          const clock = (t) => {
            const m = t % DAY;
            if (m === 0) return "midnight";
            if (m === DAY / 2) return "noon";
            const hour = Math.floor(m / 60);
            return `${hour % 12 || 12}${m % 60 ? ":" + String(m % 60).padStart(2, "0") : ""} ${hour < 12 ? "am" : "pm"}`;
          };
          const when = (t) => (t % DAY ? `${t < DAY ? "Monday" : "Tuesday"} ${clock(t)}` : "midnight");

          function draw(r) {
            const width = plate.clientWidth || 720;
            const small = width < 560;
            const top = 38;
            const tall = small ? 190 : 236;
            const foot = top + tall;
            const x = (t) => 8 + (t / END) * (width - 16);
            const y = (v) => foot - (Math.min(TOP, v) / TOP) * tall;
            const line = (list) => {
              let d = "";
              for (let t = 0; t <= END; t += 6) d += `${d ? "L" : "M"}${x(t).toFixed(1)} ${y(list[Math.min(END - 1, t)]).toFixed(1)}`;
              return d;
            };
            const under = (d, floor) => `${d}L${x(END)} ${floor}L${x(0)} ${floor}Z`;
            const counted = line(r.counted);
            const real = line(r.real);
            const height = foot + 88;
            svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
            svg.setAttribute("height", height);
            const kids = [
              s(
                "defs",
                null,
                s("pattern", { id: "limits-kept", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s("rect", { width: 2, height: 8, fill: LAMP, opacity: 0.55 })),
                s("clipPath", { id: "limits-over" }, s("rect", { x: 0, y: 0, width, height: y(CAP) - 2 })),
              ),
            ];
            const put = (...k) => kids.push(...k);

            // the days
            for (let t = 0; t <= END; t += 360) put(s("line", { x1: x(t), x2: x(t), y1: t === DAY ? top - 8 : top, y2: foot, stroke: SOFT, "stroke-width": t === DAY ? 1.5 : 1, opacity: t === DAY ? 0.8 : 0.22 }));
            for (let t = 360; t < END; t += 360) if (!small || t % 720 === 0) put(words({ x: x(t), y: foot + 61, "text-anchor": "middle" }, clock(t)));
            for (const [name, t] of [["Monday", 720], ["Tuesday", DAY + 720]]) put(words({ x: x(t), y: foot + 81, "text-anchor": "middle", fill: INK, style: { font: "600 15.5px/1 var(--display)" } }, name));

            // what's held back, what's counted, and what really went out
            if (hold.value) put(s("rect", { x: x(0), y: y(CAP), width: x(END) - x(0), height: y(CAP - hold.value) - y(CAP), fill: "url(#limits-kept)" }));
            put(s("path", { d: under(counted, foot), fill: BLUE, opacity: 0.38 }), s("path", { d: counted, fill: "none", stroke: BLUE, "stroke-width": 3, "stroke-linejoin": "round" }));
            put(s("path", { d: real, fill: "none", stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
            if (r.most > CAP) put(s("g", { "clip-path": "url(#limits-over)" }, s("path", { d: under(real, y(CAP)), fill: RED, opacity: 0.3 }), s("path", { d: real, fill: "none", stroke: RED, "stroke-width": 4, "stroke-linejoin": "round" })));
            put(s("line", { x1: x(0), x2: x(END), y1: y(CAP), y2: y(CAP), stroke: INK, "stroke-width": 1.5, "stroke-dasharray": "7 5" }));

            // the digests: what went out, and what was turned away
            r.sent.forEach((d, i) => {
              const at = x(d.at);
              const after = r.counted[d.at];
              put(s("line", { x1: at, x2: at, y1: 24, y2: foot, stroke: INK, "stroke-width": 1.5, opacity: 0.55 }));
              if (d.out < READERS) put(s("rect", { x: at - 4, y: y(after + READERS - d.out), width: 8, height: y(after) - y(after + READERS - d.out), rx: 2, fill: "var(--plate)", stroke: AMBER, "stroke-width": 2 }));
              if (d.out) put(s("rect", { x: at - 4, y: y(after), width: 8, height: y(after - d.out) - y(after), rx: 2, fill: INK }));
              put(s("circle", { cx: at, cy: 14, r: 11, fill: INK }), s("text", { x: at, y: 14.5, "text-anchor": "middle", "dominant-baseline": "central", fill: "#0f211a", style: { font: "700 14.5px/1 var(--display)" } }, String(i + 1)));
            });

            // the names go on last, clear of the digests
            const halo = { "paint-order": "stroke", stroke: "var(--plate)", "stroke-width": 4, "stroke-linejoin": "round" };
            put(words({ x: x(0) + 6, y: y(CAP) - 9, fill: INK, ...halo }, "900, all you may send"));
            if (hold.value) {
              const long = small ? 106 : 134;
              const clear = (from) => r.sent.every((d) => x(d.at) < from - 10 || x(d.at) > from + long + 10);
              let from = x(0) + 6;
              while (!clear(from) && from + long < x(END) - 6) from += 4;
              put(words({ x: clear(from) ? from : x(0) + 6, y: y(CAP - hold.value) + 18, fill: INK, ...halo }, small ? `${CAP - hold.value} for digests` : `digests stop at ${CAP - hold.value}`));
            }
            if (r.most > CAP) {
              const at = x(r.real.findIndex((v) => Math.round(v) === r.most));
              const left = at + 160 > width;
              put(words({ x: at + (left ? -10 : 10), y: y(r.most) - 10, "text-anchor": left ? "end" : "start", fill: INK, ...halo, style: { font: "700 16px/1 var(--display)" } }, `${num(r.most)} in 24 hours`));
            }

            // the sign-in links: lit when they went out, red when they were refused
            const strip = foot + 24;
            put(words({ x: x(0) + 6, y: foot + 18 }, "Sign-in links"));
            put(words({ x: x(END) - 6, y: foot + 18, "text-anchor": "end", fill: INK }, r.refused ? `${num(r.refused)} refused` : "all sent"));
            for (let i = 0, from = 0; i < r.links.length; i++) {
              const last = i === r.links.length - 1;
              if (!last && r.links[i + 1].ok === r.links[from].ok) continue;
              const a = x(r.links[from].t - 3);
              const b = x(r.links[i].t + 3);
              const ok = r.links[from].ok;
              put(s("rect", { x: a, y: strip + (ok ? 5 : 0), width: Math.max(1.5, b - a), height: ok ? 8 : 18, fill: ok ? LAMP : RED }));
              if (!ok && b - a > 86) put(s("text", { x: (a + b) / 2, y: strip + 9.5, "text-anchor": "middle", "dominant-baseline": "central", fill: "#1d0a07", style: { font: "700 14.5px/1 var(--display)" } }, "locked out"));
              from = i + 1;
            }
            put(look);
            svg.replaceChildren(...kids);
            scale = { x, y, width, foot, top };
          }

          /* Point at the chart to read one moment. Everything it says is also in the numbers below. */
          let scale;
          let result;
          const hair = s("line", { stroke: INK, "stroke-width": 1 });
          const note = s("g");
          const look = s("g", { style: { display: "none", "pointer-events": "none" } }, hair, note);
          svg.addEventListener("pointermove", (e) => {
            const box = svg.getBoundingClientRect();
            const t = Math.round((((e.clientX - box.left) / box.width) * scale.width - 8) / (scale.width - 16) * END / 30) * 30;
            if (t < 0 || t >= END) return (look.style.display = "none");
            const px = scale.x(t);
            const left = px > scale.width / 2;
            for (const [k, v] of Object.entries({ x1: px, x2: px, y1: scale.top, y2: scale.foot })) hair.setAttribute(k, v);
            const rows = [t ? when(t) : "Monday begins", `${num(result.counted[t])} counted`, `${num(result.real[t])} in the last 24 hours`];
            note.replaceChildren(
              s("rect", { x: left ? px - 194 : px + 8, y: scale.top + 4, width: 186, height: 66, rx: 4, fill: "#0b1712", stroke: SOFT, "stroke-width": 1 }),
              ...rows.map((text, i) => words({ x: (left ? px - 194 : px + 8) + 11, y: scale.top + 23 + i * 19, fill: INK, style: { "font-weight": i ? 500 : 700 } }, text)),
            );
            look.style.display = "";
          });
          svg.addEventListener("pointerleave", () => (look.style.display = "none"));

          /* ----- what it says ----- */
          function tell(r) {
            if (!r.sent.length) return "240 sign-in links go out each day, and there's room for 900. Nobody is refused. Now send a digest.";
            const midnight = forgets.value === "midnight";
            const out = [];
            if (r.refused) {
              // to blame: the digests that were still in the count when a sign-in link was refused
              const inCount = (d, t) => d.at <= t && (midnight ? Math.floor(d.at / DAY) === Math.floor(t / DAY) : t - d.at < DAY);
              const blame = r.sent.map((d, i) => ({ ...d, name: `Digest ${i + 1}` })).filter((d) => d.out && r.links.some((l) => !l.ok && inCount(d, l.t)));
              const locked = `**${num(r.refused)} ${r.refused === 1 ? "person" : "people"} couldn't sign in**`;
              const [one] = blame;
              if (blame.length > 1) out.push(`Both digests left too little room behind them, so ${locked}.`);
              else if (one.out === READERS && r.first - one.at > 30) out.push(`${one.name} went out in full, and all looked well. By ${clock(Math.floor(r.first / 30) * 30)} the count was at 900, and **the next ${num(r.refused)} people couldn't sign in**.`);
              else out.push(`${one.name} left too little room behind it, so ${locked}.`);
            }
            if (r.most > CAP) {
              out.push(
                midnight
                  ? `Your count never passed 900, but **${num(r.most)} went out inside 24 hours**. At midnight the count forgot every email from Monday.`
                  : `**${num(r.most)} went out inside 24 hours.** The count drops by 37.5 an hour, so there's room for more long before the first ones are a day old.`,
              );
              return out.join(" ");
            }
            const none = r.sent.findIndex((d) => !d.out);
            const price = none >= 0 ? `digest ${none + 1} reached nobody, because ${midnight ? "that day's room for digests was gone" : "the emails before it still count"}` : `${num(r.cut)} digest ${r.cut === 1 ? "email" : "emails"} didn't go out`;
            if (r.refused) {
              if (r.sent.map((d) => d.at).join() === burstAt) out.push(`But you're back within 900 in 24 hours. The price: ${price}.`);
              else if (none >= 0) out.push(`${price.replace("d", "D")}.`);
              return out.join(" ");
            }
            out.push(r.cut ? `**Every sign-in link got through**, and never more than 900 went out in 24 hours. The price: ${price}.` : "**Everyone got their email.** This time there was room for all of it.");
            if (r.spare >= 10 && none < 0) out.push(`You held back more than anyone used: ${num(r.spare)} of those would have fit.`);
            else if (r.cut && r.sent.length === 1 && midnight) {
              const hours = (DAY - (r.sent[0].at % DAY)) / 60;
              out.push(`Holding back ${hold.value} was just enough: 10 an hour, for the ${hours === 0.5 ? "half hour" : hours === 1 ? "hour" : `${num(hours, 1)} hours`} until midnight.`);
            }
            return out.join(" ");
          }

          function change() {
            const r = (result = work());
            draw(r);
            const text = tell(r);
            rig.say(text);
            svg.setAttribute("aria-label", `Two days of email. ${text.replace(/\*\*/g, "")}`);
            rig.out.set("refused", r.refused, r.refused ? "bad" : "");
            rig.out.set("cut", r.cut, r.cut ? "warn" : "");
            rig.out.set("most", r.most, r.most > CAP ? "bad" : "");
            rig.out.set("spare", r.spare, r.spare ? "warn" : "");
            digests.forEach((d, i) => (d.got.textContent = `${num(r.sent[i].out)} of ${READERS} went out`));

            const times = digests.map((d) => d.at);
            if (r.refused && times.length) {
              brokeAt = times;
              reach("locked");
            } else if (r.most <= CAP && r.sent.some((d) => d.out && brokeAt.includes(d.at))) reach("through");
            if (times.length === 2 && r.most >= 1200) {
              burstAt = times.join();
              reach("burst");
            } else if (r.most <= CAP && times.length === 2 && times.join() === burstAt) reach("back");
          }

          /* ----- the controls ----- */
          const more = rig.button("Send digest 1", () => addDigest(), true);
          const hold = rig.add(SD.slider({ label: "Hold back for sign-in links:", min: 0, max: 300, step: 10, value: 0, onchange: () => change() }));
          const forgets = rig.add(
            SD.segment({
              label: "What the count forgets",
              value: "midnight",
              options: [["midnight", "Everything, at midnight"], ["each", "Each email, after 24 hours"], ["drip", "A little, every minute"]],
              onchange: () => change(),
            }),
          );
          const inside = (v) => Math.max(1, Math.min(95, v));
          function addDigest() {
            const n = digests.length + 1;
            const d = { at: n === 1 ? 540 : 900, got: h("span", { style: { fontWeight: 500 } }) };
            const slider = SD.slider({
              label: `Digest ${n} goes out:`,
              min: 0,
              max: 96, // the same two days as the chart, so the handle sits under its marker
              value: d.at / 30,
              show: (v) => when(inside(v) * 30),
              onchange: (v) => {
                if (v !== inside(v)) slider.set(inside(v));
                d.at = inside(v) * 30;
                change();
              },
            });
            slider.el.style.width = "100%";
            slider.el.firstChild.append(". ", d.got);
            lanes.append(slider.el);
            digests.push(d);
            more.textContent = "Send digest 2";
            more.hidden = digests.length === 2;
            change();
          }

          new ResizeObserver(() => result && draw(result)).observe(plate);
          function reset() {
            digests = [];
            lanes.replaceChildren();
            hold.set(0);
            forgets.set("midnight", true);
            more.textContent = "Send digest 1";
            more.hidden = false;
            change();
          }
          reset();
          return { reset };
        },
      ),
  },

  why: {
    lead: "A limit protects something everyone shares. You decide how the count forgets, and who gets refused first when room runs low.",
    body: [
      "In the simulation, Monday has 1,040 emails to send and room for 900, so staying within it means refusing 140. The cap decides how many. **Holding some back** decides which: people trying to sign in, or readers of a digest.",
      "Every way of counting forgets something. A **fixed window** starts again at a set time, so it forgets everything at once, and two days' worth can go out side by side. A **rolling window** forgets each email when it's 24 hours old. It never lets more than the cap through, but it has to remember when each one went out, or keep a small count for every hour.",
      "Stripe and AWS use the third way, a **token bucket**. Each call takes a token, tokens drip back at a steady rate, and an empty bucket means no. The most that gets through is a full bucket plus the drip, which is how it goes over 900 here. So the bucket is kept small. One of Amazon's holds 100 and refills at 20 a second.",
      "A refused caller has to hear that it went over, and when to come back. On the web that's status **429** with a `Retry-After` header. Leave out the time, and many callers try again right away, which is more load.",
    ],
    draw: {
      caption: "Two callers, one gate and one shared count. Write each caller's own limit in its box.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          links: { name: "Sign-in links", sub: "up to 900", at: [0, 0], small: [0, 0], outside: true },
          digest: { name: "Digest", sub: "up to 750", at: [0, 1], small: [1, 0], outside: true },
          gate: { name: "Limiter", at: [1, 0], small: [0, 1] },
          count: { name: "Count", sub: "last 24 hours", at: [1, 1], small: [1, 1] },
          out: { name: "Email provider", sub: "allows 900", at: [2, 0], small: [0, 2], outside: true },
        },
        links: [
          { from: "links", to: "gate", label: "someone waits", smallLabel: "", shift: -12, smallShift: -14, labelSide: -1 },
          { from: "digest", to: "gate", label: "nobody waits", smallLabel: "", way: "jog", shift: [0, 16], smallWay: "step", smallShift: [0, 40] },
          { from: "gate", to: "count", kind: "thin", label: "add 1 if under", smallLabel: "add 1" },
          { from: "gate", to: "out", label: "send" },
        ],
      },
    },
    words: [
      ["Fixed window", "A count that starts again at a set time. One number to keep, and it can let two allowances through back to back."],
      ["Rolling window", "A count of the last 24 hours, or the last minute. It holds exactly, and it has more to remember."],
      ["Token bucket", "Tokens drip in at a steady rate, and each call takes one. You choose the rate and the size, which is the biggest burst."],
      ["Load shedding", "Refusing some work on purpose when you're near the limit, starting with the work nobody is waiting for."],
    ],
    gave: "Some email is refused while there's still room. Hold back too much and it sits unused. Hold back too little and people get locked out. Either way you're guessing. Every send also waits for a count, which can be slow or broken itself. And a limit is the wrong tool for work that has to be done, however late. Put that in a queue.",
    line: "I'd give each customer a token bucket, so a quiet one can burst and none of them can take it all. When the whole service runs low, I'd refuse batch work first and keep room for calls someone is waiting on. A refused call gets a 429 that says when to try again.",
    sources: [
      ["Stripe's rate limiters", "https://stripe.com/blog/rate-limiters"],
      ["AWS on EC2 throttling", "https://docs.aws.amazon.com/AWSEC2/latest/APIReference/throttling.html"],
      ["MDN on 429", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429"],
      ["Google's SRE book", "https://sre.google/sre-book/handling-overload/"],
      ["Cloudflare's email prices", "https://developers.cloudflare.com/email-service/platform/pricing/"],
    ],
  },

  code: {
    intro: "11 apps are set up on mailroom, and they share one allowance. Before each send it adds 1 to five counters, and it sends only if all five have room.",
    items: [
      {
        ref: "mailroom:src/caps.ts:23-45",
        q: "The comment says that the emails in your plan start again with your bill. Say that's on the 14th. The shared cap has to hold anyway. Which line makes the count look back from today, whatever the date is?",
        right: [38, 41],
        hint: "It adds up a run of daily counters. Find where the first day of that run is worked out.",
        why: [
          "Line 38 goes back 31 days from today, so the run of days moves on by one each day. mailroom keeps a small count for each day and adds up 32 of them. That's a rolling window without remembering every email.",
          "The comment above it tells the midnight story again, with months. A bill that starts on the 14th would see the end of one calendar month's allowance and the start of the next.",
        ],
        verdict: "well",
        gave: "32 days is longer than any month, so the cap is slightly stricter than it needs to be. And it's slow to forget: a big day counts against you for the next 31.",
      },
      {
        ref: "mailroom:src/send.ts:119-141",
        q: "Say an app may send 100 emails a day, and its morning digest uses all 100. The shared cap still has plenty of room, with 150 held back for sign-in links. Which line refuses that app's sign-in links for the rest of the day?",
        right: [126],
        hint: "There are five limits here. Two of them ask what kind of email it is. Find the one that this app has just used up.",
        why: [
          "Line 126 gives the app one number for the day, whatever kind of email it is. So its digest and its sign-in links use up the same 100.",
          "The room held back on line 130 belongs to the shared cap. It protects the other apps from this digest. It can't protect the app from itself.",
        ],
        verdict: "partly",
        gave: "One number for each app is easy to set and easy to explain. The price is that every app has to keep its own digest small. With 100 a day, a digest to 90 readers leaves 10 sign-in links.",
      },
      {
        ref: "mailroom:src/send.ts:117-141",
        q: "An app may send 150 emails a day and 450 a month. It sends 450 in the last three days of November, and 450 more in the first three days of December. Which line lets it have both?",
        right: [127, 118],
        hint: "It's the first guess again, with a longer window. Look for the counter that starts again on the 1st.",
        why: [
          "Line 127 names the counter after the calendar month, so on the 1st there's a new one at 0. The shared cap looks back 32 days, on line 139, so all 900 count against it at once.",
          "The 11 shares add up to 2,500, which is the whole shared cap. An app that uses two shares in one window has taken the second one from the others.",
        ],
        verdict: "partly",
        gave: "A calendar month is one counter to read, and everyone knows when it starts again. Looking back 32 days is fairer to the other apps, and it's 32 counters to add up.",
      },
    ],
    missing: "None of these projects has a token bucket. mailroom counts days and months, comms-hub counts texts over the last 24 hours, and open-ping counts API calls by the minute. For email and texts that's right, because the day's total is what's scarce. For an API you'll be asked about the bucket, so have it ready.",
  },

  load: {
    q: "Say mailroom sends 40 emails a day for its 11 apps, and the busiest app sends a quarter of them. Now every app sends 100 times as much. Which part gives out first?",
    hint: "Work out how full each one is today. Count 30 days to a month, and say that the busiest day has three times the average.",
    right: "slice",
    why: [
      "The busiest app's own cap goes first, at 1.5 times. That's the design working: one app stops, and the others carry on. The shared cap follows at 1.7 times, and then ordinary email stops for everyone.",
      "Three of these five are numbers you typed. One is the provider's, and only they can raise it. The only machine is the database, and it's fine until about 14,000 times. **That's what a cap is for**: it turns a runaway loop into a refused email, long before anything breaks.",
    ],
    next: [
      "Do the sum first: 120,000 emails a month cost about $41. The provider's daily limit has to go up before yours can. Then set your caps a little above what you expect, so they still catch a loop.",
      "Count each app's share over the same 32 days as the shared cap, so no app can use two shares in one window.",
      "Hold back some room inside each app too, so its own digest can't stop its sign-in links.",
      "Tell a refused app when to try again. Today it hears that it may, and not when.",
    ],
    model: {
      name: "mailroom",
      calm: "Nothing is over its limit. The busiest app's own cap is the closest.",
      base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 40, min: 5, max: 55, step: 5 },
      notes: "Assumes the busiest app sends a quarter of the mail. The busiest day has three times the average, and the busiest second ten times. Each email takes 15 queries at 1 ms each. The provider's 1,000 a day comes from the notes in your settings. Each app has a daily cap too, left out here.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 4 },
        breakAt: 760,
        nodes: {
          apps: { name: "Your 11 apps", at: [0, 0], small: [0, 0], outside: true },
          slice: { name: "Busiest app's cap", at: [1, 0], small: [0, 1], fill: 0 },
          day: { name: "Daily cap", at: [2, 0], small: [0, 2], fill: 0 },
          month: { name: "32-day cap", at: [3, 0], small: [0, 3], fill: 0 },
          counters: { name: "Database", at: [2, 1], small: [1, 2], fill: 0 },
          email: { name: "Email provider", at: [3, 1], small: [1, 3], outside: true, fill: 0 },
        },
        links: [
          { id: "ask", from: "apps", to: "slice" },
          { id: "on", from: "slice", to: "day" },
          { id: "count", from: "day", to: "counters", kind: "thin" },
          { id: "last", from: "day", to: "month" },
          { id: "out", from: "month", to: "email" },
        ],
      },
      flow: [{ link: "ask" }, { link: "on", next: [2, 3] }, { link: "count", next: [] }, { link: "last" }, { link: "out" }],
      parts: {
        slice: {
          name: "The busiest app's cap",
          what: "450 a month",
          use: (perDay) => (perDay * 0.25 * 30) / 450,
          sub: (perDay, u) => `${SD.num(Math.min(450, u * 450))} of 450`,
          broke: "That app has used up its month, so its email stops until the 1st. The other apps have caps of their own.",
          fix: "Give that app a bigger share",
        },
        month: {
          name: "The shared 32-day cap",
          what: "2,200 for all apps",
          use: (perDay) => (perDay * 32) / 2200,
          sub: (perDay, u) => `${SD.num(Math.min(2200, u * 2200))} of 2,200`,
          no: "Close. 40 a day is 1,280 in 32 days, so this one gives out at 1.7 times. One app has a smaller cap of its own.",
          broke: "Ordinary email stops for every app until the oldest days drop out of the 32. The 300 held back still carry sign-in links.",
          fix: "Raise the shared cap",
        },
        day: {
          name: "The shared daily cap",
          what: "750 for all apps",
          use: (perDay) => (perDay * 3) / 750,
          sub: (perDay, u) => `${SD.num(Math.min(750, u * 750))} of 750`,
          no: "The busiest day might have 120 emails today, so it could take 6 times that. Look for one that's already more than half full.",
          broke: "Ordinary email stops at 750, and the last 150 are for sign-in links. It starts again at midnight.",
          fix: "Raise the daily cap",
        },
        email: {
          name: "The provider's daily limit",
          what: "1,000 a day",
          use: (perDay) => (perDay * 3) / 1000,
          sub: (perDay, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000`,
          no: "You can't raise this one yourself, so it's a good one to worry about. But with 120 emails on the busiest day, there's room for 8 times that.",
          broke: "Your code is fine, and the database is nearly asleep. This limit belongs to the provider, and only they can raise it.",
          fix: "Ask for a higher limit",
        },
        counters: {
          name: "The database",
          what: "one query at a time",
          use: (perDay) => (perDay * 15 * 10) / 86400 / 1000,
          sub: (perDay, u) => `${u < 0.01 ? "under 1" : SD.num(u * 100)}% used`,
          no: "15 queries for each email sounds like a lot. At 100 times it's still under 1% of what one database can do.",
          broke: "One database runs one query at a time. At 1 ms each, that's 1,000 a second.",
          fix: "Count in fewer trips",
        },
      },
    },
  },

  recall: [
    {
      q: "Password resets and a marketing email share one daily limit. How do you keep the marketing email from blocking the resets?",
      choices: [
        { text: "Stop marketing early, and keep the rest for resets", right: true },
        { text: "Put the resets at the front of the queue, ahead of marketing", hint: "The marketing email went out at 9 am. What's left when someone asks for a reset at 4 pm?" },
        { text: "Raise the daily limit until both fit", hint: "What does the next marketing email do with the extra room?" },
        { text: "Send an alert when the limit is 80% used", hint: "Somebody reads it. What can the person who's locked out do in the meantime?" },
      ],
      why: "Room has to be kept before you know who'll need it. The price is room that sometimes goes unused.",
    },
    {
      q: "An API allows 1,000 calls an hour, and the count starts again on the hour. What's the most one client can get through in 10 minutes?",
      choices: [
        { text: "2,000", right: true },
        { text: "1,000", hint: "Put the 10 minutes on both sides of the hour. What does the count say one minute past?" },
        { text: "About 170, a sixth of the hour's calls", hint: "That's if the calls are spread out evenly. What makes a client do that?" },
      ],
      why: "1,000 just before the hour and 1,000 just after. A fixed window can let through twice its limit in no time. If that hurts, use a rolling window or a token bucket.",
    },
    {
      q: "A token bucket holds 100 and refills at 20 a second. A client that has been quiet calls as fast as it can for 10 seconds. How many calls get through?",
      choices: [
        { text: "About 300", right: true },
        { text: "100", hint: "That's what was in the bucket at the start. What happens to it during the 10 seconds?" },
        { text: "200", hint: "That's what drips in. Was the bucket empty when the client began?" },
        { text: "As many as it sends, since it's been quiet until now", hint: "Being quiet fills the bucket. How much can it hold?" },
      ],
      why: "100 at once, then 20 a second for 10 seconds. The size decides the burst, and the rate decides everything after it.",
    },
    {
      q: "Five servers sit behind one address. Each allows 100 calls a minute from a customer, and counts on its own. What does the customer really get?",
      choices: [
        { text: "Up to 500 a minute", right: true },
        { text: "100 a minute, because that's the limit", hint: "Each server sees only the calls that reach it. How many of the others does it know about?" },
        { text: "20 a minute from each server", hint: "That's what you'd get if somebody had divided the limit by five. Did anyone?" },
      ],
      why: "Keep one shared count, and every call pays for a trip to it. Or give each server a fifth, and accept that it's rough when calls aren't spread evenly.",
    },
    {
      q: "A client goes over its limit, and you refuse the call. What should your answer tell it?",
      choices: [
        { text: "That it's over its limit, and when to try again", right: true },
        { text: "That the server is down", hint: "What would a careful client do next, and who would it wake up?" },
        { text: "Nothing. Close the connection to save the work of answering", hint: "What does a client do when it hears nothing at all?" },
        { text: "That it worked, with an empty result, so its code doesn't break", hint: "Who finds out that the data is missing, and when?" },
      ],
      why: "On the web that's a 429 with `Retry-After`. A client that isn't told when will guess, and the easy guess is \"now\".",
    },
  ],

  exercise: {
    kind: "decide",
    q: "One customer's job calls your API 10,000 times at 2 am, as fast as it can. Your limit is 10 calls a second for each customer. What do you do with the calls over the limit?",
    facts: [
      "At 10 a second, 10,000 calls take about 17 minutes.",
      "Each call reads one record, and the job can't finish without all 10,000.",
      "Nobody looks at the job's result before 8 am.",
      "Your API has room for 500 calls a second, and at 2 am most of it is free.",
    ],
    options: [
      { text: "Let them through, because there's room at 2 am", reply: "It works tonight. Then 30 customers put their job on the same hour, and it's 300,000 calls at once. You've also taught them all that the limit isn't real, so taking the room back later will break their code." },
      { text: "Hold each call open until its turn comes", reply: "The customer changes nothing, which is why it's tempting. But thousands of calls now sit open on your servers, and most give up before their turn and ask again. Its rush has become your problem." },
      { text: "Refuse them, and say when to try again", reply: "The waiting happens on the customer's side, where it costs you almost nothing, and 17 minutes is fine for a job nobody reads until 8." },
      { text: "Put them in a queue, and answer later", reply: "Right for work that needs no answer, like sending an email. These calls are waiting for a record. You'd have to give every customer a second way to collect answers, and look after a backlog that isn't yours." },
    ],
    best: 2,
    points: [
      "Did the sum: 17 minutes is fine, because nobody is waiting.",
      "Said what the customer's code sees: a 429, and a time to come back.",
      "Said who does the waiting: the customer, your open connections, or your queue.",
      "Named a case where the queue is the right answer.",
      "Said how you'd find out that the limit is too low, such as good customers being refused every night.",
    ],
    model: [
      "I'd refuse the extra calls with a 429 and a `Retry-After` of a second or so. The job slows to 10 a second and finishes in about 17 minutes, hours before anyone looks. The waiting is on the customer's side, so it costs me almost nothing.",
      "The price is that the customer has to write the part that waits. If it just sends all 10,000 again every second, the refusals become the load. So I'd make it easy: a clear message, and a page that shows how to send 10 a second.",
      "I'd also look at why it makes 10,000 calls. If it could ask for 100 records at a time, it would be 100 calls, done in ten seconds. And I'd count refused calls for each customer, because one that's refused every night needs a phone call or a higher limit.",
    ],
  },

  say: {
    question: "How would you rate limit an API used by 1,000 customers?",
    push: "You have 10 servers, and each one counts on its own. What does a customer really get, and what would you do about it?",
    points: [
      "Each customer has its own limit, with a number and where it came from, such as 20 a second with bursts of 100.",
      "Which way of counting, and why: a token bucket or a rolling window, because a fixed window lets twice the limit through where two windows meet.",
      "A refused call gets a 429 that says when to try again.",
      "When the whole service runs low, work that nobody is waiting for is refused first.",
      "10 servers that count alone let through 10 times the limit. One shared count costs a trip for every call, and a tenth for each server is rough.",
      "What happens when the shared count is down: let calls in or refuse them, and why.",
      "How you'd notice that a limit is wrong, such as good customers being refused every day.",
    ],
    model: [
      "I'd start from what I'm protecting. Say the service can take 2,000 calls a second. Each of the 1,000 customers gets a token bucket: 20 a second, with bursts of 100. That adds up to 20,000, ten times what I have. It's fine while they aren't all busy at once. For the day they are, there's a limit on the total too.",
      "Over its own limit, a customer gets a 429 with the number of seconds to wait. If the total runs low, I refuse batch jobs first and keep room for calls a person is waiting on.",
      "10 servers counting alone would let 200 a second through for one customer. I'd keep one shared count, in memory, on a machine close to the servers. That's an extra millisecond or so for each call. If the shared count goes down, I'd let calls in and have each server fall back to a tenth of the limit. A rough limit for ten minutes is better than refusing everyone.",
      "I'd watch the share of calls refused for each customer. If good customers are refused every day, my numbers are wrong.",
    ],
  },
};
