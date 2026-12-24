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
    const marks = [...Object.values(d.code || {}).map(mark), mark(d.load), ...Object.values(d.recall || {}).map(mark), mark(d.exercise)].filter((m) => m !== null);
    if (d.say?.got?.length) {
      const share = d.say.got.filter(Boolean).length / d.say.got.length;
      marks.push(share, share);
    }
    return {
      state: d.done ? "done" : d.step ? "begun" : "new",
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
  SD.nextLesson = () => {
    const order = SD.order().filter((id) => SD.lessons[id]);
    const begun = order.find((id) => SD.standing(id).state === "begun");
    const id = begun || order.find((x) => SD.standing(x).state === "new");
    return id ? { id, lesson: SD.lessons[id], begun: !!begun } : null;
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
     it back tomorrow. */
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
      const box = ok ? Math.min(old.box + 1, GAPS.length) : 1;
      cards[id] = { box, seen: old.seen + 1, right: old.right + (ok ? 1 : 0), due: addDays(ok ? GAPS[box - 1] : 1) };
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
          return { id, lesson, box: c?.box || 0, due: c ? c.due : addDays(1, done) };
        });
      });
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
}
