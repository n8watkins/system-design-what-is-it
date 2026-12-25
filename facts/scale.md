# Scale

Read from the pages themselves on 2026-12-24. Link only to these pages, and claim no more than the statement says.

## https://www.postgresql.org/docs/current/warm-standby.html
- **Replication: async log shipping data loss (Postgres 19 docs).** PostgreSQL's log shipping is asynchronous, so transactions not yet shipped are lost if the primary fails catastrophically.  
  "transactions not yet shipped will be lost"
- **Replication: streaming default and lag.** Streaming replication is asynchronous by default, and the delay is typically under one second if the standby keeps up.  
  "Streaming replication is asynchronous by default; typically under one second assuming the standby is powerful enough to keep up with the load"
- **Replication: failover loss in async mode.** If the primary crashes, committed transactions may not have reached the standby, and the amount of loss is proportional to replication delay at failover.  
  "some transactions that were committed may not have been replicated to the standby server, causing data loss"
- **Replication: synchronous replication guarantee.** With synchronous replication, data can be lost only if the primary and the standby both crash at the same time.  
  "The only possibility that data can be lost is if both the primary and the standby suffer crashes at the same time"
- **Replication: synchronous configuration and latency cost.** Synchronous replication requires synchronous_standby_names to be set to a non-empty value, and each commit waits at least one primary-to-standby round trip.  
  "synchronous_standby_names must be set to a non-empty value. ... The minimum wait time is the round-trip time between primary and standby."
- **Replication: read-your-writes on a standby.** Asynchronous replication leaves a short window where primary changes are not yet visible on the standby, and the documented fix is to wait on the standby for a primary LSN with WAIT FOR LSN.  
  "there is always a short window where changes on the primary may not yet be visible on the standby; the application issues the WAIT command to block further processing"

## https://www.postgresql.org/docs/current/runtime-config-replication.html
Read on 2026-12-25.
- **Replication settings: waiting for any one copy.** `synchronous_standby_names` can be `ANY 1 (a, b)`, and then a commit waits until at least that many of the named copies have answered. When it's empty, commits don't wait for any copy.  
  "The keyword `ANY`, coupled with num_sync, specifies a quorum-based synchronous replication"
- **Replication settings: the defaults.** `max_wal_senders` is 10, `wal_sender_timeout` is 60 seconds, and `wal_keep_size` is 0, which keeps no extra log for a copy that's behind.  
  "If `wal_keep_size` is zero (the default), the system doesn't keep any extra segments for standby purposes"

## https://www.postgresql.org/docs/current/runtime-config-wal.html
Read on 2026-12-25.
- **Replication settings: synchronous_commit.** It's `on` by default. With named copies, a commit then waits until they have the record on their own disk.  
  "Valid values are `remote_apply`, `on` (the default), `remote_write`, `local`, and `off`."
- **Replication settings: wal_level.** The default is `replica`, which is enough for a copy that also answers reads.  
  "The default value is `replica`, which writes enough data to support WAL archiving and replication"

## https://docs.datastax.com/en/developer/nodejs-driver/4.8/api/module.types/
Read on 2026-12-25.
- **Cassandra from Node.js.** The driver's `types.consistencies` has a value for each level, `one` and `quorum` among them.  
  "Returns the record with the most recent timestamp after a quorum of replicas has responded regardless of data center."

## https://www.postgresql.org/docs/current/hot-standby.html
- **Hot standby: reads can be behind.** Data on a hot standby is eventually consistent with the primary, so the same query run on both may return different results.  
  "We say that data on the standby is eventually consistent with the primary. ... Running the same query nearly simultaneously on both primary and standby might therefore return differing results."
- **Hot standby: when a change becomes visible.** A committed transaction becomes visible to new snapshots on the standby only once its commit record is replayed there.  
  "Once the commit record for a transaction is replayed on the standby, the changes made by that transaction will be visible to any new snapshots taken on the standby"
- **Hot standby: read-only.** Hot standby connections are strictly read-only.  
  "All such connections are strictly read-only; not even temporary tables may be written."

