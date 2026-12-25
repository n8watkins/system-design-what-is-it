SD.snippet(
  "standard:quorum",
  "quorum.ts",
  `
const copies = [dallas, dublin, paris];
const SAVE_NEEDS = 2;
const READ_NEEDS = 2;

export async function save(key: string, value: string) {
  const { version } = await read(key);
  await firstOf(SAVE_NEEDS, copies.map((c) => c.put(key, { value, version: version + 1 })));
}

export async function read(key: string) {
  const answers = await firstOf(READ_NEEDS, copies.map((c) => c.get(key)));
  return answers.reduce((a, b) => (b.version > a.version ? b : a));
}

/** Waits for n good answers. Fails when that many can't come any more. */
function firstOf<T>(n: number, calls: Promise<T>[]): Promise<T[]> {
  const good: T[] = [];
  let bad = 0;
  return new Promise((resolve, reject) => {
    for (const call of calls)
      call.then(
        (answer) => good.push(answer) === n && resolve([...good]),
        () => ++bad === calls.length - n + 1 && reject(new Error("too few copies")),
      );
  });
}
`,
);

SD.snippet(
  "standard:consistency-levels",
  "people.ts",
  `
import { Client, types } from "cassandra-driver";

const sure = { prepare: true, consistency: types.consistencies.quorum };
const quick = { prepare: true, consistency: types.consistencies.one };

export async function setPassword(db: Client, id: string, hash: string) {
  await db.execute("UPDATE people SET password_hash = ? WHERE id = ?", [hash, id], sure);
}

export async function passwordHash(db: Client, id: string) {
  const { rows } = await db.execute("SELECT password_hash FROM people WHERE id = ?", [id], sure);
  return rows[0]?.password_hash;
}

export async function photo(db: Client, id: string) {
  const { rows } = await db.execute("SELECT photo_url FROM people WHERE id = ?", [id], quick);
  return rows[0]?.photo_url;
}
`,
);

