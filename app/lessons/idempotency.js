SD.lessons.idempotency = {
  title: "Idempotency",
  ask: "How do you try again without doing it twice?",
  from: "From mailroom.",
  minutes: 40,

  guess: {
    scene: "Your app asks mailroom to send a password reset email. mailroom sends it. Then the connection drops, so your app never hears back. It waits, gives up and asks again.",
    q: "What does the person get?",
    hint: "Look at it from mailroom's side. What does it know about the second request?",
    choices: [
      { text: "Two emails, unless the second request is marked as a repeat", right: true },
      { text: "One email, because the app only meant to send one", hint: "mailroom can't see what the app meant. What did the second request look like when it arrived?" },
      { text: "One email, because the first try failed", hint: "The app saw a failure. Read again what had already happened when the connection dropped." },
      { text: "One email, because the network throws away repeated requests", hint: "The network drops repeated packets inside one connection. This is a new request on a new connection." },
    ],
    why: "A lost reply looks exactly like a failure. The app can't tell them apart, so asking again is the right thing to do. It's mailroom's job to spot the repeat, and it can only do that if the request carries a name for the job.",
  },

  sim: {
    intro: "Break it on purpose. Choose what goes wrong, send the email, and watch the inbox.",
    goals: [
      ["twice", "Get the same email delivered twice."],
      ["once", "Lose the reply again, and get it delivered only once."],
      ["gap", "Get it delivered twice with the key switched on."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "An app, mailroom, its database and an inbox",
          board: {
            cols: 4,
            rows: 2,
            small: { cols: 2, rows: 3 },
            nodes: {
              app: { name: "Your app", at: [0, 0], small: [0, 0], outside: true },
              mail: { name: "mailroom", at: [1, 0], small: [0, 1] },
              db: { name: "Database", sub: "the sends table", at: [1, 1], small: [1, 1] },
              email: { name: "Email Service", at: [2, 0], small: [0, 2], outside: true },
              inbox: { name: "Inbox", at: [3, 0], small: [1, 2], outside: true },
            },
            links: [
              { id: "ask", from: "app", to: "mail" },
              { id: "look", from: "mail", to: "db", kind: "thin" },
              { id: "send", from: "mail", to: "email" },
              { id: "deliver", from: "email", to: "inbox" },
            ],
          },
        },
        (rig) => {
          const { board } = rig;
          let rows = [];
          let inbox = 0;
          const table = rig.table(["Key", "Status", "Minutes old"], "What the database holds");
          const key = rig.add(SD.toggle({ label: "Send a key with each request", on: false }));
          const wrong = rig.add(
            SD.segment({ label: "What goes wrong", value: "lost", options: [["none", "Nothing"], ["lost", "The reply is lost"], ["crash", "mailroom crashes after sending"]] }),
          );

          const show = (clock) => table(rows.map((r) => ({ cells: [r.key || "none", r.status, String(clock - r.at)], tone: r.status === "pending" ? "warn" : "" })));
          function reset() {
            rows = [];
            inbox = 0;
            show(0);
            board.set("app", { state: "idle", sub: "waiting to ask" });
            board.set("mail", { state: "ok", sub: "ready" });
            board.set("inbox", { state: "idle", sub: "empty" });
            rig.say("Press send.");
          }

          /* One try. Gives back "done", "silence" (the app heard nothing) or "later". */
          async function attempt(t, n, clock, keyed, fault) {
            const name = keyed ? "job 81" : null;
            board.set("app", { state: "busy", sub: n === 1 ? "asks" : "asks again" });
            board.set("mail", { state: "ok", sub: "ready" });
            show(clock);
            await t.go("ask", { text: String(n) });
            await t.go("look");
            await t.go("look", { back: true });
            let row = name && rows.find((r) => r.key === name);
            if (row?.status === "sent") {
              rig.say("The key is there, marked **sent**. mailroom answers without sending anything.");
              await t.wait(1.2);
              await t.go("ask", { back: true, tone: "good" });
              return "done";
            }
            if (row && clock - row.at < 15) {
              rig.say("The key is there, but the row says **pending**. The first try may still be working, so mailroom says: try later.");
              await t.wait(1.6);
              await t.go("ask", { back: true, tone: "warn" });
              return "later";
            }
            if (row) {
              rig.say("The row has said **pending** for 15 minutes. mailroom takes the first try for dead and sends it again.");
              row.at = clock;
              await t.wait(1.6);
            } else {
              rows.push((row = { key: name, status: "pending", at: clock }));
              rig.say(name ? "It's a new key. mailroom writes it down first, then sends." : "There's no key to look up, so this looks like a new email.");
            }
            show(clock);
            await t.go("look");
            await t.go("send");
            await t.go("deliver", { tone: "good" });
            inbox++;
            board.set("inbox", { state: inbox > 1 ? "full" : "ok", sub: inbox === 1 ? "1 email" : `${inbox} of the same email` });
            if (fault === "crash" && n === 1) {
              board.set("mail", { state: "down", sub: "crashed" });
              rig.say("The email is out, and mailroom crashes before it can write that down.");
              await t.wait(1.6);
              return "silence";
            }
            row.status = "sent";
            show(clock);
            await t.go("look");
            if (fault === "lost" && n === 1) {
              rig.say("The email is out and written down, but the reply never arrives.");
              await t.go("ask", { back: true, tone: "bad", stop: 0.5 });
              return "silence";
            }
            await t.go("ask", { back: true, tone: "good" });
            return "done";
          }

          rig.button(
            "Send the email",
            () => {
              reset();
              rig.say("The app asks for the email.");
              const [keyed, fault] = [key.on, wrong.value]; // a switch turned on the way counts from the next send
              rig.story(async (t) => {
                let clock = 0;
                for (let n = 1; n <= 3; n++) {
                  const result = await attempt(t, n, clock, keyed, fault);
                  if (result === "done") break;
                  clock += result === "later" ? 15 : 1;
                  board.set("app", { state: "busy", sub: "heard nothing" });
                  await t.wait(1.2);
                  rig.say(result === "later" ? "**Fifteen minutes later**, the app asks again." : "The app heard nothing, so it asks again.");
                  await t.wait(1);
                }
                board.set("app", { state: "ok", sub: "told it worked" });
                const with_ = keyed ? "with a key" : "without a key";
                rig.say(inbox > 1 ? `**The same email arrived ${inbox} times**, ${with_}.` : `**One email arrived**, ${with_}.`);
                if (inbox > 1 && !keyed) reach("twice");
                if (inbox === 1 && keyed && fault === "lost") reach("once");
                if (inbox > 1 && keyed) reach("gap");
              });
            },
            true,
          );
          reset();
          return { reset };
        },
      ),
  },

  why: {
    lead: "When a reply goes missing, the sender can't tell \"it failed\" from \"it worked and I didn't hear\". So it has to ask again, and the receiver has to spot the repeat.",
    body: [
      "A request is **idempotent** when doing it twice leaves things the same as doing it once. Setting a light to off is idempotent. Flipping the switch isn't.",
      "Some work is like that already. `SET status = 'sent'` can run ten times. Sending an email can't. So you name the job with an **idempotency key**, and the receiver writes the key down before it does the work. When the key turns up again, it gives the first answer and does nothing.",
      "The order matters. Write the key down, then send, then mark it sent. If you send first and write after, a crash in between leaves no trace, and the next try sends again.",
      "One gap is left. If mailroom dies after the email leaves and before the row says sent, nobody can tell what happened. Then someone has to choose: send again and risk two, or stop and risk none. That's what people mean when they say you can't have **exactly once** with an outside service that doesn't check for repeats itself.",
    ],
    draw: {
      caption: "Three boxes, one table, and the order written on the lines.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          app: { name: "App", sub: "same key every try", at: [0, 0], small: [0, 0], outside: true },
          api: { name: "Service", at: [1, 0], small: [0, 1] },
          out: { name: "Email provider", at: [2, 0], small: [0, 2], outside: true },
          db: { name: "Keys", sub: "unique index", at: [1, 1], small: [1, 1] },
        },
        links: [
          { from: "app", to: "api", label: "job 81" },
          { from: "api", to: "out", label: "2. send" },
          { id: "claim", from: "api", to: "db", kind: "thin", label: "1. claim", shift: -26, smallShift: -14, labelSide: -1 },
          { id: "mark", from: "api", to: "db", kind: "thin", label: "3. mark sent", smallLabel: "3. mark", shift: 26, smallShift: 14 },
        ],
      },
    },
    words: [
      ["Idempotency key", "A name the client makes up for one job and sends with every try of that job."],
      ["At least once", "It will arrive, and it may arrive again. You make repeats harmless."],
      ["At most once", "It won't arrive twice, and it may not arrive at all."],
    ],
    gave: "An extra read and write for every email, and a table of keys that grows until something clears it. You also have to decide how long **pending** means still working. Too short, and a slow send goes out twice. Too long, and a crashed one sits there.",
    line: "Any request can arrive twice, so the client sends a key for each job and the server claims it in the database before doing the work. A repeat gets the first answer. That leaves a small gap between sending and recording, and there I'd rather send twice than not at all.",
    sources: [
      ["AWS Builders' Library", "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/"],
      ["Stripe's API docs", "https://docs.stripe.com/api/idempotent_requests"],
    ],
  },

  code: {
    intro: "This is the middle of `sendOnce`, the function every email goes through.",
    items: [
      {
        ref: "mailroom:src/send.ts:176-207",
        q: "Two copies of the same request arrive at the same moment. Both look for the key and both find nothing. Which line stops them both from sending?",
        right: [201, 205],
        hint: "Looking first isn't enough, because both of them look before either one writes. Find the write that only one of them can win.",
        why: [
          "The table has a unique index on the app and the key, so only one of the two inserts can add a row. `ON CONFLICT DO NOTHING` turns the other one into nothing. It gets no `id` back, and line 205 sends it away with **in progress**.",
          "The look on line 180 is a shortcut for the common case. It's the database that makes this safe.",
        ],
        verdict: "well",
        gave: "The loser hears \"try later\" and not the winner's answer, so every app has to be ready to ask again.",
      },
      {
        ref: "mailroom:src/send.ts:178-186",
        q: "An app has a bug: it uses the same key for two different people. The first person gets their email. Which line lets the second person's email vanish while telling the app it worked?",
        right: [183, 180],
        hint: "Look at what the `SELECT` brings back, and at what it leaves out.",
        why: [
          "Line 183 answers \"already sent\" because of the key alone. The row does hold the recipient, but line 180 never asks for it, so nothing notices that this is a different email.",
          "AWS and Stripe both compare the new request with the first one and return an error when they differ. Here that could be as small as one more column in the `SELECT` and one more check.",
        ],
        verdict: "partly",
      },
      {
        ref: "mailroom:src/send.ts:219-247",
        q: "Which line is the last one to run before the gap, when the email is out and nothing has written it down?",
        right: [229],
        hint: "Find the line that sends. Then find the line that marks the row as sent. The gap is between them.",
        why: [
          "Once line 219 has come back, the email is gone. Until line 244 runs, the row still says pending. A crash in between is the third case in the simulation.",
          "The comment on line 241 shows it was thought about. If only the write fails, mailroom still tells the app it worked. If the whole thing dies, `PENDING_STALE_MS` lets a later try send again after 15 minutes.",
        ],
        verdict: "well",
        gave: "It chose a possible duplicate over a lost email. For a password reset that's right. For a weekly digest you could argue the other way.",
      },
    ],
  },

  load: {
    q: "Say mailroom becomes a product. The caps are gone and it sends 10,000 emails a day. Now that grows 100 times. Which part gives out first?",
    hint: "Two of these are about speed. One is about how long you keep things.",
    right: "size",
    why: [
      "Speed isn't the first problem. **Storage** is. mailroom keeps every send for 400 days and every event for 180, all in one database, and one D1 database holds 10 GB.",
      "The idempotency key only needs to live as long as someone might try again. Stripe removes its keys once they're at least a day old. mailroom keeps them for over a year, because the keys and the history share one table.",
    ],
    next: [
      "Keep keys for a week, and move old history out of the database to cheap storage. The database stops growing with time.",
      "Send the five cap counters to the database in one trip. Each email makes about 12 trips today, one after another.",
      "Give each app its own database. D1 is built for many small ones, and a busy app stops slowing down the others.",
    ],
    model: {
      name: "mailroom",
      calm: "Nothing is close to its limit yet.",
      base: { label: "Say you send this many emails a day:", unit: "emails a day", value: 10000, min: 1000, max: 20000, step: 1000 },
      notes: "Assumes the busiest second is ten times the average, 15 queries an email at 1 ms each, two events an email, 300 bytes a send and 400 bytes an event.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          apps: { name: "Customers' apps", at: [0, 0], small: [0, 0], outside: true },
          mail: { name: "mailroom", sub: "checks and sends", at: [1, 0], small: [0, 1], state: "ok" },
          email: { name: "Email provider", at: [3, 0], small: [0, 2], outside: true },
          speed: { name: "Database speed", at: [1, 1], small: [1, 0], fill: 0 },
          size: { name: "Database size", at: [2, 1], small: [1, 1], fill: 0 },
          queue: { name: "Event queue", at: [3, 1], small: [1, 2], fill: 0 },
        },
        links: [
          { id: "ask", from: "apps", to: "mail" },
          { id: "query", from: "mail", to: "speed", smallWay: "jog", smallShift: [-14, 0], kind: "thin" },
          { id: "keep", from: "mail", to: "size", way: "step", shift: [44, 0], smallShift: 14, kind: "thin" },
          { id: "out", from: "mail", to: "email" },
          { id: "event", from: "email", to: "queue", kind: "thin" },
          { id: "store", from: "queue", to: "size", kind: "thin" },
        ],
      },
      flow: [
        { link: "ask", next: [1, 2, 3] },
        { link: "query", next: [] },
        { link: "keep", next: [] },
        { link: "out" },
        { link: "event" },
        { link: "store", next: [] },
      ],
      parts: {
        size: {
          name: "Database size",
          what: "everything it keeps",
          use: (perDay) => (perDay * 400 * 300 + perDay * 2 * 180 * 400) / 10e9,
          sub: (perDay, u) => `${SD.num(Math.min(10, u * 10), 1)} of 10 GB`,
          broke: "One D1 database holds 10 GB. After that, every write fails, so no email can be claimed or sent.",
          fix: "Keep less, for less time",
        },
        speed: {
          name: "Database speed",
          what: "queries a second",
          use: (perDay) => (perDay * 15 * 10) / 86400 / 1000,
          sub: (perDay, u) => `${SD.num(Math.min(1000, u * 1000))} of 1,000 a second`,
          no: "At 100 times that's about 1,700 queries in the busiest second, which is too many. But something else gives out long before that.",
          broke: "One database runs one query at a time. At 1 ms each, that's 1,000 a second.",
          fix: "Make fewer trips, and split by app",
        },
        queue: {
          name: "The event queue",
          what: "bounces and deliveries",
          use: (perDay) => (perDay * 2 * 10) / 86400 / 5000,
          sub: (perDay, u) => `${SD.num(u * 5000, 1)} of 5,000 a second`,
          no: "One queue takes 5,000 messages a second. Even at 100 times, this is a few hundred.",
          broke: "Events arrive faster than one queue takes them.",
          fix: "Add a queue",
        },
      },
    },
  },

  recall: [
    {
      q: "A client's request times out. What does it know about the work?",
      choices: [
        { text: "Nothing. It may or may not have happened", right: true },
        { text: "It failed, so it's safe to ask again", hint: "A timeout is about the reply. What could have happened before the reply went missing?" },
        { text: "It worked, and only the reply was lost on the way back", hint: "That's one of the cases. Is it the only one?" },
      ],
      why: "A timeout tells you that you stopped waiting. That's why the retry has to be safe.",
    },
    {
      q: "In which order should a service handle a send with a key?",
      choices: [
        { text: "Claim the key, send, mark it sent", right: true },
        { text: "Send, then store the key as sent", hint: "What does the next try find if the service crashes right after sending?" },
        { text: "Look for the key, send, then store it", hint: "What happens when two copies look at the same moment?" },
        { text: "Mark it sent, then send", hint: "What does the app hear if the service crashes between the two?" },
      ],
      why: "Claiming first means a crash leaves a trace, and only one copy can win the claim.",
    },
    {
      q: "Checking for the key and then inserting it isn't safe on its own. What makes it safe?",
      choices: [
        { text: "A unique index, so only one insert can win", right: true },
        { text: "Checking twice, with a short wait between the two checks", hint: "Two copies can both check twice before either one writes." },
        { text: "A faster database", hint: "That makes the window smaller. Is it ever closed?" },
      ],
      why: "Two copies can both look before either writes. A unique index makes the database pick one winner.",
    },
    {
      q: "The same key arrives with a different recipient. What should the server do?",
      choices: [
        { text: "Refuse it, and say the request doesn't match", right: true },
        { text: "Answer \"already sent\"", hint: "Who hears about the email that never went out?" },
        { text: "Send it, because a different recipient makes it a different email", hint: "Then what does the key promise the next time it turns up?" },
      ],
      why: "It's a bug in the client. An error shows it straight away. mailroom answers \"already sent\", which hides it.",
    },
    {
      q: "A row has said pending for an hour. What are you choosing between?",
      choices: [
        { text: "Send again and risk two, or leave it and risk none", right: true },
        { text: "Ask the database whether the email was sent, and believe it", hint: "What was the last thing the database heard?" },
        { text: "Delete the row and start clean", hint: "What does the next try with that key do then?" },
      ],
      why: "The database only knows the work began. So you pick the mistake that hurts less, and you alert on rows that sit there.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "mailroom crashed at the worst moment. Two rows are stuck on pending: a password reset, and a weekly digest to one reader. Both apps ask again an hour later. What should mailroom do?",
    facts: ["Today it treats both the same: after 15 minutes, a retry sends again.", "A reset link works for a short time, and someone is waiting for it.", "Nobody is waiting for the digest."],
    options: [
      { text: "Send both again", reply: "It's simple, and it's what mailroom does now. The cost is a second digest, which looks careless and makes people press unsubscribe." },
      { text: "Send the reset again, and leave the digest", reply: "The two mistakes cost different amounts, so the rule should differ too." },
      { text: "Send neither, and tell a person", reply: "Safe from duplicates. But someone is locked out until a person looks at it, and at 3 in the morning nobody does." },
    ],
    best: 1,
    points: [
      "Said who is waiting, and for how long.",
      "Named the cost of a duplicate for each kind.",
      "Named the cost of a lost email for each kind.",
      "Said how you'd find out it happened, such as an alert on old pending rows.",
      "Said what your rule makes harder.",
    ],
    model: [
      "Two resets are harmless, and no reset means someone can't get in. So a reset goes again. Two digests annoy the reader, and a missing one is barely noticed. So a digest stays put.",
      "I'd make it a setting for each kind of email: safe to repeat, or not. I'd alert when more than a handful of rows are pending for over 15 minutes, because that means mailroom is crashing and not only unlucky.",
      "The price is one more thing each app has to get right.",
    ],
  },

  say: {
    question: "You're building a service that sends emails for many apps. How do you make sure nobody gets the same email twice?",
    push: "Your server crashes right after the email leaves. What does the person get, and how do you find out it happened?",
    points: [
      "A lost reply looks the same as a failure, so the client will ask again.",
      "The client sends a key that names the job, and it's the same on every try.",
      "The server claims the key in the database before it sends, and a unique index lets only one copy win.",
      "A repeat gets the first answer, and nothing is sent.",
      "You can't promise never: there's a gap between sending and recording it.",
      "How you'd notice, with a number, such as an alert on rows pending for over 15 minutes.",
    ],
    model: [
      "I'd start from the fact that any request can arrive twice. The app sends it, the reply gets lost, and the app has to ask again. So each job gets a key, and the app sends the same key on every try.",
      "Before sending, the service inserts the key in a table with a unique index. If two copies race, the database lets one win. The other gets the first answer, or \"in progress\". After sending, the row is marked sent.",
      "That leaves one gap. If the server dies after the email leaves and before the row is updated, I can't know which happened. For resets I'd send again after 15 minutes, because a second one is harmless. For marketing I'd leave it. I'd alert when rows sit on pending longer than that.",
      "I'd keep the keys for about a week, longer than any client keeps trying, so the table doesn't grow forever.",
    ],
  },
};
