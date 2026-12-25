SD.lessons.races = {
  title: "Races",
  ask: "What goes wrong when two requests run at once?",
  from: "From mailroom and open-ping.",
  minutes: 40,

  guess: {
    scene: "You may send 900 emails a day, and 899 have gone out. Then two more are asked for in the same instant. For each one your code reads the count, checks that there's room, writes the count plus 1, and sends.",
    q: "What happens?",
    hint: "Each email makes two trips to the database. What can happen between them?",
    choices: [
      { text: "Both go out, and the count says 900", right: true },
      { text: "Both go out, and the count says 901", hint: "What number does each one read? So what number does each one write?" },
      { text: "One goes out, because the database takes them one at a time", hint: "It takes queries one at a time. How many queries does each email make?" },
    ],
    why: "Both read 899, both saw room, and both wrote 900. So 901 emails went out, and the count says 900. It looks exactly like a day when nothing went wrong. This is called a **race**.",
  },

  sim: {
    intro: "There's room for one more email, and two requests each have one to send. You decide who runs. Each button runs the next step of one of them, in any order you like. If you don't press a button, that request is only slow.",
    goals: [
      ["both", "Read, then write: get both emails sent, with room for only one."],
      ["one", "One statement: mix up their steps, and still only one gets sent."],
      ["stuck", "A lock: crash the one that has it, and make the other wait for nobody."],
      ["again", "A lock, and no crash: get both emails sent anyway."],
    ],
    build: (reach) =>
      SD.rig({ label: "Two requests and one database, a step at a time" }, (rig) => {
        const { h } = SD;
        const CAP = 900;
        const LOCK = 30; // seconds
        let count; //  what the database says
        let sent; //   what really went out
        let lock; //   { who, left } or null
        let ranOut; // did a lock run out while its holder was still going?
        let step; //   how many steps have run, of both requests together
        let a;
        let b;

        /* ----- what each request does, one step at a time ----- */
        const read = {
          does: () => "Read the count",
          run(r) {
            r.saw = count;
            r.readAt = step;
            if (count < CAP) return { note: `Saw ${count}, so there's room` };
            r.end = "refused";
            return { note: `Saw ${count}, so it's full`, tone: "bad" };
          },
        };
        const write = {
          does: (r) => (r.saw === undefined ? "Write that plus 1" : `Write ${r.saw + 1}`),
          run(r) {
            const was = count;
            count = r.saw + 1;
            r.wroteAt = step;
            return { note: was === count ? `Wrote ${count} over ${was}` : `Wrote ${count}` };
          },
        };
        const send = {
          does: () => "Send the email",
          run(r) {
            sent++;
            r.end = "sent";
            return { note: "Sent" };
          },
        };
        const PLANS = {
          read: [read, write, send],
          one: [
            {
              does: () => `Add 1, if it's under ${CAP}`,
              run(r) {
                r.wroteAt = step;
                if (count < CAP) return { note: `It was ${count}. Now it's ${++count}` };
                r.end = "refused";
                return { note: `It was ${count}, so nothing changed`, tone: "bad" };
              },
            },
            send,
          ],
          lock: [
            {
              does: () => "Take the lock",
              run(r) {
                if (lock && lock.left > 0) return { note: `${lock.who.name} has it, so ${r.name} waits`, tone: "warn", stay: true };
                r.tookFrom = lock?.who;
                lock = { who: r, left: LOCK };
                return { note: r.tookFrom ? `${r.tookFrom.name}'s time was up. Got it` : "Got it" };
              },
            },
            {
              does: read.does,
              run(r) {
                const out = read.run(r);
                if (r.end) {
                  r.end = null; // it still has to let go
                  r.full = true;
                  out.skip = true;
                }
                return out;
              },
            },
            write,
            {
              does: (r) => (r.full ? "Let go of the lock" : "Send the email, then let go"),
              run(r) {
                if (!r.full) sent++;
                r.end = r.full ? "refused" : "sent";
                const mine = lock?.who === r;
                if (mine) lock = null;
                return { note: `${r.full ? "" : "Sent. "}${mine ? "The lock is free" : `The lock wasn't ${r.name}'s anymore`}` };
              },
            },
          ],
        };

        /* ----- the picture: two requests, and the database between them ----- */
        const css = `
          .races { container-type: inline-size; }
          .races .lanes { display: grid; gap: 10px; grid-template: "mid mid" auto "a b" auto "world world" auto / minmax(0, 1fr) minmax(0, 1fr); }
          .races .req { background: var(--raised); border: 2.25px solid var(--ink); border-radius: 8px; padding: 10px 8px 8px; display: flex; flex-direction: column; }
          .races .req.crashed { border-color: var(--fault); border-style: dashed; background: var(--fault-ground); }
          .races .req h4 { font: 600 17px/1.2 var(--display); margin: 0 4px 6px; }
          .races ol { list-style: none; margin: 0 0 8px; padding: 0; }
          .races li { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 1px 8px; align-content: start; padding: 7px 5px; min-height: 88px; border-radius: 5px; font: 600 15.5px/1.25 var(--display); }
          .races li + li { margin-top: 2px; }
          .races li.next { background: color-mix(in srgb, var(--panel) 62%, var(--raised)); }
          .races li.later { color: var(--soft); }
          .races li.never { color: var(--soft); text-decoration: line-through; opacity: 0.6; }
          .races li .no { width: 24px; height: 24px; margin-top: -2px; border-radius: 50%; border: 2px solid currentColor; display: grid; place-items: center; font: 700 14px/1 var(--display); font-variant-numeric: tabular-nums; }
          .races li.later .no, .races li.never .no { opacity: 0.45; }
          .races li.ran .no { background: var(--lamp); color: #0f211a; border-color: var(--ink); }
          .races li.warn .no { background: var(--amber); color: #0f211a; border-color: var(--ink); }
          .races li.bad .no { background: var(--fault); color: var(--sheet); border-color: var(--ink); }
          .races li small { grid-column: 2; font: 500 14.5px/1.3 var(--body); color: var(--soft); }
          .races .races-end { margin-top: auto; min-height: 46px; display: grid; }
          .races .races-end p { margin: 0; align-self: center; justify-self: center; display: flex; gap: 9px; align-items: center; font: 600 17px/1.2 var(--display); }
          .races .mid { display: flex; gap: 10px; align-items: stretch; }
          .races .holds { background: var(--plate); color: var(--plate-ink); border-radius: 6px; padding: 9px 12px 10px; flex: 1.9; }
          .races .holds.out { flex: 1; }
          .races .holds h4 { font: 600 15px/1.2 var(--display); margin: 0 0 5px; color: var(--plate-ink); }
          .races .holds dl { margin: 0; display: flex; gap: 4px 20px; flex-wrap: wrap; }
          .races .holds dl > div { border-radius: 4px; padding: 3px 7px; margin: -3px -7px; }
          .races .holds dt { font: 500 14.5px/1.25 var(--body); color: var(--plate-soft); }
          .races .holds dd { margin: 1px 0 0; font: 700 25px/1.1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
          .races .holds dd small { font: 500 15px/1 var(--display); margin-left: 5px; }
          .races .holds .bad dd { color: #ff8d7c; }
          .races .holds .warn dd { color: #ffc65c; }
          .races .world { grid-area: world; display: flex; flex-wrap: wrap; gap: 10px; }
          .races .world button { flex: 1 1 130px; padding-inline: 10px; text-align: center; }
          @container (min-width: 620px) {
            .races .lanes { gap: 12px 18px; grid-template: "a mid b" auto "a world b" 1fr / minmax(0, 1fr) 200px minmax(0, 1fr); }
            .races .req { padding: 13px 12px 12px; }
            .races li { min-height: 60px; padding: 8px 7px; font-size: 16.5px; }
            .races li small { font-size: 15px; }
            .races .mid { flex-direction: column; }
            .races .holds { flex: none; padding: 12px 15px 13px; }
            .races .holds dl { flex-direction: column; gap: 9px; }
            .races .world { flex-direction: column; justify-content: end; }
            .races .world button { flex: none; }
          }`;
        const cell = (name) => {
          const dd = h("dd");
          return { el: h("div", null, h("dt", null, name), dd), dd };
        };
        const cells = { count: cell("The count"), lock: cell("The lock"), sent: cell("Emails") };
        const crash = h("button", { type: "button", onclick: () => crashed() }, "Crash A");
        const pass = h("button", { type: "button", onclick: () => passed() }, `Let ${LOCK} seconds pass`);
        const world = h("div.world", null, pass, crash);
        const lane = (name) => {
          const list = h("ol", { "aria-label": `Request ${name}'s steps` });
          const button = h("button.go", { type: "button", onclick: () => run(name === "A" ? a : b) }, `Step ${name}`);
          const foot = h("div.races-end", null, button);
          const el = h("div.req", { style: { gridArea: name.toLowerCase() } }, h("h4", null, `Request ${name}`), list, foot);
          return { el, list, button, foot };
        };
        const lanes = { A: lane("A"), B: lane("B") };
        rig.el.prepend(
          h(
            "div.races",
            null,
            h("style", null, css),
            h(
              "div.lanes",
              null,
              lanes.A.el,
              h(
                "div.mid",
                { style: { gridArea: "mid" } },
                h("div.holds", null, h("h4", null, "The database"), h("dl", null, cells.count.el, cells.lock.el)),
                h("div.holds.out", null, h("h4", null, "Really sent"), h("dl", null, cells.sent.el)),
              ),
              lanes.B.el,
              world,
            ),
          ),
        );

        function show(id, value, small, tone) {
          const { el, dd } = cells[id];
          const now = `${value} ${small || ""}`;
          if (dd.dataset.now !== undefined && dd.dataset.now !== now && !SD.reduced()) el.animate([{ background: "rgb(255 228 138 / 55%)" }, { background: "rgb(255 228 138 / 0%)" }], 700);
          dd.dataset.now = now;
          dd.replaceChildren(value, small ? h("small", null, small) : "");
          el.className = tone || "";
        }

        function draw() {
          const locks = how.value === "lock";
          show("count", String(count), `of ${CAP}`);
          cells.lock.el.hidden = !locks;
          show("lock", lock ? `${lock.who.name}'s` : "Free", lock ? (lock.left ? `${lock.left} s left` : "time's up") : "", lock && (!lock.left || lock.who.end === "crashed") ? "warn" : "");
          show("sent", String(sent), "", sent > CAP ? "bad" : "");
          world.hidden = !locks;
          const holder = lock && !lock.who.end ? lock.who : null;
          crash.textContent = `Crash ${lock?.who.name || "A"}`;
          crash.disabled = !holder;
          pass.disabled = !lock?.left;
          for (const r of [a, b]) {
            const { el, list, button, foot } = lanes[r.name];
            const plan = PLANS[how.value];
            list.replaceChildren(
              ...plan.map((s, i) => {
                const ran = r.log[i];
                const next = !r.end && i === r.at;
                const state = next ? "next" : ran ? "ran" : i < r.at || r.end ? "never" : "later";
                return h(
                  `li.${state}${ran?.tone ? "." + ran.tone : ""}`,
                  { "aria-current": next ? "step" : null },
                  h("span.no", null, ran ? String(ran.no) : ""),
                  h("span", null, s.does(r)),
                  ran ? h("small", null, ran.note) : null,
                );
              }),
            );
            el.classList.toggle("crashed", r.end === "crashed");
            if (!r.end) {
              if (!foot.contains(button)) foot.replaceChildren(button); // putting it in again would take the keyboard off it
            } else {
              const had = foot.contains(document.activeElement);
              const lamp = { sent: "on", refused: "bad", crashed: "bad" }[r.end];
              foot.replaceChildren(h("p", null, h(`span.lamp.${lamp}`), { sent: "Sent", refused: "Refused", crashed: "Crashed" }[r.end]));
              const other = r === a ? b : a;
              if (had) (other.end ? again : lanes[other.name].button).focus({ preventScroll: true });
            }
          }
          again.classList.toggle("go", !!(a.end && b.end));
        }

        /* ----- what just happened, in words ----- */
        const mate = (r) => (r === a ? b : a);
        function tell(r, last) {
          const o = mate(r);
          const mode = how.value;
          const over = r.end && o.end;
          const win = [r, o].find((x) => x.end === "sent");

          if (sent > CAP && mode === "lock") {
            const quick = r.tookFrom ? r : o; // one of them took the lock over
            const slow = mate(quick);
            return `**Both got through, lock and all.** ${slow.name} was only slow. Its time ran out, ${quick.name} took over, and ${slow.name} carried on as if it still had the lock. That's the price of giving a lock an end.`;
          }
          if (sent > CAP) {
            const late = r.wroteAt > o.wroteAt ? r : o;
            const early = mate(late);
            return `**Both got through.** ${late.name} read the count at step ${late.readAt}, before ${early.name} wrote it at step ${early.wroteAt}. ${sent} emails are out, the count says ${count}, and nothing in the database looks wrong.`;
          }

          if (mode === "read") {
            if (over) return `**One sent, one refused.** ${mate(win).name} read the count after ${win.name} had written it, so the code looks right. That's how your tests run it. Start again, and have ${mate(win).name} read sooner.`;
            if (last === read) {
              if (r.end) return `${r.name} read after ${o.name} had written, so it knows there's no room.`;
              return o.saw !== undefined && o.wroteAt === undefined ? `**Both saw ${count}.** Each of them believes it can have the last one.` : `${r.name} saw ${r.saw}, so it believes there's room. The database hasn't changed.`;
            }
            if (last === write) {
              if (o.wroteAt !== undefined) return `${r.name} wrote ${count} too. So two emails go out, and the count went up by 1.`;
              return o.saw !== undefined ? `The count is ${count}. ${o.name} still believes what it saw at step ${o.readAt}.` : `The count is ${count}, so whoever reads it from now on knows it's full.`;
            }
            return `${r.name}'s email is out.${o.saw < CAP && !o.end ? ` ${o.name} still believes there's room.` : ""}`;
          }

          if (mode === "one") {
            if (over) return mixed() ? "**Only one got through, in whatever order you press.** The check and the change are one step, so there's no gap to get into." : `One sent, one refused, but they took turns. Start again, and run ${mate(win).name} before ${win.name} has sent.`;
            if (r.end === "refused") return `Nothing changed and nothing came back, and that's how ${r.name} knows it lost.`;
            return r.end ? `${r.name}'s email is out.` : `${r.name} checked and added in one step. There was no moment in between for ${o.name}.`;
          }

          const waits = !o.end && !o.at; // the other one is still at "Take the lock"
          const heir = waits ? o.name : "the next request";
          if (last === "pass") {
            if (r.end === "crashed") return `The lock has run out, so ${heir} can have it. Without an end, ${waits ? `${o.name} would wait forever` : "it would stay locked forever"}.`;
            return `${r.name}'s ${LOCK} seconds are over, and nobody tells ${r.name}. It carries on from where it was.`;
          }
          if (last === "crash") return `${r.name} has crashed, ${lock.left ? `and the lock is still ${r.name}'s` : `but its time was already up, so ${heir} can have the lock`}.`;
          if (over && o.end !== "crashed" && r.end !== "crashed") {
            if (ranOut) return `**One sent, one refused**, although the lock ran out. ${mate(win).name} read the count after ${win.name} had written it. Start again, and let the time run out between a read and a write.`;
            return `**One sent, one refused.** The price is waiting. With a lock they take turns even when there's plenty of room.`;
          }
          if (over) {
            if (win?.tookFrom) return `${win.name} took over when ${win.tookFrom.name}'s time was up, and sent the last one. If the lock had no end, ${win.name} would still be waiting.`;
            if (win) return `${win.name} sent the last one, although its time was up. ${mate(win).name} had the lock by then, and crashed.`;
            return `The count says ${count}, and only ${sent} went out. The crash came after the count and before the email, so one is lost.`;
          }
          if (r.log[r.at]?.tone === "warn") return o.end === "crashed" ? `**${r.name} is waiting for nobody.** ${o.name} can't let go anymore, so all ${r.name} can do is wait for the time to run out.` : `${o.name} has the lock, so ${r.name} waits. That's safe, as long as ${o.name} is quick.`;
          if (last === read) return r.full ? `${r.name} sees that there's no room.${lock?.who === r ? " It still has to let go." : ""}` : lock?.who === r ? `${r.name} saw ${r.saw}, so it believes there's room.` : `${r.name} saw ${r.saw}, and the lock isn't ${r.name}'s anymore.`;
          if (last === write) return lock?.who === r ? `The count is ${count}. ${r.name} hasn't sent yet.` : `${r.name} wrote ${count} without having the lock. The database took it, because nothing checks.`;
          if (r.end) return `${r.name} is done${lock ? "" : ", and the lock is free"}.${o.saw < CAP && !o.end ? ` ${o.name} is still going, with the number it read at step ${o.readAt}.` : ""}`;
          if (r.tookFrom && !r.tookFrom.end) return `${r.name} has the lock now. ${r.tookFrom.name} still believes it's ${r.tookFrom.name}'s.`;
          if (r.tookFrom) return `${r.name} has the lock, and can start.`;
          return `${r.name} has the lock for ${LOCK} seconds. ${o.end ? "" : `${o.name} can't start until ${r.name} lets go, or the time runs out.`}`;
        }
        /** Did each one start before the other had finished? */
        const mixed = () => a.first < b.last && b.first < a.last;

        /* ----- the moves ----- */
        function run(r) {
          if (r.end) return;
          step++;
          r.first ??= step;
          r.last = step;
          const i = r.at;
          const plan = PLANS[how.value];
          const out = plan[i].run(r);
          r.log[i] = { no: step, note: out.note, tone: out.tone };
          if (!out.stay && !r.end) r.at += out.skip ? 2 : 1;
          draw();
          rig.say(tell(r, out.stay ? "wait" : how.value === "lock" && i === 1 ? read : plan[i]));

          const o = mate(r);
          if (how.value === "read" && sent > CAP) reach("both");
          if (how.value === "one" && r.end && o.end && sent === CAP && mixed()) reach("one");
          if (how.value === "lock" && out.stay && lock.who.end === "crashed") reach("stuck");
          if (how.value === "lock" && sent > CAP) reach("again");
        }
        /** Where the keyboard goes when the button it was on can't be pressed again. */
        const onward = (r) => (!mate(r).end ? lanes[mate(r).name].button : !r.end ? lanes[r.name].button : again).focus({ preventScroll: true });
        function crashed() {
          const r = lock.who;
          r.end = "crashed";
          onward(r);
          draw();
          rig.say(tell(r, "crash"));
        }
        function passed() {
          lock.left = 0;
          if (!lock.who.end) ranOut = true;
          onward(lock.who);
          draw();
          rig.say(tell(lock.who, "pass"));
        }

        /* ----- the controls ----- */
        const STARTS = {
          read: `${CAP - 1} of ${CAP} are used. A and B both want the last one.`,
          one: "Now the check and the change are one statement. Try to get in between them.",
          lock: `Now whoever has the lock may work, and the other one waits. The lock ends by itself after ${LOCK} seconds.`,
        };
        function start() {
          count = sent = CAP - 1;
          lock = null;
          ranOut = false;
          step = 0;
          a = { name: "A", at: 0, log: [], end: null };
          b = { name: "B", at: 0, log: [], end: null };
          draw();
          rig.say(STARTS[how.value]);
        }
        const how = rig.add(
          SD.segment({
            label: "How the code does it",
            value: "read",
            options: [["read", "Read, then write"], ["one", "One statement"], ["lock", "A lock"]],
            onchange: () => start(),
          }),
        );
        const again = rig.button("Start again", () => start());
        start();
      }),
  },

  why: {
    lead: "When a check and a change are two steps, someone else can get in between them. So make them one step.",
    body: [
      "Reading the count and writing it back works as long as requests take turns. That's how tests run it, and it's fine for months, until two requests land in the same few milliseconds. It gets worse faster than your traffic does. Ten times the requests, each with ten times as many others to run into, is **100 times the races**.",
      "The best fix leaves no gap. **One statement** asks the database to add 1 only while the count is under 900. D1 runs one query at a time. By default, PostgreSQL makes the second one wait, and then checks the condition again. Either way the second request finds 900, and no row comes back.",
      "Sometimes the work in between is too long for one statement. Then read a **version** along with the data, and save only if the version is still the same. If it isn't, someone got there first, so read it again and start over.",
      "A **lock** makes everyone else wait. It needs an end, or a crash leaves it held forever. But the end can come while its holder is only slow, and then two of them are working. So the last write still has to check. Give out a number that goes up with every lock, and refuse a write that carries an older one.",
    ],
    draw: {
      caption: "The race, with the steps numbered in the order they ran. Swap 2 and 3, and there's no race. The fix is one arrow from each, that says \"add 1 if under 900\".",
      board: {
        cols: 3,
        rows: 1,
        small: { cols: 1, rows: 3 },
        nodes: {
          a: { name: "Request A", at: [0, 0], small: [0, 0] },
          count: { name: "The count", sub: "899, then 900", at: [1, 0], small: [0, 1] },
          b: { name: "Request B", at: [2, 0], small: [0, 2] },
        },
        links: [
          { id: "ar", from: "a", to: "count", kind: "thin", label: "1 read 899", shift: -15, labelSide: -1 },
          { id: "aw", from: "a", to: "count", label: "3 write 900", shift: 15 },
          { id: "br", from: "b", to: "count", kind: "thin", label: "2 read 899", shift: -15, labelSide: -1 },
          { id: "bw", from: "b", to: "count", label: "4 write 900", shift: 15 },
        ],
      },
    },
    words: [
      ["Race condition", "The result depends on who gets there first, and your code never decided who should."],
      ["Atomic", "One step that nothing else can get into the middle of. All of it happens, or none of it."],
      ["Version check", "Save only if nobody has changed it since you read it. Also called optimistic locking, because it bets that nobody has."],
      ["Lease", "A lock with an end. The end saves you after a crash, and it can come while the holder is still working."],
      ["Fencing token", "The number that goes up each time the lock is given out, so an old holder's write can be refused."],
    ],
    gave: "One step means one at a time. Everyone who wants the same row stands in one line, so the busiest row sets the speed. With a version check, the one that lost does its work again. With a lock, everyone takes turns, even when there was room for all of them.",
    line: "The check and the change have to be one step. I'd use one statement that adds 1 only while there's room, and look at whether a row came back. If the work is too long for that, I'd compare a version when I save. A lock comes last. It needs an end, and because of that end the final write still has to check.",
    sources: [
      ["Cloudflare on D1's limits", "https://developers.cloudflare.com/d1/platform/limits/"],
      ["PostgreSQL on updates that meet", "https://www.postgresql.org/docs/current/transaction-iso.html"],
      ["SQLite on RETURNING", "https://www.sqlite.org/lang_returning.html"],
      ["MDN on If-Match", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match"],
      ["Martin Kleppmann on locks", "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html"],
    ],
  },

  code: {
    intro: "Here are three places where your projects meet this. One uses a single statement, one looks twice, and one takes a lock that ends.",
    items: [
      {
        ref: "mailroom:src/caps.ts:65-96",
        q: "There's room for one more under the cap, and two emails arrive at the same moment. Which line makes sure only one of them goes out?",
        right: [72, 81],
        hint: "The comment on line 76 says why it works, and line 88 only looks at what came back. Find the SQL that checks the limit and adds 1 in one go.",
        why: [
          "Line 72 adds 1 only while the number is under the limit. The check and the change are one statement, so there's nothing to get in between.",
          "Line 81 does it for the 32-day cap. It adds up the days inside the same statement. The email that lost gets no row back, and line 88 refuses it.",
        ],
        verdict: "well",
        gave: "Five counters are five statements. If the fifth refuses, the other four have to be given back, and a crash in between leaves them taken for an email that never went out. That's the safer way to be wrong.",
      },
      {
        ref: "open-ping:src/worker/checks/state.ts:810-837",
        q: "A nightly job should have called in by now, so this code is about to mark it down. The call arrives after the job's state was read, and just before the write. It's marked down anyway. Which line of the write should have checked?",
        right: [837],
        hint: "Line 816 does look for a new call, but in a copy that was read earlier. Find the line that picks the row to change, at the moment it changes.",
        why: [
          "Line 837 asks for the right job and nothing else. It doesn't ask if the last call is still the one the plan was made from. So it writes \"down\" over a job that's fine, and it stays down until the next call.",
          "The comment says the second look closes the race. It makes the gap smaller, down to one trip to the database: about 160 ms in every 12 minutes. The check that closes it is already in this file, on line 740, and two other writes use it. The alert that goes out with this write needs it too.",
        ],
        verdict: "partly",
        gave: "The second look is one more read, and it still misses about 1 late call in 4,500. No test will find that by luck. With 100 late calls a day, it's a false alarm about every six weeks.",
      },
      {
        ref: "open-ping:src/worker/lib/lease.ts:12-36",
        q: "Only one run of the scheduler may work at a time, so each run takes a lock. One run takes it and dies. Which line lets a later run have it?",
        right: [25],
        hint: "The dead run never lets go, so nothing deletes the row. Find the line that looks at the time.",
        why: [
          "Line 25 hands the lock over only when the old one's time is up. Before that nothing changes, and the new run reads back who has it, sees that it lost, and stops.",
          "Taking the lock is one statement too. If a run looked first and took it second, two runs could both see it free.",
          "Line 35 lets go only if the lock is still its own, so a slow run can't free somebody else's. Nothing asks that before the last write. A run that goes on after its time is up still saves what it found.",
        ],
        verdict: "partly",
        gave: "The end is a guess. With a run every 12 minutes, open-ping says 11, so a dead run never costs the next one its turn. Make it longer and it would. Make it much shorter, and a slow run could lose the lock while it's still working.",
      },
    ],
    missing: "None of these projects compares a version when you save its settings, so the last save wins. With one admin that's fine, and the exercise is about the day there are two. You do have one version check. In portfolio-rank, marking a visitor's report as handled does nothing if the report has changed since you opened the page.",
  },

  load: {
    q: "Say mailroom is a product, with caps so high that nobody reaches them. In its busiest second, 6 emails go out. Now that grows 100 times. Which part gives out first?",
    hint: "Work out how busy each one is today. An email takes 15 queries at 1 ms each. Two of them change the shared count, and two events come back.",
    right: "db",
    why: [
      "The database gives out at 11 times. An email takes about 15 queries at 1 ms each, and they run one at a time, so one database can manage about 67 emails a second. You're asking for 600.",
      "**Running one at a time is what keeps the count right, and it's also the limit.** You can split most of that work by app. You can't split the shared count, because every app's email changes the same two rows. So it gives out next, at about 83 times.",
    ],
    next: [
      "Take all five counters in one statement. That's 11 queries an email instead of 15, and it buys less than you'd hope: room until 15 times.",
      "Give each app a database for its own rows, and keep only the shared count in one place.",
      "Hand out the shared count in blocks. An app takes 50 at a time and counts them down by itself, so the shared rows change once for every 50 emails. The price is that a quiet app can sit on 50 it never uses.",
    ],
    model: {
      name: "mailroom",
      calm: "Nothing is close to its limit.",
      base: { label: "Say this many go out in the busiest second:", unit: "emails a second", value: 6, min: 1, max: 10, step: 1 },
      notes: "Assumes 15 queries an email at 1 ms each. Two of them change the shared count. Each email sends back two events, and one queue takes 5,000 a second. Old rows are moved out, so size isn't the problem.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        breakAt: 760,
        nodes: {
          apps: { name: "Customers' apps", at: [0, 0], small: [0, 0], outside: true },
          mail: { name: "mailroom", sub: "checks and sends", at: [1, 0], small: [0, 1], state: "ok" },
          email: { name: "Email provider", at: [3, 0], small: [0, 2], outside: true },
          db: { name: "Database", at: [1, 1], small: [1, 0], fill: 0 },
          shared: { name: "Shared count", at: [2, 1], small: [1, 1], fill: 0 },
          queue: { name: "Event queue", at: [3, 1], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "ask", from: "apps", to: "mail" },
          { id: "query", from: "mail", to: "db", smallWay: "jog", smallShift: [-14, 0], kind: "thin" },
          { id: "add", from: "mail", to: "shared", way: "step", shift: [44, 0], smallShift: 14, kind: "thin" },
          { id: "out", from: "mail", to: "email" },
          { id: "event", from: "email", to: "queue", kind: "thin" },
        ],
      },
      flow: [{ link: "ask", next: [1, 2, 3] }, { link: "query", next: [] }, { link: "add", next: [] }, { link: "out" }, { link: "event", next: [] }],
      parts: {
        db: {
          name: "The database",
          what: "one query at a time",
          use: (n) => (n * 15) / 1000,
          sub: (n, u) => `${SD.num(Math.min(100, u * 100))}% used`,
          broke: "Queries wait in line behind each other. Sends get slower, then they time out, and the callers try again. That's more queries.",
          fix: "Fewer queries, and split by app",
        },
        shared: {
          name: "The shared count",
          what: "two rows, every email",
          use: (n) => (n * 2) / 1000,
          sub: (n, u) => `${SD.num(Math.min(100, u * 100))}% used`,
          no: "It's the hardest one to fix, because it can't be split by app. But it's only 2 of an email's 15 queries.",
          broke: "Every email from every app changes the same two rows, one after another. A second database doesn't help while there's one count.",
          fix: "Hand out blocks of 50",
        },
        queue: {
          name: "The event queue",
          what: "bounces and deliveries",
          use: (n) => (n * 2) / 5000,
          sub: (n, u) => `${u < 0.01 ? "under 1" : SD.num(Math.min(100, u * 100))}% used`,
          no: "One queue takes 5,000 messages a second. At 100 times this is 1,200.",
          broke: "Events arrive faster than one queue takes them.",
          fix: "Add a queue",
        },
      },
    },
  },

  recall: [
    {
      q: "A coupon works 100 times, and it's been used 99 times. Two people enter it in the same second. How do you make sure only one gets it?",
      choices: [
        { text: "Add 1 in one statement, only while it's under 100", right: true },
        { text: "Read the count a second time, just before you write it", hint: "That makes the gap smaller. What can still happen inside it?" },
        { text: "Check the count afterward, and take one back if it says 101", hint: "Both read 99, and both write 100. What will it say?" },
        { text: "Put the read and the write in the same function", hint: "Two copies of that function are running. What stops them from mixing?" },
      ],
      why: "Then the check and the change are one step. The second one finds 100, changes nothing, and knows that it lost.",
    },
    {
      q: "A job takes a lock that ends by itself after 60 seconds. One night the job runs for 90. What can go wrong?",
      choices: [
        { text: "A second job takes the lock, and both write", right: true },
        { text: "The first job is stopped at 60 seconds, half done", hint: "Who stops it? Does it look at the lock while it works?" },
        { text: "Every later job waits forever", hint: "That's a lock with no end. What happens to this one after 60 seconds?" },
        { text: "Nothing, because only one job can have the lock", hint: "That's true of the lock. Is it true of the work?" },
      ],
      why: "Nothing tells the first job that its time is up. So the last write has to check too, for example with a number that goes up each time the lock is given out.",
    },
    {
      q: "Your app has one shared counter, and about one race a month. Traffic grows 10 times. How many races a month do you expect?",
      choices: [
        { text: "About 100", right: true },
        { text: "About 10", hint: "There are 10 times as many requests. And how many others can each of them run into now?" },
        { text: "Still about one", hint: "A race needs two requests at once. What does 10 times the traffic do to that?" },
      ],
      why: "10 times as many requests, and each is 10 times as likely to meet another one. A bug you saw once a year now turns up about twice a week.",
    },
    {
      q: "Two people open the same page, and both save. The second save puts back what the first one changed. What should a save carry, so the server notices?",
      choices: [
        { text: "The version it started from", right: true },
        { text: "The time of the save", hint: "The second save is the newer one. Does that make it right?" },
        { text: "The name of the person saving", hint: "That tells you who to ask afterward. How would it stop this save?" },
        { text: "Every field on the page", hint: "That's what put the old value back. What's missing is how old the page was." },
      ],
      why: "The server saves only if that version is still the newest, and checks it in the same statement. If it isn't, the second person hears about it and looks again.",
    },
    {
      q: "A counter says 5. Two requests run `UPDATE counts SET n = n + 1` at the same moment. What does it say after that?",
      choices: [
        { text: "7", right: true },
        { text: "6, because one overwrites the other", hint: "Who reads the 5 here, your code or the database?" },
        { text: "6 or 7, depending on the timing", hint: "Your code never holds the old number. Where could the timing matter?" },
      ],
      why: "The database reads and adds in one step, so nobody writes back an old number. Adding is safe. It's a check before it that has to go in the same statement.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "Two admins open the same settings page at 10:00. One turns an alert off and saves. Five minutes later the other fixes a typo and saves the page as it was at 10:00, so the alert is on again. What do you build?",
    facts: [
      "Saving sends all 12 settings on the page.",
      "Some settings only make sense together, like an alert and the address it goes to.",
      "There are about 5 saves a week.",
      "A wrong setting can go unnoticed for weeks.",
    ],
    options: [
      { text: "Nothing. The last save wins", reply: "It's free, and it's what you get if you never think about it. But the second save undid a change its author never saw, and nobody was told. When a wrong setting goes unnoticed for weeks, that's the expensive kind of quiet." },
      { text: "Refuse a save that started from an old page", reply: "The page sends the version it loaded, and the server compares. The second admin hears that the page has changed, sees what's different, and saves again. It costs one number on the row, and a second try once in a long while." },
      { text: "Lock the page while somebody has it open", reply: "Nothing gets lost while the lock holds. Then someone goes to lunch with the page open. So the lock needs an end, and after the end you have two people with an old page again." },
      { text: "Save only the settings that changed, and leave the rest alone", reply: "A good idea, and it fixes this case. But one admin can now turn the alert on while the other clears its address, and you're left with a pair that nobody chose. It works best together with a version." },
    ],
    best: 1,
    points: [
      "Said what the second admin sees, and that what they typed isn't lost.",
      "Put the comparison in the same statement as the save, so there's no new gap.",
      "Used the number: at 5 saves a week, a second try almost never happens.",
      "Said what's wrong with a lock here: people leave pages open, so it needs an end.",
      "Named a case where letting the last save win is fine.",
    ],
    model: [
      "I'd put a version number on the row. The page sends back the version it loaded, and the save says `WHERE version = 7` and sets it to 8. If no row changes, someone else saved first.",
      "Then I'd show the second admin what changed, and keep what they typed. The price is that they press save twice. With 5 saves a week, that almost never happens, so I don't want to pay for it on every visit. A lock would do that, and it goes wrong as soon as somebody leaves the page open.",
      "I'd let the last save win for something like a display name, where the newest one is what people want. Here it turned an alert back on without telling anyone.",
    ],
  },

  say: {
    question: "Two requests arrive at the same moment for the last one of something. How do you make sure only one gets it?",
    push: "Now there are two databases, and both take requests. What happens to the last one?",
    points: [
      "Named the gap: both read the same number before either one writes.",
      "Made the check and the change one statement, and looked at whether a row came back.",
      "Said what the one that lost is told.",
      "Gave a number: at 1 ms a write, one row can take about 1,000 changes a second.",
      "Said why a lock isn't the first choice: after a crash it stays held, and with an end it can run out while its holder is only slow.",
      "With two databases: one of them owns the count, or each gets its own share beforehand. The first costs a trip, and the second can say no while the other side has some left.",
      "How you'd notice: compare the count with what really went out, every day.",
    ],
    model: [
      "The danger is the gap between the check and the change. Both requests read \"one left\", and both take it. So I'd make it one statement: take one, only while there's one left. The database runs those one at a time. The first gets a row back, the second gets nothing, and I tell that customer right away that it's gone.",
      "One row can take about 1,000 of those a second, if each takes 1 ms. If I need more, I'd split the stock 10 ways, pick one at random, and try another when that one is empty. In PostgreSQL, 10 rows will do, because only requests for the same row wait for each other. D1 runs everything one at a time, so there it takes 10 databases.",
      "With two databases, that statement only protects its own side. I'd either let one of them own the count, and pay a trip for every request from the other. Or I'd share the stock out up front, say 50 each. Then each side is fast and safe, but one can say \"sold out\" while the other has ten left. For the last few, I'd put what's left in one of them and send everyone there.",
      "To notice a mistake, I'd compare the count with the orders every night, and alert if they differ by even one.",
    ],
  },
};
