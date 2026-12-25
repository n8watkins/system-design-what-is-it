# How to write a lesson

A lesson is one file, `app/lessons/<id>.js`, that sets `SD.lessons.<id> = { ... }`.
`app/lessons/idempotency.js` is the example to copy, in shape and in quality.
Read all of it before you start.

Every lesson also needs `tools/plays/<id>.mjs`, a short script that plays the simulation until every goal is reached.

Run this until it passes. It takes about 20 seconds:

    node tools/try.mjs <id> --shots <folder>

Then look at the pictures. The tool finds broken lines and missing hints. Only you can see that something is confusing, cramped or dull.

## What a lesson is for

The learner builds real apps and has never had to explain them.
After the lesson they can explain one idea out loud, defend a choice with a number, say what they gave up, and say how they'd notice it failing.
That is what a system design interview asks for.

They read this on a screen, alone, after work. So:

- **They answer before you explain.** Every step asks first. The page keeps the explanation shut until they've committed.
- **They do it, then read about it.** The simulation is where they learn the idea. The text after it only names what they already saw.
- **They see it in code they wrote.** Point at real lines, and be honest about what the code does badly. Those are the best lessons.
- **Everything has a number and a price.** No claim without a size. No choice without what it costs.

## Writing

Write the way you'd explain it to a friend across a table.

- Common words, short sentences, one idea in each. Someone who isn't a developer should be able to follow the guess and the simulation.
- Say the thing itself. No warm-up, no summary, no praise, no filler.
- Explain a new word the first time, in the same sentence. After that, use the same word every time.
- American spelling. Contractions are fine.
- No em dashes, no arrows, no emoji, no middle dots, no "not X but Y" flourishes. Semicolons are rarely needed.
- Numbers as figures: "about 23 a second", "10 GB".
- Text knows only two marks: `**bold**` and `` `code` ``. Bold is for a term where it's first explained, or for the one thing to look at.
- Say "you" for the learner. A project has its name in lower case, as its owner writes it: mailroom, comms-hub, portfolio-rank, n8builds-admin, open-ping.

## The parts

```js
SD.lessons.queues = {
  title: "Queues",                       // the idea, one to four words
  ask: "How do you take in more than you can do right now?",   // the question it answers
  from: "From mailroom.",                // or "A standard example."
  minutes: 40,                           // 30 to 45
  guess, sim, why, code, load, recall, exercise, say
};
```

### `guess`

`{ scene, q, hint, choices: [{ text, right: true } | { text, hint }], why }`

A small, real situation and one question about what happens. Three or four choices, one right.
Each wrong choice is something a sensible person would think, and its hint points at what they missed without giving the answer.
Don't make the right one the longest.

### `sim`

`{ intro, goals: [[id, text], ...], build: (reach) => SD.rig(...) }`

Something to operate, with two to four goals. Call `reach("id")` when one is met.
Goals are things to make happen ("Get the same email delivered twice"), and at least one is a failure.
Order them so that each teaches the next: break it, fix it, then find what the fix costs.

- It must be a real model. The numbers on screen come from the simulation running, and never from a script that pretends.
- Cause and effect has to be visible within a second or two of touching a control.
- One to three controls, plus a button if there's something to send. More than that and nobody knows what to touch.
- After every change, `rig.say()` tells them in one or two sentences what just happened and why.
- Reaching a goal should need a thought. If moving any slider reaches it, it teaches nothing.
- Check goals against what the simulation did, and not against where a slider is.
- Use `SD.random(seed)` for chance, so that it plays the same way each time.

### `why`

`{ lead, body: [], draw: { caption, board }, words: [[term, meaning]], gave, line, sources: [[name, url]] }`

- `lead` is the idea in one or two sentences.
- `body` is two to five short paragraphs. Refer to what they just did ("You saw the wait jump at 90%").
- `draw` is the picture to put on a whiteboard: few boxes, words on the lines.
- `words` is two to five terms an interviewer will use.
- `gave` is the price: what this idea costs, and when it's the wrong choice.
- `line` is what to say in an interview, in two to four sentences, in the first person.
- `sources` are the pages you checked it against. Only link pages that are in `facts/`. `node tools/sources.mjs` checks that.

### `code`

`{ intro, items: [{ ref, q, right: [lines], hint, why, verdict, gave }], missing, standard }`

Two or three "point at the line" questions.