SD.lessons.consistency = {
  title: "Consistency",
  ask: "What do you promise when the copies disagree?",
  from: "A standard example.",
  minutes: 40,

  guess: {
    scene: "Three machines each keep a copy of your phone number. You change it, and the app says **saved** as soon as any 2 of the 3 have the new one. The third hasn't heard yet, and nobody knows which one that is.",
    q: "A friend looks you up. How many of the three must they ask, to be sure of getting the new number?",
    hint: "Try to pick machines that all missed the change. How many can you find?",
    choices: [
      { text: "1, the nearest", hint: "What if the nearest one is the one that hasn't heard?" },
      { text: "2, any two", right: true },
      { text: "All 3", hint: "That works, but they'd wait for the slowest one. How many of the three could have missed the change?" },
      { text: "No number is enough", hint: "How many of the three have the new number? Could your friend ask every one of them and still miss it?" },
    ],
    why: "Only one copy is old, so any two include one that's new. Each save gets a higher version number, so your friend can tell which of the two to believe. And the third machine can be slow, or dead, without anyone noticing.",
  },

  sim: {
    intro: "You and Sam are having lunch. Three cities each keep a copy of the time, and none of them is in charge. Your app sends every change to all three. Sam's app asks some of them, and believes the highest version. Everything runs ten times slower than real life.",
    goals: [
      ["old", "Move lunch, and have Sam see the old time."],
      ["sure", "Make an old time impossible, and keep it working with copy C off."],
      ["refused", "Cut the network, and get a refusal."],
      ["anyway", "Leave it cut, and get an old time instead."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "You and Sam, with three copies of your lunch time between you",
          board: {
            cols: 3,
            rows: 3,
            small: { cols: 2, rows: 4 },
            nodes: {
              you: { name: "You", at: [0, 1], small: [0, 0], outside: true },
              sam: { name: "Sam", at: [2, 1], small: [1, 0], outside: true },
              a: { name: "Copy A", at: [1, 0], small: [0.5, 1] },
              b: { name: "Copy B", at: [1, 1], small: [0.5, 2] },
              c: { name: "Copy C", at: [1, 2], small: [0.5, 3] },
            },
            links: [
              { from: "you", to: "a", way: "jog", shift: [-18, 0], smallWay: "down", smallShift: [18, 0] },
              { from: "you", to: "b", smallWay: "down" },
              { from: "you", to: "c", label: "cut", way: "jog", shift: [18, 0], smallWay: "down", smallShift: [-18, 0] },
              { from: "sam", to: "a", label: "cut", way: "jog", shift: [-18, 0], smallWay: "down", smallShift: [-18, 0] },
              { from: "sam", to: "b", smallWay: "down" },
              { from: "sam", to: "c", way: "jog", shift: [18, 0], smallWay: "down", smallShift: [18, 0] },
            ],
          },
        },
        (rig) => {
          const { board } = rig;
          const ALL = ["a", "b", "c"];
          const SLOW = 100; // ms that pass in one second on the screen
          const REACHED = [30, 150, 420]; // ms until the quickest copy, the next and the slowest have a save
          const BACK = 30; // ms for a copy to answer that it has it
          const GIVE_UP = 500; // ms an app waits for the answers it needs
          let clock, jobs, held, count, saved, saving, asking, log, shown, random;

          const table = rig.table(["Who", "What", "Copies", "ms"], "Every move and check, the copies that answered, and how long it took");
          // It grows as you go, so it goes last, where it can't push the buttons away.
          rig.el.append(rig.el.querySelector("table"));
          const three = [[1, "1"], [2, "2"], [3, "3"]];
          const needs = rig.add(
            SD.segment({ label: "Copies a save needs", value: 1, options: three, onchange: (n) => rig.say(`From now on, a move counts as saved once ${n === 3 ? "all 3 copies have" : n === 2 ? "2 copies have" : "1 copy has"} it.`) }),
          );
          const asks = rig.add(
            SD.segment({ label: "Copies a read asks", value: 1, options: three, onchange: (n) => rig.say(`From now on, Sam's app asks ${n === 3 ? "all 3 copies" : n === 2 ? "2 copies" : "1 copy"}. It can't know which ones are behind.`) }),
          );
          const wrong = rig.add(
            SD.segment({ label: "What's wrong", value: "none", options: [["none", "Nothing"], ["off", "Copy C is off"], ["cut", "The network is cut"]], onchange: trouble }),
          );

          /* Version 1 is 12:00, and each move is 15 minutes later, so you can tell the versions apart by their time. */
          function hour({ v }) {
            const min = 15 * (v - 1);
            return `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, "0")}`;
          }
          const names = (ids) => (ids.length === 3 ? "all three copies" : `cop${ids.length === 1 ? "y" : "ies"} ${ids.map((id) => id.toUpperCase()).sort().join(" and ")}`);
          /** they(["a"], "has", "have") is "Copy A has". */
          const they = (ids, one, many = one) => names(ids).replace(/^./, (c) => c.toUpperCase()) + " " + (ids.length === 1 ? one : many);
          const shuffle = (list) => list.map((x) => [random(), x]).sort((x, y) => x[0] - y[0]).map(([, x]) => x);
          /* Who can't reach whom right now. A cut leaves you with A, and Sam with B and C. */
          const apart = (who, id) => (wrong.value === "off" ? id === "c" : wrong.value === "cut" && (who === "you") !== (id === "a"));

          /* Everything takes time: a dot to watch, and what happens when it gets there. */
          function travel(who, id, ms, look, then, save) {
            jobs.push({ who, id, save, at: clock + ms, then, dot: board.send(`${who}-${id}`, { time: ms / SLOW + 0.05, ...look }) });
          }
          function lose(who, id, text) {
            board.send(`${who}-${id}`, { time: 1, stop: 0.5, tone: "bad", text });
          }
          function later(ms, then) {
            jobs.push({ at: clock + ms, then, dot: {} });
          }

          /* Your side. */
          function move() {
            if (saving) return rig.say("Your app is still waiting for the last move.");
            const s = { v: ++count, needs: needs.value, start: clock, yes: [] };
            saving = s;
            log.push(s);
            board.set("you", { sub: `saving ${hour(s)}` });
            const near = ALL.filter((id) => !apart("you", id));
            const far = ALL.filter((id) => apart("you", id));
            shuffle(near).forEach((id, i) => send(s, id, REACHED[i] * (0.9 + random() * 0.2)));
            far.forEach((id) => lose("you", id, `v${s.v}`));
            later(GIVE_UP, () => saving === s && refuse(s));
            rig.say(`Your app sends ${hour(s)} to all three copies, as version ${s.v}.${far.length ? ` Only ${names(near)} can hear it.` : ""}`);
          }
          function send(s, id, ms) {
            const look = { text: `v${s.v}`, tone: s.v < count ? "warn" : "" };
            travel("you", id, ms, look, () => {
              if (s.refused) return deliver();
              if (held[id].refused || s.v > held[id].v) held[id] = s;
              travel("you", id, BACK, { back: true, tone: "good" }, () => confirm(s, id), s);
            }, s);
          }
          function confirm(s, id) {
            if (s !== saving || s.yes.includes(id)) return;
            s.yes.push(id);
            if (s.yes.length < s.needs) return rig.say(`${they(s.yes, "has", "have")} it. A save needs ${s.needs}, so your app is still waiting.`);
            saving = null;
            saved = s;
            finish(s, "saved");
            s.off = wrong.value === "off" && !s.yes.includes("c"); // saved without any help from C
            board.set("you", { sub: `saved ${hour(s)}` });
            const rest = ALL.filter((x) => held[x] !== s);
            const news = !rest.length ? "" : wrong.value === "cut" ? ` ${they(rest, "can't hear about it")}.` : s.off && rest.includes("c") ? " Copy C will hear when it's back." : ` ${they(rest, "hasn't", "haven't")} heard yet.`;
            rig.say(`Your app says **saved** after ${s.took} ms. ${they(s.yes, "has", "have")} it.${news}`);
          }
          function refuse(s) {
            saving = null;
            s.refused = true;
            finish(s, "refused", "warn");
            board.set("you", { sub: `still at ${hour(saved)}` });
            // The copies it can reach get the last saved time back.
            const back = ALL.filter((id) => held[id] === s && !apart("you", id));
            back.forEach((id) => send(saved, id, BACK));
            deliver();
            const stays = `So lunch stays at ${hour(saved)}${back.length ? `, and ${names(back)} ${back.length === 1 ? "goes" : "go"} back to it` : ""}.`;
            if (wrong.value === "cut") {
              reach("refused");
              const quiet = ALL.filter((id) => !s.yes.includes(id));
              rig.say(`**Refused.** Only ${names(s.yes)} answered, and a save needs ${s.needs}. Your app can't tell if ${names(quiet)} ${quiet.length === 1 ? "is" : "are"} dead or just out of reach. ${stays}`);
            } else if (wrong.value === "off" && s.needs === 3) rig.say(`**Refused.** A save needs all 3 copies, and C is off. One dead machine stops every save. ${stays}`);
            else rig.say(`**Refused.** Too few copies answered in time. ${stays}`);
          }
          /* Your app keeps trying until every copy has the newest time. */
          function deliver() {
            const s = saving || saved;
            for (const id of ALL) {
              if (apart("you", id) || jobs.some((j) => j.id === id && j.save === s)) continue;
              if (held[id] !== s || (s === saving && !s.yes.includes(id))) send(s, id, 200 + random() * 200);
            }
          }

          /* Sam's side. */
          function check() {
            if (asking) return rig.say("Sam is still waiting for an answer.");
            const near = ALL.filter((id) => !apart("sam", id));
            const behind = near.filter((id) => held[id].v < saved.v);
            const r = { n: asks.value, start: clock, yes: [], got: [], latest: saved, early: !!saving, behind, cut: wrong.value === "cut" };
            asking = r;
            log.push(r);
            board.set("sam", { sub: "asking" });
            shuffle(near).slice(0, r.n).forEach((id) => ask(r, id));
            if (r.n === 3) ALL.filter((id) => apart("sam", id)).forEach((id) => lose("sam", id, "?"));
            later(GIVE_UP, () => asking === r && silent(r));
          }
          function ask(r, id) {
            const ms = 20 + random() * 40;
            travel("sam", id, ms, { tone: "b", text: "?" }, () => {
              const s = held[id];
              travel("sam", id, ms, { back: true, tone: "b", text: `v${s.v}` }, () => {
                r.yes.push(id);
                r.got.push(s);
                if (r.got.length === r.n && asking === r) answer(r);
              });
            });
          }
          function silent(r) {
            asking = null;
            finish(r, "no answer", "warn");
            board.set("sam", { sub: "no answer" });
            if (r.n < 3 || wrong.value === "none") return rig.say("**No answer for Sam.** Something changed while his app was waiting. Let him check again.");
            if (wrong.value === "cut") reach("refused");
            rig.say(`**No answer for Sam.** He asks all 3 copies, and ${wrong.value === "cut" ? "he can't reach A. So his app refuses to guess." : "C is off. One dead machine stops every read."}`);
          }
          function answer(r) {
            asking = null;
            const { latest, n } = r;
            const best = r.got.reduce((x, y) => (y.v > x.v ? y : x));
            const said = (test) => r.yes.filter((id, i) => test(r.got[i]));
            const old = best.v < latest.v;
            const note = best.refused ? ", refused" : old ? ", old" : "";
            finish(r, hour(best) + note, note && "bad");
            board.set("sam", { sub: `sees ${hour(best)}` });
            const sees = `Sam sees **${hour(best)}**`;
            if (best.refused) {
              const kept = said((s) => s === best);
              const until = wrong.value === "cut" && !kept.includes("a") ? "can't be told to drop it until the network is back" : "hadn't been told to drop it yet";
              return rig.say(`**Sam sees ${hour(best)}, which your app refused.** ${they(kept, `had already saved it, and ${until}`)}.`);
            }
            if (old) {
              reach("old");
              const deaf = r.cut && wrong.value === "cut";
              if (deaf) reach("anyway");
              return rig.say(`**Sam sees ${hour(best)}, and lunch is at ${hour(saved)}.** ${deaf ? `${they(r.yes, "can't hear about the move, and nothing tells him that it's behind", "can't hear about the move, and nothing tells him that they're behind")}.` : `${they(r.yes, "hadn't heard yet")}. ${latest.needs} + ${n} isn't more than 3, so a read can miss the new time.`}`);
            }
            if (best.v > latest.v) return rig.say(`${sees} already. When he asked, your app hadn't even said saved.`);
            if (r.early || saved !== latest) return rig.say(`${sees}. That's fair, because your app hadn't said saved when he asked.`);
            if (best.v === 1) return rig.say(`${sees}. No move has been saved yet.`);
            if (latest.needs + n > 3) return sure(r, best, sees, said((s) => s !== best));
            rig.say(sees + lucky(r));
          }
          /* The two numbers overlap, so he had to see it. */
          function sure({ latest, n }, best, sees, late) {
            const off = wrong.value === "off";
            if (off && latest.off) reach("sure");
            const won = late.length ? ` ${they(late, "still had an older version, and the higher one wins")}.` : "";
            rig.say(`${sees}.${won} ${latest.needs} + ${n} is more than 3, so at least one copy he asks always has the new time.${off && !latest.off ? " Now move it again, with C off." : ""}`);
          }
          /* They don't overlap, and he saw it all the same. This says why. */
          function lucky({ latest, n, behind }) {
            const isnt = `${latest.needs} + ${n} isn't more than 3`;
            const miss = ALL.filter((id) => held[id].v < latest.v || held[id].refused);
            if (behind.length >= n) return `, but that was luck. ${isnt}, so he could have asked only copies that hadn't heard.`;
            if (wrong.value === "cut") return `. ${they(["b", "c"].filter((id) => !miss.includes(id)), "heard about it before the cut")}. Move lunch now, and let him check again.`;
            if (wrong.value === "off" && n === 2) return `. He asks the only two copies that are left. Once C is back he could miss a move, because ${isnt}.`;
            if (wrong.value === "off" && miss.includes("c")) return `, but only because C is off. It still has ${hour(held.c)}. Once it's back he could get that, because ${isnt}.`;
            if (!miss.length) return ". By now every copy has it. Let him check sooner after a move.";
            if (miss.length < n) return `. By now only ${names(miss)} hasn't heard, and he asks ${n}. Let him check sooner after a move.`;
            return `. But ${isnt}, so the next time he could miss it.`;
          }

          function finish(x, result, tone = "") {
            x.took = Math.round(clock - x.start);
            x.result = result;
            x.tone = tone;
          }

          function trouble(v) {
            for (const job of jobs.filter((j) => j.who && apart(j.who, j.id))) job.dot.stop = 0;
            jobs = jobs.filter((j) => !j.who || !apart(j.who, j.id));
            deliver();
            rig.say(
              {
                none: "Everything is connected again. Your app sends the newest time to any copy that missed it.",
                off: "Copy C is off. Nobody can reach it, and it hears nothing until it's back.",
                cut: "The network is cut. You can still reach A, and Sam can still reach B and C. All three copies are running.",
              }[v],
            );
          }
          function lines() {
            const cut = wrong.value === "cut";
            for (const who of ["you", "sam"])
              for (const id of ALL) {
                const gone = apart(who, id);
                // On a phone the lines run too close together for words.
                board.line(`${who}-${id}`, !gone ? "" : cut ? "bad" : "off", gone && cut && !board.small ? "cut" : "");
              }
          }

          function show() {
            lines();
            for (const id of ALL) {
              const off = wrong.value === "off" && id === "c";
              board.set(id, { state: off ? "down" : held[id] === saved || held[id] === saving ? "ok" : "busy", sub: off ? "off" : `${hour(held[id])}, v${held[id].v}` });
            }
            const rows = log.slice(-5).map((x) => ({
              cells: [
                x.got ? "Sam" : "You",
                x.got ? x.result || "asking" : `${hour(x)} ${x.result || "waiting"}`,
                [...x.yes].sort().join(", ").toUpperCase() || "none",
                SD.num(x.result ? x.took : Math.floor((clock - x.start) / 10) * 10),
              ],
              tone: x.tone || "",
            }));
            const now = JSON.stringify(rows);
            if (now !== shown) table(rows);
            shown = now;
          }

          function reset() {
            clock = 0;
            jobs = [];
            count = 1;
            saved = { v: 1, needs: 3, yes: [...ALL] };
            held = { a: saved, b: saved, c: saved };
            saving = asking = null;
            log = [];
            random = SD.random(5);
            board.set("you", { sub: "lunch at 12:00" });
            board.set("sam", { sub: "hasn't looked" });
            show();
            rig.say("Press **Move lunch**. When it says saved, press **Let Sam check**.");
          }

          rig.button("Move lunch", move, true);
          rig.button("Let Sam check", check);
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
              show();
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "When the same data sits in several places, the copies will disagree for a moment. You can't prevent that. You choose what people may see while it lasts.",
    body: [
      "In the simulation, no copy is in charge. Every save goes to all three, and you set two numbers: how many must have it before the app says saved, and how many a read asks. With 1 and 1, Sam can ask a copy that hasn't heard.",
      "With 2 and 2, Sam can't miss it. If 2 of the 3 have the save and Sam asks any 2, one of them has it, and its higher version wins. That's a **quorum**. The two numbers have to add up to more than the number of copies. So 3 and 1 works too, until one machine dies and every save stops.",
      "Cut the network, and your side has 1 copy out of 3. Your app can't tell if the others are dead or just out of reach. So it can refuse, or it can save and let Sam see the old time. During a cut there's no third way, and that's the **CAP theorem**. Sam's side has 2 copies, so it can go on.",
      "Make that choice for each kind of data. Ask what an old answer would cost. For a lunch time or a photo, very little. For a password that was just changed, an old answer lets the old password in, so refuse.",
      "Cuts are rare. The other price is there every day: you wait for the slower of the 2 copies. In the simulation's table, a save goes from about 60 ms to about 180.",
    ],
    draw: {
      caption: "3 copies. A save needs 2 and a read asks 2, so one copy is always in both.",
      board: {
        cols: 3,
        rows: 3,
        small: { cols: 2, rows: 4 },
        nodes: {
          save: { name: "Save", sub: "needs 2", at: [0, 1], small: [0, 0], outside: true },
          read: { name: "Read", sub: "asks 2", at: [2, 1], small: [1, 0], outside: true },
          a: { name: "Copy A", sub: "version 8", at: [1, 0], small: [0.5, 1] },
          b: { name: "Copy B", sub: "8, and in both", at: [1, 1], small: [0.5, 2] },
          c: { name: "Copy C", sub: "version 7", at: [1, 2], small: [0.5, 3] },
        },
        links: [
          { from: "save", to: "a", way: "jog", shift: [-18, 0], smallWay: "down", smallShift: [12, 0] },
          { from: "save", to: "b", smallWay: "down", smallShift: [-12, 0] },
          { from: "read", to: "b", smallWay: "down", smallShift: [-12, 0] },
          { from: "read", to: "c", way: "jog", shift: [18, 0], smallWay: "down", smallShift: [12, 0] },
        ],
      },
    },
    words: [
      ["Quorum", "The number of copies that must take part before an answer counts. With 3 copies it's usually 2, and with 5 it's 3."],
      ["Strong consistency", "Once a save is confirmed, nobody sees the old value."],
      ["Eventual consistency", "Copies may disagree for a while. When the saves stop, they all end up the same."],
      ["Network partition", "Some machines can't reach the others, though all of them are running. The simulation called it a cut."],
      ["CAP theorem", "During a partition you can keep every answer right, or keep answering everyone. You can't do both."],
    ],
    gave: "Being sure costs time on every read and every save, because you wait for the slower copy even on a good day. And in a cut, the side with fewer copies stops. If you choose old answers instead, your code has to live with them. Someone will press a button on a screen that's out of date.",
    line: "I'd keep 3 copies. A save waits until 2 of them have it, and a read asks 2. Then a read always finds the newest save, and one machine can die without anyone noticing. If the network splits, the side with 1 copy refuses, and I'd want that for passwords. For photos and counts I'd ask the nearest copy, and accept an answer that's a few seconds old.",
    sources: [
      ["Werner Vogels on eventual consistency", "https://www.allthingsdistributed.com/2008/12/eventually_consistent.html"],
      ["Eric Brewer on CAP, twelve years later", "https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/"],
      ["Cassandra on consistency levels", "https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html"],
      ["D1 limits", "https://developers.cloudflare.com/d1/platform/limits/"],
      ["D1 read replication", "https://developers.cloudflare.com/d1/best-practices/read-replication/"],
    ],
  },

  code: {
    intro: "The first two are standard examples. The third is from open-ping, and its cut network is a phone without a signal.",
    items: [
      {
        ref: "standard:quorum",
        q: "Someone changes one line to make reads faster, and every test passes. But now and then a person saves something, looks again, and sees the old value. Which line was it?",
        right: [3, 11],
        hint: "A read is as slow as the last copy it waits for. What would let it wait less?",
        why: [
          "With line 3 at 1, a read believes the first copy that answers. A save is done when 2 of the 3 have it, so that first copy can be the one that missed it.",
          "Line 2 is tempting, but it's about saves. Lower that one, and saves get faster and break the same promise. 2 and 2 make 4, and either one at 1 leaves only 3.",
          "Tests rarely catch this. On one laptop all three copies hear about a save at nearly the same moment.",
        ],
        gave: [
          "Two people who save at the same moment both read version 7, and both write version 8. The two numbers can't put them in order. That takes someone in charge, which is what the lesson on consensus is about.",
          "And nothing here takes a failed save back, as the app in the simulation does. A copy that got it keeps it, so a save that was refused can still show up later.",
        ],
      },
      {
        ref: "standard:consistency-levels",
        q: "This database runs on three machines, and each keeps a copy of everyone. Two of them go down. Photos still load, but nobody can sign in. Which line chose that?",
        right: [11, 3],
        hint: "It's the same table on the same machines. What's different about the two questions?",
        why: [
          "Line 11 asks with `sure`, and `quorum` means 2 of 3. Only 1 is left, so the database refuses. That one copy may have missed a password that was changed a minute ago.",
          "The photo asks with `quick`. One copy is enough, and if the photo is old, nobody gets hurt.",
          "So the promise isn't a setting of the database. You make it again with each query.",
        ],
        gave: "While two machines are down, nobody can sign in. That's what it costs to never accept an old password.",
      },
      {
        ref: "open-ping:public/sw.js:124-136",
        q: "Your phone has no signal, and you open the open-ping app. It shows you the last answer it saved. Which line keeps you from taking that for a new one?",
        right: [134, 133],
        hint: "An old answer looks just like a new one. What would the screen need, to show you the difference?",
        why: [
          "No signal is a cut network. The app can show an error, or it can show what it knew last. Line 135 picks the old answer, and line 134 tells the screen when it was saved. So you read \"Offline, showing data from 10:42\".",
          "Only two addresses get this, and both just show things. Pause a check without a signal, and you get an error. Pretending that it worked would be worse than saying no.",
        ],
        verdict: "well",
        gave: "What you see can be wrong by now. A service may have gone down since 10:42, and the app can't know. It bets that an old answer with a time on it is worth more to you than an error.",
      },
    ],
    missing: "None of your projects keeps several equal copies of its data and asks more than one of them. Each question goes to one database, so there's only one answer to get. The choice between old and nothing still turns up, in what they cache and in this offline copy. In an interview, say that first, and then say which of your data you'd be strict about.",
  },

  load: {
    q: "Your dashboard, n8builds-admin, shows mailroom's numbers on two pages. The front page keeps them for 5 minutes, so they can be old. The email page is always live. Each needs the same 31 queries on mailroom's database, and mailroom needs that database to send. Say a company opens each page 30 times in its busiest minute. At 100 times that, which part gives out first?",
    hint: "Both pages need the same queries. How often does each one have to run them?",
    right: "live",
    why: [
      "The email page gives out. It's always live, so every view runs the 31 queries again. One D1 database runs one query at a time, so at 1 ms each it does 1,000 a second. At 100 times you'd need 1,550.",
      "The front page needs the same 31. But it keeps the numbers for 5 minutes, so one set of them serves everyone who comes in that time. What you promise decides what a view costs.",
      "Read copies of the database wouldn't save the email page. A copy can be behind, so an answer that's always live has to come from the main one.",
    ],
    next: [
      "Let the email page be 30 seconds old, and throw its saved numbers away when someone presses a button on it. It's live today so that you see your own change, and you still would. Everyone else shares one answer. The price: a bounce can show up 30 seconds late.",
      "Then make each look cheaper. Three of the 31 queries read every delivery report of the last 180 days. Add up those totals as the reports come in, and each becomes one small read. The price: a report that's counted twice makes a total wrong, and it stays wrong.",
    ],
    model: {
      name: "mailroom's numbers in n8builds-admin",
      calm: "A normal busy minute, and mailroom's database hardly notices.",
      base: { label: "Say each page is opened this often in the busiest minute:", unit: "views a minute", grows: "the views", value: 30, min: 5, max: 45, step: 5 },
      notes: "Assumes the paid plan and 1 ms a query. The 31 queries are counted from mailroom's code: 2 for each of its 11 apps, and 9 more. Fetching the front page's numbers again takes a second. In the busiest second mailroom sends one email, with 15 queries.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 4 },
        nodes: {
          people: { name: "The company", at: [0, 0], small: [0, 0], outside: true },
          dash: { name: "Dashboard", at: [1, 0], small: [0, 1], state: "ok" },
          copy: { name: "Front page", at: [2, 0], small: [1, 1], fill: 0 },
          live: { name: "Email page", at: [2, 1], small: [0, 2], fill: 0 },
          apps: { name: "Your 11 apps", at: [0, 1], small: [0, 3], outside: true },
          send: { name: "Sending", at: [1, 1], small: [1, 3], fill: 0 },
        },
        links: [
          { id: "view", from: "people", to: "dash" },
          { id: "look", from: "dash", to: "live", way: "jog", shift: [16, 0], smallShift: 0 },
          { id: "again", from: "dash", to: "copy", kind: "thin" },
          { id: "mail", from: "apps", to: "send", kind: "thin" },
        ],
      },
      flow: [
        { link: "view", next: [1, 2, 3] },
        { link: "look", next: [] },
        { link: "again", next: [], chance: 0.08 },
        { link: "mail", next: [], chance: 0.08 },
      ],
      parts: {
        live: {
          name: "The email page",
          what: "31 queries, always live",
          use: (perMinute) => ((perMinute / 60) * 31) / 1000,
          sub: (perMinute, u) => `${SD.num(u * 1000, u < 0.1 ? 1 : 0)} of 1,000 a second`,
          broke: "Always live means 31 queries for every view, and at 1 ms each the database does 1,000 a second. After that they wait in line. Your emails wait in the same line, because mailroom asks that database before every send.",
          fix: "Let it be 30 seconds old",
        },
        copy: {
          name: "The front page",
          what: "31 queries, kept 5 min.",
          // Fetched once every 5 minutes, by everyone who comes in the second that takes.
          use: (perMinute) => (Math.max(1, perMinute / 60) * 31) / 300 / 1000,
          sub: (perMinute, u) => `${SD.num(u * 1000, 1)} of 1,000 a second`,
          no: "It needs the same 31 queries, so it's a fair guess. But it keeps the numbers for 5 minutes, so it doesn't run them for every view. Even if 50 people come in the second it takes to fetch them again, that's about 5 queries a second on average.",
          broke: "So many people come while the numbers are being fetched that the database can't keep up.",
          fix: "Let one visitor fetch them for everyone",
        },
        send: {
          name: "Sending",
          what: "15 queries an email",
          use: () => 15 / 1000,
          sub: () => "15 of 1,000 a second",
          no: "More people looking doesn't mean more mail, so this doesn't grow. It's the one that suffers, though. Every email waits in the same line as the page views.",
          broke: "More mail goes out than one database can check.",
          fix: "Give each app its own database",
        },
      },
    },
  },

  recall: [
    {
      q: "Five machines each keep a copy of the same data. The app says saved once 3 of them have the change. How many must a read ask, to be sure of seeing it?",
      choices: [
        { text: "1", hint: "Two of the five may have missed it. What if you ask one of those?" },
        { text: "2", hint: "Two of the five may have missed it. Could those be the two you ask?" },
        { text: "3", right: true },
        { text: "5", hint: "That works, until one of them is slow or dead. How many of the five could have missed the change?" },
      ],
      why: "3 and 3 make 6, and there are only 5 copies, so the two groups share at least one. It also means that 2 machines can be down, and both saves and reads go on.",
    },
    {
      q: "Three machines each keep a copy of every password and every like count. Two of the three can't be reached. What should happen?",
      choices: [
        { text: "Sign-in refuses, and likes show an old number", right: true },
        { text: "Both refuse, because the data may be old", hint: "Who gets hurt by a like count from a minute ago?" },
        { text: "Both answer from the machine that's left, so that nothing looks broken", hint: "Someone changed a stolen password a minute ago. What does that machine think?" },
        { text: "Sign-in answers, and likes refuse", hint: "Which of the two does more harm when it's wrong?" },
      ],
      why: "You choose for each kind of data. An old like count costs nothing. An old password can let the wrong person in, so there it's better to say no.",
    },
    {
      q: "A database keeps 3 copies. Every save waits until all 3 have it, and a read asks only 1. Then one copy dies. What do people notice?",
      choices: [
        { text: "Saves stop, and reads go on", right: true },
        { text: "Reads stop, and saves go on", hint: "How many copies does a read need here? How many does a save need?" },
        { text: "Now and then someone sees an old value", hint: "Which save could a copy have missed, if every save waited for all 3?" },
        { text: "Nothing, because two copies are left", hint: "What is each save waiting for?" },
      ],
      why: "A read never misses anything this way, and it's quick. The price is that one dead machine out of three stops every save. With 2 and 2, nobody would notice.",
    },
    {
      q: "The link between two data centers breaks, and you let both of them keep taking saves and answering. What did you give up?",
      choices: [
        { text: "The saves made on the smaller side", hint: "That side wrote them down. So what can't the other side know?" },
        { text: "Knowing that an answer is the latest", right: true },
        { text: "Nothing, as long as the break is short", hint: "How long does it take to read one old value and act on it?" },
        { text: "Speed, since each save has to wait for the other side", hint: "Can it wait for a side it can't reach?" },
      ],
      why: "Each side answers with what it has, and it can't hear what the other side saved. The other choice was to refuse on one side. While the link is down, those are the only two.",
    },
    {
      q: "A database keeps several copies, and each save gets a higher version number. A read asks two copies. One answers with version 7 and the other with version 8. What should it do?",
      choices: [
        { text: "Ask again until both say the same", hint: "What if one of them is cut off for an hour?" },
        { text: "Show an error, because the data is broken", hint: "Is it? How long does a save take to reach every copy?" },
        { text: "Show version 8, and pass it on to the other copy", right: true },
        { text: "Show version 7, because more copies may agree on it", hint: "They don't vote on it. Which of the two was saved later?" },
      ],
      why: "The higher version was saved later, so it wins. Copies that are a moment apart are normal. Passing the new one on means the next read finds them the same.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "Your app runs in the US and in Europe, and each side has its own copy of the list of people who said \"stop emailing me\". The link between the two broke 40 minutes ago. In 10 minutes the US side is due to send a newsletter to 20,000 people. What do you do?",
    facts: [
      "People in Europe can still press \"stop emailing me\", and about 3 an hour do. The US side can't hear about it.",
      "The US side also sends the receipts for orders, and it checks the same list.",
      "The link is usually back within 2 hours.",
    ],
    options: [
      { text: "Send everything. The list is only 40 minutes old", reply: "About 2 people who asked you to stop get another email, and you can't take it back. You'd do that to save 2 hours on something that can wait." },
      { text: "Hold the newsletter, and keep sending receipts", reply: "You looked at each email on its own. The newsletter can wait, so an old list isn't good enough for it. A receipt can't wait, and the person just bought something, so an old list will do." },
      { text: "Stop all email until the link is back", reply: "Nobody gets an email they didn't want. But people who just paid get no receipt, and some of them will pay again or write to you. One broken link has become two problems." },
    ],
    best: 1,
    points: [
      "Said what the old list costs, with a number: about 2 people get an email they asked you to stop.",
      "Said why that matters more than being late: a sent email can't be taken back.",
      "Chose differently for the newsletter and the receipts, and said why.",
      "Said when you'd stop waiting, such as after 4 hours, and what you'd do then.",
      "Said how the two lists come together again: an address on either one stays on.",
    ],
    model: [
      "I'd hold the newsletter and keep sending receipts. In 40 minutes about 2 people in Europe have pressed stop, and the US side doesn't know who. I can't take an email back, and the newsletter is just as good tonight.",
      "A receipt is different. Someone is waiting for it, and the chance that they pressed stop in the last 40 minutes is tiny. So there I accept the old list.",
      "When the link is back, I join the two lists, and an address on either one stays on. Then the newsletter goes out. If the link is still down after 4 hours, I'd have someone copy Europe's list over by hand, and not send without it.",
    ],
  },

  say: {
    question: "The link between two copies of your user profiles goes down. Do you keep answering on both sides?",
    push: "Now it's the balance on a gift card. Same answer?",
    points: [
      "Asks first what an old answer would cost, for this kind of data.",
      "For profiles, keeps answering. The worst case is an old name or photo for a while.",
      "For the gift card, refuses on the side that can't be sure, because both sides could spend the same money.",
      "Says what that gives up: some people can't pay with their card, though the shop is running.",
      "With two copies neither side has a majority, so adds a third and asks for 2 of 3.",
      "How the sides come together afterward, such as the newest change to a profile wins.",
      "How you'd notice, such as an alert when a copy hasn't heard from the others for 30 seconds.",
    ],
    model: [
      "For profiles, yes. If someone sees an old photo for ten minutes, nothing bad happens, and an error on every page would be worse. Each side takes changes and marks them with a time. When the link is back, the newest change wins.",
      "I'd give up one thing. If someone edits their profile on both sides during the break, one of the edits is lost. For a photo I accept that.",
      "For a gift card, no. With $50 on it, each side could sell something for $50, and we'd pay for one of them. With only two copies, neither side can be sure, so both would have to refuse. I'd add a third copy somewhere else, and a payment then needs 2 of the 3. The side that can only reach 1 says \"try again in a few minutes\". Some people can't use their card for a while, and I'd rather have that than give money away.",
      "I'd want an alert when a copy hasn't heard from the others for 30 seconds, and a count of the payments we refused. That count tells me what being strict costs, and if it's high, I could let small amounts through.",
    ],
  },
};
