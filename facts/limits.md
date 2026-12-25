# Limits and standard ideas

Read from the pages themselves on 2026-12-24. Use only these for product limits. If a number isn't here, look it up and add it, or say it's an assumption.

## D1 — https://developers.cloudflare.com/d1/platform/limits/
- Max database size: 10 GB paid, 500 MB free. Per account: 1 TB paid, 5 GB free.
- Queries per Worker invocation: 10,000 by default on paid (configurable up to 10 million), 1,000 free. A db.batch() counts as one query.
- SQL statement up to 100 KB; up to 100 bound parameters a query; string, BLOB or row up to 2 MB; query up to 30 seconds.
- Up to six simultaneous connections per Worker invocation.
- "Each individual D1 database is inherently single-threaded, and processes queries one at a time." "If your average query takes 1 ms, you can run at most 1,000 queries per second." "If your average query takes 100 ms, you can run at most 10 queries per second."
- "A database that receives too many concurrent requests will first attempt to queue them. If the queue becomes full, the database will return an "overloaded" error."
- "Note that the 10 GB limit of a D1 database cannot be further increased." At the limit the error is "Exceeded maximum DB size.", with the advice "Delete data rows from the database, or shard your data into multiple databases." (…/d1/observability/debug-d1/, read 2026-12-25). The pages don't say whether reads and deletes still work then.
## D1 pricing — https://developers.cloudflare.com/d1/platform/pricing/
- Free: 5 million rows read and 100,000 rows written a day, 5 GB. Paid: first 25 billion rows read a month, then $0.001 per million; first 50 million rows written a month, then $1.00 per million; first 5 GB, then $0.75 per GB-month.
## D1 read replication — https://developers.cloudflare.com/d1/best-practices/read-replication/
- Exists; must be enabled per database. Sessions API gives "sequential consistency for all queries in a session". Without sessions "a read replica may be arbitrarily out of date". A bookmark carried into a session makes it "at least as up-to-date as the previous session that generated the given bookmark".
## D1's own history — https://developers.cloudflare.com/d1/reference/time-travel/ (read 2026-12-25)
- "You can restore a database to any minute within the last 7 days on the Workers Free plan or 30 days on the Workers Paid plan." It's always on and costs nothing extra. A restore "overwrites the database in place". The page doesn't say whether a deleted database can be brought back.
## Queues — https://developers.cloudflare.com/queues/platform/limits/
- Message up to 128 KB; up to 100 retries (default 3); consumer batch up to 100 messages, wait up to 60 s; 5,000 messages a second per queue; backlog 25 GB; retention up to 14 days on paid (24 hours free); 250 concurrent consumer invocations; consumer run up to 15 minutes; delay up to 24 hours.
- Pricing (…/queues/platform/pricing/): an operation is each 64 KB written, read or deleted, so a normal message is about 3. Free 10,000 a day; paid 1 million a month included, then $0.40 per million.
- Delivery (…/queues/reference/delivery-guarantees/): "at least once" by default; "in rare occasions, may be delivered more than once". No ordering claim.
- Dead letter queue (…/queues/configuration/dead-letter-queues/): "Without a DLQ configured, messages that reach the retry limit are deleted permanently." "Messages delivered to a DLQ without an active consumer will persist for four (4) days before being deleted from the queue."
- A message's `attempts` is "The number of times the consumer has attempted to process this message. Starts at 1." (…/queues/configuration/javascript-apis/, read 2026-12-25)
- More consumers (…/queues/configuration/consumer-concurrency/, read 2026-12-25): "After processing a batch of messages, Queues will check to see if the number of concurrent consumers should be adjusted." It "will not autoscale while a batch is being processed". `retry()` and `retryAll()` don't count as a failed run. An uncaught error does.
## Workers — https://developers.cloudflare.com/workers/platform/limits/
- 128 MB memory. Six connections at once waiting for response headers. Subrequests per invocation: 50 free, 10,000 paid. CPU per request: 10 ms free; 30 s default on paid, up to 5 min. Free plan 100,000 requests a day. Cron triggers per account: 5 free, 1,000 paid. Cron, queue consumer and Durable Object alarm wall time: 15 minutes.
- "Workers scale automatically across the Cloudflare global network. There is no general limit on requests per second." (read 2026-12-25)
- "there is no guarantee that any two user requests will be routed to the same or a different instance of your Worker"; one copy "may handle multiple requests including concurrent requests". https://developers.cloudflare.com/workers/reference/how-workers-works/ (read 2026-12-25)
- Price of the paid plan: at least $5 a month. "10 million included per month +$0.30 per additional million" requests, and "30 million CPU milliseconds included per month +$0.02 per additional million CPU milliseconds". "Requests to static assets are free and unlimited." https://developers.cloudflare.com/workers/platform/pricing/ (read 2026-12-25)
## Cron triggers — https://developers.cloudflare.com/workers/configuration/cron-triggers/
- UTC. "Scheduled invocations can be missed until propagation completes" after a change (up to 15 minutes). The page says nothing about late or duplicate runs.
## Email Service — https://developers.cloudflare.com/email-service/platform/limits/ and …/platform/pricing/
- Daily sending limit: NO NUMBER in the docs ("New accounts start with a conservative daily quota and scale up over time based on your sending behavior"). The 1,000 a day in mailroom's wrangler.jsonc is the owner's note about their own account.
- 3,000 emails a month included on Workers Paid, then $0.35 per 1,000. Up to 50 recipients an email; 25 MiB a message.
- Sends blocked by the suppression list "do not count toward the quota". Hard bounces do count. Sending events can go to a queue. The product is labelled Beta.
- Over the daily limit, "further sends to non-verified recipients are rejected until the limit allows more". A Worker gets the error E_DAILY_LIMIT_EXCEEDED. (read 2026-12-25)
- Mail to an account's own verified addresses is free of both limits: it does "not count toward the daily sending limit" and does "not count toward the included quota". (read 2026-12-25)
## Durable Objects — https://developers.cloudflare.com/durable-objects/platform/limits/
- "An individual Object has a soft limit of 1,000 requests per second." 10 GB per object (paid, SQLite). Single-threaded; storage "strongly consistent".
## R2 — https://developers.cloudflare.com/r2/platform/limits/ , …/r2/reference/consistency/ , …/r2/pricing/
- One write a second to the same key; faster gets HTTP 429. Strongly consistent: "readers will immediately see the latest object globally".
- Class A $4.50 per million, Class B $0.36 per million; no egress charge; free each month: 10 GB, 1 million Class A, 10 million Class B.
## Workflows — https://developers.cloudflare.com/workflows/reference/limits/
- Steps per workflow: 1,024 free, 10,000 default on paid. Concurrent instances per account: 100 free, 50,000 paid.
## Service bindings — https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/
- "zero overhead or added latency"; "Service bindings don't increase costs"; "A single request has a maximum of 32 Worker invocations"; calls happen "without going through a publicly-accessible URL".
## Cache API — https://developers.cloudflare.com/workers/runtime-apis/cache/
- "the contents of the cache do not replicate outside of the originating data center."
## KV — https://developers.cloudflare.com/kv/concepts/how-kv-works/
- Eventually consistent. "Changes may take up to 60 seconds or more to be visible in other global network locations".

