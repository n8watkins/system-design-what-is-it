/* Progress. One small document for each lesson, interview, story and so on. It's kept in this
   browser, and in the page's own database where there is one, so it follows the learner to
   other devices and a later Claude session can read it.

   The same document can change in two places: a laptop left open, a phone, a second tab. So
   every field remembers when it last changed (`at`), and when two copies meet, the later change
   to each field wins. Starting something over gives it a higher `round`, and then no answer
   from the round before can come back into it. */
{
  const PREFIX = "sd:";
  const GONE = ["revoked", "not_granted", "capability_disabled", "capability_removed"]; // nothing more can be saved on this visit
  const UNFIT = ["invalid_argument", "quota_exceeded", "transform_error"]; // sending the same again can't work
  const docs = {};
  const listeners = new Set();
  let cleared = 0; // when the learner last started the whole course again
  let keeps = true; // whether this browser lets the page save

  const copy = (v) => JSON.parse(JSON.stringify(v));
  const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  /** The same text for the same content, whatever order the database gives its keys back in. */
  const flat = (v) =>
    plain(v)
      ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${flat(v[k])}`)}}`
      : Array.isArray(v)
        ? `[${v.map(flat)}]`
        : JSON.stringify(v ?? null);
  const same = (a, b) => flat(a) === flat(b);
  const time = (doc) => doc?.t || 0;
  /** Saved before the learner started over, so it mustn't come back. */
  const old = (doc) => cleared > 0 && time(doc) <= cleared;

  /* ---------- two copies of one document ---------- */

  /** These hold one answer for each question, so two copies can both keep theirs. */
  const SIDE_BY_SIDE = ["goals", "code", "recall", "cards", "answers"];
  /** Of two copies of a recall card, the one that was asked more often is the newer one. */
  function blend(first, last) {
    const out = { ...first, ...last };
    for (const k of Object.keys(first)) if (first[k]?.seen > (last[k]?.seen ?? 0)) out[k] = first[k];
    return out;
  }
  /** Every finished interview from both, oldest first. */
  const every = (a, b) =>
    [...new Map([...(a || []), ...(b || [])].map((x) => [flat(x), x]))].sort(([p, x], [q, y]) => time(x) - time(y) || (p < q ? -1 : 1)).map(([, x]) => x);

  function join(a, b) {
    if (!a || !b) return a || b;
    let out;
    const ahead = (a.round || 0) - (b.round || 0);
    if (ahead) out = { ...(ahead > 0 ? a : b) };
    else {
      const [early, late] = time(a) < time(b) || (time(a) === time(b) && flat(a) < flat(b)) ? [a, b] : [b, a];
      out = { ...early, ...late, at: {} };
      for (const k of Object.keys(out)) {
        if (k === "at" || k === "t") continue;
        const [x, y] = [early.at?.[k] || 0, late.at?.[k] || 0];
        const [first, last] = x > y ? [late[k], early[k]] : [early[k], late[k]];
        out[k] = last === undefined ? first : SIDE_BY_SIDE.includes(k) && plain(first) && plain(last) ? blend(first, last) : last;
        if (x || y) out.at[k] = Math.max(x, y);
      }
    }
    if (a.attempts || b.attempts) out.attempts = every(a.attempts, b.attempts);
    return out;
  }

  /* ---------- this browser ---------- */

  function shelf(id) {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + id));
    } catch {
      return null;
    }
  }
  function keep(id, what = docs[id]) {
    try {
      localStorage.setItem(PREFIX + id, JSON.stringify(what));
      keeps = true;
    } catch {
      keeps = false; // blocked or full
    }
  }
  function forget(id) {
    delete docs[id];
    try {
      localStorage.removeItem(PREFIX + id);
    } catch {
      /* nothing was kept */
    }
  }
  /** The learner started the whole course again, here or somewhere else. */
  function wipe(t) {
    cleared = t;
    keep("cleared", { t });
    for (const id of Object.keys(docs)) if (old(docs[id])) forget(id);
  }
  /** Joins another copy into ours. True when that changed something here. */
  function mix(id, theirs) {
    const out = join(docs[id], theirs);
    if (docs[id] && same(out, docs[id])) return false;
    docs[id] = out;
    keep(id);
    return true;
  }

  try {
    localStorage.setItem(PREFIX + "try", "1");
    localStorage.removeItem(PREFIX + "try");
    cleared = time(shelf("cleared"));
    for (const k of Object.keys(localStorage)) {
      const id = k.startsWith(PREFIX) && k.slice(PREFIX.length);
      const doc = id && id !== "cleared" && shelf(id);
      if (plain(doc)) docs[id] = doc;
    }
  } catch {
    keeps = false;
  }

  function tell(id) {
    for (const fn of [...listeners]) fn(id);
    SD.menu?.();
  }
  /** Something changed that wasn't done on this page. A page that listens draws itself again.
      Any other is drawn again, unless they've begun to use it. */
  function news(id) {
    if (listeners.size) return tell(id);
    SD.refresh?.();
    SD.menu?.();
  }
  // Another tab of this browser saved something.
  addEventListener("storage", (e) => {
    const id = e.newValue && e.key?.startsWith(PREFIX) && e.key.slice(PREFIX.length);
    const theirs = id && shelf(id);
    if (!plain(theirs)) return;
    if (id === "cleared") {
      if (time(theirs) > cleared) wipe(theirs.t), news("*");
    } else if (!old(theirs) && mix(id, theirs)) news(id);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return tell("*"); // it may be the next day
    rush();
  });
  addEventListener("pagehide", rush);

  /* ---------- the account ---------- */

  let remote = null; // the learner's own collection
  let heard = false; // it has answered in full. Until then, saving could wipe out something we haven't seen
  let place = ""; // what where() said last
  let settle;
  const settled = new Promise((r) => (settle = r));
  const waiting = new Map(); // documents that go out in a moment
  const writing = new Set(); // one write at a time for each
  const misses = new Map(); // how often each has failed
  const refused = new Set(); // too big, or no room left
  const dropping = new Set();
  const last = {}; // what was sent, and how often

  function later(id, ms = 900) {
    clearTimeout(waiting.get(id));
    waiting.set(id, setTimeout(() => push(id), ms));
  }
  function moved() {
    if (place === (place = SD.store.where())) return;
    if (SD.shown) tell("*");
  }
  /** They may close the page right after an answer. Then there's no time to ask the account first,
      as push() does. One that failed before can be days old, so that one does wait. */
  function rush() {
    if (heard) for (const id of new Set([...waiting.keys(), ...writing])) if (docs[id] && !misses.has(id) && !refused.has(id)) remote.doc(id).set(copy(docs[id])).catch(() => {});
  }
  async function push(id) {
    waiting.delete(id);
    if (!heard || writing.has(id) || refused.has(id) || !docs[id]) return;
    writing.add(id);
    let sent;
    try {
      // Another device may have saved since this page last heard. A copy from the cache proves nothing.
      const now = await remote.doc(id).get();
      if (now.metadata?.fromCache && (misses.get(id) || 0) < 3) throw { code: "unavailable" };
      const theirs = now.exists && !old(now.data()) ? copy(now.data()) : null;
      if (theirs && mix(id, theirs)) news(id);
      if (docs[id]) {
        sent = flat(docs[id]);
        const again = last[id]?.text === sent ? last[id].n + 1 : 0;
        // The same thing three times over means that it comes back changed, and that won't end by itself.
        if (!(theirs && flat(theirs) === sent) && again < 3) {
          await remote.doc(id).set(copy(docs[id]));
          last[id] = { text: sent, n: again };
        }
      }
      misses.delete(id);
    } catch (e) {
      sent = undefined;
      if (GONE.includes(e?.code)) (heard = false), (remote = null);
      else if (UNFIT.includes(e?.code)) refused.add(id);
      else {
        const n = (misses.get(id) || 0) + 1;
        misses.set(id, n);
        later(id, Math.min(60, 2 ** n) * 1000);
      }
    }
    writing.delete(id);
    if (sent !== undefined && docs[id] && flat(docs[id]) !== sent) later(id);
    moved();
  }
  function drop(id) {
    if (dropping.has(id)) return;
    dropping.add(id);
    remote.doc(id).delete().catch(() => {}).finally(() => dropping.delete(id));
  }

  /** The account's copy, each time it changes. */
  function take(snap) {
    if (!remote) return;
    const sure = !snap.metadata?.fromCache; // a copy from an earlier visit can be out of date
    const found = new Map(snap.docs.map((d) => [d.id, copy(d.data() || {})]));
    const mark = time(found.get("cleared"));
    found.delete("cleared");
    let changed = mark > cleared;
    if (changed) wipe(mark);
    for (const [id, theirs] of found) {
      if (!old(theirs)) changed = mix(id, theirs) || changed;
      else if (sure) drop(id);
    }
    if (sure) {
      heard = true;
      if (cleared > mark) remote.doc("cleared").set({ t: cleared }).catch(() => {});
      for (const id of Object.keys(docs)) if (!waiting.has(id) && !same(docs[id], found.get(id))) later(id);
    }
    if (changed) (place = SD.store.where()), news("*");
    else moved();
    if (sure) settle();
  }
  function listen(tries = 0) {
    remote?.onSnapshot(take, (e) => {
      if (GONE.includes(e?.code)) (heard = false), (remote = null), moved(), settle();
      else setTimeout(() => listen(tries + 1), Math.min(60, 2 ** tries) * 1000);
    });
  }

  /* ---------- what the pages use ---------- */

  SD.store = {
    get: (id) => docs[id] || {},
    all: () => docs,
    /** Merges a change into a document and saves it. */
    set(id, change) {
      // Another tab may have saved while this one was asleep.
      if (time(shelf("cleared")) > cleared) wipe(shelf("cleared").t);
      const shelved = shelf(id);
      const doc = join(docs[id], plain(shelved) && !old(shelved) ? shelved : null) || {};
      const t = Math.max(Date.now(), cleared + 1, time(doc) + 1);
      const at = { ...doc.at };
      for (const k of Object.keys(change)) at[k] = t;
      docs[id] = { ...doc, ...change, at, t };
      keep(id);
      refused.delete(id);
      later(id);
      tell(id);
    },
    /** The same, for something that starts over. */
    restart: (id, change) => SD.store.set(id, { ...change, round: (docs[id]?.round || 0) + 1 }),
    /** fn(id) runs after every change, with "*" when it could be any of them. */
    onchange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Where the last answer is: "account", "behind" (the account hasn't got it yet), "browser", or "visit". */
    where: () => (heard ? (misses.size || refused.size ? "behind" : "account") : keeps ? "browser" : "visit"),
    /** Forgets everything here and in the account. The time is written down, so that a copy on
        another device doesn't bring the old answers back. */
    async clear() {
      for (const timer of waiting.values()) clearTimeout(timer);
      for (const all of [waiting, misses, refused]) all.clear();
      wipe(Math.max(Date.now(), cleared + 1, ...Object.values(docs).map(time)));
      undraftAll();
      tell("*");
      if (!remote) return;
      try {
        await remote.doc("cleared").set({ t: cleared });
        take(await remote.get());
      } catch {
        /* the next full answer from the account does it */
      }
    },
  };

  (async () => {
    const [db, user] = await Promise.all([SD.use("db"), SD.use("user")]);
    const uid = db && user ? await user.id() : null;
    if (!uid) return settle();
    remote = db.collection("data/users/" + uid);
    listen();
  })().catch(settle);
  /** Resolves once the account's answers are here, or it's clear that they aren't coming soon. */
  SD.store.ready = Promise.race([settled, new Promise((r) => setTimeout(r, 10000))]);
  /** The same, before something starts over that may be under way on another device. It says so
      beside the button when it takes a while. */
  SD.store.steady = async (button) => {
    button.disabled = true;
    const note = SD.h("p.small.quiet", { role: "status" });
    button.after(note);
    const slow = setTimeout(() => (note.textContent = "Looking in your account for what you've already done…"), 700);
    await SD.store.ready;
    clearTimeout(slow);
    note.remove();
  };

  /* ---------- unsent text ----------
     What's typed in any box with an id survives a reload. */

  const drafts = {};
  const shelve = (id, text) => {
    try {
      if (text === undefined) sessionStorage.removeItem(PREFIX + id);
      else sessionStorage.setItem(PREFIX + id, text);
    } catch {
      /* no storage: it lasts until they leave */
    }
  };
  SD.draft = (field) => {
    const id = "draft-" + field.id;
    let saved = drafts[id];
    try {
      saved = saved ?? sessionStorage.getItem(PREFIX + id);
    } catch {
      /* no storage */
    }
    if (saved && !field.value) field.value = saved;
    field.addEventListener("input", () => shelve(id, (drafts[id] = field.value)));
    return field;
  };
  SD.undraft = (field) => {
    delete drafts["draft-" + field.id];
    shelve("draft-" + field.id);
  };
  function undraftAll() {
    for (const id of Object.keys(drafts)) delete drafts[id];
    try {
      for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX + "draft-")) sessionStorage.removeItem(k);
    } catch {
      /* no storage */
    }
  }
  window.claude?.hot?.snapshot?.(() => ({ drafts, y: scrollY }));
  window.claude?.hot?.ready?.((data) => {
    Object.assign(drafts, data?.drafts || {});
    if (data?.y) requestAnimationFrame(() => scrollTo(0, data.y));
  });
}