## https://www.allthingsdistributed.com/2008/12/eventually_consistent.html
- **Quorum definitions (Vogels, Eventually Consistent).** Vogels defines N as the number of nodes storing replicas, W as replicas that must acknowledge a write, and R as replicas contacted on a read. The page is titled 'Eventually Consistent - Revisited' and dated December 23, 2008.  
  "W = the number of replicas that need to acknowledge the receipt of the update before the update completes; R = the number of replicas that are contacted when a data object is accessed through a read operation"
- **Quorum overlap R+W>N.** If W+R > N, the write set and read set always overlap, so strong consistency can be guaranteed.  
  "If W+R > N, then the write set and the read set always overlap and one can guarantee strong consistency."
- **Quorum weak case R+W<=N.** Eventual consistency arises when W+R <= N, and in an asynchronous N=2, W=1, R=1 example, consistency cannot be guaranteed.  
  "In this case R+W=N, and consistency cannot be guaranteed."
- **Quorum typical configurations and availability.** Vogels says systems focused on fault tolerance often use N=3 with W=2 and R=2, and with N=3, W=3 and only two nodes up, the write must fail.  
  "Systems that focus solely on fault tolerance often use N=3 (with W=2 and R=2 configurations)"
- **Read-your-writes and stickiness.** Read-your-writes, session and monotonic consistency depend in general on client stickiness to the server running the protocol for them.  
  "Whether or not read-your-writes, session, and monotonic consistency can be achieved depends in general on the "stickiness" of clients to the server"
- **Read-your-writes definition.** Read-your-writes means a process that updated an item always reads the updated value and never an older one.  
  "process A, after it has updated a data item, always accesses the updated value and will never see an older value"

## https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
- **CAP statement (Brewer, InfoQ 2012).** Brewer states CAP as: any networked shared-data system can have at most two of three properties, and then says this formulation oversimplifies the tradeoffs.  
  "The CAP theorem states that any networked shared-data system can have at most two of three desirable properties"
- **CAP: what must give up and when.** Brewer says CAP prohibits only perfect availability and consistency during partitions, which are rare, so C and A should be allowed most of the time.  
  "perfect availability and consistency in the presence of partitions, which are rare. Because partitions are rare, CAP should allow perfect C and A most of the time"
- **CAP: the decision happens at a timeout.** Brewer says the CAP choice happens during a timeout, when a partition is effectively a time bound on communication, and retrying indefinitely is in essence choosing C over A.  
  "Operationally, the essence of CAP takes place during a timeout; a partition is a time bound on communication; retrying communication indefinitely is in essence choosing C over A"
- **CAP: partition handling steps.** Brewer recommends detecting a partition, entering an explicit partition mode that may limit some operations, and initiating recovery when communication is restored.  
  "detect the start of a partition, enter an explicit partition mode that may limit some operations, and initiate partition recovery when communication is restored"

## https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/
- **MongoDB shard key cardinality.** Cardinality caps the number of chunks, and a low-cardinality key limits horizontal scaling.  
  "The cardinality of a shard key determines the maximum number of chunks the balancer can create. A shard key with low cardinality reduces the effectiveness of horizontal scaling"
- **MongoDB shard key high cardinality caveat.** High cardinality alone does not guarantee even distribution; frequency and monotonic change also matter.  
  "A shard key with high cardinality does not, on its own, guarantee even distribution of data across the sharded cluster"
- **MongoDB shard key frequency hot spots.** If a subset of shard key values is very frequent, the chunks holding them can become a bottleneck.  
  "the chunks storing the documents with those values can become a bottleneck within the cluster"
- **MongoDB monotonic shard keys hot spots.** A monotonically increasing or decreasing shard key sends inserts to one chunk, so that shard becomes a write bottleneck; MongoDB suggests hashed sharding for such keys.  
  "is more likely to distribute inserts to a single chunk within the cluster. ... If your data model requires sharding on a key that changes monotonically, consider using Hashed Sharding"