- `ref` is `project:path/to/file.ts:from-to`, in the pinned checkout. Keep it to 30 lines or fewer. Line numbers are the real ones.
- `right` lists every line that's a fair answer. The first is the best one. A line with only brackets can't be chosen.
- `verdict` is `"well"`, `"partly"` or `"skips"`. Aim for at least one that isn't `"well"`, if that's the truth.
- `gave` (optional) is what the code gave up by doing it this way.
- `missing` (optional) is said to the learner straight: which part of the idea none of their projects show.
- When no project shows the idea, define a short standard example above the lesson with
  `SD.snippet("standard:name", "failover.sql", \`...\`)`, use that `ref`, leave out `verdict`, and set `standard: true`.
- Read the code around every line you point at. If a line above or below changes the answer, the question is wrong.

### `load`

`{ q, hint, right, why, next: [], model }`

"What breaks at 100 times the traffic?" about the project. The learner chooses a box, then turns a dial and sees it.

`model` is arithmetic:

```js
{
  name: "mailroom",
  calm: "Nothing is close to its limit yet.",       // said at 1×
  base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 10000, min: 1000, max: 20000, step: 1000 },
  notes: "Assumes the busiest second is ten times the average, ...",   // every assumption, in words
  board: { ... },                                    // every part below is a box on it, with the same id
  flow: [{ link: "ask", next: [1, 2] }, { link: "query", next: [] }],  // the path the dots take
  parts: {
    size: {
      name: "Database size",
      what: "everything it keeps",                   // under the name, before they answer
      use: (n) => bytes(n) / 10e9,                   // how full it is with n of the base unit: 1 is the limit
      sub: (n, u) => `${SD.num(u * 10, 1)} of 10 GB`,// under the name, after they answer
      no: "...",                                     // shown if they choose it and it's wrong
      broke: "...",                                  // what happens when it's full
      fix: "Keep less, for less time",               // the words on the button that lifts the limit
      pays: true,                                    // only if passing the limit costs money and turns nothing away
    },
  },
}
```

- If the dial multiplies something else than traffic, say so in `base`, as in `grows: "the sites"`. The sentence then reads "gave out first, at 12× the sites".
- `right` is the part that gives out first by the arithmetic, somewhere between 1× and 100×. The tool checks it.
- Product limits come from `facts/` and nowhere else. Anything you assumed goes in `notes`.
- `next` is what you'd change, in order, with the reason.

### `recall`

Exactly five questions, each `{ q, choices, why }`, shown over the following weeks without the lesson around them.
So each must make sense alone. Ask for a decision or a consequence, not for a definition.
The first two are asked at the end of this lesson, so make those the two that matter most.
Wrong choices need hints here too.

### `exercise`

One of these. Use the kind that fits the idea.

- `{ kind: "calc", q, unit, answer, low, high, hint, steps: [], point }`: a sum on paper. `low` and `high` say what counts as close enough. Without them it's within 10%.
- `{ kind: "sketch", q, parts: [], need: [["App", "Queue", "why"]], avoid: [["App", "Table", "why not"]], hint, point }`: arrows they must draw on a whiteboard. `avoid` is for the one or two arrows that would undo the lesson. Leave it out if there are none, because any other arrow is allowed.
- `{ kind: "decide", q, facts: [], options: [{ text, reply }], best, points: [], model: [] }`: a decision to defend. The other options must be tempting, and each reply says what it costs.

### `say`

`{ question, push, points: [], model: [] }`

The question an interviewer would ask, one push back, and four to seven points a strong answer makes. Claude marks the answer against the points, so each must be something you can hear in an answer or not.
At least one point is a number, one is a failure, and one is what was given up.

## The board

```js
board: {
  cols: 4, rows: 2,                    // the grid on a wide screen
  small: { cols: 2, rows: 3 },         // and on a phone. Never more than 2 columns
  nodes: {
    app: { name: "Your app", sub: "asks to send", at: [0, 0], small: [0, 0], outside: true },   // [column, row]
  },
  links: [
    { id: "ask", from: "app", to: "mail", label: "send this", smallLabel: "send" },
  ],
}
```

- `outside: true` draws a dashed box, for things you don't run.
- A node's `state` is one of `ok` (lamp lit), `busy` (amber), `full` (red), `down` (broken) or `idle` (lamp off). With no state it has no lamp.
- `fill` (0 to 1) shows a meter. `sub` is the small text under the name. A line holds about 13 characters on a small phone, and there are two lines at most. If a name needs two lines, every box on the board grows to make room.
- A link's `kind` is nothing for the main flow, `"thin"` for side trips, `"off"` for one that isn't used, `"bad"` for a broken one.
- Lines run square to the page. If two boxes share neither a row nor a column, `way` picks the route: `"down"`, `"across"`, `"jog"`, `"step"`, or round the outside with `"over"`, `"under"`, `"left"`, `"right"`. `smallWay` is for phones.
- `shift` moves a line sideways, so a pair there and back can sit side by side. `[start, end]` moves each end by its own amount. `smallShift` is for phones. `labelSide: -1` puts the label on the other side.
- The phone layout starts below 620 pixels. `breakAt: 760` starts it sooner, for a board with long names. `boxWidth` is the widest a box gets, 184 unless you say so.
- Keep it under nine boxes. The tool tells you when a line runs behind a box, two lines lie on top of each other, or a label or caption doesn't fit, at every setting of the dial.

