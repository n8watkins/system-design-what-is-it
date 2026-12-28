# Plan: make the course general, and make it visual

Written on 2026-12-28, at commit `40877a7`. Nothing here is built yet.
Read `CLAUDE.md` first, then this, then `tools/LESSONS.md`.

## Why

The learner looked at the course and said two things:

- They expected course material about system design in general, not something built entirely around their own projects.
- It needs more pictures, and maybe icons.

Both are fair. The home page is a wall of text boxes that all look the same, and 16 of the 20 cards name a project.
The 20 lessons cover load, failure, data and scale well, but they skip the basics you put a design together from.

**Not covered in any lesson today:** DNS, CDNs, choosing between kinds of storage, search indexes, API design, live updates, sign-in and security, keeping servers stateless, and how to run the interview itself.
Splitting an app into services only comes up in passing, in `owners`.

## What we're making

| | Part | Size |
|---|---|---|
| 0 | Set up, and get a passing baseline | small |
| 1 | The look: icons, one picture, one card, one lesson. **The learner approves it** | small |
| 2 | Icons in every diagram and on the whiteboard | small |
| 3 | A picture and an everyday scene for all 20 lessons | large |
| 4 | The home page as a path | medium |
| 5 | A basics week: seven new lessons | large |
| 6 | "Design a known app": eight apps, three first | large |

Do them in this order. Each part leaves the course working, so each can be committed and put up by itself.
Parts 1 to 5 are what the learner was offered first. Part 6 comes after them.

## Rules that can't be broken

**Progress is saved by name and by position.** The learner may have started by the time you read this. So:

- Never rename a lesson's id. `lesson-queues` is a key in their saved progress.
- Never reorder, insert or remove questions in a lesson's `recall` list. A card is saved as `queues:0`. Editing the words is fine if the question still asks the same thing.
- Never change the order or number of the eight steps for today's lessons. `step` is saved as a number.
- Never reorder, add or remove `code.items`, `exercise.options`, `exercise.points`, `say.points` or a story's points. Answers to them are saved by position too.
- Don't change a goal's id, an exercise's `kind`, or the names in a sketch's `parts`.
- Put it up on the same artifact, so its database stays. Read the progress first with `db_list` and `db_get`.

**This repository is public.** Follow the list at the end of `CLAUDE.md`. This plan names topics only. Don't add questions or answers to it.

**Don't spoil the sealed parts.** `check.js` and `classics.js` are encoded. The eight apps in part 6 were checked against them by a script that didn't print the text. If you want another app, check it the same way, and never say which ones failed.

**No made-up facts.** Every product limit, and every claim about how a real company does something, needs a page you read, a line in `facts/` with the date, and a link. `tools/sources.mjs` checks the links in `why.sources` and nowhere else, so extend it when you add links in other places (parts 3 and 6).

**Red only means broken.** That's the rule of the current look. Don't use red for a week, a card or an icon.

## Part 0: set up

1. Get this repository and the five projects, side by side in one folder. The projects have to be at the commits in `tools/projects.mjs`, and not at the newest ones, or every line number is wrong. For each:

   ```bash
   git clone https://github.com/n8watkins/<name> && git -C <name> checkout <commit>
   ```

2. Get the file that isn't in git. Find the artifact "System design: what is it?" with `list_artifacts`. Read `private/extra.js` from it with `read_file`, and save it as `app/private/extra.js`. Leave out the tag that the tool wraps around the text, or ask for it with `paths`, which saves the file whole. Compare its `sha256` with the one from `list_files`.
   It changes `SD.lessons.sync` (`from`, `code`, `load`), adds to `SD.map` and adds one story. So keep those shapes working, or change the file too, and never commit it.
3. Run the tests. All of them passed on 2026-12-28:

   ```bash
   node tools/app.mjs && node tools/flows.mjs && node tools/sources.mjs && node tools/map.mjs <folder>
   ```

   They need Playwright and Chromium. In a claude.ai cloud session both are there already.

## Part 1: the look, on a small sample

Make a sample before drawing 27 pictures, because the style is a matter of taste.

**Build:**

- `SD.scenes = {}` beside the other lists in `core.js`, and in the stand-in for `SD` in `tools/load.mjs`. Every new file also needs a script line in `index.html`, from this part on.
- `app/js/icons.js` with `SD.icon(name, { size, label })`, and about ten icons.
- `app/scenes/queues.js` and `app/scenes/races.js`, each one picture.
- The new card, for those two lessons only.
- The top of the queues lesson with its picture and its everyday scene.