- **MongoDB scatter-gather queries.** Queries without the shard key are broadcast to all shards and scale poorly as shards are added.  
  "Queries that involve multiple shards for each request are less efficient and do not scale linearly when more shards are added to the cluster"

## https://nginx.org/en/docs/http/ngx_http_upstream_module.html
- **NGINX default balancing.** By default, NGINX distributes requests with a weighted round-robin method.  
  "By default, requests are distributed between the servers using a weighted round-robin balancing method"
- **NGINX least_conn.** least_conn passes a request to the server with the fewest active connections, taking weights into account.  
  "a request is passed to the server with the least number of active connections"
- **NGINX random two.** random two selects two servers at random and then picks one by the given method, and the default method is least_conn.  
  "instructs nginx to randomly select two servers and then choose a server using the specified method. The default method is least_conn which passes a request to a server with the least number of active connections"
- **NGINX ip_hash.** ip_hash keeps a client on the same server except when that server is unavailable.  
  "requests from the same client will always be passed to the same server except when this server is unavailable"
- **NGINX max_fails and fail_timeout defaults.** By default max_fails is 1 and fail_timeout is 10 seconds; max_fails of zero disables counting attempts.  
  "By default, the number of unsuccessful attempts is set to 1. ... By default, the parameter is set to 10 seconds. ... The zero value disables the accounting of attempts"
- **NGINX slow_start and commercial tier.** slow_start defaults to disabled (zero), and in the open documentation slow_start is listed among parameters that come with the commercial subscription.  
  "Default value is zero, i.e. slow start is disabled. ... the following parameters are available as part of our commercial subscription"
- **NGINX consistent hashing.** With the hash directive's consistent option, only a few keys are remapped when a server is added or removed, while plain hashing may remap most keys.  
  "only a few keys will be remapped to different servers when a server is added to or removed from the group; may result in remapping most of the keys to different servers"

## https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html
- **ALB routing algorithms.** ALB target groups support round_robin, least_outstanding_requests and weighted_random, with round_robin as the default.  
  "The value is round_robin, least_outstanding_requests, or weighted_random. The default is round_robin."
- **ALB deregistration delay.** Deregistration delay ranges from 0 to 3600 seconds and defaults to 300 seconds.  
  "The range is 0–3600 seconds. The default value is 300 seconds."
- **ALB slow start.** Slow start ranges from 30 to 900 seconds and is disabled by default at 0 seconds.  
  "The range is 30–900 seconds (15 minutes). The default is 0 seconds (disabled)."
- **ALB stickiness default.** Stickiness is off by default, and the duration cookie defaults to 1 day (86400 seconds) with a 7-day maximum.  
  "The default value is 1 day (86400 seconds)."

## https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
- **ALB fail-open routing.** If all targets in a group are unhealthy, the load balancer routes to all of them regardless of health.  
  "the load balancer routes requests to all those targets, regardless of their health status"
- **ALB health check interval and timeout.** Health check interval ranges 5 to 300 seconds with default 30 seconds for instance/ip targets; timeout ranges 2 to 120 seconds with default 5 seconds.  
  "The range is 5–300 seconds. ... The range is 2–120 seconds. The default is 5 seconds if the target type is instance or ip"
- **ALB health check thresholds.** Healthy threshold ranges 2 to 10 with default 5; unhealthy threshold ranges 2 to 10 with default 2.  
  "The range is 2–10. The default is 5. ... The range is 2–10. The default is 2."
- **ALB threshold semantics.** A target is taken out of service after UnhealthyThresholdCount consecutive failures and returned after HealthyThresholdCount consecutive successes; each health check is independent.  
  "If the health checks exceed UnhealthyThresholdCount consecutive failures, the load balancer takes the target out of service"

## https://raft.github.io/
- **Raft majority availability.** Raft and similar algorithms make progress while a majority of servers is available; a 5-server cluster survives 2 failures.  
  "Typical consensus algorithms make progress when any majority of their servers is available; for example, a cluster of 5 servers can continue to operate even if 2 servers fail"
