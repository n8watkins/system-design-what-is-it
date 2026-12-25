SD.snippet(
  "standard:replication-settings",
  "postgresql.conf",
  `
# The main copy. copy_a and copy_b follow it.

wal_level = replica
max_wal_senders = 5
wal_sender_timeout = 60s
wal_keep_size = 4GB

synchronous_commit = on
synchronous_standby_names = 'ANY 1 (copy_a, copy_b)'

max_connections = 200
shared_buffers = 4GB
`,
);

SD.snippet(
  "standard:read-after-save",
  "profile.ts",
  `
const STAY_MS = 5_000;

export async function rename(req: Request, res: Response) {
  await main.query("UPDATE people SET name = $1 WHERE id = $2", [req.body.name, req.user.id]);
  res.cookie("saved_at", String(Date.now()), { maxAge: STAY_MS });
  res.redirect("/profile");
}

/** Where this person's reads go. */
function source(req: Request) {
  const savedAt = Number(req.cookies.saved_at ?? 0);
  if (Date.now() - savedAt < STAY_MS) return main;
  return nearestCopy;
}

export async function profile(req: Request, res: Response) {
  const { rows } = await source(req).query("SELECT name FROM people WHERE id = $1", [req.user.id]);
  res.render("profile", rows[0]);
}
`,
);

