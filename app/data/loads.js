/* What each project can take, and where every number comes from.
   "use" turns today's load into a share of the limit: 1 means it is full. */

SD.models.mailroom = {
  name: "mailroom",
  what: "the email service you built",
  calm: "All quiet. Every lamp is on and nothing is close to its limit.",
  base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 40, min: 5, max: 200, step: 5 },
  board: {
    cols: 4,
    rows: 2,
    small: { cols: 2, rows: 4 },
    nodes: {
      apps: { name: "Your 11 apps", sub: "ask to send", at: [0, 0], small: [0, 0], outside: true },
      mail: { name: "mailroom", sub: "checks each email", at: [1, 0], small: [0, 1], state: "ok" },
      cap: { name: "Monthly cap", at: [2, 0], small: [0, 2], fill: 0 },
      email: { name: "Email Service", at: [3, 0], small: [0, 3], outside: true, fill: 0 },
      d1: { name: "D1 database", at: [0, 1], small: [1, 1], fill: 0 },
      queue: { name: "Event queue", at: [2, 1], small: [1, 2], fill: 0 },
    },
    links: [
      { id: "ask", from: "apps", to: "mail" },
      { id: "note", from: "mail", to: "d1", way: "down", shift: [-24, 0], smallShift: 0, kind: "thin" },
      { id: "count", from: "mail", to: "cap" },
      { id: "out", from: "cap", to: "email" },
      { id: "event", from: "email", to: "queue", way: "down", smallWay: "across", kind: "thin" },
      { id: "back", from: "queue", to: "mail", way: "across", shift: [0, 24], smallWay: "step", smallShift: [0, 44], kind: "thin" },
    ],
  },
  flow: [
    { link: "ask", next: [1, 2] },
    { link: "note", next: [] },
    { link: "count" },
    { link: "out" },
    { link: "event" },
    { link: "back", next: [] },
  ],
  parts: {
    cap: {
      name: "Your monthly cap",
      use: (perDay) => (perDay * 32) / 2200,
      sub: (perDay) => `${SD.num(Math.min(2200, perDay * 32))} of 2,200`,
      broke: "It isn't a machine. It's a number you chose, so a runaway loop can't run up a bill. Ordinary email is refused first, because 300 are held back for the ones that matter.",
      fix: "Raise the cap",
    },
    email: {
      name: "Your daily sending limit",
      use: (perDay) => perDay / 1000,
      sub: (perDay) => `${SD.num(Math.min(1000, perDay))} of 1,000 a day`,
      broke: "Your code is fine and your database is nearly asleep. This limit belongs to the email provider, and only they can raise it.",
      fix: "Ask for a higher limit",
    },
    d1: {
      name: "The D1 database",
      use: (perDay) => (perDay * 15 * 10) / 86400 / 1000,
      sub: (perDay, u) => `${u < 0.01 ? "under 1" : SD.num(u * 100)}% used`,
      broke: "One database handles one query at a time.",
      fix: "Split the database",
    },
    queue: {
      name: "The event queue",
      use: (perDay) => (perDay * 2 * 10) / 86400 / 5000,
      sub: (perDay, u) => `${u < 0.01 ? "under 1" : SD.num(u * 100)}% used`,
      broke: "Events arrive faster than one queue takes them.",
      fix: "Add a queue",
    },
  },
};
