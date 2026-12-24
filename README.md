# System design: what is it?

A four-week course in system design that uses real projects as the textbook.
The goal is to explain and defend design decisions in an interview, and to make better ones at work.

## The projects

| Project | What it teaches |
|---|---|
| [mailroom](https://github.com/n8watkins/mailroom) | Rate limits, idempotency keys, queues, suppression lists, service bindings |
| [comms-hub](https://github.com/n8watkins/comms-hub) | Webhooks, failover, spending limits, degrading gracefully |
| [portfolio-rank](https://github.com/n8watkins/portfolio-rank) | Ranking, voting, abuse prevention, caching |
| [n8builds-admin](https://github.com/n8watkins/n8builds-admin) | Collecting from slow sources, timeouts, stale caches, one owner per database |
| [open-ping](https://github.com/n8watkins/open-ping) | Scheduled checks, alerting, false alarms |
| A private project | Syncing, conflict handling, a ledger of what was done |

Concepts that none of them cover, such as sharding, replication and consensus, are taught with standard examples.

## The steps

1. **Find the starting point.** Eight questions, from basic to hard. *In progress.*
2. **Map the projects to concepts.** Each concept is tied to the exact file and line that shows it, including where the code does it badly.
3. **Plan four weeks.** Five sessions a week, weakest areas first, with a mock interview at the end of each week.

## Where things are

- [progress.md](progress.md): where the course is, the weak spots and what comes next.
- [CLAUDE.md](CLAUDE.md): how the lessons are taught.

To carry on, open a Claude session on this repository and say "continue".