## The simulation kit

```js
build: (reach) =>
  SD.rig(
    {
      label: "An app, a queue and a worker",                        // for screen readers
      board: { ... },                                               // optional
      readouts: [["wait", "Typical wait", "seconds"], ...],         // optional: [id, label, unit]
      scope: { series: [["waiting", "Waiting", "#ffe48a"]], points: 160, max: 20, unit: "" },   // optional strip chart
    },
    (rig) => {
      const rate = rig.add(SD.slider({ label: "Emails a second", min: 1, max: 50, value: 5, show: (v) => v, onchange: (v) => {} }));
      const onoff = rig.add(SD.toggle({ label: "Use a queue", on: false, onchange: (on) => {} }));
      const which = rig.add(SD.segment({ label: "What goes wrong", value: "none", options: [["none", "Nothing"], ["crash", "It crashes"]], onchange: (v) => {} }));
      rig.button("Send a burst", () => {}, true);                   // true makes it the main button
      const table = rig.table(["Key", "Status"], "What the database holds");   // table([["a", "sent"], { cells: [...], tone: "warn" }])

      return {
        tick(dt) { /* dt is seconds, never more than 0.05. Move your model on, then show it. */ },
        reset() { /* back to the start. Adds a "Start again" button */ },
      };
    },
  )
```

- `rig.board.set("db", { state: "full", sub: "refusing", fill: 0.9, name })` changes a box.
- `rig.board.send("ask", { tone, text, time, back, stop, then })` sends a dot down a line. `tone` is `good`, `warn`, `bad`, `b` (blue) or `ghost`. `text` is one or two characters inside it. `back` runs it the other way. `stop: 0.5` loses it half way. `then` runs when it arrives.
- `rig.board.line("ask", "bad", "new label")` changes a line.
- `rig.out.set("wait", 1.4, "bad")` sets a readout. The tone is `"bad"`, `"warn"` or nothing. `rig.scope.push({ waiting: 3 })` adds a point to the chart: push at a steady rate, about ten a second.
- `SD.swap(el, ...)` changes what's inside an element of your own. It takes what `h` takes, lists and null included. The browser's `replaceChildren` prints those as words.
- `rig.say("Text with **bold**.")` is the sentence under the board. Don't change it many times a second.
- `rig.story(async (t) => { await t.go("ask", { text: "1" }); await t.wait(1); })` plays steps in order, when the learner starts something and watches it happen. A new story ends the old one.
- For something the board can't show (a ruler, a ring, a grid of rows, a timeline), draw your own SVG with `SD.s("rect.box", { x, y })` and put it in with `rig.el.insertBefore(mine, rig.el.firstChild)`. Give it a `viewBox`, `width: 100%`, colors from the CSS variables (`var(--ink)`, `--raised`, `--panel`, `--flow`, `--lamp`, `--amber`, `--fault`, `--soft`), text of at least 14 pixels at phone width, and an `aria-label`. Test it at 330 pixels wide. If it can be dragged, it must also work with the arrow keys, and with buttons at least 44 pixels tall.
- Many moving things: send a dot for a sample of the traffic, and let the readouts carry the count. Keep under about 60 dots moving.
- A learner who has asked for less motion sees no dots. The words, states, tables and readouts must still tell the whole story.
- Styles go in the elements you make. Don't change `app/css/app.css` or anything in `app/js/`. If the kit can't do something you need, say so in your report.

## The play script

`tools/plays/<id>.mjs` reaches every goal by pressing what a person would press:

```js
export default async ({ press, flip, slide, wait, goal, page, sim }) => {
  await slide("Emails a second", 30);          // by the first words of its label
  await flip("Use a queue");                   // on. flip("Use a queue", false) for off
  await press("Send a burst");                 // a button, or one part of a segment
  await goal("lost", 30);                      // waits up to 30 simulated seconds
};
```

The simulation runs eight times faster while it plays, in the same small steps.
`page` and `sim` are Playwright's, for anything else.
