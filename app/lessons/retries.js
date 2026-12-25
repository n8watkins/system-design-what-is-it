SD.lessons.retries = {
  title: "Retries",
  ask: "When should you try again, and when should you stop?",
  from: "From mailroom, portfolio-rank and comms-hub.",
  minutes: 40,

  guess: {
    scene: "1,000 sensors each send one reading a second to a server. The server goes down for 10 seconds. No reading may be lost, so each sensor keeps the ones that failed and tries every one of them again, once a second.",
    q: "The server comes back. What hits it in the next second?",
    hint: "How many readings does one sensor have waiting by now?",
    choices: [
      { text: "About 1,000 requests, like in any other second", hint: "Those are the new readings. What happened to the ones from the last 10 seconds?" },
      { text: "About 2,000 requests", hint: "That's one new reading and one old one from each sensor. How many old ones does each sensor have?" },
      { text: "About 11,000 requests", right: true },
      { text: "Very little, until the sensors notice that it's back", hint: "How would a sensor notice? It finds out by trying, and it tries once a second." },
    ],
    why: "Each sensor has 10 old readings and a new one. That's **11 times** the normal load, all at once, for a server that has only just got up. If it can't take that, it goes down again and the pile gets bigger. By then the first fault is long gone. The tries are what keep it down.",
  },

  sim: {
    intro: "500 phones each hold a line open to one server, so that a call can ring them. The server can let in 40 phones a second and turns the rest away. Turning ten away takes it as long as letting one in. Take it down for 3 seconds, then get everyone back. The clock runs at double speed.",
    goals: [
      ["stuck", "Turn 3 seconds of trouble into an outage that doesn't end."],
      ["waves", "Get the phones to come back in waves, with the server doing nothing in between."],
      ["back", "Get all 500 back within 25 seconds of the server's return."],
      ["gone", "Lose some phones for good, although the server is up and has room."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "500 phones, each one a lamp, and what one server does with its time",
          readouts: [
            ["on", "Phones with a line", "of 500"],
            ["tries", "Tries a second"],
            ["back", "Server back for", "seconds"],
            ["gave", "Gave up"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          const PHONES = 500;
          const LET_IN = 40; //    phones a second, when it does nothing else
          const NO = 0.1; //       what turning one away costs, next to letting one in
          const ROOM = 40; //      how many can wait at the door. The rest hear no at once
          const TRIP = 0.2; //     seconds for a try and its answer
          const DOWN = 3; //       seconds the server is down
          const LONGEST = 32; //   seconds a doubling wait can reach
          const NEVER = 10; //     the slider's last stop: phones don't give up
          const SPEED = 2; //      seconds that pass in one second on the screen
          const STEP = 0.05;
          const SLICE = 0.5; //    one column of the server's time
          const COLUMNS = 80; //   so 40 seconds fit

          let phones, door, owed, clock, left, running, random, on, gave, lost, slices, slice, spent, told, quiet, burst, waves, fresh;

          /* ----- the rule the learner sets ----- */
          const wait = (n) => (rule.value === "none" ? 0 : rule.value === "one" ? 1 : Math.min(LONGEST, 2 ** (n - 1)));
          const chance = () => (spread.on ? 0.5 + random() : 1);
          /** How long that many tries last, from the first to the last. */
          const long = (tries) => {
            let sum = 0;
            for (let n = 1; n < tries; n++) sum += wait(n);
            if (!sum) return tries < 5 ? "under a second" : tries < 7 ? "about a second" : "about 2 seconds"; // a quarter of a second for each trip
            const words = sum === 1 ? "1 second" : sum < 100 ? `${sum} seconds` : `${Math.round(sum / 60)} minutes`;
            return spread.on ? `about ${words}` : words;
          };

          /* ----- the model, one twentieth of a second at a time ----- */
          function refuse(p) {
            p.no = clock;
            if (limit.value < NEVER && p.tries >= limit.value) {
              p.state = "gave";
              gave++;
              lost = `${limit.value} tries last ${long(limit.value)}`; // the learner may move the slider before the end
              return;
            }
            p.at = clock + TRIP + wait(p.tries) * chance() + random() * 0.05;
          }
          function step() {
            clock += STEP;
            const up = clock >= DOWN;
            const due = phones.filter((p) => p.state === "wait" && p.at <= clock).sort((a, b) => a.at - b.at);
            let took = 0;
            for (const p of due) {
              p.tries++;
              if (up && door.length < ROOM) {
                p.state = "door";
                p.work = 1;
                door.push(p);
                took++;
              } else {
                if (up && owed < LET_IN) owed += NO; // past a second of these it doesn't even answer
                refuse(p);
              }
            }
            let work = up ? LET_IN * STEP : 0;
            const no = Math.min(owed, work);
            owed -= no;
            work -= no;
            slice.no += no;
            spent.no += no;
            while (work > 1e-9 && door.length) {
              const use = Math.min(work, door[0].work);
              door[0].work -= use;
              work -= use;
              slice.yes += use;
              if (door[0].work <= 1e-9) {
                door.shift().state = "on";
                on++;
              }
            }
            spent.nothing += work;
            slice.tries += due.length;
            slice.down = !up;
            if (up) watch(due.length, took);
            if (clock > (slices.length + 1) * SLICE - 1e-9) {
              slices.push(slice);
              slice = { yes: 0, no: 0, tries: 0 };
              if (up) talk();
            }
          }
          /* A wave is a crowd that arrives together after nobody came for a while. */
          function watch(tries, took) {
            if (tries) {
              if (quiet > 2) burst = { at: clock, size: 0, took: 0 };
              if (burst) {
                burst.size += tries;
                burst.took += took;
              }
              quiet = 0;
            } else quiet += STEP;
            if (!burst || clock < burst.at + 0.3) return;
            const { size, took: inside } = burst;
            burst = null;
            if (size < 60) return;
            waves++;
            const last = PHONES - on - gave - door.length;
            const next = wait(Math.max(...phones.map((p) => (p.state === "wait" ? p.tries : 1))));
            if (waves >= 3 && spent.nothing - fresh.nothing > (LET_IN * (clock - fresh.from)) / 2 && last > 0) {
              reach("waves");
              tell(`**Another wave.** ${size} phones had waited the same time, so they came back together. ${inside} get in. For most of the next ${next} seconds the server has nothing to do.`);
            } else if (!spread.on && last > 0) tell(`**${size} phones tried in the same instant.** ${inside} get in. The other ${last} heard no, and they all wait ${next} ${next === 1 ? "second" : "seconds"}.`);
          }

          /* ----- what it says ----- */
          const since = () => Math.max(0, clock - DOWN);
          const rate = () => slices.slice(-2).reduce((sum, x) => sum + x.tries, 0);
          /** After a change of rule, its own words get a moment to be read. Says whether these were said. */
          const tell = (words) => {
            if (clock <= fresh.until) return false;
            rig.say(words);
            return true;
          };
          function talk() {
            const waiting = PHONES - on - gave;
            if (!waiting && !door.length) return finish();
            if (!told.back) {
              told.back = true;
              const r = rate();
              return tell(r > 100 ? `The server is back, and **${SD.num(r)} tries a second** hit it.` : "The server is back, and no phone knows it yet.");
            }
            const time = clock - fresh.from; // since the phones last started over
            const no = (spent.no - fresh.no) / (LET_IN * time);
            if (no > 0.85 && on - fresh.on < 10) {
              if (time >= 15) {
                reach("stuck");
                told.stuck ||= tell(`**${Math.round(since())} seconds after the server came back, ${on ? `${waiting} phones are still out` : "nobody is in"}.** The fault is long over. The tries are the outage now. Change how the phones wait.`);
              } else if (time >= 5) told.busy ||= tell("The server never rests, and it lets nobody in. **All its time goes on saying no.**");
            } else if (rule.value === "one" && time >= 6 && no > 0.5) told.slow ||= tell(`${on} phones are in. **Most of the server's time still goes on saying no** to the others, but each phone that gets in stops asking.`);
          }
          function finish() {
            running = false;
            const n = Math.round(since());
            const idle = Math.round(spent.nothing / LET_IN);
            if (gave) {
              reach("gone");
              rig.say(`**${gave === PHONES ? "All 500 phones" : gave === 1 ? "1 phone" : `${gave} phones`} gave up for good.** The server has room again, and nobody asks. ${lost}, and that wasn't long enough.`);
            } else if (since() <= 25) {
              reach("back");
              rig.say(`**Everyone is back in ${n} seconds.** Letting 500 in takes 12.5. For ${idle} seconds the server had room, while the last phones sat out their wait.`);
            } else rig.say(`Everyone is back, but it took **${n} seconds**. The server spent ${Math.round(spent.no / LET_IN)} of them saying no${idle ? `, and ${idle} doing nothing` : ""}.`);
          }

          /* ----- the picture: a wall of lamps, and the server's time below it ----- */
          const NO_COLOR = "#ff6f5b";
          const DIM = "color-mix(in srgb, var(--plate-ink) 24%, var(--plate))";
          const calm = SD.reduced();
          const dots = Array.from({ length: PHONES }, () => s("circle"));
          const crosses = s("path", { style: { stroke: "#ff8d7c", strokeWidth: 2, strokeLinecap: "round", fill: "none" } });
          const wall = s("svg", { role: "img", style: { display: "block", width: "100%" } }, dots, crosses);
          const areas = { down: s("path", { style: { fill: DIM } }), yes: s("path", { style: { fill: "var(--lamp)" } }), no: s("path", { style: { fill: NO_COLOR } }) };
          const frame = s("rect", { x: 0.5, y: 0.5, height: 55, style: { fill: "none", stroke: "var(--plate-soft)", strokeOpacity: 0.6 } });
          const marks = s("g", { style: { font: "500 14px/1 var(--body)", fill: "var(--plate-soft)", textAnchor: "middle" } });
          const strip = s("svg", { role: "img", style: { display: "block", width: "100%" } }, Object.values(areas), frame, marks);
          const key = (color, text, mark) =>
            h(
              "span",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" } },
              s(
                "svg",
                { viewBox: "0 0 12 12", width: 12, height: 12, "aria-hidden": "true" },
                mark === "cross" ? s("path", { d: "M2 2L10 10M10 2L2 10", style: { stroke: color, strokeWidth: 2 } }) : s("circle", { cx: 6, cy: 6, r: 5, style: mark === "ring" ? { fill: "none", stroke: color } : { fill: color } }),
              ),
              text,
            );
          const heading = (title, ...keys) => h("div", { style: { display: "flex", flexWrap: "wrap", gap: "1px 16px", font: "500 14.5px/1.45 var(--body)", color: "var(--plate-soft)" } }, h("b", { style: { color: "var(--plate-ink)" } }, title), keys);
          const panel = h(
            "div",
            { style: { background: "var(--plate)", color: "var(--plate-ink)", borderRadius: "6px", padding: "11px 14px 8px", marginTop: "14px", display: "grid", gap: "7px" } },
            heading("500 phones", key("var(--lamp)", "has a line"), key(DIM, "waits"), key(NO_COLOR, "just heard no"), key("#ff8d7c", "gave up", "cross")),
            wall,
            heading("What the server does with its time", key("var(--lamp)", "lets phones in"), key(NO_COLOR, "says no"), key("var(--plate-soft)", "nothing", "ring"), key(DIM, "is down")),
            strip,
          );
          const status = rig.el.querySelector(".status");
          rig.el.insertBefore(panel, status);
          rig.out.el.style.marginTop = "0";

          let width = 800;
          let cell = 16;
          let across = 50;
          function fit() {
            width = Math.max(200, panel.clientWidth - 28);
            across = width < 520 ? 25 : 50;
            cell = width / across;
            wall.setAttribute("viewBox", `0 0 ${width} ${(cell * PHONES) / across}`);
            dots.forEach((dot, i) => {
              dot.setAttribute("cx", ((i % across) + 0.5) * cell);
              dot.setAttribute("cy", (Math.floor(i / across) + 0.5) * cell);
              dot.setAttribute("r", cell * 0.35);
            });
            strip.setAttribute("viewBox", `0 0 ${width} 76`);
            frame.setAttribute("width", width - 1);
            status.style.minHeight = width < 520 ? "5.4em" : "2.7em"; // so the buttons don't move under a finger
            shown = [];
            if (phones) paint();
          }
          let shown = [];
          let crossed = -1;
          function look(p) {
            if (p.state === "on") return "var(--lamp)";
            if (p.state === "gave") return "transparent";
            return p.no !== undefined && (calm || clock - p.no < 0.4) ? NO_COLOR : DIM;
          }
          function paint() {
            phones.forEach((p, i) => {
              const now = look(p);
              if (shown[i] !== now) dots[i].style.fill = shown[i] = now;
            });
            if (crossed !== gave || !shown.width) {
              const r = cell * 0.26;
              crosses.setAttribute("d", phones.map((p, i) => (p.state === "gave" ? `M${((i % across) + 0.5) * cell - r} ${(Math.floor(i / across) + 0.5) * cell - r}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}` : "")).join(""));
              crossed = gave;
              shown.width = width;
            }
            const first = Math.max(0, slices.length - COLUMNS);
            const w = width / COLUMNS;
            const d = { down: "", yes: "", no: "" };
            slices.slice(first).forEach((x, i) => {
              const bar = (from, share) => (share > 0.004 ? `M${(i * w).toFixed(2)} ${(55 - 54 * from).toFixed(2)}h${(w + 0.3).toFixed(2)}v${(-54 * share).toFixed(2)}h${(-w - 0.3).toFixed(2)}z` : "");
              const yes = x.yes / (LET_IN * SLICE);
              if (x.down) d.down += bar(0, 1);
              d.yes += bar(0, yes);
              d.no += bar(yes, x.no / (LET_IN * SLICE));
            });
            for (const [k, path] of Object.entries(areas)) path.setAttribute("d", d[k]);
            const seconds = [];
            for (let t = 10; t <= (first + COLUMNS) * SLICE; t += 10) {
              const x = (t / SLICE - first) * w;
              if (x > 20 && x < width - 14) seconds.push(s("text", { x, y: 71 }, `${t} s`));
            }
            marks.replaceChildren(...seconds);
            rig.out.set("on", String(on), running && clock > DOWN + 5 && on < PHONES / 4 ? "bad" : "");
            rig.out.set("tries", SD.num(running ? rate() : 0), running && rate() > 4 * LET_IN ? "bad" : "");
            rig.out.set("back", clock > DOWN ? SD.num(since()) : "0");
            rig.out.set("gave", String(gave), gave ? "bad" : "");
            wall.setAttribute("aria-label", `${on} of 500 phones have a line${gave ? `, and ${gave} gave up` : ""}.`);
            strip.setAttribute("aria-label", `Since it came back, the server has spent ${Math.round(spent.no / LET_IN)} seconds saying no and ${Math.round(spent.nothing / LET_IN)} seconds doing nothing.`);
          }
          new ResizeObserver(fit).observe(panel);

          /* ----- what the learner does ----- */
          rig.button(
            "Take the server down",
            () => {
              begin("wait");
              running = true;
              rig.say("The server is down. All 500 phones lost their line in the same moment, and every one of them tries again.");
            },
            true,
          );
          const RULES = {
            none: "A phone that hears no tries again at once.",
            one: "A phone that hears no waits 1 second, then tries again.",
            double: "The first wait is 1 second. Every no doubles it: 2, 4, 8, and up to 32.",
          };
          const rule = rig.add(
            SD.segment({
              label: "Wait before trying again",
              value: "none",
              options: [["none", "No wait"], ["one", "1 second"], ["double", "1, 2, 4, 8, and so on"]],
              onchange: (v) => change(RULES[v] + (spread.on && v !== "none" ? " Each wait is a bit random." : "")),
            }),
          );
          const spread = rig.add(
            SD.toggle({
              label: "Make each wait a bit random",
              on: false,
              onchange(on) {
                if (rule.value !== "none") return change(on ? "Each wait is now somewhere between half as long and one and a half times as long." : "Everyone waits the full time again.");
                rig.say("The phones don't wait at all yet, so this changes nothing.");
                fresh.until = clock + 5;
              },
            }),
          );
          const limit = rig.add(
            SD.slider({
              label: "Give up after:",
              min: 2,
              max: NEVER,
              value: NEVER,
              show: (v) => (v === NEVER ? "never" : `${v} tries, ${long(v)}`),
              onchange(v) {
                rig.say(v === NEVER ? "The phones keep trying for as long as it takes." : `A phone gives up when its ${v === 3 ? "3rd" : v === 2 ? "2nd" : v + "th"} try fails. Someone has to pick it up and connect it again.`);
                fresh.until = clock + 5;
              },
            }),
          );
          function change(words) {
            limit.set(limit.value); // its text depends on the waits
            if (!running) return rig.say(words);
            for (const p of phones) if (p.state === "wait") Object.assign(p, { tries: 0, at: clock + random() * 0.1 });
            told.busy = told.stuck = told.slow = false;
            fresh = { ...spent, on, from: Math.max(DOWN, clock), until: clock + 5 };
            waves = 0;
            rig.say(`${words} The phones start again with it now.`);
          }

          function begin(state) {
            random = SD.random(5);
            phones = Array.from({ length: PHONES }, () => ({ state, tries: 0, at: random() * 0.05 }));
            [clock, left, owed, gave, quiet, waves] = [0, 0, 0, 0, 0, 0];
            on = state === "on" ? PHONES : 0;
            door = [];
            slices = [];
            slice = { yes: 0, no: 0, tries: 0 };
            spent = { no: 0, nothing: 0 };
            told = {};
            fresh = { ...spent, on: 0, from: DOWN, until: 0 };
            burst = null;
            running = false;
            paint();
          }
          function reset() {
            begin("on");
            rig.say("Every phone has its line. Press **Take the server down**.");
          }
          reset();
          return {
            tick(dt) {
              if (!running) return;
              for (left += dt * SPEED; running && left >= STEP; left -= STEP) step();
              paint();
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "Trying again fixes a failure that passes. When the other side is overloaded, every try is more load, and enough of them can keep it down for good.",
    body: [
      "In the simulation, 500 phones that don't wait make about 1,800 tries a second. A try costs the server something even when the answer is no, so all of its time goes on saying no. The fault is over in 3 seconds. After that, the tries are the outage.",
      "Waits that double are called **exponential backoff**. They take the load away, and it still goes wrong. All the phones fail in the same moment, so they all wait the same time and come back in the same moment. The server stands idle in between. Left alone, that takes over 5 minutes.",
      "A random part in each wait is called **jitter**. The average wait stays the same. The phones only stop moving in step, and everyone is back in about 20 seconds.",
      "Some failures never pass. A timeout, a 429 (too many requests) or a 503 (busy) can be gone in a second. A wrong phone number will be wrong again, so trying it again is load for nothing. And a timeout can hide a try that worked, so only repeat what's safe to do twice.",
      "Let one layer do the trying. If the app, the API and the database client each make 4 tries, one click can become 64 at a database that's already struggling. And add up your waits. Four tries that double last 7 seconds, so an outage of 10 seconds loses the work.",
    ],
    draw: {
      caption: "Write the waits on the line, and draw where the work goes when the tries run out.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          you: { name: "Your code", sub: "8 tries at most", at: [0, 0], small: [0, 1] },
          them: { name: "The service", sub: "429, 503 or silence", at: [2, 0], small: [0, 0], outside: true },
          dead: { name: "Dead letters", sub: "failed 8 times", at: [0, 1], small: [0, 2] },
          person: { name: "A person", sub: "looks, runs it again", at: [2, 1], small: [1, 2], outside: true },
        },
        links: [
          { from: "you", to: "them", label: "1, 2, 4, 8 s, each a bit random" },
          { from: "you", to: "dead", label: "out of tries" },
          { from: "dead", to: "person", label: "alert", kind: "thin" },
        ],
      },
    },
    words: [
      ["Exponential backoff", "Waits that double after every failure, up to a longest one."],
      ["Jitter", "A random part in each wait, so that clients who failed together don't come back together."],
      ["Thundering herd", "Many clients that wake up and ask in the same moment."],
      ["Retry budget", "A cap on all retries together, such as 10% of the requests. Past it, nothing is tried again."],
      ["Dead-letter queue", "Where a job goes after its last try, so that someone can look at it and run it again."],
    ],
    gave: "People wait longer than they have to. The server may be fine while a phone still has 20 seconds to go. A limit on tries means some work is given up, so it needs a place to go and someone who looks there. And when a person is watching the screen, long waits are the wrong choice. Try once more, quickly, then tell them it failed.",
    line: "I only try again when the failure can pass: a timeout, a 429 or a 5xx. The waits double up to a longest one, and each has a random part, because clients that failed together would otherwise come back together. After the last try the job goes to a dead-letter queue with an alert on it. I'd also cap retries at about 10% of requests, so they can never become the outage.",
    sources: [
      ["AWS on timeouts, retries and jitter", "https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter"],
      ["Google's SRE book on cascading failures", "https://sre.google/sre-book/addressing-cascading-failures/"],
      ["Google's SRE book on overload", "https://sre.google/sre-book/handling-overload/"],
      ["Google Cloud Storage on what to retry", "https://docs.cloud.google.com/storage/docs/retry-strategy"],
      ["Cloudflare on dead-letter queues", "https://developers.cloudflare.com/queues/configuration/dead-letter-queues/"],
    ],
  },

  code: {
    intro: "Three places where something keeps failing. For each one, ask how long it waits, when it stops, and who finds out.",
    items: [
      {
        ref: "mailroom:src/index.ts:215-226",
        q: "An app is down for a minute, and 500 bounce reports for it fail together. Which line makes sure they all come back together too?",
        right: [223],
        hint: "Every failed report is told how long to wait. What are two reports told when they failed at the same time?",
        why: [
          "The wait doubles from 2 minutes up to an hour, which is kind to an app that's down. But it's worked out from one thing only: how often this report has failed. So everything that failed together waits the same time and comes back as a wave.",
          "One random number in that sum would spread them out. comms-hub's Android app has one. When it reconnects, it adds up to a fifth to the wait.",
          "After 8 more tries, about 4 hours in all, a report goes to a dead-letter queue. mailroom's README says nobody watches it yet, and Cloudflare deletes what's in it after 4 days.",
        ],
        verdict: "partly",
        gave: "Long waits make the app hear late. After five failures the next try is 32 minutes away, even if the app is back a minute from now.",
      },
      {
        ref: "portfolio-rank:pipeline/gemini.mjs:391-409",
        q: "Say portfolio-rank's nightly run asks Google's AI hundreds of questions, and one night every second answer is a 503. Which line keeps the retries of the whole night within a limit?",
        right: [401],
        hint: "Most of these lines only know about the question in hand. Which one counts across all of them?",
        why: [
          "Line 401 takes one retry out of a budget for the whole night, which is 20. When the budget is empty it throws an error, and the rest of the work waits for tomorrow. Without it, each question could be tried 4 times, at a service that's already overloaded.",
          "Line 400 picks the wait: 10, 30, then 60 seconds, each up to a fifth shorter or longer at random. A wrong key or a bad request never gets this far. Those stop at once.",
          "The run has a **circuit breaker** too. After 5 failed questions in a row, it ends that part of the night.",
          "Google's SRE book sets the budget as a share: a client may retry while retries are under 10% of its requests. With 3 tries for each request, the load can grow to nearly 3 times the normal. The budget keeps it at about 1.1 times.",
        ],
        verdict: "well",
        gave: "When the budget is gone, the whole night stops. On a bad night most of the work waits a day, even if Google is fine again an hour later.",
      },
      {
        ref: "comms-hub:worker/src/voicemail.ts:210-224",
        q: "Someone leaves a voicemail while the email service is down for a minute. Which line is the last try that email ever gets?",
        right: [215],
        hint: "Count the tries. Then ask who would call this again after it has returned.",
        why: [
          "It tries twice, a second apart. That gets past a hiccup and nothing longer. When line 215 fails as well, line 220 writes a log line and line 222 returns **failed**. By then the phone company has been told that this event is done, so it won't send it again.",
          "Line 221 frees the email so that a later try could send it. There is no later try. The recording is still on the call's page, but the owner never gets the email.",
        ],
        verdict: "partly",
        gave: "It was a choice. An error here would also send the event to the backup Worker, and the comment above the function says so. A queue would give both: a quick answer, and tries that last for hours.",
      },
    ],
  },

  load: {
    q: "Say portfolio-rank grades 4 new sites a night, with one question each to Google's AI. On a bad night, 1 question in 10 gets a 503, and works the second time. With 100 times the sites, which of its limits gives out first on such a night?",
    hint: "Work out what 400 sites need on that night: how many retries, how many requests, and how many minutes.",
    right: "budget",
    why: [
      "1 site in 10 needs a retry, and the night has 20 retries. They're gone after about 200 sites, which is 50 times. The next 503 ends the whole night, although Google still answers 9 questions in 10.",
      "The budget is there for a bad night. But 20 is a fixed number, so it gets tighter as the work grows. Google's own rule is a share. Here, 40 retries in 440 requests are 9%, and a limit of 10% would let them through.",
      "How often Google says no decides the order. Over two days in November, the project's log counted 1 in 18. At that rate the cap of 300 requests goes first, at about 71 times.",
    ],
    next: [
      "Make the budget a share: 1 retry for every 10 requests, and at least 20 a night.",
      "When it's used up, stop the retries and not the night. A site that fails then waits for tomorrow, and 5 failures in a row still stop the grading.",
      "Then raise the cap of 300 requests. It's the next to go, at about 68 times.",
    ],
    model: {
      name: "portfolio-rank",
      calm: "Nothing is close to its limit yet.",
      base: { label: "Say this many new sites come in a night:", unit: "new sites a night", grows: "the new sites", value: 4, min: 2, max: 20, step: 1 },
      notes: "Shows a night when 1 question in 10 gets a 503. Assumes that Google answers fast enough for 8 questions a minute, and that nothing else in the night needs a retry. In December 2026 the AI part of the run was paused.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 4 },
        nodes: {
          sites: { name: "New sites", sub: "one question each", at: [0, 0], small: [0, 0], outside: true },
          cap: { name: "Request cap", at: [1, 0], small: [0, 1], fill: 0 },
          hour: { name: "One hour", at: [2, 0], small: [0, 2], fill: 0 },
          google: { name: "Google's AI", sub: "1 in 10 fails", at: [3, 0], small: [0, 3], outside: true },
          budget: { name: "Retry budget", at: [2, 1], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "in", from: "sites", to: "cap" },
          { id: "wait", from: "cap", to: "hour" },
          { id: "ask", from: "hour", to: "google" },
          { id: "busy", from: "google", to: "budget", label: "503", kind: "thin", way: "down", smallWay: "across" },
          { id: "again", from: "budget", to: "cap", label: "again", kind: "thin", way: "across", smallWay: "down" },
        ],
      },
      flow: [
        { link: "in" },
        { link: "wait" },
        { link: "ask" },
        { link: "busy", chance: 0.1 },
        { link: "again", next: [] },
      ],
      parts: {
        budget: {
          name: "The retry budget",
          what: "20 retries a night",
          use: (sites) => sites / 10 / 20,
          sub: (sites, u) => `${SD.num(Math.min(20, u * 20), 1)} of 20 a night`,
          broke: "After about 200 sites, all 20 retries are used up. The next 503 ends the night, and every site that's left waits for tomorrow.",
          fix: "Make it a share of the requests",
        },
        cap: {
          name: "The request cap",
          what: "300 requests a night",
          use: (sites) => (sites * 1.1) / 300,
          sub: (sites, u) => `${SD.num(Math.min(300, u * 300))} of 300 a night`,
          no: "It does give out, at about 68 times. A retry counts as a request too, so 273 sites fill the 300. But on a bad night something else is used up before that.",
          broke: "The grading may send 300 requests a night, and a retry counts as one. After 273 sites, the rest wait for tomorrow.",
          fix: "Raise the cap",
        },
        hour: {
          name: "The hour",
          what: "8 requests a minute",
          use: (sites) => (sites * 1.1) / 8 / 60,
          sub: (sites, u) => `${SD.num(Math.min(60, u * 60), 1)} of 60 minutes`,
          no: "At 100 times it's 440 requests. At 8 a minute they take 55 minutes, so they just fit.",
          broke: "The grading has 60 minutes. At 8 requests a minute that's 480, and the rest wait for tomorrow.",
          fix: "Give it a second hour",
        },
      },
    },
  },

  recall: [
    {
      q: "A service is overloaded and answers 503. All its clients try again at once. What does that do?",
      choices: [
        { text: "It adds load, so the service stays down for longer", right: true },
        { text: "It helps, because sooner or later one of the tries gets through", hint: "One client's try might. What do all of them together do to the service?" },
        { text: "Nothing, because saying no costs the service nothing", hint: "Somebody has to read the request and write the answer. What if that's all it has time for?" },
      ],
      why: "Even a no takes work. With enough tries, all of the service's time goes on saying no, and the outage outlives the fault that began it.",
    },
    {
      q: "1,000 clients lose their connection in the same second. Each waits 1, 2, 4, then 8 seconds between tries. What's missing?",
      choices: [
        { text: "A random part in each wait", right: true },
        { text: "A longer first wait, so the server has time to get up", hint: "Then at what moment do the 1,000 of them come back?" },
        { text: "More tries for each client", hint: "Each try arrives with 999 others. Does another one change that?" },
        { text: "A cap on the wait, so nobody waits for minutes", hint: "That brings the crowd back more often. Does it make the crowd smaller?" },
      ],
      why: "They failed together, so with equal waits they come back together, again and again. The random part spreads them out without making anyone wait longer on average.",
    },
    {
      q: "Which of these failures is worth trying again, with nothing changed?",
      choices: [
        { text: "503: the service is busy", right: true },
        { text: "400: the request makes no sense", hint: "What would be different the second time?" },
        { text: "401: the key is wrong", hint: "Who has to do something before this can work?" },
        { text: "404: there's no such customer", hint: "Will there be one in two seconds?" },
      ],
      why: "Busy passes. A bad request, a wrong key or a missing customer gives the same answer every time, until someone changes something.",
    },
    {
      q: "The app, the API and the database client each make up to 4 tries. The database is down. How many tries can one click cause at the database?",
      choices: [
        { text: "64", right: true },
        { text: "12", hint: "That adds the layers up. What does each of the API's tries set off in the layer below?" },
        { text: "4", hint: "That's one layer. What happens when all 4 of those fail, one layer up?" },
      ],
      why: "4 times 4 times 4. Each layer multiplies the one above it, so pick one layer to do the trying.",
    },
    {
      q: "A job has failed its 8th and last try. What should happen to it?",
      choices: [
        { text: "It's put aside, and someone gets an alert", right: true },
        { text: "It's written to the log, with the reason and the time", hint: "Who reads the log tonight?" },
        { text: "It keeps trying, once an hour, until it works", hint: "Some jobs can never work. How many of those will there be in a year?" },
        { text: "It's deleted, because 8 tries prove that it can't work", hint: "What if the other side was down for longer than 8 tries last?" },
      ],
      why: "After the last try the work still matters to somebody. A dead-letter queue keeps it, and the alert is what makes it more than a place to forget things.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "Every evening at 6, a clinic's app texts tomorrow's patients through an outside service. Tonight 89 of the 200 texts failed. Which rule do you give the code?",
    facts: [
      "40 got 503: the service is busy.",
      "30 got 429: too many requests, try again in 60 seconds.",
      "12 got no answer within 10 seconds.",
      "5 got 400: the phone number has a digit missing.",
      "2 got 403: this person asked for no more texts.",
      "The first appointment is at 8 in the morning, and nobody wants a text after 9 at night.",
    ],
    options: [
      { text: "Try all 89 again, five times, with waits that double", reply: "It's one simple rule. But 7 of them can't work however often you ask. They look like bad luck until the fifth try, and the front desk finds out hours late that a number is wrong." },
      { text: "Try the 503s, 429s and silent ones again, and give the other 7 to the front desk now", reply: "Each failure gets what it needs: time for the ones that pass, and a person for the ones that don't." },
      { text: "Try the 503s and 429s again, and leave the silent ones, because those may have gone out", reply: "You're right that they may have. But then up to 12 people hear nothing, and nobody knows which. Put a key on each text, and asking again is safe." },
      { text: "Stop the job and have someone look at the list", reply: "Nothing gets sent twice. But 82 of these would very likely have gone out on their own within minutes, and now someone has to work through them this evening." },
    ],
    best: 1,
    points: [
      "Said which failures can pass on their own and which can't.",
      "Noticed that a silent one may already have gone out, so it needs a key.",
      "Waited the 60 seconds that the 429 asked for.",
      "Gave the waits a random part, or a reason why they don't need one here.",
      "Gave a number of tries, and said the tries stop by 9.",
      "Said who hears about the ones that never went out.",
    ],
    model: [
      "The 503s and the silent ones can pass, so I'd try those again after 1 minute, then 2, 4, 8 and 16, each a bit random. After that, every half hour. That's about nine tries by 9. The 429s told me when to come back, so I'd wait at least the 60 seconds. Every text has a key, because a silent one may have gone out already.",
      "The 5 wrong numbers and the 2 people who said no go to the front desk right away. More tries can't fix those.",
      "At 9 I'd stop, and whoever is left goes on the same list, so someone can call them first thing in the morning. What I give up is certainty: a few people hear late, or by phone. I'd watch the length of that list, and get an alert when it's over 10.",
    ],
  },

  say: {
    question: "A service you depend on returns errors for five minutes. What does your code do?",
    push: "Now a thousand copies of your code do the same thing. What does the service see when it comes back?",
    points: [
      "Told failures that can pass (timeouts, 429, 5xx) from ones that can't.",
      "Gave the waits as numbers that grow, such as 1, 2, 4 seconds, up to a longest one.",
      "Added a random part, and said why: everyone failed in the same moment.",
      "Added up the tries, and said whether they outlast the five minutes.",
      "Said where the work goes after the last try, and who finds out.",
      "Said that a retry must be safe to repeat, because the first one may have worked.",
      "Named what it costs: people wait longer, or some work is given up.",
    ],
    model: [
      "First I'd look at the error. A timeout, a 429 or a 5xx can pass, so I try again. A 400 won't, so that goes straight to someone who can fix it. The first try may have worked without my hearing about it, so every try carries the same key.",
      "I'd wait 1 second, then 2, 4, 8, up to a minute, each with a random part. Ten tries like that last 4 minutes, so they'd give up a minute too early. For work that matters I'd use a queue, with tries that go on for hours. If a person is waiting on the page, I'd try once more and then tell them.",
      "With a thousand copies, the random part matters most. They all failed in the same moment, and without it they'd all come back in the same moment. I'd also stop retrying when more than about 10% of my requests are retries. Then the service sees close to its normal load when it comes back.",
      "What's left after the last try goes to a dead-letter queue. I'd alert on its length. The price is that some work is late, and some needs a person.",
    ],
  },
};