- **Raft equivalence to Paxos.** The Raft site says Raft is equivalent to Paxos in fault tolerance and performance, and is easier to understand.  
  "It's equivalent to Paxos in fault-tolerance and performance."

## https://etcd.io/docs/v3.5/faq/
- **etcd odd-sized clusters (from model summary, not verbatim).** The etcd v3.5 FAQ recommends an odd number of members; an even-sized cluster adds no fault tolerance over the odd size just below it. This came from a model-extracted summary of the page, not verbatim text.  
  "It is recommended to have an odd number of members in a cluster.; Adding a member to bring the size of cluster up to an even number doesn't buy additional fault tolerance."
- **etcd quorum table (from model summary, not verbatim).** The etcd v3.5 FAQ table lists cluster size 3 with majority 2 and failure tolerance 1; size 5 with majority 3 and tolerance 2; size 7 with majority 4 and tolerance 3. Source is a model-extracted summary, not verbatim.  
  "| Cluster Size | Majority | Failure Tolerance | (rows 3|2|1, 5|3|2, 7|4|3)"

## Could NOT be confirmed: don't state these as fact
- Item 2 Dynamo paper (https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf): fetched; the content was compressed PDF bytes and the model summary said no readable text was found. Consistent hashing, virtual nodes and the (3,2,2) quorum wording are NOT confirmed from this paper. The PDF was saved to a local file by the harness.
- Item 3 Gilbert and Lynch paper: not opened. The Vogels page links to it, but I did not fetch it.
- Item 3 'most of the time' wording and the 2:2 / latency discussion: 'most of the time' is confirmed (see facts); a verbatim 2:2 passage was not found in the read text.
- Item 4 DynamoDB partition key design: no URL was given in the task and none was fetched. Not confirmed.
- Item 4 Karger consistent hashing paper: no URL was given and none was fetched. Not confirmed; only the NGINX ketama-style consistent hashing statement was read.
- Item 5 Mitzenmacher 'power of two choices' paper and the NGINX blog post on it: not fetched (no URL in the task). The NGINX upstream docs link to a PDF (homes.cs.washington.edu/~karlin/papers/balls.pdf), which I did not follow.
- Item 5 ALB 'power of two random choices' is not part of ALB docs; ALB's algorithms are round_robin, least_outstanding_requests and weighted_random as read.
- Item 6 Raft paper (https://raft.github.io/raft.pdf): fetched but the content was compressed PDF bytes; election timeout range, broadcastTime and the majority-vote wording in the paper are NOT confirmed. The PDF was saved to a local file by the harness.
- Item 6 etcd FAQ: only the model-extracted summary of the page was returned past its first ~40k characters, so the odd-member and table statements are not verbatim-confirmed.
- Item 7 data-centre round-trip latency between continents: no URL was given and no cloud latency page or latency-numbers list was fetched. Not confirmed.

## https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
- **Consistent hashing: naive modulo hashing vs consistent hashing (Cassandra docs).** The Cassandra Dynamo docs say naive modulo hashing can move almost all keys when a node is added, while consistent hashing moves only a small fraction.  
  "In this naive scheme, however, adding a single node might invalidate almost all of the mappings. ... consistent hashing only has to move a small fraction of the keys."
- **Virtual nodes (Cassandra docs).** Cassandra's docs say virtual nodes let one physical node own multiple tokens on the ring, and a new node then accepts roughly equal amounts of data from the others.  
  "Virtual nodes solve the problem by assigning multiple tokens in the token ring to each physical node. ... When a new node is added it accepts approximately equal amounts of data from other nodes in the ring"
- **Virtual nodes: downside (Cassandra docs).** The Cassandra docs list a cost of vnodes: each token adds up to 2*(RF-1) neighbors, so more tokens raise the probability of an outage.  
  "Every token introduces up to `2 * (RF - 1)` additional neighbors on the token ring ... The more tokens you have, the higher the probability of an outage."
- **Cassandra consistency levels and quorum.** The Cassandra docs define QUORUM as a majority (n/2 + 1) of replicas and LOCAL_QUORUM as a majority in the coordinator's local datacenter.  
  "A majority (n/2 + 1) of the replicas must respond. ... A majority of the replicas in the local datacenter (whichever datacenter the coordinator is in) must respond."
- **Cassandra W+R>RF overlap rule.** The Cassandra docs say read and write levels are usually picked so that W + R > RF, and that with QUORUM reads and writes at least one replica is in both.  
  "This is typically expressed in the same terms Dynamo does, in that `W + R > RF` ... If `QUORUM` is used for both writes and reads, at least one of the replicas is guaranteed to participate in both"
- **Cassandra writes always go to all replicas.** The Cassandra docs say writes are always sent to all replicas, and the consistency level only sets how many responses the coordinator waits for.  
  "Write operations are always sent to all replicas, regardless of consistency level. The consistency level simply controls how many responses the coordinator waits for"
- **Cassandra LOCAL_QUORUM in multi-datacenter.** The Cassandra docs say LOCAL_QUORUM gives a weaker guarantee: reads in the same datacenter see the latest write from that datacenter.  
  "reads are guaranteed to see the latest write from within the same datacenter."

## https://en.wikipedia.org/wiki/Consistent_hashing
- **Consistent hashing: keys moved on resize (Wikipedia).** Wikipedia says consistent hashing needs only n/m keys remapped on average (n keys, m slots), while in most hash tables nearly all keys are remapped because of the modular operation.  
  "only n/m keys need to be remapped on average where n is the number of keys and m is the number of slots."
- **Consistent hashing: adding one server.** Wikipedia says adding the nth server causes only a 1/n fraction of the items to relocate.  
  "the addition of nth server only causes 1/n fraction of the BLOBs to relocate."
- **Virtual nodes: Wikipedia.** Wikipedia describes virtual nodes as multiple labels pointing to one real server, with the number of labels being that server's weight.  
  "Those duplicate labels are called "virtual nodes" i.e. multiple labels which point to a single "real" label or server within the cluster."

## https://en.wikipedia.org/wiki/Quorum_(distributed_computing)
- **Quorum rules (Wikipedia).** Wikipedia's quorum article gives Gifford's replica-control rules: Vr + Vw > V, and Vw > V/2.  
  "Vr + Vw > V ... Vw > V/2"
- **Quorum read freshness (Wikipedia).** Wikipedia says the read-quorum rule ensures a read quorum contains at least one site with the newest version of the data item.  
  "Additionally, it ensures that a read quorum contains at least one site with the newest version of the data item."

## https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
- **DynamoDB per-partition limits.** The DynamoDB design-partition-key page says each partition is designed for up to 3,000 read units and 1,000 write units per second.  
  "a maximum capacity of 3,000 read units per second and 1,000 write units per second."
- **DynamoDB item sizes for units.** The DynamoDB page defines a read unit as covering items up to 4 KB and a write unit as covering items up to 1 KB, and notes item size changes the count.  
  "One write unit represents one write operation per second for an item up to 1 KB in size. ... if the table has an item size of 20 KB, a single consistent read operation will consume 5 read units."

## https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-uniform-load.html
- **DynamoDB hot partitions from key choice.** The DynamoDB uniform-load page says a poor partition key design creates hot partitions that throttle, and gives a bad example of a date-based key.  
  "can create "hot" partitions that result in throttling. ... on a given day, all of the new items are written to that single partition key value"
- **DynamoDB key cardinality advice.** The DynamoDB uniform-load page advises spreading writes across more distinct partition key values when a table has few key values.  
  "consider distributing your write operations across more distinct partition key values."

## https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html
- **DynamoDB random write sharding.** The DynamoDB sharding page says adding a random suffix to the partition key spreads writes across partitions, with the example suffix range 1 to 200.  
  "add a random number to the end of the partition key values. Then you randomize the writes across the larger space."
- **DynamoDB sharding read cost.** The DynamoDB sharding page says reading a whole day's items after random suffixes requires querying every suffix and merging results.  
  "you would have to query the items for all the suffixes and then merge the results."
- **DynamoDB calculated suffix.** The DynamoDB sharding page says a calculated suffix (for example from the order ID) keeps individual items readable with GetItem, while a random suffix does not.  
  "it's difficult to read a specific item because you don't know which suffix value was used when writing the item."

## https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
- **Lease expiry during pause (Kleppmann).** Kleppmann describes a client that is paused, for example by GC, past its lease expiry and then makes an unsafe write.  
  "the client that acquired the lock is paused for an extended period of time while holding the lock ... it may go ahead and make some unsafe change."
- **Fencing tokens (Kleppmann).** Kleppmann says a fencing token is a number that increases each time a lock is acquired, and the storage server rejects writes carrying a lower token.  
  "a fencing token is simply a number that increases (e.g. incremented by the lock service) every time a client acquires the lock."
- **Fencing tokens example (Kleppmann).** In Kleppmann's example, the storage server has already seen token 34 and so rejects a later write with token 33.  
  "the storage server remembers that it has already processed a write with a higher token number (34), and so it rejects the request with token 33."
- **Redlock lacks fencing tokens (Kleppmann).** Kleppmann argues Redlock cannot generate fencing tokens, which is a first big problem with it.  
  "it does not have any facility for generating fencing tokens."

## https://en.wikipedia.org/wiki/Raft_(algorithm)
- **Raft election timeout and terms.** The Raft Wikipedia article says a follower's election timeout is typically 150 to 300 ms and that a new term starts with each election.  
  "Each follower has a timeout (typically between 150 and 300 ms) in which it expects the heartbeat from the leader."
- **Raft majority vote and term.** The Raft Wikipedia article says a candidate becomes leader on a majority of votes, and a new term starts if an election fails.  
  "If a candidate receives a majority of votes, then it becomes the new leader. If neither happens, e.g., because of a split vote, then a new term starts"
- **Raft log commit by majority.** The Raft Wikipedia article says an entry is committed once half or more of the followers confirm it has been replicated.  
  "Once the leader receives confirmation from half or more of its followers that the entry has been replicated"
- **Raft log replication retries.** The Raft Wikipedia article says the leader retries AppendEntries indefinitely to unavailable followers until they store the entry.  
  "the leader retries AppendEntries messages indefinitely, until the log entry is eventually stored by all of the followers."

## https://etcd.io/docs/v3.5/faq/
- **etcd odd cluster sizes (summary only).** The etcd v3.5 FAQ table, read only through a model-extracted summary (not verbatim), lists cluster size 5 with majority 3 and failure tolerance 2, and size 3 with majority 2 and tolerance 1.  
  "| 5 | 3 | 2 | and | 3 | 2 | 1 | (table rows from model-extracted summary, not verbatim page text)"
- **etcd odd number recommendation (summary only).** The etcd FAQ summary says an odd-size cluster tolerates the same failures as an even-size one with fewer nodes; this is from the summary, not verbatim text.  
  "An odd-size cluster tolerates the same number of failures as an even-size cluster but with fewer nodes."

## https://builder.aws.com/content/3Ev0vH0hfkcUizISUWYTvHibtcp/leader-election-in-distributed-systems
- **Leases and leader election at Amazon (AWS Builders Library).** The AWS Builders Library article says leases are the most widely used leader election mechanism at Amazon, with the leader heartbeating to show it is still leader.  
  "Leases are the most widely used leader election mechanism at Amazon. ... the lease requires that the leader heartbeat periodically to show that it’s still the leader."
- **Leader count during failures (AWS Builders Library).** The AWS article says a distributed system cannot guarantee exactly one leader, so during failures there can be zero or two leaders.  
  "it’s not possible to guarantee that there is exactly one leader in the system. ... there can be either zero leaders or two leaders during failures."
- **Leases and GC pauses (AWS Builders Library).** The AWS article says GC pauses between a lock check and the work can cause incorrect behavior, and that leaders must check remaining lease time before side effects.  
  "garbage collection pauses between a lock being checked and work being done can lead to incorrect behavior."

## https://blog.nginx.org/blog/nginx-power-of-two-choices-load-balancing-algorithm
- **Power of two choices (nginx).** Not confirmed: the nginx power-of-two-choices article could not be opened (404 on blog.nginx.org; www.nginx.com redirected to an F5 product page, not followed).  
  ""

## https://sre.google/sre-book/load-balancing-datacenter/
- **Sinkhole effect of least-loaded routing (Google SRE).** Google's SRE book says that with least-loaded round robin, an unhealthy task serving errors fast can sinkhole traffic, and counting recent errors as active requests fixes it.  
  "We say that the unhealthy task is now sinkholing traffic. ... counting recent errors as if they were active requests."
- **Least-loaded imbalance (Google SRE).** Google's SRE book says large services using least-loaded round robin can see the most loaded backend using twice the CPU of the least loaded.  
  "will see their most loaded backend task using twice as much CPU as the least loaded"
- **Weighted round robin and subsetting (Google SRE).** Google's SRE book says weighted round robin significantly reduced the spread between most and least utilized tasks, and gives a typical subset size of 20 to 100 backends.  
  "Requests are distributed in Round-Robin fashion, but clients weigh the distributions of requests to backends proportionally. ... We typically use a subset size of 20 to 100 backend tasks"
- **Random subsetting imbalance (Google SRE).** Google's SRE book says random subsetting only spreads load evenly at subset sizes as large as 75%.  
  "we would need subset sizes as large as 75%."

## https://dev.mysql.com/doc/refman/8.4/en/replication-semisync.html
- **Asynchronous replication loss (MySQL 8.4).** The MySQL 8.4 manual says with asynchronous replication, committed transactions might not reach any replica if the source crashes.  
  "transactions that it has committed might not have been transmitted to any replica."
- **Semisynchronous replication wait (MySQL 8.4).** The MySQL 8.4 manual says a semisync source waits until at least one replica has received and logged the events before committing.  
  "The source waits until at least one replica has received and logged the events (the required number of replicas is configurable), and then commits the transaction."
- **Semisync timeout fallback (MySQL 8.4).** The MySQL 8.4 manual says that if a timeout occurs with no replica acknowledgment, the source reverts to asynchronous replication.  
  "If a timeout occurs without any replica having acknowledged the transaction, the source reverts to asynchronous replication."
- **Semisync failover caveat (MySQL 8.4).** The MySQL 8.4 manual says the failed source should not be reused after a semisync failover, because it may hold unacknowledged transactions.  
  "the failed source should not be reused as the replication source, and should be discarded."

## https://blog.github.com/news-insights/company-news/oct21-post-incident-analysis/
- **GitHub 2018 incident: network loss and degradation duration.** GitHub's October 21 post-incident analysis says connectivity was restored after 43 seconds, but the outage led to 24 hours and 11 minutes of service degradation. The page is dated October 30, 2018 (updated December 19, 2021), so these numbers are from that 2018 incident.  
  "Connectivity between these locations was restored in 43 seconds, but this brief outage triggered a chain of events that led to 24 hours and 11 minutes of service degradation."
- **GitHub 2018 incident: lost writes at failover.** GitHub's analysis says a brief period of writes in the East Coast data center had not been replicated to the West Coast, and that no user data was lost, though some writes needed manual reconciliation.  
  "contained a brief period of writes that had not been replicated to the US West Coast facility. ... Ultimately, no user data was lost; however manual reconciliation for a few seconds of database writes is still in progress."
- **GitHub 2018 incident: stale replicas.** GitHub's analysis says dozens of read replicas were hours behind the primary, so users saw inconsistent data.  
  "there were still dozens of database read replicas that were multiple hours delayed behind the primary. These delayed replicas resulted in users seeing inconsistent data"

## https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-read-replicas
- **Azure read replicas are asynchronous.** Microsoft's Azure PostgreSQL flexible server docs say read replicas are updated asynchronously and that you can replicate to up to five replicas.  
  "Replicas are updated **asynchronously** by using the PostgreSQL engine's native physical replication technology. ... You can replicate from the primary server to up to five replicas."
- **Azure replica lag magnitude.** Microsoft's Azure docs say replica delay typically ranges from a few seconds to minutes and can extend to hours under heavy workload or high latency, and that replicas are not for synchronous, up-to-the-minute accuracy.  
  "which typically ranges from a few seconds to minutes, and in some heavy workload or high-latency scenarios, this delay could extend to hours."
- **Azure replicas not for heavy writes.** Microsoft's Azure docs say asynchronous read replicas are not suitable for persistent heavy write workloads, because lag can keep growing.  
  "Asynchronous read replicas aren't suitable for such heavy write workloads."

## https://en.wikipedia.org/wiki/PACELC_design_principle
- **PACELC statement (Wikipedia).** Wikipedia's PACELC article says that without a partition you still choose between latency and consistency.  
  "one has to choose between latency (L) and loss of consistency (C)."
- **PACELC four configurations (Wikipedia).** Wikipedia lists four PACELC configurations, including PA/EL (prioritize availability and low latency over consistency) and PC/EC (choose consistency at all times).  
  "PA/EL - prioritize availability and low latency over consistency ... PC/EC - choose consistency at all times"
- **PACELC ratings for Cassandra and Dynamo (Wikipedia).** Wikipedia classifies the default versions of early Dynamo, Cassandra, Riak, and Cosmos DB as PA/EL systems.  
  "are PA/EL systems: if a partition occurs, they give up consistency for availability, and under normal operation they give up consistency for lower latency."
- **PACELC ratings for ACID systems (Wikipedia).** Wikipedia classifies fully ACID systems such as PostgreSQL and MySQL Cluster as PC/EC.  
  "they refuse to give up consistency, and will pay the availability and latency costs to achieve it."

## Could NOT be confirmed: don't state these as fact
- Item 5, Raft: the claim that five nodes survive two failures is not on https://en.wikipedia.org/wiki/Raft_(algorithm). The only support is the etcd FAQ table, which was summary-only.
- Item 5, etcd FAQ https://etcd.io/docs/v3.5/faq/: the page was truncated at 39,961 of 82,599 characters and the odd-number table and quote came from a model-extracted summary of the rest, not verbatim text. A re-fetch returns the same split, so the table and quote are not verbatim-confirmed.
- Item 5, AWS: https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/ 301-redirected to https://builder.aws.com/content/3Ev0vH0hfkcUizISUWYTvHibtcp/leader-election-in-distributed-systems, which I read. The docs.aws.amazon.com/builders-library variant was not tried.
- Item 6, power of two choices: https://blog.nginx.org/blog/nginx-power-of-two-choices-load-balancing-algorithm returned 404. https://www.nginx.com/blog/nginx-power-of-two-choices-load-balancing-algorithm/ returned 301 to https://www.f5.com/products/nginx, which is not the article, so I did not follow it. https://en.wikipedia.org/wiki/Power_of_two_choices returned 404. Nothing on the power-of-two-choices algorithm was confirmed.
- Item 8, MySQL: the default value of rpl_semi_sync_source_timeout was not in the text I read, so no default timeout number is reported. The manual text I read says only that a timeout reverts to asynchronous replication.
- Item 8, Azure: the page does not explicitly say that writes are lost on a failover or promotion. It says asynchronous replicas can lag and that the replica is not for synchronous, up-to-the-minute data. No lost-writes statement was confirmed.
- Item 8, GitHub: the page says connectivity loss was 43 seconds and the degradation was 24 hours and 11 minutes. The page is from 2018 and was not checked for a newer version. Its URL redirected from github.blog to blog.github.com (same slug), which I followed.
