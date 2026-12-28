# System design: what is it?

An interactive course in system design. It uses real projects as the textbook, and it's built for one thing: explaining and defending design decisions in an interview.

![A simulation of a queue from one of the lessons](docs/simulation.png)

## Open it

Open `app/index.html` in a browser. There's nothing to install or build.

Your progress is saved in that browser. Published as a claude.ai artifact, the same page saves your progress to your account, and Claude marks your answers and plays the interviewer. Without Claude, you mark yourself against a model answer.

## What's in it

- **20 lessons in four weeks.** Each one starts with a guess. Then you break something in a simulation, find the idea in real code, and say what gives out at 100 times the traffic. It ends with recall questions, a small exercise and an interview question.
- **A starting check.** Eight questions, from basic to hard. The course then puts your weakest areas first.
- **Recall.** Old questions come back after 1, 3, 7, 16 and 35 days, and sooner if you miss one.
- **Four mock interviews.** 40 minutes each, with a clock, a whiteboard and an interviewer who pushes back. You get six scores and one thing to fix.
- **"Tell me about something you built."** The question nearly every interview asks, once for each project.
- **A map of the projects.** Which idea lives on which lines, how well it's done, and what's worth fixing.

| Week | Lessons |
|---|---|
| 1. Load | Latency, estimates, caching, queues, limits |
| 2. Failure | Idempotency, retries, timeouts, failover, alerts |
| 3. Data | Indexes, races, owning data, syncing, ranking |
| 4. Scale | Replication, sharding, consistency, consensus, load balancing |

## The projects

| Project | What it teaches |
|---|---|
| [mailroom](https://github.com/n8watkins/mailroom) | Rate limits, idempotency keys, queues, suppression lists, service bindings |
| [comms-hub](https://github.com/n8watkins/comms-hub) | Webhooks, failover, spending limits, degrading gracefully |
| [portfolio-rank](https://github.com/n8watkins/portfolio-rank) | Ranking, voting, abuse prevention, caching |
| [n8builds-admin](https://github.com/n8watkins/n8builds-admin) | Collecting from slow sources, timeouts, stale caches, one owner per database |
| [open-ping](https://github.com/n8watkins/open-ping) | Scheduled checks, alerting, false alarms |

What none of them do, such as replication and consensus, is taught with standard examples.
Every line reference is pinned to one commit of each project. Every product limit was checked against its documentation, and `facts/` says where and when.

## Where things are

- `app/`: the course. Plain HTML, CSS and JavaScript. One file for each lesson, in `app/lessons/`.
- `facts/`: the checked limits and claims, with a link and a quote for each.
- `tools/`: the tests, and [how to write a lesson](tools/LESSONS.md).
- [progress.md](progress.md): where the course is.
- [CLAUDE.md](CLAUDE.md): how Claude teaches it and changes it.

The starting check and two of the interviews are stored encoded, so reading the code doesn't spoil them.

## Test it

The tools need [Playwright](https://playwright.dev) and Chromium.

```bash
node tools/app.mjs
```

Every screen at four sizes, light and dark: errors, contrast, tap targets, headings and labels.

```bash
node tools/flows.mjs
```

The journeys a learner takes, with stand-ins for Claude and the database.

```bash
node tools/try.mjs queues --projects <folder with the project checkouts>
```

One lesson: its line references, its arithmetic, its diagrams, and its simulation played to the end.