**The style.** The course looks like a control room: painted steel, thick lines, lamps. Keep that, and draw the pictures as if painted on the same panels.

- Draw in SVG by hand, with `SD.s`. No stock pictures, no AI pictures, no icon font, no downloads. They stay sharp, follow light and dark, and match each other.
- Flat shapes, 2.5 pixel lines with round ends, one light source, no gradients.
- Colors only from the variables at the top of `app.css`: `--ink`, `--panel`, `--raised`, `--flow` for what moves, `--lamp` for what works, `--amber` for strain, `--fault` only for what's broken.
- Icons sit on a 24 by 24 grid and must be readable at 20 pixels.
- People are simple shapes with no faces, and no skin color.
- No words inside a picture. The words go beside it, so they can be read, searched and resized.
- A picture may move once, for under two seconds, when it first comes into view. With `SD.reduced()` it stands still in its last state.
- Every picture has a `label` for screen readers. Beside text that says the same thing, use `aria-hidden` instead.

**Then stop.** Send the learner screenshots of the sample at desktop and phone width, in light and dark, and ask whether this is the style. Don't draw the rest before they answer.

## Part 2: icons in every diagram

One icon for each kind of part, the same everywhere, so the learner comes to know them by sight and can draw them.

**The set:** app, person, browser, phone, DNS, CDN, load balancer, server, worker, queue, dead letters, cache, database, database copy, file storage, search index, rate limiter, lock, key, clock, webhook, outside service, alert, log.

**Where:**

- `app/js/board.js`: a box takes `icon: "queue"`. Draw it as a small round badge on the top left corner, like the lamp on the top right. Then no text loses room. On a 360 pixel phone a box holds about 13 characters, so an icon beside the name won't fit.
- `app/js/whiteboard.js`: the buttons and the boxes show the icon.
- `SD.iconFor(name)`: finds the icon from a box's name, with a table of words ("Workers", "Database", "Email provider"). The boards and the whiteboard both use it.
- **No match means no badge.** The lessons have about 178 box names, and a quick table matched fewer than half. Many aren't parts of a system at all ("Daily cap", "The answer", "Your week"). Words such as cap, limit, size, speed and budget should never match. Have a script print every name with the icon it gets, read the list, and set `icon` by hand, or `icon: false`, where it's wrong.
- **Don't save the icon with a drawing.** Saved whiteboards hold `{ id, name, x, y }`. Work the icon out from the name.

**Test the badges.** `board.faults()` in `board.js` knows about boxes, lines and labels, and not about badges, so `try.mjs` passes whatever a badge covers. Teach it to report a line, a label or a name that touches one, first. A trial on a copy found a few such places, in the diagrams of `owners` and `consistency` and on the load boards of `idempotency` and `balancing`. Fix them with `way`, `smallWay` or `shift`.

**Done when:** `try.mjs <lesson> --only draw` passes for all 20 with that check in it, and Claude still gets the drawing in words (`SD.drawing` is unchanged).

## Part 3: a picture and an everyday scene for each lesson

Each lesson then goes from the everyday, to the idea, to a known app, to the learner's own code:

1. **Everyday** (new): two or three sentences and the picture, at the top of the lesson, before the first guess.
2. The guess, the simulation and "Why it works", as today.
3. **Where you've met it** (new): one well-known app, at the end of "Why it works".
4. The code step, now called **"How you did it"**. In `replication`, `sharding`, `consistency`, `consensus` and `balancing` it's called "In code", because they start with a standard example. `lesson.js` already has that label, but it needs `code.standard: true`, and no lesson sets it today. Set it in those five. `private/extra.js` replaces the code step of `sync`, which stays "How you did it".
5. The rest, as today.

**The data.** Two new fields. Both are optional while you work through the lessons:

```js
everyday: { text: ["..."] },                        // the picture comes from SD.scenes[id]
why: { ..., known: { app: "...", text: "...", source: ["...", "https://..."] } },
```

The pictures go in `app/scenes/<id>.js`, one file each, as `SD.scenes.<id> = { label, draw: () => svg }`. The card and the lesson use the same picture at two sizes.

**The everyday scene must not give away the first guess.** Show the need or the problem, never the cause or the fix. Read the lesson's `guess` before you write it. Then have a fresh reader see only the scene and the picture, and answer the guess. If the scene made it easier, change it. The table is a start, and `caching`, `failover` and `indexes` need the most care.

