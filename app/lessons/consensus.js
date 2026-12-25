/* Storage that can say no, for the last of the three code questions. */
SD.snippet(
  "standard:fence",
  "leader.sql",
  `
-- Taking over. The term goes up with every new leader.
UPDATE leader
   SET term = term + 1, holder = :me, runs_out = :now + 30
 WHERE runs_out < :now
RETURNING term;

-- Saving. Every save carries the term from above.
UPDATE counter
   SET last_number = :number, term = :term
 WHERE name = 'orders'
   AND term <= :term;

-- 1 row changed: saved.
-- 0 rows changed: there's a newer leader, so stop.
`,
);

{
  const NAMES = ["A", "B", "C", "D", "E"];
  const MAJORITY = 3;
  const BEAT = 0.6; //      seconds between two words from the leader
  const SHORT = 2.2; //     the least,
  const LONG = 4.6; //      and the most, a machine waits for word from the leader
  const GIVE_UP = 1.7; //   a leader that can't hear a majority stops after this, before anyone else may vote
  const ORDER = 0.7; //     seconds between two orders
  const STUB = 0.07; //     seconds from a machine up to the cable, or down from it,
  const HOP = 0.08; //      and along the cable from one machine to the next
  const list = (all) => all.map((m) => m.name).join(", ").replace(/, (\w)$/, " and $1");

  /* ---------- the model ----------
     Five machines on one cable, and a storage that all of them can always reach.
     on(what, ...) is called for everything worth telling the learner. */
  function shop(on) {
    const w = { votes: false, fence: false };
    let random;
    const wait = () => SHORT + random() * (LONG - SHORT);
    const joined = (a, b) => !w.cut || a < w.cut === b < w.cut;
    w.up = () => w.machines.filter((m) => m.on && !m.frozen);
    w.leaders = () => w.up().filter((m) => m.role === "leads");
    w.side = (m) => w.up().filter((x) => joined(x.i, m.i));

    w.start = () => {
      random = SD.random(40);
      Object.assign(w, { clock: 0, changed: 0, cut: 0, seen: 1, log: [101, 102, 103].map((n) => ({ n, by: 0, term: 1 })), twice: 0, wires: [], trips: [], orders: [], next: ORDER, turn: 0 });
      w.machines = NAMES.map((name, i) => ({ i, name, on: true, frozen: false, clock: 0, term: 1, top: 1, led: 1, used: true, ballots: {}, got: [], mail: [], role: "follows", boss: 0, heard: 0, to: 0, until: SHORT, limit: wait() }));
      for (const m of w.machines) m.left = m.limit;
      Object.assign(w.machines[0], { role: "leads", boss: null, beat: 0, answered: [0, 0, 0, 0, 0], ready: true, next: 104 });
    };

    const send = (from, to, kind, data) => w.wires.push({ from, to, kind, ...data, t: 0, time: 2 * STUB + HOP * Math.abs(from - to) });
    const toAll = (m, kind, data) => w.machines.forEach((x) => x.i !== m.i && send(m.i, x.i, kind, data));
    const visit = (m, kind, data) => w.trips.push({ from: m.i, kind, term: m.term, ...data, f: 0 });

    /* ----- becoming the leader, and stopping ----- */
    function lead(m) {
      Object.assign(m, { role: "leads", boss: null, led: m.term, used: true, beat: 0, ready: false, save: null, stop: false, answered: NAMES.map((_, i) => (m.got.includes(i) ? m.clock : -Infinity)) });
      visit(m, "claim"); // tells storage the new term, and reads the last number from it
    }
    function stop(m, why, other) {
      Object.assign(m, { role: "follows", boss: null, ready: false, save: null, stop: false, left: (m.limit = wait()) });
      on("stops", m, why, other);
    }
    function follow(m, boss, term) {
      if (m.role === "leads") stop(m, term > m.term ? "newer" : "tie", w.machines[boss]);
      if (m.boss !== boss || m.term !== term) m.limit = wait();
      Object.assign(m, { role: "follows", boss, term, led: term, top: Math.max(m.top, term), used: true, heard: m.clock, left: m.limit });
      keep(m, boss);
    }
    /** For this long it votes for nobody else. By then the leader it knows has stopped, or is out of reach. */
    const keep = (m, to) => Object.assign(m, { to, until: m.clock + SHORT });

    /* ----- voting. One vote for each term, and it's never taken back ----- */
    function ask(m) {
      if (m.used) m.term = ++m.top; // someone else had this term, so it takes one it has never voted in
      Object.assign(m, { role: "asks", boss: null, used: false, rival: null, got: [m.i], asked: m.clock, told: false, left: (m.limit = wait()) });
      m.ballots[m.term] = m.i;
      toAll(m, "ask", { term: m.term });
    }
    function vote(m, from, term) {
      const gave = m.ballots[term] ?? from;
      const yes = m.role !== "leads" && gave === from && term >= m.term && (m.to === from || m.clock >= m.until);
      if (yes) {
        Object.assign(m, { role: "follows", boss: null, term, top: Math.max(m.top, term), used: true, left: m.limit });
        m.ballots[term] = from;
        keep(m, from);
      }
      send(m.i, from, "vote", { yes, gave, term, top: m.top });
    }

    /* ----- what a machine does with a message ----- */
    function hear(m, x) {
      if (x.kind === "word") {
        const counts = m.role === "leads" ? x.term > m.term || (x.term === m.term && x.from < m.i) : x.term >= m.led;
        if (!counts) return;
        follow(m, x.from, x.term);
        send(m.i, x.from, "heard", { term: x.term, at: x.at });
      } else if (x.kind === "heard") {
        if (m.role === "leads" && m.term === x.term) m.answered[x.from] = Math.max(m.answered[x.from], x.at);
      } else if (x.kind === "ask") vote(m, x.from, x.term);
      else if (m.role === "asks" && m.term === x.term) {
        if (x.yes && !m.got.includes(x.from)) m.got.push(x.from);
        if (!x.yes) Object.assign(m, { used: true, top: Math.max(m.top, x.top), rival: x.gave === m.i ? m.rival : w.machines[x.gave] });
        if (m.got.length >= MAJORITY) {
          lead(m);
          on("wins", m);
        }
      }
    }

    /* ----- handing out numbers ----- */
    const reaches = (m, o) => {
      const at = w.machines[o.at];
      return at === m || (at?.on && !at.frozen && at.boss === m.i && joined(at.i, m.i));
    };
    function serve(m) {
      if (!m.ready || m.save) return;
      const i = w.orders.findIndex((o) => reaches(m, o));
      if (i < 0 && !m.stop) return;
      const order = i < 0 ? { at: m.i } : w.orders.splice(i, 1)[0];
      if (m.stop) {
        // It has checked that it's the leader and picked a number. Then nothing.
        Object.assign(m, { stop: false, frozen: true, hand: { n: m.next, order } });
        for (const o of w.orders) if (o.at === m.i) o.at = -1;
        on("froze", m, m.next);
      } else save(m, m.next, order);
    }
    function save(m, n, order, late) {
      m.save = { n };
      visit(m, "save", { n, order, late });
    }
    function store(x) {
      x.ok = !(w.fence && x.term < w.seen);
      if (x.ok) {
        w.seen = Math.max(w.seen, x.term);
        if (x.kind === "save") {
          const others = w.log.filter((l) => l.n === x.n);
          w.log.push({ n: x.n, by: x.from, term: x.term, late: x.late });
          if (others.length === 1) w.twice++;
          on("saved", w.machines[x.from], x, others[0]);
        }
      } else {
        if (x.order) w.orders.unshift({ at: x.from });
        on("refused", w.machines[x.from], x);
      }
      x.last = Math.max(...w.log.map((l) => l.n));
    }
    function answer(m, x) {
      if (m.on && m.role === "leads" && m.term === x.term) {
        if (!x.ok) {
          m.term = w.seen;
          m.top = Math.max(m.top, w.seen);
          stop(m, "refused");
        } else if (x.kind === "claim") Object.assign(m, { ready: true, next: x.last + 1 });
        else Object.assign(m, { save: null, next: x.n + 1 });
      }
      if (x.late) {
        for (const y of m.mail.splice(0)) hear(m, y); // now it reads what came in while it was frozen
        m.late = false;
      }
    }

    /* ----- time ----- */
    /** Where on the cable a message is: 1.5 is half way between B and C. */
    w.place = (x) => x.from + Math.sign(x.to - x.from) * Math.max(0, Math.min(Math.abs(x.to - x.from), (x.t - STUB) / HOP));
    w.tick = (dt) => {
      w.clock += dt;
      w.next -= dt;
      if (w.next <= 0) {
        w.next += ORDER;
        w.orders.push({ at: -1 });
      }
      const up = w.up();
      for (const o of w.orders) if (up.length && (o.at < 0 || !w.machines[o.at].on)) o.at = up[(w.turn += 2) % up.length].i;

      const wires = w.wires;
      w.wires = [];
      for (const x of wires) {
        const before = w.place(x);
        x.t += dt;
        const cut = w.cut && (before - w.cut + 0.5) * (w.place(x) - w.cut + 0.5) <= 0;
        const m = w.machines[x.to];
        if (cut) on("lost", x);
        else if (x.t < x.time) w.wires.push(x);
        else if (m.on) m.frozen || m.late ? m.mail.push(x) : hear(m, x);
      }
      const trips = w.trips;
      w.trips = [];
      for (const x of trips) {
        x.f += dt / (x.back ? 0.18 : x.late ? 0.9 : 0.28);
        if (x.f < 1) w.trips.push(x);
        else if (!x.back) {
          store(x);
          w.trips.push(Object.assign(x, { back: true, f: 0 }));
        } else answer(w.machines[x.from], x);
      }

      for (const m of w.machines) {
        if (m.frozen) continue;
        m.clock += dt;
        if (!m.on) continue;
        if (m.role === "leads") {
          m.beat -= dt;
          if (m.beat <= 0) {
            m.beat = BEAT;
            toAll(m, "word", { term: m.term, at: m.clock });
          }
          const near = w.machines.filter((x) => x !== m && m.clock - m.answered[x.i] < GIVE_UP);
          if (w.votes && !m.late && near.length + 1 < MAJORITY) stop(m, "alone", near);
          else if (!m.late) serve(m);
          continue;
        }
        m.left -= dt;
        if (m.role === "asks" && !m.told && m.clock - m.asked > 1.1) {
          m.told = true;
          on("loses", m);
        }
        if (m.left > 0) continue;
        if (w.votes) ask(m);
        else {
          m.term = ++m.top;
          lead(m);
          on("takes", m);
        }
      }
    };

    /* ----- what the learner does ----- */
    w.touch = () => (w.changed = w.clock);
    w.flip = (m) => {
      m.on = !m.on;
      if (m.hand) w.orders.unshift({ at: -1 });
      Object.assign(m, { frozen: false, late: false, stop: false, hand: null, mail: [], role: "follows", boss: null, ready: false, save: null, left: (m.limit = wait()) });
      if (!w.votes) m.led = 0; // without a vote, it follows the first leader it hears
      w.touch();
    };
    w.freeze = (m) => (m.stop = true);
    w.wake = (m) => {
      const { n, order } = m.hand;
      Object.assign(m, { frozen: false, late: true, hand: null });
      save(m, n, order, true);
      w.touch();
      return n;
    };
    w.rule = (votes) => {
      w.votes = votes;
      const top = Math.max(...w.machines.map((m) => m.top));
      for (const m of w.machines) {
        m.top = top; // a vote never uses a term that somebody took without one
        if (m.role === "leads") m.answered = NAMES.map(() => m.clock);
        else {
          // Everyone's wait starts again, so a leader that has to stop still does it before anyone votes.
          Object.assign(m, { role: "follows", used: true, left: m.limit });
          keep(m, m.boss);
        }
      }
      w.touch();
    };
    return w;
  }

  /* ---------- the picture ---------- */
  function picture(w, press) {
    const { s } = SD;
    const INK = "#0f211a";
    const ON_RED = "light-dark(#ffffff, #0f211a)"; // the red is lighter in the dark theme
    const CABLE = 14;
    const TOP = 40;
    const TALL = 88;
    const STORE = TOP + TALL + 54;
    const HIGH = STORE + 86;
    const text = (size, weight, attrs) => s("text", { "text-anchor": "middle", ...attrs, style: { fontSize: `${size}px`, fontWeight: weight, fill: "var(--ink)", pointerEvents: "none" } });
    const line = (color, width, attrs) => s("line", { ...attrs, style: { stroke: color, strokeWidth: width } });
    const set = (el, attrs) => {
      for (const [k, v] of Object.entries(attrs)) if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v);
    };
    const put = (el, words) => el.textContent !== words && (el.textContent = words);

    const cables = [line("var(--flow)", 8), line("var(--flow)", 8)];
    const ends = [line("var(--fault)", 4), line("var(--fault)", 4)];
    const wall = line("var(--fault)", 3, { "stroke-dasharray": "7 6" });
    const moving = s("g");
    const tiles = s("g");
    const box = s("rect", { x: 1, y: STORE, height: 84, rx: 5, style: { fill: "var(--raised)", stroke: "var(--ink)", strokeWidth: 2.25 } });
    const title = text(16, 700, { x: 13, y: STORE + 23, "text-anchor": "start" });
    const rule = text(14.5, 500, { y: STORE + 23, "text-anchor": "end" });
    title.textContent = "Storage";

    const all = w.machines.map((m) => {
      const drop = line("var(--flow)", 4);
      const road = line("var(--soft)", 3);
      const face = s("rect", { y: TOP, height: TALL, rx: 5 });
      const name = text(21, 700, { y: TOP + 25 });
      const role = text(14.5, 600, { y: TOP + 45 });
      const term = text(14.5, 500, { y: TOP + 63 });
      const under = s("rect", { y: TOP + TALL - 15, height: 7, rx: 3.5, style: { fill: "color-mix(in srgb, var(--ink) 16%, transparent)" } });
      const bar = s("rect", { y: TOP + TALL - 15, height: 7, rx: 3.5 });
      const slip = s("rect", { y: TOP + TALL + 6, height: 23, rx: 2, style: { stroke: INK, strokeWidth: 1.5 } });
      const says = text(14.5, 600, { y: TOP + TALL + 22.5 });
      says.style.fill = INK;
      name.textContent = m.name;
      const g = s(
        "g",
        {
          role: "button",
          tabindex: 0,
          style: { cursor: "pointer" },
          onclick: () => press(w.machines[m.i]),
          onkeydown: (e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            press(w.machines[m.i]);
          },
        },
        face,
        name,
        role,
        term,
        under,
        bar,
      );
      return { drop, road, face, name, role, term, under, bar, slip, says, g };
    });
    const el = s(
      "svg",
      { role: "group", "aria-label": "Five machines on one cable, and the storage they all save to", height: HIGH, style: { display: "block", maxWidth: "none", overflow: "visible", fontFamily: "var(--display)" } },
      all.map((p) => [p.road, p.drop]),
      cables,
      wall,
      ends,
      box,
      title,
      rule,
      tiles,
      all.map((p) => [p.slip, p.says, p.g]),
      moving,
    );

    let wide = 0;
    let small = false;
    let half = 0;
    const x = (i) => ((i + 0.5) * wide) / 5;
    function layout() {
      small = (el.parentNode?.clientWidth || 700) < 590;
      // On a phone, five boxes in a row need every pixel there is.
      Object.assign(el.style, { margin: small ? "0 -8px" : "0", width: small ? "calc(100% + 16px)" : "100%" });
      // While the page is being put together there's hardly any width. This runs again when there is.
      wide = el.clientWidth > 200 ? el.clientWidth : 700;
      half = (wide / 5 - (small ? 4 : 26)) / 2;
      set(el, { viewBox: `0 0 ${wide} ${HIGH}` });
      set(box, { width: wide - 2 });
      set(rule, { x: wide - 13 });
      all.forEach((p, i) => {
        set(p.drop, { x1: x(i), x2: x(i), y1: CABLE, y2: TOP });
        set(p.road, { x1: x(i), x2: x(i), y1: TOP + TALL, y2: STORE });
        set(p.face, { x: x(i) - half, width: half * 2 });
        for (const t of [p.name, p.role, p.term, p.says]) set(t, { x: x(i) });
        set(p.under, { x: x(i) - half + 8, width: half * 2 - 16 });
        set(p.bar, { x: x(i) - half + 8 });
        set(p.slip, { x: x(i) - Math.min(half - 3, 44), width: Math.min(half * 2 - 6, 88) });
      });
      drawn = "";
      draw();
    }

    /* ----- the machines, the cable and the numbers ----- */
    let drawn = "";
    function draw() {
      const at = (w.cut * wide) / 5;
      const gap = w.cut ? 10 : 0;
      set(cables[0], { x1: x(0) - 2, x2: w.cut ? at - gap : x(4) + 2, y1: CABLE, y2: CABLE });
      set(cables[1], { x1: w.cut ? at + gap : x(4), x2: x(4) + 2, y1: CABLE, y2: CABLE });
      for (const e of [...ends, wall]) e.style.display = w.cut ? "" : "none";
      ends.forEach((e, k) => set(e, { x1: at + (k ? gap : -gap), x2: at + (k ? gap : -gap), y1: CABLE - 9, y2: CABLE + 9 }));
      set(wall, { x1: at, x2: at, y1: CABLE + 6, y2: STORE - 8 });

      all.forEach((p, i) => {
        const m = w.machines[i];
        const leads = m.on && !m.frozen && m.role === "leads";
        const lit = leads || m.frozen;
        const quiet = m.clock - m.heard > BEAT * 2;
        const role = !m.on ? "off" : m.frozen ? "frozen" : leads ? "leads" : m.role === "asks" ? (small ? `${m.got.length} of 5` : `${m.got.length} of 5 votes`) : m.boss === null || quiet ? "silence" : `hears ${NAMES[m.boss]}`;
        put(p.role, role);
        put(p.term, m.on ? `term ${m.term}` : "");
        const full = m.on && !lit;
        p.under.style.display = p.bar.style.display = full ? "" : "none";
        if (full) {
          const left = Math.max(0, m.left / LONG);
          set(p.bar, { width: Math.round(left * (half * 2 - 16) * 10) / 10 });
          p.bar.style.fill = left < 0.3 ? "var(--fault)" : left < 0.45 ? "var(--amber)" : "var(--ink)";
        }
        const vote = m.on && w.votes && !m.hand ? m.ballots[m.term] : undefined;
        p.slip.style.display = p.says.style.display = vote === undefined ? "none" : "";
        const won = vote !== undefined && w.machines[vote].role === "leads" && w.machines[vote].term === m.term;
        put(p.says, vote === undefined ? "" : small ? `for ${NAMES[vote]}` : `votes for ${NAMES[vote]}`);
        const two = leads && w.leaders().length > 1;
        const look = [m.on, m.frozen, leads, two, won, vote].join();
        if (p.look !== look) {
          p.look = look;
          Object.assign(p.face.style, {
            fill: !m.on ? "transparent" : m.frozen ? "#bfe0ff" : leads ? "var(--lamp)" : "var(--raised)",
            stroke: two ? "var(--fault)" : "var(--ink)",
            strokeWidth: two ? 4 : 2.25,
            strokeDasharray: m.on ? "" : "6 5",
          });
          for (const t of [p.name, p.role, p.term]) t.style.fill = lit ? INK : m.on ? "var(--ink)" : "var(--soft)";
          p.slip.style.fill = won ? "#ffe48a" : "#ffffff";
          p.drop.style.opacity = m.on ? 1 : 0.35;
        }
        const words = !m.on ? "off" : m.frozen ? "frozen" : leads ? "leads" : m.role === "asks" ? `asks for votes and has ${m.got.length} of 5` : m.boss === null || quiet ? "hears nothing from a leader" : `follows ${NAMES[m.boss]}`;
        set(p.g, { "aria-label": `${m.name}, ${words}, term ${m.term}. Switch it ${m.on ? "off" : "on"}` });
      });

      put(rule, w.fence ? `refuses terms under ${w.seen}` : "takes every save");
      const step = small ? 38 : 58;
      const fits = Math.floor((wide - 22) / step);
      const key = `${w.log.length} ${w.twice} ${fits}`;
      if (key !== drawn) {
        drawn = key;
        const count = {};
        for (const l of w.log) count[l.n] = (count[l.n] || 0) + 1;
        tiles.replaceChildren(
          ...w.log.slice(-fits).map((l, k) => {
            const bad = count[l.n] > 1;
            const g = s("g", { transform: `translate(${12 + k * step} ${STORE + 34})` }, s("rect", { width: step - 5, height: 41, rx: 3, style: { fill: bad ? "var(--fault-ground)" : "color-mix(in srgb, var(--panel) 45%, var(--raised))", stroke: bad ? "var(--fault)" : "none", strokeWidth: 2 } }));
            const n = text(15, 700, { x: (step - 5) / 2, y: 17 });
            const by = text(14, 500, { x: (step - 5) / 2, y: 34 });
            n.textContent = l.n;
            by.textContent = small ? NAMES[l.by] : `from ${NAMES[l.by]}`;
            for (const t of [n, by]) t.style.fill = bad ? "var(--fault)" : "var(--ink)";
            g.append(n, by);
            return g;
          }),
        );
      }
    }

    /* ----- what's on its way ----- */
    const quietly = SD.reduced();
    const live = new Map();
    let sparks = [];
    /** A dot, or a tag with a word on it. */
    function dot(words, fill, ink, size = 4.5) {
      if (!words) return s("circle", { r: size, style: { fill, stroke: INK, strokeWidth: 1.5 } });
      const t = text(14, 700, { y: 5 });
      t.style.fill = ink;
      t.textContent = words;
      const room = 12 + words.length * 8;
      return s("g", null, s("rect", { x: -room / 2, y: -11, width: room, height: 22, rx: 4, style: { fill, stroke: INK, strokeWidth: 1.5 } }), t);
    }
    const looks = {
      word: () => dot("", "#ffffff"),
      heard: () => dot("", "#ffffff", "", 3),
      ask: () => dot("?", "var(--amber)", INK),
      vote: (m) => (m.yes ? dot(NAMES[m.to], "#ffffff", INK) : dot("no", "var(--fault)", ON_RED)),
      claim: () => dot("", "#bfe0ff", "", 6),
      save: (m) => dot(String(m.n), "#ffffff", INK),
      saved: () => dot("", "var(--lamp)", "", 5),
      refused: () => dot("no", "var(--fault)", ON_RED),
    };
    function move() {
      const seen = new Set();
      const show = (key, look, px, py) => {
        seen.add(key);
        let d = live.get(key);
        if (!d || d.look !== look) {
          d?.el.remove();
          live.set(key, (d = { look, el: looks[look](key) }));
          moving.append(d.el);
        }
        d.el.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
      };
      for (const m of quietly ? [] : w.wires) {
        const end = Math.max(0, 1 - m.t / STUB, 1 - (m.time - m.t) / STUB);
        show(m, m.kind, x(w.place(m)), CABLE + end * (TOP - CABLE));
      }
      for (const t of quietly ? [] : w.trips) show(t, t.back ? (t.ok ? "saved" : "refused") : t.kind, x(t.from), TOP + TALL + (t.back ? 1 - t.f : t.f) * (STORE - TOP - TALL - 12));
      for (const m of w.machines) if (m.hand) show(m.hand, "save", x(m.i), TOP + TALL);
      for (const [key, d] of live) if (!seen.has(key)) d.el.remove(), live.delete(key);
    }
    layout();
    return {
      el,
      layout,
      draw() {
        draw();
        move();
      },
      /** A message that ran into the cut. */
      spark(m) {
        if (quietly || m.kind === "heard") return;
        const el = s("circle", { r: 7, cx: (w.cut * wide) / 5 + (m.from < w.cut ? -10 : 10), cy: CABLE, style: { fill: "none", stroke: "var(--fault)", strokeWidth: 3 } });
        moving.append(el);
        sparks.push({ el, left: 0.25 });
      },
      cool(dt) {
        for (const p of sparks) if ((p.left -= dt) <= 0) p.el.remove();
        sparks = sparks.filter((p) => p.left > 0);
      },
    };
  }

  /* ---------- the two together ---------- */
  const build = (reach) =>
    SD.rig(
      {
        label: "Five machines that need one leader",
        readouts: [
          ["boss", "Leading now", ""],
          ["twice", "Numbers given out twice", ""],
          ["wait", "Orders waiting", ""],
        ],
      },
      (rig) => {
        let queue = [];
        let until = 0;
        let told = new Set();
        function speak({ text, once }) {
          if (once) told.add(once);
          rig.say(text);
          until = w.clock + 1 + text.split(" ").length * 0.16;
        }
        /** Says it at once, and forgets what was waiting. */
        function tell(text) {
          queue = [];
          speak({ text });
        }
        /** Says it when what's on screen has been up long enough to read, if it's still true by then. */
        function later(text, { still = () => true, once } = {}) {
          if (once && (told.has(once) || queue.some((x) => x.once === once))) return;
          queue = [...queue, { text, still, once }].slice(-2);
          talk();
        }
        function talk() {
          queue = queue.filter((x) => x.still());
          if (queue.length && w.clock >= until) speak(queue.shift());
        }
        /** Who led before this machine did. */
        const before = (m) => w.machines.find((x) => x !== m && x.was);
        const leads = (m) => w.leaders().includes(m);

        const news = {
          lost: (x) => pic.spark(x),
          takes(m) {
            const [other] = w.leaders().filter((x) => x !== m);
            const last = before(m);
            const now = `**${m.name} got tired of waiting and took over.**`;
            const still = () => leads(m) && (!other || leads(other));
            if (other && w.side(m).includes(other)) later(`${now} ${other.name} leads as well, and hasn't heard about it yet.`, { still });
            else if (other && w.fence && m.term > other.term) later(`${now} ${other.name} never heard about it. It finds out when storage refuses its save.`, { still });
            else if (other) later(`${now} ${other.name} never heard about it and carries on. Both count up from the same number.`, { still });
            else if (last?.frozen) later(`${now} It's term ${m.term} now. ${last.name} is frozen and doesn't know.`, { still });
            else if (last && !last.on) later(`${now} This time ${last.name} really was off, so that was right. ${m.name} couldn't have known.`, { still });
            else later(now, { still });
          },
          wins(m) {
            const last = before(m);
            const { term } = m;
            const now = `**${m.name} leads term ${term}, with ${m.got.length} votes of 5.**`;
            const still = () => leads(m) && m.term === term;
            if (last?.frozen) later(`${now} ${last.name} is frozen and doesn't know.`, { still });
            else if (last && !last.on) later(`${now} It needed 3, however many are switched off.`, { still });
            else if (last && w.cut && w.leaders().length === 1) later(`${now} ${last.name} had already stopped, so there's only one.`, { still });
            else later(now, { still });
          },
          loses(m) {
            const near = w.side(m);
            const most = `**${list(near)} can have ${near.length} of 5 votes at most, and a leader needs 3.**`;
            const big = w.up().filter((x) => w.side(x).length >= MAJORITY);
            if (near.length >= MAJORITY) later(`**${m.name} has only ${m.got.length} of 5 votes.** ${m.rival ? `${m.rival.name} asked for term ${m.term} too, and that split the votes. Each` : "It"} waits for a random time and asks again.`, { still: () => m.role === "asks" });
            else if (big.length) later(`${most} Orders that come in there have to wait. Only the side with ${list(big)} can have a leader.`, { once: "loses" });
            else later(`${most} So nobody leads, though ${list(w.up())} ${w.up().length > 1 ? "are" : "is"} fine, and every order has to wait.`, { once: "none" });
          },
          stops(m, why, other) {
            if (why === "alone") later(`**${m.name} steps down.** For a while it heard ${other.length ? `only from ${list(other)}` : "from nobody"}, and ${other.length + 1} of 5 isn't a majority. Nothing is wrong with ${m.name}.`, { still: () => !leads(m) });
            if (why === "newer" && !m.late) later(`${m.name} hears that ${other.name} leads a later term, so ${m.name} stops.${w.twice ? " The numbers that went out twice stay wrong." : ""}`, { once: `newer${m.i}`, still: () => !leads(m) });
            if (why === "tie") later(`${other.name} and ${m.name} both took term ${m.term}, because nobody voted. ${m.name} gives way, since ${other.name} comes first in the alphabet.`, { once: "tie" });
          },
          froze: (m, n) => tell(`**${m.name} froze in the middle of a save.** It had just checked that it leads, and it's holding number ${n}. The others don't know. They only hear nothing.`),
          saved(m, x, twin) {
            const other = w.leaders().find((y) => y !== m);
            const say = x.late ? tell : later;
            if (twin && w.fence && twin.term === x.term && twin.by !== m.i) say(`**${NAMES[twin.by]} and ${m.name} both took term ${x.term}.** Nobody voted, so both gave out ${x.n}, and storage can't tell them apart.`, { once: "same" });
            else if (x.late && twin) tell(`**Storage took the late save**, so ${x.n} went to two customers. ${m.name} never noticed that it had been frozen.${w.votes ? " The vote didn't help." : ""}`);
            else if (x.late && (other || w.seen > x.term)) tell(`**Storage took the late save**, though ${other ? other.name : "another machine"} had already taken over.${w.votes ? " The vote didn't help." : ""}`);
            else if (x.late) tell(`Nobody had taken over yet, so that save is fine. Leave ${m.name} frozen for longer.`);
            else if (twin?.late) later(`**${x.n} went to two customers.** ${m.name} had asked for the last number before the late save came in.`);
            if (twin && w.twice > 1 && w.leaders().length > 1) reach("two");
          },
          refused(m, x) {
            if (x.late) {
              tell(`**Storage refused the late save.** It came from term ${x.term}, and storage has seen term ${w.seen}. That's the one check a frozen machine can't miss.`);
              reach("late");
            } else if (x.kind === "claim") later(`**Storage refused ${m.name}.** ${m.name} wanted to start term ${x.term}, and storage has already seen term ${w.seen}.`, { once: "claim" });
            else later(`**Storage refused a save from ${m.name}.** It has already seen term ${w.seen}. So ${m.name} learns that it was replaced.`, { once: "refused" });
          },
        };

        const w = shop((what, ...rest) => news[what]?.(...rest));
        w.start();
        /* The learner changed something, so old news may be told again. The picture follows even while it's paused. */
        const fresh = () => {
          told = new Set();
          w.touch();
          show();
        };
        const pic = picture(w, (m) => {
          const led = m.on && m.role === "leads";
          w.flip(m);
          fresh();
          const left = w.side(m).length;
          const [boss] = w.leaders();
          if (m.on) tell(`${m.name} is back on.`);
          else if (!w.up().length) tell(`${m.name} is off. Nobody is left, so every order has to wait.`);
          else if (led) tell(`**${m.name} is off.** The others don't know that. They only hear nothing.`);
          else if (w.votes) tell(`${m.name} is off. ${left} of 5 ${left === 1 ? "is" : "are"} left${w.cut ? " on that side" : ""}, and that's ${left < MAJORITY ? "not" : "still"} a majority.`);
          else tell(`${m.name} is off.${boss ? ` ${boss.name} still leads.` : ""}`);
        });
        rig.el.insertBefore(pic.el, rig.el.firstChild);
        new ResizeObserver(() => {
          pic.layout();
          const room = rig.status.clientWidth;
          rig.status.style.minHeight = room < 330 ? "6.75em" : room < 590 ? "5.4em" : ""; // the longest thing it says, so the switches don't move under a finger
        }).observe(pic.el);

        /* ----- the controls ----- */
        const cut = rig.add(
          SD.slider({
            label: "Cut the cable:",
            min: 0,
            max: 4,
            value: 0,
            show: (v) => (v ? `between ${NAMES[v - 1]} and ${NAMES[v]}` : "nowhere"),
            onchange(v) {
              if (v === w.cut) return;
              w.cut = v;
              fresh();
              const [boss] = w.leaders();
              const far = boss && w.up().filter((m) => !w.side(boss).includes(m));
              tell(!v ? "The cable is whole again." : far?.length ? `**The cable is cut.** ${list(far)} can't hear ${boss.name}. Is ${boss.name} dead, or only out of reach? From there it looks the same.` : "The cable is cut.");
            },
          }),
        );
        rig.add(
          SD.toggle({
            label: "A leader needs 3 votes of 5",
            onchange(on) {
              w.rule(on);
              fresh();
              tell(on ? "**New rule.** To take over, a machine needs 3 votes of 5, and its own counts. A leader with fewer than 3 machines on its side has to stop." : "**New rule.** A machine that hears nothing takes over by itself.");
            },
          }),
        );
        rig.add(
          SD.toggle({
            label: "Storage refuses an old term",
            onchange(on) {
              w.fence = on;
              fresh();
              tell(on ? "Storage now looks at the term on every save. It refuses one that's lower than the highest it has seen." : "Storage takes every save again.");
            },
          }),
        );
        const ice = rig.button(
          "Freeze the leader",
          () => {
            const cold = w.machines.find((m) => m.frozen);
            const [boss] = w.leaders().sort((a, b) => a.term - b.term);
            if (cold) {
              const n = w.wake(cold);
              fresh();
              tell(`**${cold.name} wakes up.** For ${cold.name} no time has passed, so it finishes its save: ${n}, from term ${cold.term}.`);
            } else if (boss) {
              w.freeze(boss);
              fresh();
            } else tell("Nobody leads right now, so there's nobody to freeze.");
          },
          true,
        );
        ice.style.minWidth = "11em"; // so that nothing moves when the words change

        /* ----- goals, read off what the machines did ----- */
        let held = 0;
        function judge(dt) {
          const up = w.up();
          const leaders = w.leaders();
          const settled = w.votes && w.clock - w.changed > LONG;
          const one = settled && w.cut && leaders.length === 1 && leaders[0].ready && up.some((m) => !w.side(leaders[0]).includes(m));
          const none = settled && !leaders.length && w.orders.length > 3 && up.some((m) => m.told) && w.machines.some((m) => !m.on) && up.every((m) => w.side(m).length < MAJORITY);
          held = one || none ? held + dt : 0;
          if (held > 1.5) reach(one ? "one" : "none");
        }

        function show() {
          const leaders = w.leaders();
          const cold = w.machines.find((m) => m.frozen);
          const boss = leaders.length === 1 ? leaders[0] : null;
          if (boss) for (const x of w.machines) x.was = x === boss || (x.was && !boss.ready); // the one before counts until the new one starts work
          rig.out.set("boss", leaders.length ? list(leaders) : "nobody", leaders.length > 1 ? "bad" : leaders.length ? "" : "warn");
          rig.out.set("twice", String(w.twice), w.twice ? "bad" : "");
          rig.out.set("wait", String(w.orders.length), w.orders.length > 7 ? "bad" : w.orders.length > 2 ? "warn" : "");
          const words = cold ? "Wake it up" : "Freeze the leader";
          if (ice.textContent !== words) ice.textContent = words;
          pic.draw();
        }
        function reset() {
          w.start();
          cut.set(0);
          fresh();
          held = 0;
          tell("**A leads**, and the others hear from it all the time. Every order gets its own number.");
        }
        reset();
        return {
          reset,
          tick(dt) {
            w.tick(dt);
            talk();
            pic.cool(dt);
            judge(dt);
            show();
          },
        };
      },
    );

  SD.lessons.consensus = {
    title: "Consensus",
    ask: "How do several machines agree on who's in charge?",
    from: "From open-ping, and a standard example.",
    minutes: 45,

    guess: {
      scene: "Five machines take orders for a shop. One of them is the **leader**: it hands out the order numbers, so that no two customers get the same one. Then a network cable breaks. The leader and one other machine are on one side of the break, and three are on the other. All five are still running.",
      q: "Who should hand out order numbers now?",
      hint: "Stand on each side in turn. What can those machines see, and what would they have to guess?",
      choices: [
        { text: "The old leader, because nothing is wrong with it", hint: "The three on the other side can't hear it. What would they see if it had crashed?" },
        { text: "One of the three, and the old leader has to stop", right: true },
        { text: "One on each side, so that no customer has to wait", hint: "Both would count on from the same number. What does the next customer on each side get?" },
        { text: "Nobody, until someone fixes the cable", hint: "That's safe, and sometimes it's all you can do. But can one side here be sure that it's the only one?" },
      ],
      why: "The three can't tell a broken cable from a dead leader, so they need a rule that's safe either way. The rule is a **majority**: a leader needs more than half of all five. Three is a majority and two isn't, so only one side can ever have a leader. The old one is healthy, and it has to stop all the same.",
    },

    sim: {
      intro: [
        "The same shop, with machines A to E. The leader keeps sending short messages to the others, and the bar in each box shows how much longer that machine will wait for the next one. The numbers are saved in **storage**, which has cables of its own, so every machine can always reach it.",
        "A **term** is one leader's turn. Its number goes up with each new leader, and a vote that fails can use up a number too. Press a machine to switch it off or on.",
      ],
      goals: [
        ["two", "Get two leaders at once, handing out the same numbers."],
        ["one", "Cut the cable in the same place, and get only one leader."],
        ["late", "Freeze the leader, wake it after another has taken over, and have storage refuse its late save."],
        ["none", "Switch machines off until nobody can lead, though some are still on."],
      ],
      build,
    },

    why: {
      lead: "A machine that hears nothing can't tell a dead leader from one it can't reach. So no machine may decide alone. It takes a majority to lead, and a leader that loses its majority has to stop.",
      body: [
        "In the simulation, one cut can give you two leaders, and no machine does anything wrong. One of the machines past the cut hears nothing, so it takes over, and the old leader has no way to find out. That's called a **split brain**.",
        "With the vote, a leader needs 3 of all 5, and machines that are off or out of reach still count in the 5. Two groups of three out of five always share a machine, and each machine votes once in a term. So a term can't have two leaders. And the old leader stops when it hasn't heard from a majority for a while. The others wait a little longer than that before they vote.",
        "When the leader freezes, the vote isn't enough. A frozen leader misses it, and wakes up in the middle of a save. So the last check has to be in storage. Each new leader has a higher term, it sends that term with every save, and storage refuses a lower one. A number used like that is called a **fencing token**.",
        "The price shows when three of the machines are off. The two that are left are healthy, and they do nothing, because 2 of 5 could also be the small side of a cut.",
        "The simulation is slow, so that you can watch, and it leaves a lot out. Storage here is one box that never breaks. In **Raft**, a well-known way to do this, there's no such box. The leader copies every save to the other machines, and a save counts once a majority has it. So a leader on the small side of a cut may go on thinking that it leads, but none of its saves can count. A machine typically waits 150 to 300 ms to hear from the leader.",
      ],
      draw: {
        caption: "Two groups, one storage, and the term on every save.",
        board: {
          cols: 3,
          rows: 2,
          small: { cols: 2, rows: 3 },
          nodes: {
            two: { name: "A and B", sub: "2 of 5: A stops", at: [0, 0], small: [0, 0] },
            three: { name: "C, D and E", sub: "3 of 5: C leads", at: [2, 0], small: [0, 2] },
            store: { name: "Storage", sub: "last saw term 2", at: [1, 1], small: [1, 1] },
          },
          links: [
            { id: "cut", from: "two", to: "three", kind: "off", label: "cable cut" },
            { id: "late", from: "two", to: "store", kind: "bad", way: "down", smallWay: "across", label: "late save, term 1: refused", smallLabel: "late: refused" },
            { id: "good", from: "three", to: "store", way: "down", smallWay: "across", label: "term 2: saved", smallLabel: "term 2: saved" },
          ],
        },
      },
      words: [
        ["Consensus", "Several machines settling on one answer, such as who leads, while some of them can't be reached."],
        ["Quorum", "How many machines have to agree. Here it's a majority, 3 of 5."],
        ["Split brain", "Two machines both think they lead, and both act on it."],
        ["Lease", "Being in charge until a set time. The leader has to renew it, or another machine can take it."],
        ["Fencing token", "The rising number a leader sends with each save, so that storage can refuse an old leader."],
      ],
      gave: "Without a majority nothing happens, even with healthy machines left. You need 5 machines to survive losing 2. And each time a leader goes, nobody is in charge until the vote is done. If all your machines share one database, let the database decide. One row that says who's in charge, and until when, is far less to run.",
      line: "A machine that can't hear the leader doesn't know if the leader is dead, so I never let one machine decide alone. Either a majority votes, or one database hands out a lease. A leader that was only paused can wake up after its time has run out, so each leader gets a higher number, and storage refuses the lower ones. The price is that with no majority, or no database, nobody leads.",
      sources: [
        ["The Raft site", "https://raft.github.io/"],
        ["AWS on leader election", "https://builder.aws.com/content/3Ev0vH0hfkcUizISUWYTvHibtcp/leader-election-in-distributed-systems"],
        ["Martin Kleppmann on locks and fencing tokens", "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html"],
        ["Raft on Wikipedia", "https://en.wikipedia.org/wiki/Raft_(algorithm)"],
        ["Cloudflare's limits", "https://developers.cloudflare.com/workers/platform/limits/"],
      ],
    },

    code: {
      intro: "Every 12 minutes, open-ping starts a run that checks your sites. Only one run may work at a time, and nobody votes on it. One row in the database says who's in charge, and until when. That's a **lease**, and this one lasts 11 minutes.",
      items: [
        {
          ref: "open-ping:src/worker/lib/lease.ts:86-93",
          q: "Two runs ask for the lease, and the database gives it to one. Each also tries to write down that it started. Which line stops the one that didn't get the lease?",
          right: [92],
          hint: "This insert has a condition. What does it look up about the lease before it adds a row?",
          why: [
            "Line 92 adds the row only if the lease names this run as its holder. The question is part of the write, so nothing can happen between the two.",
            "That's at the start of a run. The next question is about a save at the end.",
          ],
          verdict: "well",
          gave: "One database decides, so if it's down, no run can start. open-ping needs that database for everything else anyway, so it loses nothing by it.",
        },
        {
          ref: "open-ping:src/worker/checks/state.ts:533-545",
          q: "A run takes too long. Its lease runs out, and the next run gets it and saves new results. Then the late run saves its own, and some are 12 minutes old. Which line lets those replace the new ones?",
          right: [542],
          hint: "One line decides which row may be changed. What does it ask, and what does it leave out?",
          why: [
            "Line 542 only asks if it's the right site. It doesn't ask who holds the lease now.",
            "By the numbers in the code, a run can be that late. A site that has been switched off for a while gets a longer first check, with a second try. If it hangs, that takes about 4 minutes. Cloudflare's free plan allows 50 requests in a run, which is room for 2 or 3 of those sites at a time. With 6 of them, the run lasts about 12 minutes and 15 seconds. The paid plan allows 10,000 requests, and there a run nearly always ends in time.",
            "The fix is small, because the lease and the results are in the same database. The save can ask \"do I still hold the lease?\" in the same statement, the way line 92 does above. If they were in two places, you'd need the rising number from the simulation.",
          ],
          verdict: "partly",
          gave: "It relies on time limits to keep a run inside its lease. Two copies of the same alert are stopped in other ways, but a site that's fine again can show an old result until the next run.",
        },
        {
          ref: "standard:fence",
          q: "Here's the storage from the simulation, written in SQL. The old leader froze for a minute, and the new one has already saved. Which line turns the old leader away when it wakes up?",
          right: [11],
          hint: "The old leader still sends its old term. Which line compares that with the one in the table?",
          why: [
            "Say the old leader has term 4, and the new one saved with term 5. Then line 11 asks if 5 is at most 4. It isn't, so no row changes, and the old leader learns that it was replaced.",
            "The check and the save are one statement, so nothing can happen between them. Asking \"am I still the leader?\" first and saving after isn't safe, because the machine can freeze right after the answer.",
          ],
          gave: "Every table the leader saves to needs the extra column and the extra check. And it only protects your own tables. A service outside, such as one that sends email, can't check the term.",
        },
      ],
      missing: "None of your projects has machines that vote. open-ping has one database, so it lets that decide, and that's the right choice. You need a vote when there's no single database to ask, or when you're building the database.",
    },

    load: {
      q: "Five machines keep the shop's orders, and one of them leads. It takes 5 orders a second, and each save waits 5 ms until three of the five have it. Now 100 times the orders come in. Which part gives out first?",
      hint: "Try 500 orders a second on each part. Does every order give it more to do, and how many can it do in a second?",
      right: "leader",
      why: [
        "Every order goes through **one machine**. It saves them one after another, and each save takes 5 ms, so it can do 200 a second. 100 times as many orders is 500 a second, and the line only gets longer.",
        "The other four don't share the work. They copy it. So with more machines the orders are safer, and nothing is faster: the leader has more copies to send, and it waits for a bigger majority.",
      ],
      next: [
        "Save many orders in one go. Ten in one save still wait 5 ms, so that's 2,000 orders a second. An order may wait a moment for the others in its group.",
        "Ask the leader less often. A machine gets 100 numbers at once, uses them up by itself, and saves its orders in an ordinary database. You get gaps when a machine crashes, and the numbers no longer follow the clock.",
        "Split the orders, by country for example, and give each part its own leader. Then a question about all the orders has to ask every part.",
      ],
      model: {
        name: "the shop",
        calm: "The leader has time to spare, and every order is on five machines.",
        base: { label: "Say this many orders come in a second:", unit: "orders a second", value: 5, min: 1, max: 20, step: 1 },
        notes: "Assumes 1 KB for each order, and saves that go one after another. Each disk is 1 TB and keeps 30 days of orders. The network card sends 125 MB a second. The leader sends each of the others a short message every 50 ms.",
        board: {
          cols: 4,
          rows: 2,
          small: { cols: 2, rows: 3 },
          nodes: {
            shop: { name: "The shop", sub: "sends orders", at: [0, 0], small: [0, 0], outside: true },
            leader: { name: "The leader", at: [1, 0], small: [0, 1], fill: 0 },
            network: { name: "Its network", at: [2, 0], small: [1, 1], fill: 0 },
            disks: { name: "Each disk", at: [3, 0], small: [1, 2], fill: 0 },
            word: { name: "Short messages", at: [1, 1], small: [0, 2], fill: 0 },
          },
          links: [
            { id: "order", from: "shop", to: "leader" },
            { id: "copy", from: "leader", to: "network" },
            { id: "keep", from: "network", to: "disks" },
            { id: "beat", from: "leader", to: "word", kind: "thin" },
          ],
        },
        flow: [{ link: "order", next: [1, 3] }, { link: "copy" }, { link: "keep", next: [] }, { link: "beat", next: [] }],
        parts: {
          leader: {
            name: "The leader",
            what: "one save after another",
            use: (n) => n * 0.005,
            sub: (n, u) => `${SD.num(Math.min(200, n))} of 200 a second`,
            broke: "It can finish 200 saves a second. The rest wait in a line that keeps growing, however many machines you have.",
            fix: "Save many orders in one go",
          },
          disks: {
            name: "Each disk",
            what: "keeps every order",
            use: (n) => (n * 1e3 * 86400 * 30) / 1e12,
            sub: (n, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000 GB`,
            no: "Every machine keeps every order, so five disks hold no more than one. That's a real limit, and it comes at 77 times. Something else gives out before it.",
            broke: "Each of the five has every order on its disk, so five disks hold no more than one. All five are full at the same time.",
            fix: "Split the orders, with a leader for each part",
          },
          network: {
            name: "Its network",
            what: "four copies of each",
            use: (n) => (n * 4 * 1e3) / 125e6,
            sub: (n, u) => `${u < 0.01 ? "under 1" : SD.num(u * 100)}% used`,
            no: "The leader sends each order to the four others. At 500 orders a second that's 2 MB a second, and the card can send 125.",
            broke: "The leader can't send its copies fast enough.",
            fix: "Use a faster network",
          },
          word: {
            name: "Short messages",
            what: "\"I still lead\"",
            use: () => 0.01,
            sub: () => "80 a second",
            no: "The leader sends one to each of the four others every 50 ms, however many orders there are. That's 80 a second, and it doesn't grow at all.",
            broke: "The others stop hearing from the leader.",
            fix: "Send them less often",
          },
        },
      },
    },

    recall: [
      {
        q: "Five machines, one leader. Two of the others stop hearing it. Why can't those two pick a new leader?",
        choices: [
          { text: "The leader may still be working with the rest", right: true },
          { text: "Two votes could end in a tie", hint: "Say they both vote for the same one. Is it safe then?" },
          { text: "They'd need the old leader to agree first", hint: "What if the old leader is gone for good?" },
          { text: "A new leader would have to copy all the data first", hint: "It would need the data. But what might the old leader be doing at the same time?" },
        ],
        why: "From where they are, a dead leader and a broken cable look the same. The other three may still have a leader. It takes 3 of 5 to pick one, because then nobody else can have 3.",
      },
      {
        q: "A job's lock runs out after 30 seconds. The job checks that it still has the lock, and it does. In the next line it saves. How can that save still do harm?",
        choices: [
          { text: "It can't, because it checked right before the save", hint: "What if the machine stops for a minute between the two lines?" },
          { text: "It froze after the check, and another job took over", right: true },
          { text: "Two jobs can win the same lock at the same moment", hint: "A database lets only one of them win. What can happen after that?" },
        ],
        why: "A pause can last longer than the lock does. So the check has to be part of the save. Each new holder of the lock gets a higher number, and storage refuses a save with a lower one.",
      },
      {
        q: "Five machines vote on a leader, so you can lose two. You add a sixth. How many can you lose now?",
        choices: [
          { text: "Three, because half of them would be left", hint: "If a cut leaves 3 on each side, could both sides pick a leader?" },
          { text: "Two, the same as before", right: true },
          { text: "One, because an even number can end in a tie", hint: "A tie only means another vote. How many of the 6 make a majority?" },
        ],
        why: "A majority of 6 is 4, so only 2 can be gone. The sixth machine costs money and buys nothing. With 7 you could lose 3.",
      },
      {
        q: "Each new leader gets a higher number. Storage has taken a save from leader 34, and now one arrives from leader 33. What should storage do?",
        choices: [
          { text: "Take it, because it was sent first and only arrived late", hint: "What may leader 34 have done with the same data since then?" },
          { text: "Take it if nobody else is saving right now", hint: "Does a quiet moment make the old leader right again?" },
          { text: "Refuse it, and say that there's a newer leader", right: true },
        ],
        why: "Leader 33 was replaced, maybe while it was frozen. Refusing keeps the data safe, and the answer tells the old leader to stop.",
      },
      {
        q: "Ten copies of a service share one database. Exactly one of them has to send a report each morning. What's the simplest safe way to pick it?",
        choices: [
          { text: "Hold a vote between the ten copies each morning", hint: "That can work. But what do all ten share already?" },
          { text: "Let the first copy that starts in the morning do it", hint: "How would the other nine find out which one was first?" },
          { text: "Let them race to claim one row that has an end time", right: true },
        ],
        why: "The database lets one claim win, so nobody has to vote. The end time lets another copy try if the winner crashes. The price is that with no database there's no report.",
      },
    ],

    exercise: {
      kind: "decide",
      q: "A shop's order system has to keep working when a whole data center goes dark. Its machines vote on a leader. Where do you put them?",
      facts: [
        "Two data centers are close together. A message between them takes 5 ms, there and back.",
        "A third is 40 ms away from both, there and back.",
        "A save counts once a majority of the machines have it.",
        "About once a year, one of the three goes dark for a few hours.",
      ],
      options: [
        { text: "Six machines, three in each of the close ones", reply: "It's fast, and it looks fair. But a majority of 6 is 4. Whichever one goes dark, the 3 that are left can't lead, so you pay for 6 machines and still stop." },
        { text: "Five machines, three in one close data center and two in the other", reply: "Every save is fast, and you can lose the smaller side. When the bigger side goes dark, 2 of 5 are left and everything stops." },
        { text: "Five machines, two in each close one and one far away", reply: "Whichever one goes dark, at least 3 of 5 are left. The price is a third place to run, with one machine in it." },
      ],
      best: 2,
      points: [
        "Worked out the majority: 4 of 6, or 3 of 5.",
        "Took each data center away in turn, and counted what was left.",
        "Said how long a normal save waits, in milliseconds.",
        "Said what a save costs while one of them is dark.",
        "Said when all this isn't worth it.",
      ],
      model: [
        "I'd take the data centers away one at a time and count. With 3 and 3, losing either one leaves 3, and a majority of 6 is 4. With 3 and 2, losing the bigger one leaves 2 of 5. With 2, 2 and 1, there are always at least 3 of 5.",
        "I'd keep the leader in one of the close ones. On a normal day a save needs the 3 nearest machines, so it waits 5 ms. While either close one is dark, the far machine has to answer too, and each save takes 40 ms. That's for a few hours a year.",
        "The price is a third place to pay for and look after. If the shop can live with a few hours of no orders once a year, I'd run one data center with good backups, and spend the money on something else.",
      ],
    },

    say: {
      question: "How do you make sure that only one machine runs the nightly billing job?",
      push: "The machine that got the job paused for 40 seconds, then carried on. What happens?",
      points: [
        "Silence doesn't say if a machine is dead, so one place decides who runs: a row in the database, or a majority vote.",
        "The claim runs out, with a length in seconds and a reason for it.",
        "After a long pause a machine can carry on without knowing that it was replaced.",
        "Each run gets a higher number, and the billing table refuses a save with a lower one.",
        "A unique key for each customer and night, so that nobody is billed twice even if two runs overlap.",
        "What it costs: with no database, there's no billing that night.",
        "How you'd notice, such as an alert if the job isn't done by 6 in the morning.",
      ],
      model: [
        "I'd let the database decide. Each machine tries to claim one row, and the claim lasts 60 seconds. The machine that gets it renews it every 15. If it dies, another one can claim the row within a minute. Nobody takes over sooner, however quiet it is, since it may still be working.",
        "If it pauses for 40 seconds, its claim still has at least 5 seconds left, so nothing happens. But it could also pause for 2 minutes. Then another machine has the job, and the first one wakes up and doesn't know. So every claim gets a higher number, each save to the billing table carries it, and the table refuses a lower one. The late machine gets an error and stops.",
        "The company that charges the cards can't check my number. So each charge has a key made from the customer and the date, and the same key never gets charged twice.",
        "The price is that with no database there's no billing that night. That's fine, because it can run in the morning. I'd get an alert if it isn't done by 6.",
      ],
    },
  };
}