SD.lessons.replication = {
  title: "Replication",
  ask: "What happens when the database dies?",
  from: "A standard example.",
  minutes: 40,

  guess: {
    scene: "You post a comment. The app writes it to the database, then says **saved**. The page reloads, built fresh from the database, and your comment isn't there. You refresh a second later, and now it is.",
    q: "What most likely happened?",
    hint: "First came a write, then a read. How could the read miss it, and find it a second later?",
    choices: [
      { text: "The app said saved before the database had written the comment down", hint: "It waited. Your comment was in the database before you saw **saved**. So where did the page look for it?" },
      { text: "The page came from a copy of the database that was a moment behind", right: true },
      { text: "The database was too busy, so it left your comment out", hint: "A busy database makes you wait, or gives you an error. It doesn't leave rows out." },
      { text: "Your browser showed you the old page it had kept", hint: "That's the first thing to rule out. Here the page was built fresh on the server both times." },
    ],
    why: "Many apps keep copies of the database on other machines and read from them to go faster. A copy hears about each save a moment after the main one does. Most people never notice. The one who does is usually the person who just pressed save.",
  },

  sim: {
    intro: "One main copy takes every save and passes it on to two others. Everything runs ten times slower than real life, so you can watch it. Break it, make it safe, then find out what safe costs.",
    goals: [
      ["stale", "Save something, read it back, and don't see it."],
      ["lost", "Lose a save after the app said it was saved."],
      ["kept", "Kill the main copy while a save is still on its way to the others, and lose nothing that said saved."],
      ["hang", "Get a save stuck, with the main copy working fine."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "You, a main copy of the data, and two copies that follow it",
          board: {
            cols: 3,
            rows: 2,
            small: { cols: 2, rows: 3 },
            nodes: {
              you: { name: "You", at: [0, 0], small: [0, 0], outside: true },
              main: { name: "Main copy", at: [1, 0], small: [0, 1] },
              a: { name: "Copy A", at: [0, 1], small: [1, 0] },
              b: { name: "Copy B", at: [2, 1], small: [1, 2] },
            },
            links: [
              { id: "ask", from: "you", to: "main", label: "saves" },
              { id: "near", from: "you", to: "a", label: "reads" },
              { id: "toA", from: "main", to: "a", way: "down", smallWay: "across", shift: [-16, 0], smallShift: [-12, 0], label: "behind" },
              { id: "toB", from: "main", to: "b", way: "down", smallWay: "across", shift: [16, 0], smallShift: [12, 0], label: "behind" },
            ],
          },
        },
        (rig) => {
          const { board } = rig;
          const LAGS = [50, 100, 200, 500, 1000, Infinity];
          const FAR = 40; // ms one way between you and the main copy
          const NEAR = 10; // ms one way between you and Copy A
          const BACK = 30; // ms for a copy's answer to reach the main copy
          const SLOW = 100; // ms that pass in one second on the screen
          const LINE = { a: "toA", b: "toB" };
          let clock, jobs, saves, held, sending, last, alive, asking, stuck, shown, random;

          const table = rig.table(["Save", "The app said", "ms", "Who has it"], "What became of each save, and how long it took");
          // It grows as you save, so it goes last, where it can't push the buttons away.
          rig.el.append(rig.el.querySelector("table"));
          const lag = rig.add(
            SD.slider({
              label: "The copies are",
              min: 0,
              max: LAGS.length - 1,
              value: 3,
              show: (v) => (LAGS[v] === Infinity ? "cut off" : `${span(LAGS[v])} behind`),
              onchange: changeLag,
            }),
          );
          const where = rig.add(
            SD.segment({
              label: "Reads go to",
              value: "main",
              options: [["main", "Main copy"], ["a", "Copy A"]],
              onchange: (v) => {
                lines();
                if (v === "a") rig.say("Copy A is near you. It answers in 20 ms.");
                else rig.say(alive ? "The main copy is far from you. It answers in 80 ms." : "The main copy is dead. It can't answer until a copy takes over.");
              },
            }),
          );
          const wait = rig.add(
            SD.toggle({
              label: "Wait for a copy before saying saved",
              onchange: (on) => {
                if (!on) saves.filter((s) => !s.sure && held.main.includes(s.id)).forEach(confirm);
                rig.say(on ? "From now on, saved means that a copy has it too." : "From now on, saved means that the main copy has it.");
              },
            }),
          );

          function span(ms) {
            return ms === 1000 ? "1 second" : `${ms} ms`;
          }
          const cut = () => LAGS[lag.value] === Infinity;
          const named = (list) => {
            const ids = list.map((s) => s.id);
            return ids.length === 1 ? `Save ${ids[0]}` : `Saves ${ids.slice(0, -1).join(", ")} and ${ids[ids.length - 1]}`;
          };
          const some = (list, one, many) => (list.length > 1 ? many : one);
          const told = (s) => s.took !== undefined;
          const copied = (s) => held.a.includes(s.id) || held.b.includes(s.id);

          /* Everything takes time: a dot to watch, and what happens when it gets there. */
          function travel(link, ms, look, then) {
            const job = { at: clock + ms, then, dot: board.send(link, { time: ms / SLOW + 0.05, ...look }) };
            jobs.push(job);
            return job;
          }
          function drop(list) {
            for (const job of list) {
              if (!jobs.includes(job)) continue;
              jobs = jobs.filter((j) => j !== job);
              job.dot.stop = 0;
            }
          }

          /* The main copy passes saves on, in order. */
          function pass(to, ids) {
            if (cut() || !ids.length) return;
            const ms = Math.max(LAGS[lag.value] * (0.75 + random() / 2), last[to] + 5 - clock);
            last[to] = clock + ms;
            sending.push(
              travel(LINE[to], ms, { text: ids.length === 1 ? String(ids[0]) : `+${ids.length}` }, () => {
                held[to].push(...ids);
                if (wait.on) report(to);
              }),
            );
          }
          /* A copy tells the main copy what it has. */
          function report(to) {
            const news = saves.filter((s) => !s.sure && held[to].includes(s.id));
            if (news.length) sending.push(travel(LINE[to], BACK, { back: true, tone: "good" }, () => news.forEach(confirm)));
          }
          function catchUp() {
            for (const to of ["a", "b"]) {
              pass(to, held.main.filter((id) => !held[to].includes(id)));
              if (wait.on && !cut()) report(to);
            }
          }
          /* Forget what's on its way to the copies. */
          function forget() {
            drop(sending);
            sending = [];
            last = { a: clock, b: clock };
          }

          function save() {
            if (!alive) return rig.say("Nobody is taking saves. Wait for a copy to take over.");
            const s = { id: saves.length + 1, sent: clock };
            saves.push(s);
            board.set("you", { sub: `saving ${s.id}` });
            s.job = travel("ask", FAR, { text: String(s.id) }, () => {
              held.main.push(s.id);
              pass("a", [s.id]);
              pass("b", [s.id]);
              if (!wait.on) confirm(s);
            });
          }
          /* The main copy says saved. */
          function confirm(s) {
            if (s.sure) return;
            s.sure = true;
            s.safe = copied(s);
            travel("ask", FAR, { back: true, tone: "good", text: String(s.id) }, () => {
              s.took = Math.round(clock - s.sent);
              board.set("you", { sub: `told: ${s.id} is saved` });
              if (alive) rig.say(`The app says **saved** after ${SD.num(s.took)} ms. ${copied(s) ? "A copy has it too." : "Right now only the main copy has it."}`);
            });
          }

          function read() {
            const near = where.value === "a";
            if (!near && !alive) return rig.say("The main copy doesn't answer. Copy A still would.");
            const sent = clock;
            const [from, link, ms] = near ? ["a", "near", NEAR] : ["main", "ask", FAR];
            const go = (look, then) => asking[from].push(travel(link, ms, { tone: "b", text: "?", ...look }, then));
            go({}, () => {
              const seen = [...held[from]];
              go({ back: true }, () => {
                board.set("you", { sub: seen.length ? `sees ${seen.slice(-5).join(" ")}` : "sees nothing" });
                const who = `${near ? "Copy A" : "The main copy"} answers in ${Math.round(clock - sent)} ms.`;
                const missing = saves.filter((s) => told(s) && s.sent + s.took <= sent && !s.gone && !seen.includes(s.id));
                const lost = saves.slice(-5).filter((s) => told(s) && s.gone);
                if (missing.length) {
                  reach("stale");
                  rig.say(`${who} **${named(missing)} ${some(missing, "isn't", "aren't")} there**, and the app had already said saved.`);
                } else if (!saves.length) rig.say(`${who} There's nothing in it yet.`);
                else if (lost.length) rig.say(`${who} ${named(lost)} ${some(lost, "isn't", "aren't")} there and won't come back. Only the dead machine had ${some(lost, "it", "them")}.`);
                else if (!alive) rig.say(`${who} The main copy is dead, so for now this is all there is.`);
                else if (!near) rig.say(`${who} It's never behind.`);
                else if (held.main.some((id) => !seen.includes(id))) rig.say(`${who} It's behind, but only by saves the app hadn't confirmed when you asked.`);
                else rig.say(`${who} It has caught up with the main copy.`);
              });
            });
          }

          function kill() {
            if (!alive) return rig.say("It's already dead. A copy takes over in a moment.");
            const early = saves.filter((s) => !s.sure && !held.main.includes(s.id));
            if (!held.main.length && !early.length) return rig.say("There's nothing to lose yet. Save something first.");
            alive = false;
            // What could go wrong this time. A save that came through an earlier crash has had its verdict.
            const risky = saves.filter((s) => !s.settled && held.main.includes(s.id) && !(held.a.includes(s.id) && held.b.includes(s.id)));
            held.main = [];
            forget();
            drop([...asking.main, ...saves.map((s) => s.job)]);
            for (const s of saves) if (!s.sure) s.sure = s.silent = true;
            board.set("main", { state: "down", sub: "dead" });
            lines();
            rig.say("The main copy is dead, and so is everything it was still sending to the others. A copy will take over. In real life that takes much longer than it does here.");
            jobs.push({ at: clock + 300, then: () => takeOver(risky, early), dot: {} });
          }

          /* The copy with the most moves up, and a new machine takes its old place. */
          function takeOver(risky, early) {
            const to = held.a.length > held.b.length ? "a" : "b";
            held.main = held[to];
            held[to] = [];
            alive = true;
            drop(asking[to]);
            forget();
            catchUp();
            lines();
            const gone = saves.filter((s) => !s.gone && !held.main.includes(s.id));
            for (const s of gone) s.gone = true;
            for (const s of saves) if (!s.gone) s.settled = true;
            const broken = gone.filter(told);
            const lucky = risky.filter((s) => !s.gone && !s.safe && !s.silent);
            const spared = risky.filter((s) => !s.gone && s.silent);
            const name = `Copy ${to.toUpperCase()}`;
            const start = `${name} takes over, and an empty machine fills its old place.`;
            if (broken.length) {
              reach("lost");
              rig.say(`${start} **${named(broken)} ${some(broken, "is", "are")} gone, and the app had said saved.** Only the dead machine had ${some(broken, "it", "them")}.`);
            } else if (lucky.length) {
              rig.say(`${start} Nothing that said saved is gone, but ${named(lucky).toLowerCase()} got lucky. The app said saved before any copy had ${some(lucky, "it", "them")}.`);
            } else if (risky.length) {
              reach("kept");
              const but = "but the app never said saved, so it can ask you to try again.";
              rig.say(`${start} **Nothing that said saved is gone.** ${gone.length ? `${named(gone)} ${some(gone, "is", "are")}, ${but}` : spared.length ? `${named(spared)} got through too, though the app never got to say so.` : "The app only said it once a copy had the save."}`);
            } else if (early.length) rig.say(`${start} ${named(early)} never reached the main copy, so the app never said saved. Try it a moment later, while a save is on its way to the copies.`);
            else rig.say(`${start} Nothing that said saved is gone, because ${name} had it all. Try it while a save is still on its way to the copies.`);
          }

          function changeLag() {
            forget();
            if (alive) catchUp();
            lines();
            if (!cut()) rig.say(`A save reaches the copies about ${span(LAGS[lag.value])} after the main copy has it.`);
            else if (!alive) rig.say("The copies are cut off. The one that takes over will have nobody to pass saves on to.");
            else rig.say(wait.on ? "The copies are cut off. Save something, and see what the app says." : "The copies are cut off. Saves still work, but from now on only one machine has them.");
          }

          function lines() {
            const near = where.value === "a";
            board.line("ask", alive ? "" : "bad", near ? "saves" : "saves, reads");
            board.line("near", near ? "" : "off", near ? "reads" : "");
            for (const id of ["toA", "toB"]) board.line(id, !alive ? "off" : cut() ? "bad" : "", cut() ? "cut off" : `${span(LAGS[lag.value])} behind`);
          }

          function show() {
            const list = (ids) => (ids.length ? `has ${ids.slice(-5).join(" ")}` : "has nothing");
            if (alive) board.set("main", { state: saves.some((s) => !s.sure && held.main.includes(s.id)) ? "busy" : "ok", sub: list(held.main) });
            for (const id of ["a", "b"]) board.set(id, { state: cut() ? "idle" : held[id].length < held.main.length ? "busy" : "ok", sub: list(held[id]) });
            const rows = saves.slice(-5).map((s) => {
              const has = [["main", "main"], ["a", "A"], ["b", "B"]].filter(([id]) => held[id].includes(s.id)).map(([, name]) => name);
              const waiting = !told(s) && !s.silent;
              return {
                cells: [String(s.id), told(s) ? "saved" : waiting ? "nothing yet" : "no answer", told(s) ? SD.num(s.took) : waiting ? SD.num(Math.floor((clock - s.sent) / 10) * 10) : "", has.join(", ") || (waiting && alive ? "on its way" : "nobody")],
                tone: told(s) && !has.length ? "bad" : waiting && clock - s.sent > 400 ? "warn" : "",
              };
            });
            const now = JSON.stringify(rows);
            if (now !== shown) table(rows);
            shown = now;
          }

          function reset() {
            clock = 0;
            jobs = [];
            saves = [];
            held = { main: [], a: [], b: [] };
            sending = [];
            last = { a: 0, b: 0 };
            alive = true;
            asking = { main: [], a: [], b: [] };
            stuck = null;
            random = SD.random(5);
            board.set("you", { sub: "saves and reads" });
            lines();
            show();
            rig.say("Press **Save something**, then **Read it back**.");
          }

          rig.button("Save something", save, true);
          rig.button("Read it back", read);
          rig.button("Kill the main copy", kill);
          reset();
          return {
            tick(dt) {
              const end = clock + dt * SLOW;
              for (;;) {
                const next = jobs.filter((j) => j.at <= end).sort((x, y) => x.at - y.at)[0];
                if (!next) break;
                jobs = jobs.filter((j) => j !== next);
                clock = next.at;
                next.then();
              }
              clock = end;
              const waiting = wait.on && cut() && saves.find((s) => !s.sure && held.main.includes(s.id) && clock - s.sent > 400);
              if (waiting && !stuck) {
                reach("hang");
                rig.say(`**Save ${waiting.id} is stuck.** The main copy has it and works fine. But the app promised to wait for a copy, and no copy can answer.`);
              }
              stuck = waiting;
              show();
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "Data on one machine dies with that machine. So you keep copies on others. The catch is that a copy is always a little behind. That gap can show people an old answer, and it can lose a save.",
    body: [
      "This is **replication**. One main copy takes every save and passes it on. Normally it says saved as soon as it has the save itself, and the copies hear a moment later. That's **asynchronous**, and it's what Postgres does unless you tell it not to. The gap is usually under a second. When a copy can't keep up, it can grow to hours.",
      "Read from a copy right after you save, and your own save may not be there. That's cheap to fix: for a few seconds after someone saves, send that person's reads to the main copy. Everyone else can have a page that's a second old.",
      "When the main copy dies, saves that the app has already confirmed can be gone. To stop that, the main copy waits until another machine has the save before it says saved. That's **synchronous**, and the simulation's table shows the price. Every save waits for the trip to a copy and back.",
      "And when no copy can answer, saves stop, though the main copy is fine. So have two copies and wait for whichever answers first. Put one of them close by, in another building, so the trip is usually short.",
      "Someone also has to decide that the main copy is dead. If it was only cut off, it may hold saves that no other machine has. In 2018 GitHub lost a connection for 43 seconds, and the site wasn't right again for 24 hours.",
    ],
    draw: {
      caption: "Two copies with two different jobs. A save waits for whichever answers first, and on most days that's the close one.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 2 },
        nodes: {
          app: { name: "App", at: [0, 0], small: [0, 0], outside: true },
          main: { name: "Main copy", sub: "takes every save", at: [1, 0], small: [0, 1] },
          safe: { name: "Copy 1", sub: "another building", at: [2, 0], small: [1, 1] },
          near: { name: "Copy 2", sub: "near the readers", at: [1, 1], small: [1, 0] },
        },
        links: [
          { from: "app", to: "main", label: "saves" },
          { from: "main", to: "safe", label: "answers first", smallLabel: "first" },
          { from: "main", to: "near", kind: "thin", label: "answers later", smallLabel: "later", smallWay: "jog", smallShift: [-18, 14], labelSide: 1 },
          { from: "app", to: "near", kind: "thin", label: "reads", way: "down", smallShift: -12 },
        ],
      },
    },
    words: [
      ["Primary and replica", "The usual names for the main copy and the copies that follow it. You'll also hear leader and follower."],
      ["Replication lag", "How far behind the main copy a copy is, in time."],
      ["Failover", "Putting a copy in the main one's place after it dies."],
      ["RPO", "Recovery point objective: the most data you'll accept losing, as a length of time. A copy that runs half a second behind gives you half a second."],
    ],
    gave: "You pay for more machines, and you choose for every save: quick with a small window of loss, or safe and slower. Copies don't make saves any faster, because every copy has to make every save. And a copy isn't a backup. Delete the wrong rows, and a moment later the copies have deleted them too.",
    line: "I'd keep one main copy and two others, in different buildings. A save counts once either of the two has it, which costs one short trip. Reads can go to a copy, except your own right after a save. If both copies are out of reach, saves stop, and I'd accept that for orders and not for likes.",
    sources: [
      ["Postgres on standby servers", "https://www.postgresql.org/docs/current/warm-standby.html"],
      ["GitHub's report on its 2018 outage", "https://blog.github.com/news-insights/company-news/oct21-post-incident-analysis/"],
      ["D1 read replication", "https://developers.cloudflare.com/d1/best-practices/read-replication/"],
      ["D1 limits", "https://developers.cloudflare.com/d1/platform/limits/"],
      ["R2 pricing", "https://developers.cloudflare.com/r2/pricing/"],
    ],
  },

  code: {
    intro: "The first two are standard examples. The third is from comms-hub, and it's a second copy of another kind.",
    items: [
      {
        ref: "standard:replication-settings",
        q: "Delete one line here, and a crash can lose a save that a customer was told about. Which line?",
        right: [9],
        hint: "Deleting line 8 changes nothing, because `on` is the default. So what else makes this machine wait before it says saved?",
        why: [
          "With line 9, Postgres waits until `copy_a` or `copy_b` has the save on its own disk before it says saved. Without it there's nobody to wait for, and saved means that one machine has it.",
          "Line 8 is the tempting one. On its own it only waits for this machine's disk, and it's on by default.",
          "The two names matter as well. With a single name in the list, that one machine going down would stop every save.",
        ],
        gave: "Every save now takes at least one trip to a copy and back.",
      },
      {
        ref: "standard:read-after-save",
        q: "Tonight a big import runs, and the copies fall 30 seconds behind. People change their name, look again after 10 seconds, and see the old one. Which line holds the guess that's wrong tonight?",
        right: [1, 12, 5],
        hint: "For a moment after a save, this code asks the main copy. What does it believe about the copies once that moment is over?",
        why: [
          "Line 1 guesses that a copy is never more than 5 seconds behind, and lines 5 and 12 both go by that number. On a normal day it's plenty. Tonight it isn't, so after 5 seconds line 12 lets people through to a copy that hasn't heard their new name.",
          "A firmer way is to remember how far along the main copy was when they saved, and only use a copy that has got that far. In Postgres 19 a copy can wait for that with `WAIT FOR LSN`. D1 gives you a bookmark for it.",
        ],
        gave: "The main copy answers that person's reads for 5 seconds after each save. And the cookie sits in one browser, so their phone can still show the old name.",
      },
      {
        ref: "comms-hub:worker/src/backup.ts:350-363",
        q: "This runs every 15 minutes and copies the database to a file somewhere else. Which line decides that the newest copy can be almost a day old?",
        right: [359, 353, 358, 360],
        hint: "It runs 96 times a day. What sends it home most of those times?",
        why: [
          "The job names each copy after its day, on line 353. Once today's is marked ok, line 359 ends every later run. If these files were all you had left at 2:59 in the morning, almost 24 hours of calls would be gone. That's how far behind this copy runs. A live one is usually less than a second behind.",
          "The job already comes by every 15 minutes, so a copy every hour would be a small change. The price is reading every row 24 times a day instead of once. And it keeps 14 copies, so you could only go back 14 hours.",
          "It can do one thing a live copy can't. Delete the wrong calls at noon, and a live copy deletes them too. This file still has them. D1 keeps a history of its own, 30 days on the paid plan, and that can undo a wrong delete too. But the project's notes say it can't bring back a deleted database.",
        ],
        verdict: "partly",
        gave: "One copy a night is cheap, and no call ever waits for it. It gives up everything since 3 in the morning, and nothing takes over by itself. A person has to run the restore.",
      },
    ],
    missing: "None of your projects has a second database that follows the first and can take over. They keep their rows in D1 or Turso, and trust the provider to keep those databases alive. At this size that's a fair choice. In an interview, say it before they find it, and say what would make you change it.",
  },

  load: {
    q: "comms-hub's database held 400 KB on December 9. Now it gets 100 times the calls. Say the data grows with them, to 40 MB. Which part gives out first?",
    hint: "40 MB is little to store. Which of these has to do more with it than store it?",
    right: "copy",
    why: [
      "The copy gives out. The job reads the whole database into memory to write one file, and a Worker has 128 MB of memory. So the code refuses a database over 20 MB, and that's 50 times today's.",
      "The database itself is nowhere near full. On the paid plan D1 takes 10 GB, which is 25,000 times today's. So the first thing to go is the thing you'd need on the day the database dies.",
      "At least it doesn't go quietly. comms-hub emails you at 14 MB, at 18 MB, and after two nights without a copy. That works because the code says no by itself. A run that simply ran out of memory would never get to send an email.",
    ],
    next: [
      "Copy only what changed since last night, which is a small part of it. The price: to restore, you need every piece, so you have to test that they fit together.",
      "Or let D1 do the export, which is the plan in the project's own notes. That needs a key that can read the whole database, and somewhere to keep it.",
      "Then ask how much you can stand to lose. If these files are all that's left, it can be a day of calls. A database with a live copy that takes over would lose about a second. The price is a second machine, and a switch you have to practice.",
    ],
    model: {
      name: "comms-hub and its nightly copy",
      calm: "Nothing is close to its limit. The whole database still fits in one small file.",
      base: { label: "Say the database holds this many KB today:", unit: "KB", grows: "the data", value: 400, min: 100, max: 1000, step: 50 },
      notes: "Assumes the paid plan, and data that grows with the calls. 400 KB is from the project's own notes. The 14 files are counted before they're compressed. Recordings and app builds share R2's free 10 GB, and they aren't counted here.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          calls: { name: "Calls", at: [0, 0], small: [0, 0], outside: true },
          hub: { name: "comms-hub", at: [1, 0], small: [0, 1], state: "ok" },
          db: { name: "Database", at: [2, 0], small: [1, 1], fill: 0 },
          copy: { name: "Nightly copy", at: [2, 1], small: [1, 2], fill: 0 },
          files: { name: "14 files", at: [1, 1], small: [0, 2], fill: 0 },
        },
        links: [
          { id: "ring", from: "calls", to: "hub" },
          { id: "write", from: "hub", to: "db" },
          { id: "read", from: "db", to: "copy", kind: "thin" },
          { id: "keep", from: "copy", to: "files", kind: "thin" },
        ],
      },
      flow: [
        { link: "ring", next: [1] },
        { link: "write", next: [2] },
        { link: "read", next: [3], chance: 0.15 },
        { link: "keep", next: [] },
      ],
      parts: {
        copy: {
          name: "The nightly copy",
          what: "one file a night",
          use: (kb) => kb / 20000,
          sub: (kb) => `${SD.num(kb / 1000, kb < 10000 ? 1 : 0)} of 20 MB`,
          broke: "The job holds the whole database in memory to write the file, so the code stops at 20 MB. From this night on, there's no new copy.",
          fix: "Copy only what's new",
        },
        db: {
          name: "The database",
          what: "one D1 database",
          use: (kb) => kb / 10e6,
          sub: (kb) => `${SD.num(kb / 1000, kb < 10000 ? 1 : 0)} MB of 10 GB`,
          no: "At 100 times it holds 40 MB. On the paid plan one D1 database can hold 10 GB, so it's less than half a percent full.",
          broke: "One D1 database holds 10 GB on the paid plan, and no more.",
          fix: "Split the calls over several databases",
        },
        files: {
          name: "The saved files",
          what: "the last 14 nights",
          pays: true,
          use: (kb) => (kb * 14) / 10e6,
          sub: (kb) => `${SD.num((kb * 14) / 1000, kb < 700 ? 1 : 0)} MB of 10 GB`,
          no: "14 files of 40 MB are 560 MB, before they're compressed. R2 keeps the first 10 GB for free.",
          broke: "The files have grown past the 10 GB that R2 keeps for free. They still work, and now they cost money.",
          fix: "Keep fewer nights",
        },
      },
    },
  },

  recall: [
    {
      q: "One main copy of the data takes every save, and two others follow half a second behind. The app says saved without waiting for them. The main copy dies. What happened to the last half second of saves?",
      choices: [
        { text: "The other two have them, because a copy holds everything", hint: "What does half a second behind mean for a save made just before the crash?" },
        { text: "They're gone, though the app said saved", right: true },
        { text: "They failed, so those people saw an error", hint: "Did the app say saved before or after the copies had it?" },
        { text: "They come back once a copy takes over", hint: "A copy can only bring back what had reached it." },
      ],
      why: "Saved meant that one machine had them, and that machine is dead. How far the others were behind is how much you lose.",
    },
    {
      q: "An app saves to one main database and reads from copies that follow it. Someone changes their name, and the next page shows the old one. What's the cheapest fix?",
      choices: [
        { text: "Send everyone's reads to the main database from now on", hint: "That works. What were the copies for, then?" },
        { text: "Make each save wait until every copy has it, so no copy is ever behind", hint: "That works too. What happens to saves when one copy is slow or gone?" },
        { text: "Send that person's reads to the main database for a few seconds", right: true },
        { text: "Add a third copy, so each one has less to do", hint: "Would it hear about the new name any sooner?" },
      ],
      why: "Only the person who saved notices the gap. Everyone else can read a copy that's a second old, so you pay for a fresh read only where it matters.",
    },
    {
      q: "A main database always waits for its one copy before it says saved. The copy goes offline. What do people see?",
      choices: [
        { text: "Saves hang, though the main database is fine", right: true },
        { text: "Nothing, because the main database still works", hint: "What is each save waiting for?" },
        { text: "Saves work, but a crash could now lose some", hint: "That's what you get when nobody waits. Here every save does." },
      ],
      why: "The promise needs two machines and only one is there. With two copies, where either will do, one can be away and saves go on.",
    },
    {
      q: "Your database can't keep up with the number of saves. You add two machines, and each holds a full copy. What does that do for the saves?",
      choices: [
        { text: "Each machine now takes about a third of them", hint: "If each save went to only one machine, would each still hold a full copy?" },
        { text: "Nothing, since every machine makes every save", right: true },
        { text: "They get faster, because reads have moved away to the copies", hint: "That can free up a little room. But how many saves does each machine still have to make?" },
      ],
      why: "Copies share out the reads. To share out the saves you have to split the data, so that each machine holds only a part of it.",
    },
    {
      q: "At noon someone deletes the wrong customers. Your database has two live copies, half a second behind it. What gets the customers back?",
      choices: [
        { text: "Switching to one of the copies, quickly", hint: "What had the copies done half a second after noon?" },
        { text: "A backup from this morning", right: true },
        { text: "Making every save wait for a copy", hint: "A delete is passed on like any other save. What would waiting change?" },
      ],
      why: "A copy repeats everything, mistakes included. You need something that stands still, like a file from this morning.",
    },
  ],

  exercise: {
    kind: "sketch",
    q: "A shop keeps its data on one machine in Virginia. Half its customers are in Europe, and each page they open waits 80 ms or more for that machine. Last month the machine died and took an afternoon of orders with it. Sketch something better: quick pages in Europe, and no confirmed order lost when one machine dies.",
    parts: ["App in Europe", "Main copy in Virginia", "Copy next door", "Copy in Europe", "Nightly backup", "Queue", "Second main copy"],
    need: [
      ["App in Europe", "Copy in Europe", "Pages read from the copy beside them, so nothing crosses the ocean."],
      ["App in Europe", "Main copy in Virginia", "Orders go to the one main copy, however far it is. So does a read right after your own order."],
      ["Main copy in Virginia", "Copy next door", "An order is confirmed once this copy has it too. It's close, so waiting for it is cheap."],
      ["Main copy in Virginia", "Copy in Europe", "This one follows at its own pace. If every order had to wait for it, each would take 80 ms longer."],
    ],
    hint: "Follow one page view, then one order. Which machine does each go to, and which copy does the order wait for before you say it's confirmed?",
    point: "Two copies, two jobs. The one next door keeps orders safe, so an order waits for it. The one in Europe makes pages quick. If the one next door is down, let an order wait for Europe instead: it takes about 80 ms longer, and nothing stops. If you also drew a backup, good. It's the only one of these that survives someone deleting the wrong rows.",
  },

  say: {
    question: "Your one database dies at 3 in the morning. What happens, and what would you change?",
    push: "How much data can we lose, in seconds?",
    points: [
      "Today everything stops until a person restores a backup, and every save since that backup is gone.",
      "Keep a live copy on another machine, in another building, that can take over.",
      "Copies run behind, so a switch can lose the last moments of saves. A number for it, such as under a second on a normal day.",
      "Waiting for a copy before saying saved brings that to about zero, and costs a trip on every save.",
      "If the copy you wait for is gone, saves stop, so have two and accept either.",
      "How you'd notice, with a number, such as an alert when a copy is more than 5 seconds behind.",
      "A copy isn't a backup, because it repeats a bad delete too.",
    ],
    model: [
      "Today the app is down until someone wakes up and restores last night's backup. That's an hour or more offline, and every save since the backup is gone. So I'd fix two separate things: how long we're down, and how much we lose.",
      "For the first, I'd run two copies in other buildings, with an automatic switch, and I'd practice that switch every month. For the second, it depends on what we promise. If a save counts as soon as the main copy has it, we lose whatever the copies hadn't heard yet. That's under a second most days, and more under heavy load.",
      "For orders I'd want zero, so a save waits until either copy has it. Nearby, that's a few milliseconds each time. If both copies are out of reach, orders stop, and I'd rather explain that than a paid order that vanished.",
      "I'd alert when a copy is more than 5 seconds behind, because that number is what we'd lose. And I'd keep the nightly backup, since a copy repeats our mistakes and a backup doesn't.",
    ],
  },
};
