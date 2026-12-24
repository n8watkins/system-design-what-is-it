/* The picture on the first screen: what mailroom can take, and where every number comes from.
   "use" turns today's load into a share of the limit: 1 means it is full.
   The rate limits lesson uses the same numbers, so the two must agree. */

SD.models.mailroom = {
  name: "mailroom",
  what: "the email service you built",
  calm: "Every lamp is on, and nothing is over its limit.",
  base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 40, min: 5, max: 55, step: 5 },
  notes: "40 emails a day is a guess, so put in your own number. It assumes that the busiest app sends a quarter of them, and that the busiest day has three times the average.",
  board: {
    cols: 4,
    rows: 2,
    small: { cols: 2, rows: 4 },
    nodes: {
      apps: { name: "Your 11 apps", sub: "ask to send", at: [0, 0], small: [0, 0], outside: true },
      slice: { name: "Busiest app's cap", at: [1, 0], small: [0, 1], fill: 0 },
      day: { name: "Daily cap", at: [2, 0], small: [0, 2], fill: 0 },
      month: { name: "32-day cap", at: [3, 0], small: [0, 3], fill: 0 },
      email: { name: "Email Service", at: [3, 1], small: [1, 3], outside: true, fill: 0 },
      queue: { name: "Event queue", at: [2, 1], small: [1, 2], fill: 0 },
      d1: { name: "D1 database", at: [1, 1], small: [1, 1], fill: 0 },
    },
    links: [
      { id: "ask", from: "apps", to: "slice" },
      { id: "count", from: "slice", to: "d1", kind: "thin" },
      { id: "on", from: "slice", to: "day" },
      { id: "last", from: "day", to: "month" },
      { id: "out", from: "month", to: "email" },
      { id: "event", from: "email", to: "queue", kind: "thin" },
      { id: "note", from: "queue", to: "d1", kind: "thin" },
    ],
  },
  flow: [
    { link: "ask", next: [1, 2] },
    { link: "count", next: [] },
    { link: "on" },
    { link: "last" },
    { link: "out" },
    { link: "event" },
    { link: "note", next: [] },
  ],
  parts: {
    slice: {
      name: "The busiest app's cap",
      use: (perDay) => (perDay * 0.25 * 30) / 450,
      sub: (perDay, u) => `${SD.num(Math.min(450, u * 450))} of 450`,
      broke: "It isn't a machine. It's a number you chose, so one app with a bug can't use up everyone's email. The other ten don't notice.",
      fix: "Give that app a bigger share",
    },
    month: {
      name: "The cap for all apps",
      use: (perDay) => (perDay * 32) / 2200,
      sub: (perDay, u) => `${SD.num(Math.min(2200, u * 2200))} of 2,200`,
      broke: "You chose this one too, so a runaway loop can't run up a bill. Ordinary email is refused first, because 300 are held back for sign-in links.",
      fix: "Raise the shared cap",
    },
    day: {
      name: "The daily cap",
      use: (perDay) => (perDay * 3) / 750,
      sub: (perDay, u) => `${SD.num(Math.min(750, u * 750))} of 750`,
      broke: "Yours again. On the busiest day, ordinary email stops at 750, and the last 150 are kept for sign-in links.",
      fix: "Raise the daily cap",
    },
    email: {
      name: "The provider's daily limit",
      use: (perDay) => (perDay * 3) / 1000,
      sub: (perDay, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000`,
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
