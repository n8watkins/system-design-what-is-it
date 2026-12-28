/* The four weeks, how far the learner is, and which parts are weak. */
{
  SD.weeks = [
    { title: "Load", about: "What gives out as traffic grows, and what you can put in front of it.", lessons: ["latency", "estimates", "caching", "queues", "limits"], interview: "email" },
    { title: "Failure", about: "What to do when the other side is slow, silent or wrong.", lessons: ["idempotency", "retries", "timeouts", "failover", "alerts"], interview: "classic-a" },
    { title: "Data", about: "Keeping one truth when many things read and write it.", lessons: ["indexes", "races", "owners", "sync", "ranking"], interview: "uptime" },
    { title: "Scale", about: "More than one of everything. Your projects skip most of this, so it uses standard examples.", lessons: ["replication", "sharding", "consistency", "consensus", "balancing"], interview: "classic-b" },
  ];

  const mark = (r) => (!r ? null : r.ok ? 1 : r.shown ? 0 : 0.5);

  /** { state: "new" | "begun" | "done", strength: 0 to 1 or null } */
  SD.standing = (id) => {
    const d = SD.store.get("lesson-" + id);
    // Its own recall questions count as they stand today, whichever lesson they were asked in.
    // Two right answers on their days make up for an old miss.
    const cards = (SD.lessons[id]?.recall || []).map((_, n) => SD.recall.card(`${id}:${n}`)).map((c) => (!c ? null : c.right === c.seen || c.box > 2 ? 1 : c.box > 1 ? 0.5 : 0));
    const marks = [...Object.values(d.code || {}).map(mark), mark(d.load), ...cards, mark(d.exercise)].filter((m) => m !== null);
    if (d.say?.got?.length) {
      const share = d.say.got.filter(Boolean).length / d.say.got.length;
      marks.push(share, share);
    }
    return {
      state: d.done ? "done" : d.step || d.guess ? "begun" : "new",
      strength: marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length : null,
    };
  };
  SD.lampFor = ({ state, strength }) => (state === "done" ? (strength !== null && strength < 0.6 ? "warn" : "on") : state === "begun" ? "half" : "");

  /** Lessons in the order to take them. After the starting check, the missing and shaky
      ones move to the front of the course; until then it is the order above. */
  SD.order = () => {
    const all = SD.weeks.flatMap((w) => w.lessons);
    const ratings = SD.store.get("check").ratings;
    if (!ratings) return all;
    const need = (id) => {
      const r = Object.values(ratings).filter((x) => x.lessons.includes(id)).map((x) => ({ missing: 0, shaky: 1, solid: 3 })[x.rating]);
      return r.length ? Math.min(...r) : 2;
    };
    return all.map((id, i) => ({ id, i, need: need(id) })).sort((a, b) => a.need - b.need || a.i - b.i).map((x) => x.id);
  };
  /** The same as four weeks of five. */
  SD.schedule = () => {
    const order = SD.order();
    const moved = order.some((id, i) => id !== SD.weeks.flatMap((w) => w.lessons)[i]);
    return SD.weeks.map((w, i) => ({
      title: moved ? `Week ${i + 1}` : `Week ${i + 1}: ${w.title.toLowerCase()}`,
      about: moved ? null : w.about,
      lessons: order.slice(i * 5, i * 5 + 5),
      interview: w.interview,
    }));
  };
  /** Whether they're in the middle of this interview. Starting the clock and leaving again doesn't count. */
  SD.underway = (id) => {
    const { turns, board } = SD.store.get("interview-" + id);
    return !!turns?.length && (turns.some((t) => t.who === "me") || !!board?.boxes?.length);
  };
  /** What to do next: { hash, title, begun }, or null when everything is done. First what they left
      half done, then the interview of a week they've finished, then the next new lesson. */
  SD.next = () => {
    const order = SD.order().filter((id) => SD.lessons[id]);
    const lesson = (id) => ({ hash: "lesson-" + id, title: SD.lessons[id].title });
    const left = (id) => {
      const d = SD.store.get("lesson-" + id);
      return d.done ? d.guess && !d.say : d.step || d.guess; // a finished one can be taken again
    };
    const weeks = SD.schedule().map((w, i) => ({ ...w, talk: { hash: "interview-" + w.interview, title: `the week ${i + 1} interview`, interview: true } })).filter((w) => SD.interviews?.[w.interview]);
    const begun = [...order.filter(left).map(lesson), ...weeks.filter((w) => SD.underway(w.interview)).map((w) => w.talk)];
    if (begun.length) return { ...begun.sort((a, b) => SD.store.get(b.hash).t - SD.store.get(a.hash).t)[0], begun: true };
    const fresh = order.find((id) => SD.standing(id).state === "new");
    const over = weeks.find((w) => {
      const mine = w.lessons.filter((id) => SD.lessons[id]);
      return mine.length && mine.every((id) => SD.standing(id).state === "done") && !SD.lastScore(w.interview);
    });
    if (over) return { ...over.talk, after: fresh && lesson(fresh) };
    return fresh ? lesson(fresh) : null;
  };
  /** Finished lessons that need another look, weakest first. */
  SD.weak = () =>
    SD.order()
      .filter((id) => SD.lessons[id])
      .map((id) => ({ id, lesson: SD.lessons[id], ...SD.standing(id) }))
      .filter((x) => x.state === "done" && x.strength !== null && x.strength < 0.75)
      .sort((a, b) => a.strength - b.strength);

  /* ---------- recall ----------
     Every question is a card. Right first time moves it further away; a miss brings
     it back tomorrow. Right before it was due proves little, so then it stays where it is. */
  const GAPS = [1, 3, 7, 16, 35];
  const addDays = (n, from) => {
    const d = from ? new Date(from + "T12:00:00") : new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  SD.recall = {
    card: (id) => (SD.store.get("recall").cards || {})[id],
    question(id) {
      const [lesson, n] = id.split(":");
      return SD.lessons[lesson]?.recall[Number(n)];
    },
    mark(id, ok) {
      const cards = { ...(SD.store.get("recall").cards || {}) };
      const old = cards[id] || { box: 0, seen: 0, right: 0 };
      const early = ok && old.due > SD.today();
      const box = early ? old.box : ok ? Math.min(old.box + 1, GAPS.length) : 1;
      cards[id] = { box, seen: old.seen + 1, right: old.right + (ok ? 1 : 0), due: early ? old.due : addDays(GAPS[box - 1]) };
      SD.store.set("recall", { cards });
    },
    /** Every card from a finished lesson. One that hasn't been asked yet is due the day after the lesson. */
    all() {
      return Object.entries(SD.lessons).flatMap(([lesson, { recall }]) => {
        const { done } = SD.store.get("lesson-" + lesson);
        if (!done) return [];
        return recall.map((_, n) => {
          const id = `${lesson}:${n}`;
          const c = SD.recall.card(id);
          return { id, lesson, box: c?.box || 0, seen: c?.seen || 0, due: c ? c.due : addDays(1, done) };
        });
      });
    },
    /** When a card comes back, in words: "tomorrow", "on Friday". */
    when(day) {
      const d = new Date(day + "T12:00:00");
      const days = Math.round((d - new Date(SD.today() + "T12:00:00")) / 864e5);
      return days <= 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? "on " + d.toLocaleDateString("en-US", { weekday: "long" }) : "on " + d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
    },
    /** The cards that are due today, the shakiest first. */
    due: (day = SD.today()) => SD.recall.all().filter((c) => c.due <= day).sort((a, b) => a.box - b.box),
    /** One card from an earlier lesson: the shakiest there is. */
    earlier(than) {
      const out = [];
      for (const [id, lesson] of Object.entries(SD.lessons)) {
        if (id === than || SD.standing(id).state !== "done") continue;
        lesson.recall.forEach((_, n) => {
          const c = SD.recall.card(`${id}:${n}`);
          out.push({ id: `${id}:${n}`, lesson: id, rank: (c ? c.right / c.seen : 0.5) + (c?.box || 0) * 0.2 });
        });
      }
      return out.sort((a, b) => a.rank - b.rank)[0];
    },
  };

  /** Writes how many questions are due beside Recall, in the menu on every page. */
  SD.menu = () => {
    const link = document.querySelector('.top nav a[href="#recall"]');
    const n = SD.recall.due().length;
    SD.swap(link, "Recall", n ? SD.h("b.count", null, String(n), SD.h("span.visually-hidden", null, " due")) : null);
  };
}