| Lesson | Everyday scene | The picture |
|---|---|---|
| latency | One coffee counter on a busy morning | One person serving, one machine, people coming in |
| estimates | How many pizzas for a party of 80? | A stack of boxes beside a crowd |
| caching | A shopkeeper who's asked the same price all day | One counter, many raised hands |
| queues | Orders on a rail in a kitchen at noon | A full rail of tickets, two cooks |
| limits | A pool that lets in 50 people | A turnstile with a counter |
| idempotency | You order food by phone, and the call drops before they answer | Two phones, a broken line between them |
| retries | The box office opens late, and everyone is waiting to call | A closed shutter, many phones |
| timeouts | Waiting for a friend who's late for a movie | A clock, one empty seat |
| failover | The power goes out in a hospital | A row of dark windows |
| alerts | A smoke alarm that goes off for toast | An alarm above a toaster |
| indexes | Finding one letter in a room full of boxes | Shelves of boxes, one person with a slip of paper |
| races | Two people reach for the last concert ticket | Two hands, one ticket |
| owners | Three roommates change one shopping list | One list, three pens |
| sync | Two people edit a paper calendar at home and at work | Two calendars that differ |
| ranking | A guidebook has to put a street of restaurants in order | Six restaurants, and an empty list |
| replication | You hand in a form, and the next desk has never seen it | Two desks, one form |
| sharding | Lines by last name at a check-in desk | Four desks, one with a long line |
| consistency | A changed meeting time that not everyone has heard | Three clocks, one that's different |
| consensus | A group picks a restaurant with bad phone signal | Five people, a broken line between them |
| balancing | Which checkout line do you join? | Four checkouts, one that's stuck |

**Known apps:** pick one for each lesson from what its makers have written down, such as an engineering blog or the product's own docs. If you can't find a page, leave `known` out. Don't write "Netflix probably does this".

**Also change:** the guess in `idempotency`, `timeouts` and `owners` opens with a project by name. Reword it as any app ("Your app asks an email service to send..."), and keep the numbers, what each choice means, and which one is right. `idempotency` names mailroom all the way through: the hints, the simulation's switch, box and text, and "Why it works". `estimates` names it in the simulation's intro. Change those too. The play scripts in `tools/plays/` press controls by their words, so change them together.

**Tools:** make `check.mjs` require `everyday` and a scene for each lesson, with a check on length. Teach `load.mjs` about `app/scenes/`. Teach `sources.mjs` to check `why.known.source`, and write those pages down in `facts/known.md`. Add both fields to `LESSONS.md`.

**How to split it:** one agent for five lessons, each only touching its own `app/lessons/` and `app/scenes/` files. Add all the script lines to `index.html` before they start, because they'd all be editing it. Then put all 20 pictures on one page and look at them together, because pictures drawn apart drift apart.

## Part 4: the home page as a path

Today `home.js` draws a wall of 24 equal cards. Change it to a path with one clear next step.

- **At the top:** the next lesson, with its picture, its question, how long it takes, and one main button. This comes from `SD.next()`, which today returns only `{ hash, title, begun }`, so make it return the lesson's id as well. It can also return a mock interview, or null when everything is done. Give both a design. A sealed interview's title must not show before they've done it: say "A classic problem you haven't seen", as the wall does.
- **Below:** the weeks as a line you follow down the page, with lessons as stops and the mock interview as the end of each week.
- **Each card:** the picture, the title, the question. No project name. Done, Started and Shaky stay as words with a lamp, never as color alone.
- **A color for each week,** as a band along the edge of the card. Pick them so that they're readable in both themes and can't be mistaken for lamp yellow, amber or red. Add them as variables beside the others in `app.css`.
- **The dial at the top** is about mailroom ("the email service you built"). Move it to the Projects page. Put a general one in its own section below the path: a small shop with visitors, a CDN, a load balancer, a server, a cache and a database. Its limits are assumptions, so say so in `notes`. It needs a new model in `data/loads.js`. Don't edit the mailroom one, because the rate limits lesson uses the same numbers.
- The project's name shows at the top of the lesson only, as "Your code: mailroom". Make that when it's drawn, by taking "From " and the last period off `lesson.from`. Leave the data as it is, because the private file writes to `from` too. For "A standard example." show nothing.
- The "Projects" page stays. It's what the learner uses for "tell me about something you built".

**The words at the top** change too. Today they say "This is mailroom, the email service you built".