# Standard ideas, with sources
- Retries multiply across layers: "three retries at each layer… the load on the database will increase 243x" (five layers). Retry at one point in the stack; choose a timeout from the latency metrics with an acceptable false-timeout rate such as 0.1%. https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- Retry budgets: "only allow 60 retries per minute in a process"; four layers making 3 retries each: "64 attempts (4^3) on the database"; "Always use randomized exponential backoff when scheduling retries." https://sre.google/sre-book/addressing-cascading-failures/
- Idempotency token: same token with different parameters → "we return a validation error indicating a parameter mismatch". https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/
- Stripe (v1): keys up to 255 characters, removed once at least 24 hours old; saves the status code and body of the first request, 500s included; compares parameters and errors if they differ. https://docs.stripe.com/api/idempotent_requests
- Raft: "a cluster of 5 servers can continue to operate even if 2 servers fail." Progress needs a majority. https://raft.github.io/
- Leases: the leader must heartbeat; use elapsed time, not a wall clock; a garbage-collection pause between checking the lock and doing the work can break it. https://builder.aws.com/content/3Ev0vH0hfkcUizISUWYTvHibtcp/leader-election-in-distributed-systems
- Fencing token: "simply a number that increases"; storage rejects a write with a lower token. https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
- DynamoDB: per partition 3,000 read units and 1,000 write units a second. https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
- Redis Cluster: 16,384 slots, slot = CRC16(key) mod 16384. https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/
- PostgreSQL: asynchronous: "some transactions that were committed may not have been replicated to the standby server, causing data loss"; synchronous: "each commit of a write transaction will wait until confirmation is received". https://www.postgresql.org/docs/current/warm-standby.html
- Four golden signals: latency, traffic, errors, saturation. "Every page should be actionable." https://sre.google/sre-book/monitoring-distributed-systems/
- OFFSET: "the database must still fetch these rows from the disk"; use a where clause for data not seen yet (keyset). https://use-the-index-luke.com/no-offset
- Ranking by votes: lower bound of the Wilson score interval, z = 1.96 for 95%. https://www.evanmiller.org/how-not-to-sort-by-average-rating.html
