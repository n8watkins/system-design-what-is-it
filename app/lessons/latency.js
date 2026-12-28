{
  const MINUTE = 60; //  seconds of traffic in one reading
  const SETTLE = 5; //   the first few don't count, because the line starts out empty
  const STEPS = 100; //  how many times a minute the line is looked at
  const WATCH = 4; //    seconds a minute of traffic takes to watch
  const PROMISE = 200; // ms, for the goal about 99 in 100

  /* Requests arriving at a server, waiting their turn and being worked on. Arrivals are
     random, and so is the work in each, 10 ms on average. Every reading sends the same
     requests, only closer together or further apart. The seed was picked because its
     readings land close to what the formula says. */
  function traffic(rate, change) {
    const gap = SD.random(38135);
    const size = SD.random(138135);
    const some = (random) => -Math.log(1 - random());
    const work = change === "less" ? 0.008 : 0.01;
    const free = change === "two" ? [0, 0] : [0]; // when each server is next free
    const next = () => (change === "even" ? 1 : some(gap)) / rate;
    let arrives = next();
    let inside = [];
    const took = []; // ms, for every request that has finished
    return {
      full: (rate * work) / free.length,
      most: free.length / work,
      took,
      /** Moves on to this moment. Gives back how many are waiting. */
      to(now) {
        for (; arrives <= now; arrives += next()) {
          const server = free.indexOf(Math.min(...free));
          const start = Math.max(arrives, free[server]);
          free[server] = start + some(size) * work;
          inside.push({ arrives, start, end: free[server] });
        }
        for (const r of inside) if (r.end <= now && r.end > SETTLE) took.push((r.end - r.arrives) * 1000);
        inside = inside.filter((r) => r.end > now);
        return inside.filter((r) => r.start > now).length;
      },
      reading() {
        const all = [...took].sort((a, b) => a - b);
        const at = (share) => all[Math.max(0, Math.ceil(share * all.length) - 1)] || 0;
        return { rate, change, full: this.full, average: all.reduce((a, b) => a + b, 0) / (all.length || 1), half: at(0.5), slow: at(0.99) };
      },
    };
  }

  /* The chart the learner fills in. Each reading is a dot with a line going up from it:
     half the requests took less than the dot, and 1 in 100 took longer than the top.
     The band behind them joins the plain readings, so the curve shows as it's measured. */
  let clips = 0;
  function chart() {
    const { h, s } = SD;
    const TOP = 500;
    const NAMES = { none: "", even: "even gaps", less: "less work", two: "2 servers" };
    const color = (change) => (change === "none" ? "var(--lamp)" : "#8cc3f5");
    const back = s("g");
    const band = s("g", { "clip-path": `url(#latency-plot-${++clips})` });
    const marks = s("g");
    const inside = s("rect");
    const svg = s("svg", { role: "img", style: "display: block; width: 100%; overflow: visible" }, s("defs", null, s("clipPath", { id: `latency-plot-${clips}` }, inside)), back, band, marks);
    const el = h("div", { style: { background: "var(--plate)", borderRadius: "6px", padding: "13px 14px 9px" } }, svg);
    let kept = [];
    let live = null;
    let width = 0;
    let height = 0;
    const left = 36;
    const x = (full) => left + (Math.min(full, 1.055) / 1.11) * (width - left);
    const far = (ms) => 32 + (1 - ms / TOP) * (height - 82); // where it would be, even off the top
    const y = (ms) => far(Math.min(ms, TOP));
    const line = (x1, y1, x2, y2, more) => s("line", { x1, y1, x2, y2, stroke: "var(--plate-soft)", "stroke-width": 1, ...more });
    const words = (at, down, text, more) => s("text", { x: at, y: down, fill: "var(--plate-soft)", "font-size": 14, ...more }, text);
    const title = { fill: "var(--plate-ink)", "font-size": 15, "font-weight": 600, "font-family": "var(--display)" };

    /* One reading: a dot, a line up and a cap. What's off the top gets an arrow instead. */
    function mark({ at, slow, half, change }) {
      const stroke = { stroke: color(change), "stroke-width": 2.25 };
      const cap = y(slow);
      const gone = half > TOP; // even the dot is off the chart
      return s(
        "g",
        { fill: "none", ...stroke },
        line(at, gone ? cap + 52 : y(half), at, cap, stroke),
        slow > TOP ? s("path", { d: `M${at - 6} ${cap + 9}L${at} ${cap}L${at + 6} ${cap + 9}` }) : line(at - 6, cap, at + 6, cap, stroke),
        gone ? null : s("circle", { cx: at, cy: y(half), r: 5.5, fill: color(change), stroke: "var(--plate)", "stroke-width": 2 }),
      );
    }
    const describe = (r) => `${SD.num(r.full * 100)}% full${r.change === "none" ? "" : `, ${NAMES[r.change]}`}: half take under ${SD.num(r.half)} ms, 1 in 100 takes over ${SD.num(r.slow)} ms`;

    function layout() {
      width = Math.max(240, el.clientWidth - 28);
      height = width < 480 ? 262 : 300;
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("height", height);
      for (const [k, v] of Object.entries({ x: left, y: y(TOP), width: width - left, height: y(0) - y(TOP) })) inside.setAttribute(k, v);
      back.replaceChildren(
        s("rect", { x: x(1), y: y(TOP), width: width - x(1), height: y(0) - y(TOP), fill: "var(--fault)", opacity: 0.22 }),
        ...[0, 100, 200, 300, 400, 500].flatMap((ms) => [line(left, y(ms), width, y(ms), ms ? { opacity: 0.28 } : {}), words(left - 8, y(ms) + 5, String(ms), { "text-anchor": "end" })]),
        ...[0, 0.25, 0.5, 0.75, 1].map((f) => words(x(f), y(0) + 20, `${f * 100}%`, { "text-anchor": "middle" })),
        line(left, y(PROMISE), width, y(PROMISE), { "stroke-dasharray": "6 4", "stroke-width": 1.5 }),
        words(left + 6, y(PROMISE) - 7, "your promise"),
        words(0, 14, "How long a request takes, in ms", title),
        words(width, height - 3, "How full the server is", { ...title, "text-anchor": "end" }),
        s("rect", { x: left + 2, y: y(TOP) + 6, width: 168, height: 54, fill: "var(--plate)" }),
        mark({ at: left + 14, slow: TOP - (18 / (y(0) - y(TOP))) * TOP, half: TOP - (46 / (y(0) - y(TOP))) * TOP, change: "none" }),
        words(left + 30, y(TOP) + 23, "1 in 100 takes over"),
        words(left + 30, y(TOP) + 51, "half take under"),
      );
      draw();
    }
    function draw() {
      const plain = kept.filter((r) => r.change === "none").sort((a, b) => a.full - b.full);
      const point = (k) => (r) => `${x(r.full)},${far(r[k])}`;
      band.replaceChildren(
        ...(plain.length < 2
          ? []
          : [
              s("polygon", { points: [...plain.map(point("slow")), ...plain.map(point("half")).reverse()].join(" "), fill: "var(--lamp)", opacity: 0.13 }),
              s("polyline", { points: plain.map(point("slow")).join(" "), fill: "none", stroke: "var(--lamp)", "stroke-width": 1.5, opacity: 0.5 }),
            ]),
      );
      const newest = live ? null : kept[kept.length - 1];
      const drawn = kept.map((r) => {
        const g = mark({ ...r, at: x(r.full) });
        g.append(s("title", null, describe(r)));
        return g;
      });
      if (live) {
        const at = x(live.full);
        const around = 2 * Math.PI * 11;
        const g = mark({ ...live, at });
        g.setAttribute("opacity", 0.65);
        drawn.push(g);
        if (live.share) drawn.push(s("circle", { cx: at, cy: y(live.half), r: 11, fill: "none", stroke: color(live.change), "stroke-width": 2.5, "stroke-dasharray": `${around * live.share} ${around}`, transform: `rotate(-90 ${at} ${y(live.half)})` }));
      }
      marks.replaceChildren(...drawn, ...labels(newest));
      svg.setAttribute("aria-label", `How long requests take at each reading. ${kept.map(describe).join(". ") || "No readings yet"}.`);
    }
    /* The newest reading gets its number, and the last of each kind gets its name. A label goes
       beside its reading, on the side where it covers least. On a full chart it's the name alone,
       because the number is under the chart too. */
    function labels(newest) {
      const taken = [
        [left, y(TOP), left + 172, y(TOP) + 60],
        [left, y(PROMISE) - 20, left + 92, y(PROMISE)],
      ];
      const bars = kept.map((r) => [x(r.full) - 6, y(r.slow), x(r.full) + 6, y(r.half) + 6]);
      const hits = (box, others) => others.filter((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]).length;
      const named = new Set();
      const out = [];
      for (const r of [...kept].reverse()) {
        const name = !named.has(r.change) && NAMES[r.change];
        const number = r === newest && `${SD.num(r.slow)} ms`;
        named.add(r.change);
        const down = y(r.slow);
        const [spot] = [[name, number], [name]]
          .map((parts) => parts.filter(Boolean).join(", "))
          .filter(Boolean)
          .flatMap((text) => {
            const [before, after, long] = [x(r.full) - 12, x(r.full) + 12, text.length * 7.2];
            return [
              { text, at: before, anchor: "end", box: [before - long, down - 8, before, down + 8] },
              { text, at: after, anchor: "start", box: [after, down - 8, after + long, down + 8] },
            ];
          })
          .filter(({ box }) => box[0] >= left && box[2] <= width && !hits(box, taken))
          .sort((a, b) => hits(a.box, bars) - hits(b.box, bars));
        if (!spot) continue;
        const { text, at, anchor, box } = spot;
        taken.push(box);
        out.push(words(at, down + 5, text, { fill: "var(--plate-ink)", "font-weight": 600, "text-anchor": anchor, "paint-order": "stroke", stroke: "var(--plate)", "stroke-width": 5, "stroke-linejoin": "round" }));
      }
      return out;
    }
    new ResizeObserver(layout).observe(el);
    layout();
    return {
      el,
      /** A reading being taken. share is how much of it is done, from 0 to 1. */
      taking(r, share) {
        live = r && { ...r, share };
        draw();
      },
      show(readings) {
        kept = readings;
        live = null;
        draw();
      },
    };
  }

  SD.lessons.latency = {
    title: "Latency",
    ask: "Why does it get slow before it's full?",
    from: "From open-ping.",
    minutes: 40,

    guess: {
      scene: "A server can finish 100 requests a second. Each one is 10 ms of work on average: most take less, and a few take much more. Right now 90 a second arrive, at random moments, and they wait in line for their turn.",
      q: "How long does a request take on average, from arriving to done?",
      hint: "Think of a shop with one checkout that's busy 54 minutes of every hour. How often do you walk straight up to it?",
      choices: [
        { text: "About 10 ms, because the server isn't full", hint: "That's the work alone. The server is busy 90% of the time, so what does a new request usually find?" },
        { text: "About 11 ms, because it's a little busy", hint: "That would mean hardly anyone waits. How often is the server free when a request arrives?" },
        { text: "About 20 ms, because one other is usually ahead", hint: "One ahead is what you'd find at half full. This server is busy 90% of the time." },
        { text: "About 100 ms, because the line is usually long", right: true },
      ],
      why: "It's ten times the work. Nine tenths of the time goes on waiting behind others. Now measure it yourself, and find where the wait takes off.",
    },

    sim: {
      intro: "One server takes one request at a time, about 10 ms of work each, so it can finish 100 a second. Change something, and it runs a minute of traffic in 4 seconds. Then it puts a reading on the chart.",
      goals: [
        ["curve", "Take a reading below 60% full, and another at 90% or more."],
        ["past", "Push the server past its limit, and see whether waiting ever brings it back."],
        ["cut", "At 90 a second, cut the wait by more than half without adding a server."],
        ["promise", "You promise that 99 in 100 finish in under 200 ms. Find the most requests a second that keeps it."],
      ],
      build: (reach) =>
        SD.rig(
          {
            label: "Requests waiting for a server, and how long they take",
            readouts: [["full", "How full", "%"], ["average", "Average", "ms"], ["half", "Half take under", "ms"], ["slow", "1 in 100 takes over", "ms"]],
            scope: { series: [["waiting", "Waiting in line", "#ffe48a"]], points: STEPS, max: 50 },
          },
          (rig) => {
            const plot = chart();
            rig.el.insertBefore(plot.el, rig.el.firstChild);
            rig.out.el.style.marginTop = "2px";
            let readings = [];
            let run;
            let clock; //  seconds the learner has watched this run
            let step;
            let before; // how many were waiting a minute ago
            let busy;

            const rate = rig.add(SD.slider({ label: "Requests a second", min: 10, max: 130, step: 5, value: 70, onchange: () => start() }));
            rate.el.style.flex = "1 1 260px";
            const change = rig.add(
              SD.segment({ label: "Change one thing", value: "none", options: [["none", "Nothing"], ["even", "Even gaps"], ["less", "20% less work"], ["two", "Second server"]], onchange: () => start() }),
            );

            const whole = (n) => SD.num(n);
            const wait = (r) => r.average - (r.change === "less" ? 8 : 10);
            const holds = (r) => Math.round(r.slow) < PROMISE;
            const find = (at, how) => readings.find((r) => r.rate === at && r.change === how);
            /** The first reading that breaks the promise, one step up from this one. */
            const above = (r) => holds(r) && [find(r.rate + 5, r.change)].find((next) => next && !holds(next));

            const USING = { even: "With even gaps, ", less: "With 20% less work, " };

            function start() {
              run = traffic(rate.value, change.value);
              clock = 0;
              step = 0;
              busy = true;
              rig.scope.clear();
              plot.taking(null);
              rig.say(`Running a minute of traffic at ${rate.value} a second.`);
            }

            /* What a finished reading shows, in a sentence or two. */
            function tell(r) {
              const edge = readings.find((a) => above(a) && (a === r || above(a) === r));
              if (edge) return `**${USING[edge.change] || ""}${edge.rate} a second is the most.** At ${edge.rate + 5}, 1 in 100 takes over ${whole(above(edge).slow)} ms. To keep the promise, ${whole(100 - edge.full * 100)}% of the server has to sit idle.`;
              const plain = find(r.rate, "none");
              const full = whole(r.full * 100);
              if (r.change === "none") {
                const low = readings.filter((a) => a.change === "none").sort((a, b) => a.rate - b.rate)[0];
                const now = `**${full}% full.** An average request takes ${whole(r.average)} ms: 10 of work and ${whole(wait(r))} of waiting.`;
                if (r.full <= 0.6) return `${now} Some wait even now, because requests arrive in clumps.`;
                if (r.full >= 0.85 && low.full <= 0.6) return `${now} That's ${SD.num(r.rate / low.rate, 1)} times the traffic of ${low.rate} a second, and ${whole(wait(r) / wait(low))} times the wait.`;
                return `${now} 1 in 100 takes over ${whole(r.slow)}, so the 200 ms promise ${holds(r) ? "holds" : "is broken"}.`;
              }
              if (!plain) return `**${whole(r.average)} ms on average.** ${r.rate < 100 ? `Take a reading at ${r.rate} with nothing changed, so you can compare.` : `With nothing changed, the server can't keep up with ${r.rate} a second.`}`;
              return `**The average went from ${whole(plain.average)} ms to ${whole(r.average)}.** ${
                {
                  even: "They're the same requests, and only the clumps are gone. What's left of the wait comes from jobs that run long.",
                  less: `Each job is only 20% shorter. But the server is ${full}% full now, so it can clear a clump before the next one lands.`,
                  two: `Each server now sits idle ${whole(100 - r.full * 100)}% of the time, and you pay for both.`,
                }[r.change]
              }`;
            }

            function finish() {
              const r = run.reading();
              readings = [...readings.filter((a) => a.rate !== r.rate || a.change !== r.change), r];
              plot.show(readings);
              rig.say(tell(r));
              const plain = readings.filter((a) => a.change === "none");
              if (plain.some((a) => a.full < 0.6) && plain.some((a) => a.full >= 0.9)) reach("curve");
              const at90 = find(90, "none");
              if (at90 && ["even", "less"].some((how) => find(90, how) && wait(find(90, how)) < wait(at90) / 2)) reach("cut");
              if (readings.some(above)) reach("promise");
            }

            /* At the limit or past it the numbers never settle, so there's no reading to keep.
               The learner watches the line for two minutes instead. */
            function drown(waiting) {
              const growing = run.full > 1;
              if (step === STEPS) {
                before = waiting;
                rig.say(`**The numbers don't settle, so there's no reading.** ${rate.value} arrive each second and ${growing ? "only " : ""}${whole(run.most)} can leave. After a minute, ${whole(waiting)} are waiting.`);
              } else if (step === 2 * STEPS) {
                busy = false;
                rig.say(`**After two minutes, ${whole(waiting)} are waiting.** ${growing ? `It was ${whole(before)} after one. More arrive than can leave, so it never catches up.` : "There's nothing to spare, so the line never settles. Go one step higher."}`);
                if (growing && waiting > before) reach("past");
              }
            }

            start();
            return {
              tick(dt) {
                if (!busy) return;
                clock += dt;
                const over = run.full >= 1;
                while (busy && clock * STEPS >= (step + 1) * WATCH) {
                  step++;
                  const waiting = run.to((step * MINUTE) / STEPS);
                  if (!over || step % 2 === 0) rig.scope.push({ waiting });
                  if (step % (over ? 10 : 3) === 0 || step === STEPS) {
                    const r = run.reading();
                    rig.out.set("full", r.full * 100, over ? "bad" : "");
                    for (const k of ["average", "half", "slow"]) rig.out.set(k, r[k], over ? "bad" : "");
                    plot.taking(r, over ? 0 : step / STEPS);
                  }
                  if (over) drown(waiting);
                  else if (step === STEPS) {
                    busy = false;
                    finish();
                  }
                }
              },
              reset() {
                readings = [];
                plot.show(readings);
                rate.set(70);
                change.set("none", true);
                start();
              },
            };
          },
        ),
    },

    why: {
      lead: "A request's time is its own work plus the wait behind others. The wait creeps up until the server is about 70% full. After that it explodes.",
      body: [
        "**Latency** is how long one request takes. **Throughput** is how many get done in a second. Going from 50 to 95 a second nearly doubles the throughput, and takes the average latency from 20 ms to about 200.",
        "The wait comes from chance: requests arrive in clumps, and some jobs run long. At 90 a second, even gaps alone take the wait from 90 ms to about 40. A server that's half idle clears a clump quickly. One that's nearly full is still clearing it when the next one lands.",
        "There's a formula worth remembering: the average time is the work divided by the share of the server that's free. With half of it free, 10 ms becomes 20. With 10% free it becomes 100, and with 5% free it's 200. It assumes random arrivals and random amounts of work, so use it as a guide.",
        "It also tells you where to push. Near the top, 20% less work takes the average from 100 ms to under 30.",
        "An average hides the worst of it. At 90% full, half the requests take under 70 ms, and 1 in 100 takes over 450. Those two are called the **p50** and the **p99**. Someone who makes 20 requests a day meets the slow one about once a week.",
      ],
      draw: {
        caption: "Give the wait its own box, and put a number on each. Beside it, sketch the curve you measured: flat, then almost straight up.",
        board: {
          cols: 4,
          rows: 1,
          small: { cols: 2, rows: 2 },
          nodes: {
            users: { name: "Requests", sub: "90 a second", at: [0, 0], small: [0, 0], outside: true },
            line: { name: "The line", sub: "90 ms of waiting", at: [1, 0], small: [1, 0] },
            server: { name: "The server", sub: "10 ms, 90% full", at: [2, 0], small: [1, 1] },
            done: { name: "The answer", sub: "after 100 ms", at: [3, 0], small: [0, 1], outside: true },
          },
          links: [
            { from: "users", to: "line" },
            { from: "line", to: "server" },
            { from: "server", to: "done" },
          ],
        },
      },
      words: [
        ["Latency", "How long one request takes, waiting included."],
        ["Throughput", "How many requests get done in a second."],
        ["Utilization", "How full something is: the share of its time it spends busy. Past 100%, more work arrives than it can do."],
        ["p50, p95 and p99", "Half of all requests are faster than the p50, which is also called the median. 95 in 100 are faster than the p95, and 99 in 100 are faster than the p99."],
        ["Tail latency", "The slow end, from about the p99 up."],
      ],
      gave: "A fast server is one that's partly idle, and you pay for the idle part. With 10 ms jobs, keeping 99 in 100 under 200 ms means leaving about a quarter of it unused. For work that nobody is waiting for, such as a report that runs at night, that's a waste. Run it nearly full and let it be slow.",
      line: "Latency is the work plus the wait, and the wait depends on how full the server is. At half full a request takes about twice its work, and at 90% about ten times. So I'd plan for around 70% in the busiest hour. I'd watch the p99, because the average hides the slow ones.",
      sources: [
        ["M/M/1 queue", "https://en.wikipedia.org/wiki/M/M/1_queue"],
        ["Little's law", "https://en.wikipedia.org/wiki/Little%27s_law"],
        ["Google's SRE book on monitoring", "https://sre.google/sre-book/monitoring-distributed-systems/"],
        ["Brendan Gregg's USE method", "https://www.brendangregg.com/usemethod.html"],
      ],
    },

    code: {
      intro: "open-ping times other people's servers. Every 12 minutes it asks each site for a page and writes down how long the answer took.",
      items: [
        {
          ref: "open-ping:src/worker/scheduler.ts:89-107",
          q: "Cloudflare lets one run wait for six answers at a time. A seventh request stands in line, with open-ping's stopwatch already running. Which line keeps that wait out of the times it writes down?",
          right: [98, 97, 96],
          hint: "The wait only happens when more than six go at once. Find the number that decides how many go.",
          why: [
            "With six at a time, nobody stands in line inside Cloudflare, so the time belongs to the site. With 20 at a time, 14 would wait first, and their sites would get the blame.",
            "The line is still there. It moved into open-ping's own list, where no stopwatch is running yet.",
          ],
          verdict: "well",
          gave: "No time, because Cloudflare would have made them wait anyway. But there are only six places, and a site that hangs holds one of them for about a minute.",
        },
        {
          ref: "open-ping:src/worker/checks/http.ts:279-302",
          q: "A server starts to answer after 200 ms, and the rest of the page takes 4 more seconds to arrive. open-ping writes down 200 ms. Which line decides that?",
          right: [281, 279, 280],
          hint: "Find where the stopwatch stops, and then see what happens after it.",
          why: [
            "The stopwatch stops when the headers arrive. The body is read after that, on line 297, and nobody times it.",
            "It's a fair measure of how fast the server starts to answer, and the comment above it says that's what it is. It isn't how long a visitor waits for the page.",
          ],
          verdict: "partly",
          gave: "A page that starts fast and then crawls looks healthy, unless it runs into the timeout. That's 30 seconds by default.",
        },
        {
          ref: "open-ping:src/worker/history/range.ts:517-533",
          q: "In one hour, four checks took 100 ms and one took 5,000 ms. That was the slowest of the month, but the 30-day page shows a Max of 1.08 seconds. Which line lost the 5,000?",
          right: [520],
          hint: "Add up the five times and divide by five. Now look for a line that divides.",
          why: [
            "Line 520 turns each hour into one average, and here that's 1,080 ms. The page works out its median, its p95 and its Max from those averages, so none of them ever sees the 5,000.",
            "It does say that the median and the p95 are \"of hourly averages\". It doesn't say so about the Max, and that one is easy to fix, because open-ping also stores the slowest check of each hour.",
            "The p95 needs more. For each hour, count how many checks took under 100 ms, under 200, under 500 and so on. Counts from many hours add up, and you can read a p95 from them. Averages can't do that.",
          ],
          verdict: "partly",
          gave: "Detail, to save space. An hour is one row however many checks it had, and the single checks are deleted after a day. So nobody can go back and look.",
        },
      ],
    },

    load: {
      q: "Every 12 minutes, one run of open-ping checks every site on its list. Say it watches 3 sites on Cloudflare's free plan, and then 100 times as many. Which part gives out first?",
      hint: "One run may make 50 requests, and it may start checks for 6 minutes. A check takes half a second. How many sites fit in each?",
      right: "requests",
      why: [
        "The free plan lets one run make 50 requests. open-ping keeps 13 back for alerts, redirects and safety, so **37 checks** fit. The 38th site waits for the next run.",
        "It's the same lesson at another size. The check still takes half a second, and now it waits 12 minutes for its turn. With 300 sites it takes 8 or 9 runs to get through them all, so each site is checked about every 100 minutes.",
        "No check fails, so no error tells you. The checks are only further apart. open-ping works out the new gap and shows it beside each site, so that's the number to watch.",
      ],
      next: [
        "Start runs more often, so that each one has fewer sites to check. That's free, and it lasts until the row limit, at about 133 sites.",
        "Then pay for the bigger plan. It allows 10,000 requests a run, and open-ping does up to 200 checks in each. 300 sites would take two runs.",
        "Measure how late the most overdue check really is. Today open-ping works the gap out from the number of sites. When many checks fail, a run fits only about 17, and the real gap is longer.",
        "Hand the checks to a queue, so that many workers share them and one slow site doesn't hold up the rest.",
      ],
      model: {
        name: "open-ping",
        calm: "Nothing is close to its limit yet.",
        base: { label: "Say you watch this many sites:", unit: "sites", grows: "the sites", value: 3, min: 1, max: 20, step: 1 },
        notes: "Assumes Cloudflare's free plan, checks that pass and take half a second each, and 750 rows written a day for each site, which is what open-ping's own test measured. The 6 minutes and the 300 calls are limits it sets itself.",
        board: {
          cols: 4,
          rows: 2,
          small: { cols: 2, rows: 3 },
          nodes: {
            run: { name: "One run", sub: "every 12 minutes", at: [0, 0], small: [0, 0], state: "ok" },
            time: { name: "Time limit", at: [1, 0], small: [1, 0], fill: 0 },
            requests: { name: "Request limit", at: [2, 0], small: [1, 1], fill: 0 },
            sites: { name: "The sites", at: [3, 0], small: [1, 2], outside: true },
            calls: { name: "Call limit", at: [0, 1], small: [0, 1], fill: 0 },
            rows: { name: "Row limit", at: [1, 1], small: [0, 2], fill: 0 },
          },
          links: [
            { id: "go", from: "run", to: "time" },
            { id: "ask", from: "time", to: "requests" },
            { id: "out", from: "requests", to: "sites" },
            { id: "save", from: "run", to: "calls", kind: "thin" },
            { id: "write", from: "calls", to: "rows", kind: "thin" },
          ],
        },
        flow: [{ link: "go", next: [1, 3] }, { link: "ask" }, { link: "out", next: [] }, { link: "save" }, { link: "write", next: [] }],
        parts: {
          requests: {
            name: "Request limit",
            what: "for each run",
            use: (sites) => sites / 37,
            sub: (sites, u) => `${SD.num(Math.min(37, sites))} of 37 checks`,
            broke: "One run may make 50 requests on the free plan, and 37 checks fit in that. The rest wait 12 minutes for the next run.",
            fix: "Split the sites between more runs",
          },
          rows: {
            name: "Row limit",
            what: "rows written in a day",
            use: (sites) => (sites * 750) / 100000,
            sub: (sites) => `${SD.num(sites * 750)} of 100,000`,
            no: "Each site costs about 750 rows a day, and the free plan allows 100,000. That's enough for 133 sites. Something else gives out well before that.",
            broke: "The free plan takes 100,000 rows a day. After that the results can't be saved.",
            fix: "Write fewer rows for each check",
          },
          calls: {
            name: "Call limit",
            what: "database calls in a run",
            use: (sites) => (Math.min(37, sites) + 24) / 300,
            sub: (sites) => `${SD.num(Math.min(37, sites) + 24)} of 300`,
            no: "open-ping saves every result in one trip, so this hardly grows. It sets one call aside for each check in case that trip fails, and allows itself 300. The 37 checks that fit in a run need far fewer.",
            broke: "open-ping allows itself 300 calls a run and sets one aside for each check, in case the big write at the end fails.",
            fix: "Allow itself the full 1,000",
          },
          time: {
            name: "Time limit",
            what: "for each run",
            use: (sites) => (Math.min(37, sites) * 0.5) / 360,
            sub: (sites, u) => `${SD.num(u * 360, u * 360 < 10 ? 1 : 0)} s of 360`,
            no: "A run fits 37 checks. Even one after another, at half a second each, they take 19 seconds. A run may start checks for 6 minutes.",
            broke: "A run stops starting checks after 6 minutes, so that it has time to save the results.",
            fix: "Share the list between runs",
          },
        },
      },
    },

    recall: [
      {
        q: "A server is 60% full and feels fast. Traffic is about to grow by half. What happens to response times?",
        choices: [
          { text: "They get about four times longer", right: true },
          { text: "They grow by about half, the same as the traffic", hint: "The work grows by half. Does the wait behind others grow at the same rate?" },
          { text: "Nothing much, because it stays under 100%", hint: "How full will it be, and how much of the time will a request find it free?" },
          { text: "Requests start to fail", hint: "That comes past 100%. How full is it after the growth?" },
        ],
        why: "It goes from 60% to 90% full. The time is the work divided by the share that's free, and that share drops from 40% to 10%.",
      },
      {
        q: "The average response time is 100 ms, and people still say the app is slow. What do you look at first?",
        choices: [
          { text: "The p99, because an average can hide the slow ones", right: true },
          { text: "The same average over a longer time, to smooth out the noise", hint: "Smoothing hides even more. Which requests are people complaining about?" },
          { text: "The number of requests a second", hint: "That says how many got done. Does it say how long any of them took?" },
        ],
        why: "1 request in 100 can take half a second while the average looks fine. People remember the slow one.",
      },
      {
        q: "A server runs at 90% full. You make each request 20% less work. What happens to the average time?",
        choices: [
          { text: "It falls by about 70%", right: true },
          { text: "It falls by about 20%, the same as the work", hint: "Most of the time at 90% full is waiting. What happens to the wait when the server is less full?" },
          { text: "It hardly changes, because most of it is waiting", hint: "What decides how long the wait is?" },
        ],
        why: "The server drops from 90% to 72% full. Most of the time was waiting, and the wait falls much faster than the work.",
      },
      {
        q: "A job makes reports at night, and nobody waits for them. How full should its server run?",
        choices: [
          { text: "Nearly full, so that little is wasted", right: true },
          { text: "About half full, so that it stays fast", hint: "Who notices if one report takes ten times as long at 3 in the morning?" },
          { text: "About 70%, the usual rule", hint: "That rule buys short waits. Who is waiting here?" },
        ],
        why: "Idle time buys short waits. When nobody is waiting, you'd pay for it and get nothing.",
      },
      {
        q: "For every hour you store the average response time and the number of requests, and you delete the single times. What can you no longer work out for the month?",
        choices: [
          { text: "How long the slowest 1 in 100 took", right: true },
          { text: "The average for the whole month", hint: "Average times number is the total for an hour. Can you add those up?" },
          { text: "Which day of the month was the busiest", hint: "Does that depend on how long each request took?" },
        ],
        why: "That number is the p99, and you can't get it back from averages. Store counts for each band of times, such as under 100 ms and under 200. Counts from many hours add up.",
      },
    ],

    exercise: {
      kind: "calc",
      q: "An API gets 200 requests a second, and each one holds a database connection for 50 ms. Then someone ships a slow query, and each one holds it for 400 ms. How many connections are in use at once now?",
      unit: "connections",
      answer: 80,
      hint: "In the time one request holds its connection, how many others arrive?",
      steps: [
        "In use at once = how many arrive each second × how long each one holds on.",
        "Before: 200 × 0.05 seconds = 10 connections.",
        "After: 200 × 0.4 seconds = **80 connections**.",
        "Say you only have 20. Then 20 / 0.4 = 50 requests a second get through, and the other 150 pile up.",
      ],
      point: "Traffic didn't change, and the connections went up 8 times. When something gets slower, more of it is in progress at once. That's how one slow query uses up a whole pool of connections. It's called **Little's law**, and it works for any line.",
    },

    say: {
      question: "A page is slow every evening, but the server is only 85% busy. What's going on?",
      push: "The average is 120 ms. Isn't that fine?",
      points: [
        "85% busy already means a long wait: the time is about 6 or 7 times the work.",
        "Requests arrive in clumps, and a nearly full server can't clear one before the next.",
        "An average of 120 ms can hide 1 in 100 taking over half a second, so look at the p99.",
        "How you'd check: split the time into waiting and working, or compare the evening with a quiet hour.",
        "What you'd change first, such as making the slowest query cheaper or adding a server.",
        "What that costs: a faster page means a server that sits partly idle the rest of the day.",
        "How you'd notice next time, with a number, such as an alert when the p99 stays over 500 ms.",
      ],
      model: [
        "85% sounds like there's room, but the wait is already long. A request takes its own work plus the wait behind others, and at 85% full that adds up to 6 or 7 times the work. Traffic comes in clumps, and a server that full is still clearing one when the next arrives.",
        "The average of 120 ms doesn't settle it. If the line behaves the usual way, 1 in 100 takes over half a second, and those are the ones people complain about. So I'd look at the p99 in the evening, and split it into waiting and working.",
        "If it's mostly waiting, I'd make the work smaller first. A 20% cheaper query takes the server from 85% to 68%, and the average drops by more than half. If that isn't enough, I'd add a second server, and accept that both are mostly idle in the morning.",
        "I'd plan for about 70% in the busiest hour, and alert when the p99 stays over 500 ms for 5 minutes.",
      ],
    },
  };
}