**Watch out:** `flows.mjs` looks for `.wall a[href=...]` and the word "Done", and measures where `.wall` is. It also reads and presses `.hero a.go`, and expects "Start: ", "Carry on: " or "Next: " before the title. And it turns `.hero .dial svg` with a finger, then checks that `.hero .status` is on the screen of a phone. Keep the classes, or change the tests with them. The status line has to stay right under the dial on a phone. `look.mjs` checks that every `a.window` is big enough to press.

## Part 5: the basics week

It comes before week 1, and uses no project. Seven lessons of about 20 minutes. "Where you've met it" uses apps everyone knows.

| Id | Title | The question | What it covers | The simulation |
|---|---|---|---|---|
| `request` | One request | What happens after you press Enter? | DNS, TLS, CDN, load balancer, server, database, and the time each takes | Follow one page load from far away. Move the content closer and see what's left |
| `stores` | Choosing storage | Where should this data live? | Tables, key-value, documents, files, search indexes | Sort six kinds of data into stores, run the reads, and see which are slow |
| `apis` | APIs | What do two programs promise each other? | Resources, status codes, pages of results, versions, changes that break old callers | Change an API while old phones still use it |
| `servers` | Servers without memory | What if the next request goes to another server? | Bigger or more machines, keeping sessions outside the server, deploying | Add servers, then turn one off with people signed in |
| `live` | Live updates | How does the page find out something changed? | Asking again, long polling, server-sent events, WebSockets | The same chat over each one, with a count of requests and delay |
| `access` | Sign-in and access | Who are you, and what may you do? | Sessions and tokens, checking access, secrets, encryption | Take away someone's access, and see how long an old token still works |
| `method` | Running the interview | What do you do with the first ten minutes? | The order: requirements, numbers, parts, one request, the hard part, what you gave up | Spend 40 minutes across the parts, and see what's left unsaid |

Splitting one app into many services goes in `servers`, as what comes after, with a link to `owners`.
`method` is last, because it uses the words from the other six. Its parts and minutes have to match `PHASES` and `CRITERIA` in `interview.js`.

**The code changes this needs:**

- `plan.js`: add `SD.basics = { title: "The basics", lessons: [...] }` beside `SD.weeks`. **Don't put it in `SD.weeks`.** `SD.schedule()` cuts the order into four groups of five, and the starting check moves lessons between them. Both would break.
- **Leave `SD.order()` and `SD.schedule()` alone too.** The schedule is cut from the order, so putting the basics in the order pushes the last seven lessons off the page. Add `SD.path = () => [...SD.basics.lessons, ...SD.order()]`, and use it in `SD.next`, `SD.weak` and the count in `home.js`. The cheat sheet reads `SD.weeks` directly, so add the basics there as well.
- **Who gets the basics first.** Someone new does, in their own order, whatever the starting check says. Someone who has begun or finished a lesson **from the four weeks** carries on where they were. Count only `SD.order()` for that, or finishing the first basics lesson sends them to week 1. The basics stay at the top of the path for everyone, with a button, "I know this already", that saves `basics: { skip: true }` and moves the next step to week 1. Don't use the second button on the home page for this. `also()` in `home.js` fills it with what's due, or the starting check.
- Add to `flows.mjs`: someone new gets `request`. After it they get `stores`. Someone with an old lesson done gets their next old lesson. "I know this already" gives week 1.
- `lesson.js`: a basics lesson has six steps: guess, try, why, recall, exercise, say. No code step and no 100 times step. The number of steps is `STEPS.length` in several places, so make it a list for each lesson: `const steps = stepsFor(lesson)`. Mark these lessons `basics: true`.
- `lesson.js`: "Week N" comes from `findIndex`, so a lesson outside the weeks would say "Week 0". Say "The basics".
- `interview.js`, near line 118, also goes through `SD.weeks`. The basics have no interview.
- `check.mjs`: for `basics: true`, allow 15 to 25 minutes, and don't ask for `code` or `load`.
- `try.mjs`: **do this before writing `request`**, because it crashes on a lesson with no `load`. The places: the load board and its dial in `drawing()` (lines 90 to 104), the code and load steps in `walk()` (212 to 226), and the count of eight steps (281). Until then, a pass from `app.mjs` says little about a basics lesson.
- `from` is required, and the page uses it. Set it to "A standard example." in the basics.
- `data/map.js`, lines 257 and 258, say that the course has no lesson on open connections or on searching text. Link them to `live` and `stores`, and add those ids to the list in `tools/map.mjs`.
- Words that stop being true: "The course then starts with your weakest areas" (`home.js`, and nearly the same in `check.js`), "A lesson takes about 40 minutes" (`home.js`), the description in `index.html`, and the lesson order in `CLAUDE.md` and `README.md`. Say "After the basics, the course starts with your weakest areas".
- `index.html`: a script line for each new file. `pack.mjs` copies all of `app/`, so it needs nothing.

Write `request` first, whole, and get it right. Then do the other six in parallel, with `request` as the example.
Read the sources and write `facts/basics.md` before the lessons.

## Part 6: design a known app

This is the "design something you've never built" half of the interviews, as practice without a clock.

| App | Lessons it uses |
|---|---|
| **Ticket booking** (first) | races, queues, limits |
| **Payments** (first) | idempotency, consistency, retries |
| **Ride hailing** (first) | sharding, live, estimates |
| File storage and sync | sync, stores, queues |
| Shared document editor | live, sync, consistency |
| Search autocomplete | caching, latency, ranking |
| Food delivery | failover, live, owners |
| Web crawler | queues, limits, sharding |

What's hard about each isn't written here, because finding it is the exercise.

**The steps for each:**

1. What must it do? Choose what matters from a list, and what to leave out.
2. How big is it? Two sums.
3. Draw it on the whiteboard, before seeing one.
4. Compare. A worked design next to theirs, with what it gives up. Claude says what theirs is missing. Without Claude, they check it against a list.
5. Follow one request through the design.
6. Turn it up to 100 times. What gives out first?
7. Say it: the whole design in two minutes.
8. Links to the lessons it uses, with their weak ones first.

**Building it:**

- Data in `app/designs/<id>.js`, as `SD.designs.<id>`. The page is `design-<id>`, in a new `app/js/design.js`.
- Step 1 needs one new control, a list where several choices are right. `SD.choice` takes one right answer, and `SD.selfcheck` always asks "Which of these did you say?".
- Give the two sums different ids, such as `tickets-1` and `tickets-2`, or they share one field.
- For the rest, use what's there: `SD.choice`, the `calc` exercise, `SD.whiteboard`, `SD.board`, `SD.plant`, `SD.sayIt`, `SD.selfcheck`.
- Save as `design-<id>`. Fields that hold one answer for each question have to be in `SIDE_BY_SIDE` in `store.js`, or two devices overwrite each other.
- Put it on the Interviews page, above the mock interviews. The menu is full at phone width. Add `design: "interviews"` to the list in `SD.show`, so the menu marks the right page.
- The worked designs would give the exercise away, so nobody should read them in chat first. They don't need encoding.
- Create `SD.designs` in `core.js` and in `load.mjs`, and check its links in `sources.mjs`.
- Add the pages to the list in `app.mjs`, add a journey to `flows.mjs`, and a `designs` check in the manner of `check.mjs`.

Finish ticket booking, whole, and show the learner before doing the next two. Do the last five only if they want them.

## Before you commit each part

```bash
node tools/app.mjs && node tools/flows.mjs && node tools/sources.mjs && node tools/map.mjs <folder>
```

And `node tools/try.mjs <lesson> --projects <folder>` for every lesson you changed. Look at the pictures the tools take. Then, for each part:

- Open a lesson with progress saved before the change, and see that every answer is still there. Do this with real saved shapes, such as the ones in `flows.mjs`.
- Update `LESSONS.md`, `README.md`, `CLAUDE.md` and `progress.md` if what they say is no longer true. The README has a picture and "20 lessons in four weeks", and `home.js` says "Four weeks, five lessons a week".
- Commit to `main` and push. This repository takes no pull requests.

## Before you put it up

1. `node tools/pack.mjs <empty folder>`, with `app/private/extra.js` in place.
2. Run `app.mjs --app <that folder>` on the packed copy.
3. Send it to the same artifact with `publish_files`, with `base_version` from `get_artifact`. New files (`icons.js`, `scenes/`, `designs/`) have to be in the list, because an update only changes the files you name.
4. Check with `read_declaration` that it still has `db`, `user`, `sample`, `dictation`, `tts` and `ui`. Without `db` the progress stops saving.
5. Look at it in the real viewer if you can.

It stays private. Don't put its link in this repository.

## Where to stop and ask

- After part 1: is this the style?
- After the first basics lesson: is this the right depth?
- After ticket booking: do they want the other apps?

Everything else, decide yourself and say what you chose.
