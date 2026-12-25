# Data

Read from the pages themselves on 2026-12-24. Link only to these pages, and claim no more than the statement says.

## https://www.sqlite.org/queryplanner.html
- **SQLite: full table scan.** Without a usable index, SQLite reads every row of the table to answer a lookup; the page calls this a full table scan.  
  "This algorithm is called a full table scan since the entire content of the table must be read and examined"
- **SQLite: index lookup.** An index on the searched column lets SQLite binary-search the index, which the page says it cannot do on the unindexed table.  
  "SQLite can do this binary search on the Idx1 index but not on the original FruitsForSale table"
- **SQLite: multi-column index order.** In a multi-column index the left-most column is the primary ordering key, with later columns breaking ties.  
  "The left-most column is the primary key used for ordering the rows in the index."
- **SQLite: index prefix rule.** The page gives a rule of thumb that a schema should not hold two indexes where one is a prefix of the other.  
  "your database schema should never contain two indices where one index is a prefix of the other"
- **SQLite: covering index.** A covering index contains every column the query needs, so SQLite never has to consult the original table.  
  "Because all of the information needed is in the covering index, SQLite never needs to consult the original table"
- **SQLite: covering index gain.** The page calls the covering index gain a constant-factor improvement, roughly a doubling of speed.  
  "This is a constant-factor improvement in performance (roughly a doubling of the speed)."
- **SQLite: OR terms and multi-column indexes.** Multi-column indexes only help when the WHERE terms are connected by AND.  
  "Multi-column indices only work if the constraint terms in the WHERE clause of the query are connected by AND."

## https://www.sqlite.org/optoverview.html
- **SQLite: skip-scan.** With an index on two columns and a question about the second one only, SQLite can try each value of the first in turn. It only does so after ANALYZE has run, and when there are many rows for each value (about 18 or more). Read on 2026-12-25.  
  "a skip-scan is never used on a database that has not been analyzed"
- **PostgreSQL 18: skip scan.** It does the same, and only with few values in the first column. https://www.postgresql.org/docs/18/indexes-multicolumn.html  
  "generally only taken when there are so few distinct `x` values that the planner expects the scan to skip over most of the index"

## https://use-the-index-luke.com/sql/dml/insert
- **Index write cost.** The number of indexes on a table is the most dominant factor for insert performance, and each index must be updated on insert.  
  "The number of indexes on a table is the most dominant factor for insert performance."
- **Index write cost magnitude.** The page says adding a single index can make inserts about a hundred times slower in its own benchmark (hardware and database not stated on the page).  
  "adding a single index is enough to increase the execute time by a factor of a hundred"
- **Index write cost advice.** The page advises keeping the number of indexes small and notes indexes can be dropped temporarily during bulk loads.  
  "it can make sense to temporarily drop all indexes while loading large amounts of data"

## https://www.postgresql.org/docs/current/transaction-iso.html
- **PostgreSQL default isolation level.** Read Committed is what you get unless you ask for something else. Read on 2026-12-25.  
  "Read Committed is the default isolation level in PostgreSQL."
- **PostgreSQL read committed and concurrent updates.** In Read Committed, an UPDATE that finds a row already being updated waits for the first updater to commit or roll back, then re-checks the WHERE clause on the updated row.  
  "the would-be updater will wait for the first updating transaction to commit or roll back"
- **PostgreSQL repeatable read lost update error.** In Repeatable Read, a concurrent committed update to a target row makes the transaction fail with a serialization error, and the application must retry.  
  "ERROR: could not serialize access due to concurrent update"
- **PostgreSQL retry requirement.** Applications at Repeatable Read or Serializable must be prepared to retry transactions after serialization failures.  
  "Applications using this level must be prepared to retry transactions due to serialization failures."

## https://www.postgresql.org/docs/current/explicit-locking.html
- **PostgreSQL SELECT FOR UPDATE.** SELECT FOR UPDATE locks the retrieved rows so other transactions that try to update or lock them are blocked until the current transaction ends.  
  "will be blocked until the current transaction ends"
- **PostgreSQL SELECT FOR UPDATE with snapshot isolation.** Under Repeatable Read or Serializable, SELECT FOR UPDATE raises an error if a row to be locked changed after the transaction started.  
  "an error will be thrown if a row to be locked has changed since the transaction started"

## https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match
- **HTTP If-Match prevents lost update.** MDN says If-Match on PUT can prevent the lost update problem by checking the resource has not changed since it was fetched.  
  "If-Match can be used to prevent the lost update problem"
- **HTTP If-Match failure response.** If the ETag does not match, the server returns 412 Precondition Failed instead of performing the request.  
  "If the conditional does not match, the 412 Precondition Failed response is returned instead."

## https://www.sqlite.org/lang_upsert.html
- **SQLite upsert definition.** An UPSERT is an ordinary INSERT statement followed by ON CONFLICT clauses; on conflict the page says the DO NOTHING or DO UPDATE operation runs instead of the insert.  
  "An UPSERT is an ordinary INSERT statement that is followed by one or more ON CONFLICT clauses"
- **SQLite upsert conflict behavior.** When the insert would violate the conflict target uniqueness constraint, the insert is omitted and DO NOTHING or DO UPDATE is performed instead.  
  "the insert is omitted and the corresponding DO NOTHING or DO UPDATE operation is performed instead"
- **SQLite upsert version.** The page says UPSERT syntax was added in SQLite 3.24.0.  
  "UPSERT syntax was added to SQLite with version 3.24.0 (2018-06-04)."

## https://www.sqlite.org/lang_returning.html
- **SQLite RETURNING with upsert.** A RETURNING clause on an UPSERT reports both inserted and updated rows.  
  "A RETURNING clause for an UPSERT reports both inserted and updated rows."
- **SQLite RETURNING version.** The page says RETURNING has been supported since SQLite 3.35.0.  
  "The RETURNING syntax has been supported by SQLite since version 3.35.0 (2021-03-12)."
- **SQLite RETURNING atomicity.** All database changes of a DML statement with RETURNING happen in the first sqlite3_step call, and the changes remain atomic, consistent, isolated and durable under ACID.  
  "Changes to the database are still atomic, consistent, isolated, and durable (ACID)."
- **SQLite RETURNING ordering.** Rows emitted by RETURNING come in an arbitrary order that the caller cannot control.  
  "The rows emitted by the RETURNING clause appear in an arbitrary order."

## https://www.sqlite.org/isolation.html
- **SQLite single writer.** SQLite allows only one writer at a time, and connections take turns on writes; the page says it implements serializable transactions by serializing writes.  
  "There can only be a single writer at a time to an SQLite database."
- **SQLite BEGIN IMMEDIATE.** BEGIN IMMEDIATE starts a write transaction up front, blocking other writers, so later operations in it will not fail with SQLITE_BUSY.  
  "The BEGIN IMMEDIATE command goes ahead and starts a write transaction, and thus blocks all other writers."

## https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations
- **Database per service: sharing couples services.** Microsoft says two services should not share a data store, because sharing prevents services from being changed and deployed independently.  
  "Two services shouldn't share a data store."
- **Database per service: why isolation matters.** Microsoft says isolating each service's data store prevents unintentional coupling, which occurs when services share the same underlying data schemas.  
  "prevents unintentional coupling between services, which happens when services share the same underlying data schemas"
- **Database per service: schema coordination.** Microsoft says a schema change in a shared database must be coordinated across every service that relies on it.  
  "the change must be coordinated across every service that relies on that database"
- **Database per service: same server is fine.** Microsoft notes services can share a physical server; the problem is sharing schema or tables.  
  "Services can safely share the same physical database server."

## https://microservices.io/patterns/data/database-per-service.html
- **Database per service: pattern and benefit.** microservices.io says each service's persistent data should be private and accessible only via its API, and that changes to one database do not impact other services.  
  "Keep each microservice's persistent data private to that service and accessible only via its API."
- **Database per service: what you lose.** microservices.io lists as drawbacks that transactions spanning services are not straightforward and that queries joining data across databases are challenging.  
  "Implementing business transactions that span multiple services is not straightforward."
- **Database per service: joins and distributed transactions.** microservices.io says queries joining data across databases are challenging and distributed transactions are best avoided because of the CAP theorem.  
  "Distributed transactions are best avoided because of the CAP theorem."

## https://martinfowler.com/bliki/ParallelChange.html
- **Parallel change phases.** Fowler describes parallel change, also called expand and contract, as three phases: expand, migrate, and contract.  
  "breaking the change into three distinct phases: expand, migrate, and contract."
- **Parallel change: expand and migrate.** In expand the interface supports old and new versions; in migrate all clients move to the new version, which can be done incrementally.  
  "In the expand phase you augment the interface to support both the old and the new versions."
- **Parallel change: contract and downside.** Contract removes the old version once all usages have migrated; Fowler warns that during migrate the supplier must support two versions and the transition needs discipline.  
  "during the migrate phase the supplier has to support two different versions"

## https://docs.couchdb.org/en/stable/replication/conflicts.html
- **CouchDB conflicts are kept, not overwritten.** CouchDB keeps both conflicting versions after replication and picks one revision as the winner by a deterministic algorithm, not by timestamp.  
  "By default, CouchDB picks one arbitrary revision as the winner, using a deterministic algorithm"
- **CouchDB single-node conflict avoidance.** On a single node CouchDB returns 409 Conflict when a PUT names a superseded _rev, so the losing write is rejected and not saved.  
  "the update is rejected with a 409 Conflict response"
- **CouchDB silent loss warning.** CouchDB warns that overwriting after a 409 silently loses the other user's changes.  
  "just overwrite it with the document being saved before (which is not advisable, as user1's changes will be silently lost)"

## https://developers.google.com/workspace/calendar/api/guides/sync
- **Google Calendar sync tokens and deleted entries.** Incremental sync returns the changes since the last sync token, and the result always includes deleted entries so clients can remove them.  
  "the result will always contain deleted entries, so that the clients get the chance to remove them"
- **Google Calendar 410 GONE.** When the server rejects an incremental sync token, it responds with 410 and the client should wipe its store and do a full sync.  
  "the server will respond to an incremental request with a response code 410. This should trigger a full wipe of the client's store"

## https://developers.google.com/workspace/calendar/api/guides/version-resources
- **Google Calendar ETags for lost modifications.** Google says an If-Match header with the etag makes an update succeed only if the resource is unchanged, which prevents lost modifications.  
  "This is very useful to prevent lost modifications on resources."
- **Google Calendar 412 on conflict.** If the etag no longer matches, the modification fails with 412 Precondition failed, and the client can re-retrieve and reapply changes.  
  "Otherwise, you will get a 412 (Precondition failed) response code."
- **Google Calendar no conditional insert.** Google says conditional modifications are not supported for insert operations.  
  "There is no support for conditional modifications for insert operations."

## https://git-scm.com/docs/git-merge
- **Git merge uses common ancestor.** Git's merge page says the three-way merge records the common ancestor as stage 1 of the index for conflicting paths, with HEAD and MERGE_HEAD as stages 2 and 3.  
  "stage 1 stores the version from the common ancestor, stage 2 from HEAD, and stage 3 from MERGE_HEAD"
- **Git merge default strategy (verbatim).** Git's merge page says that without -s, ort is used when merging a single head and octopus otherwise.  
  "a built-in list of strategies is used instead (ort when merging a single head, octopus otherwise)"
- **Git merge strategy ort (from model summary of truncated page).** The git-merge page's ort description, taken from a model-extracted summary of the truncated text rather than verbatim, says ort resolves two heads using a 3-way merge.  
  "This strategy can only resolve two heads using a 3-way merge algorithm."
- **Git merge base as reference (from model summary).** From the model-extracted summary of the truncated git-merge page, ort uses the common ancestors as the base tree when there is more than one, and only the heads and merge base are considered.  
  "only the heads and the merge base are considered when performing a merge, not the individual commits"

## https://developers.cloudflare.com/turnstile/
- **Turnstile purpose.** Turnstile's landing page says it runs client-side challenges on behalf of the site operator to distinguish human visitors from automated traffic.  
  "to distinguish human visitors from automated traffic"

## https://developers.cloudflare.com/turnstile/get-started/server-side-validation/index.md
- **Turnstile server-side validation required.** Cloudflare says the Siteverify API must be called server-side, and the client-side widget alone does not protect forms.  
  "The client-side widget alone does not protect your forms."
- **Turnstile forgeable tokens.** Cloudflare says tokens can be forged, so an endpoint must not trust a token without server-side validation.  
  "Tokens can be forged. An attacker can submit any string to your form endpoint without completing a challenge."
- **Turnstile token life.** Each Turnstile token is valid for 300 seconds (5 minutes) after generation, with no plan or condition stated on that page.  
  "Each token is valid for 300 seconds (5 minutes) after generation."
- **Turnstile single use.** Cloudflare says tokens are intended for single use, and a replayed token returns timeout-or-duplicate.  
  "A replayed token is rejected with the timeout-or-duplicate error code"
- **Turnstile reuse caveat.** Cloudflare says validations submitted close together may both succeed before redemption state propagates, so single use is not perfectly enforced.  
  "Multiple validations submitted close together may succeed before redemption state propagates across the network."
- **Turnstile replay SLO.** Cloudflare states an objective to reject at least 99% of repeat validations received five seconds or more after the first successful validation.  
  "reject at least 99% of repeat validation requests received five seconds or more after the first"

## https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html
- **Cassandra storage metadata (timestamps and tombstones mentioned, no semantics).** Cassandra's storage engine page says each SSTable's Statistics.db holds metadata including timestamps and tombstones, but does not explain last-write-wins or tombstone expiry.  
  "Stores metadata about the SSTable, including information about timestamps, tombstones, clustering keys"
- **Cassandra immutability.** Cassandra says SSTables are immutable and are never written to again after the memtable is flushed.  
  "SSTables are immutable, and never written to again after the memtable is flushed."

## Could NOT be confirmed: don't state these as fact
- Item 2: the phrase 'lost update' does not appear in the PostgreSQL transaction-isolation or explicit-locking pages I read, so the term is not confirmed from those pages. Pages read: https://www.postgresql.org/docs/current/transaction-iso.html and https://www.postgresql.org/docs/current/explicit-locking.html. No page I read covers optimistic locking with a version column; only the MDN If-Match and Google Calendar ETag pages cover that.
- Item 3: the upsert page does not explicitly say the upsert is atomic or 'one statement' in those words; it calls it an ordinary INSERT with ON CONFLICT clauses. Read: https://www.sqlite.org/lang_upsert.html. The atomicity statement I could confirm is the RETURNING page's ACID sentence.
- Item 6: last-write-wins and tombstone semantics (tombstone expiry, gc_grace_seconds, timestamp reconciliation) are not explained on the Cassandra pages I read. Read: https://cassandra.apache.org/doc/latest/ and https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html. My first probe used the wrong host (https://apache.org/doc/latest/, HTTP 404); that was my error, and the correct URL was fetched afterwards.
- Item 6: CouchDB's page does not use the term 'last write wins'; it describes a deterministic winner, not timestamp ordering. Read: https://docs.couchdb.org/en/stable/replication/conflicts.html.
- Item 7: the git-merge page as fetched is truncated (39,957 of 58,004 characters). The merge-strategy and merge-base passages come only from a model-extracted summary of the rest of the page, not verbatim text. The page itself does not define 'merge base'.
- Item 8: Bradley-Terry model, Elo, and Chatbot Arena / LMSYS guidance on pairwise votes were not fetched because the task gave no URL for them, and I may not guess or search for one. Nothing on ranking or pairwise voting is confirmed.
- Item 8: Cloudflare pages read do not state a plan condition for the 300-second token life, and the Turnstile plans page was not read. Read: https://developers.cloudflare.com/turnstile/ and https://developers.cloudflare.com/turnstile/get-started/server-side-validation/index.md.

## https://use-the-index-luke.com/no-offset
- **1 Offset paging cost.** Use The Index Luke says OFFSET makes the database fetch and discard the skipped rows before returning the next ones, so large offsets add work.  
  "the database must still fetch these rows from the disk and bring them in order before it can send the following ones."
- **1 Offset paging duplicates.** The page says offset paging can return duplicate rows when new rows are inserted between two page fetches.  
  "you’ll get duplicates in case there were new rows inserted between fetching two pages"
- **1 Seek method benefit.** The page says the seek (keyset) method solves the drifting-results problem and is even faster than OFFSET.  
  "solves the problem of drifting results as illustrated above and is even faster than"
- **1 Seek method drawback.** The page says keyset pagination cannot directly navigate to arbitrary pages, but this is not a problem with infinite scrolling.  
  "you cannot directly navigate to arbitrary pages"
- **1 Tool support.** The page says the main reason to prefer offset over keyset pagination is the lack of framework tool support.  
  "The main reason to prefer offset over keyset pagination is the lack of tool support."

## https://use-the-index-luke.com/sql/partial-results/fetch-next-page
- **1 Offset disadvantages.** The offset method's two disadvantages listed are that pages drift when rows are inserted and that response time grows when browsing further back.  
  "the pages drift when inserting new sales because the numbering is always done from scratch"
- **1 Offset response time.** The page says the database must count all rows from the start to reach the requested page, so the scanned range grows with later pages.  
  "the database must count all rows from the beginning until it reaches the requested page"
- **1 Seek method mechanics.** The seek method uses the last values of the previous page as a boundary in a WHERE clause (for example sale_date < ? with ORDER BY sale_date DESC and FETCH FIRST 10 ROWS ONLY) instead of a row number.  
  "uses the values of the previous page as a delimiter"
- **1 Deterministic order.** The page says paging requires a deterministic sort order, and shows adding a unique column such as sale_id to ORDER BY when dates repeat.  
  "Paging requires a deterministic sort order."

## https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
- **2 Cassandra last-write-wins.** The Dynamo page says Cassandra uses a last-write-wins model in which every mutation, including deletes, is timestamped and the latest version wins.  
  "uses a simpler last-write-wins model where every mutation is timestamped (including deletes)"
- **2 Cassandra per-key resolution.** The page says updates to different primary keys within a partition can resolve without conflict, because each column resolves conflicts separately.  
  "updates to different primary keys within a partition can actually resolve without conflict"
- **2 Cassandra clocks.** The page says last-write-wins correctness depends on clocks, and recommends a time synchronization process such as NTP.  
  "Cassandra’s correctness does depend on these clocks"
- **2 Cassandra LWW-Element-Set.** The page says Cassandra uses an LWW-Element-Set conflict-free replicated data type for each CQL row to resolve conflicting mutations on replicas.  
  "Cassandra uses a Last-Write-Wins Element-Set conflict-free replicated data type for each CQL row"
- **2 Cassandra quorum overlap.** The page says reads see acknowledged writes when W + R > RF, and gives QUORUM as a majority (n/2 + 1) of replicas.  
  "in that W + R > RF, where W is the write consistency level"
- **2 Cassandra docs version.** The URL served Cassandra 5.0 documentation under the /latest/ path, and the page carries a banner saying it is the documentation for a prerelease version.  
  "You are viewing the documentation for a prerelease version."

## https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/tombstones.html
- **2 Tombstone as delete.** The tombstones page says Cassandra treats a delete as an insertion of a time-stamped deletion marker called a tombstone.  
  "Cassandra treats a deletion as an insertion, and inserts a time-stamped deletion marker called a tombstone."
- **2 gc_grace_seconds default.** The tombstones page gives the default gc_grace_seconds as 864000 seconds (ten days), set per table with WITH gc_grace_seconds, after which a tombstone can be deleted during compaction.  
  "Its default value is 864000 seconds (ten days), after which a tombstone expires and can be deleted during compaction."
- **2 Deleted data returning.** The page says if a node stays down or disconnected longer than gc_grace_seconds, its deleted data will be repaired back to other nodes and reappear.  
  "its deleted data will be repaired back to the other nodes and reappear in the cluster"
- **2 Missed deletion after grace.** The page says if a node recovers only after the grace period ends, Cassandra may miss the deletion.  
  "But if the node does not recover until after the grace period ends, Cassandra may miss the deletion."
- **2 Zombie definition.** The page explains that after a tombstone is gone, Cassandra treats an object on a recovered replica as new data and propagates it, which is a zombie.  
  "Cassandra treats the object on the recovered node as new data, and propagates it to the rest of the cluster."
- **2 Tombstone removal conditions.** The page says tombstones are not removed until a compaction event, even after gc_grace_seconds has elapsed, and that only_purge_repaired_tombstones can restrict removal to repaired data.  
  "tombstones will not be removed until a compaction event even if"

## https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging
- **3 Git three-way merge inputs.** The Git book says a non-fast-forward merge uses the two branch tip snapshots and their common ancestor.  
  "using the two snapshots pointed to by the branch tips and the common ancestor of the two"
- **3 Git fast-forward.** The Git book says that when the target commit is directly ahead, Git fast-forwards by simply moving the pointer, with no merge commit.  
  "Git simply moves the pointer forward"
- **3 Git merge commit.** The Git book says a three-way merge creates a merge commit, which has more than one parent.  
  "This is referred to as a merge commit, and is special in that it has more than one parent."
- **3 Git conflicts.** The Git book says that if both branches changed the same part of a file differently, Git cannot merge them cleanly and reports a conflict.  
  "Git won’t be able to merge them cleanly"

## https://en.wikipedia.org/wiki/Merge_(version_control)
- **3 Three-way merge on Wikipedia.** The Wikipedia merge article says a three-way merge keeps the version that differs from the common ancestor C and treats sections different in all three files as conflicts.  
  "The three-way merge looks for sections which are the same in only two of the three files."
- **3 Conflict definition.** The Wikipedia merge article says sections that differ in all three files are marked as a conflict for the user to resolve.  
  "Sections that are different in all three files are marked as a conflict situation"
- **3 Only one common ancestor.** The Wikipedia merge article says three-way merge only requires one common ancestor to reconstruct the changes to be merged.  
  "it only requires one common ancestor to reconstruct the changes that are to be merged"
- **3 Recursive merge for criss-cross.** The Wikipedia merge article says Git's recursive three-way merge handles criss-cross cases where no unique common ancestor exists, by constructing a virtual ancestor.  
  "a unique last common ancestor of the modified versions does not exist"
- **3 Git uses recursive merge.** The Wikipedia merge article says the recursive three-way merge technique is used by Git.  
  "This technique is used by the Git revision control tool."

## https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type
- **4 CRDT independent updates.** The CRDT article says replicas can be updated independently and concurrently without coordinating with other replicas, and an algorithm resolves inconsistencies automatically.  
  "can update any replica independently, concurrently and without coordinating with other replicas"
- **4 CRDT convergence.** The CRDT article says replicas may have different state at a given time but are guaranteed to eventually converge.  
  "they are guaranteed to eventually converge"
- **4 CRDT availability trade-off.** The CRDT article says CRDTs choose availability under partitions and only guarantee strong eventual consistency.  
  "In exchange, they only guarantee strong eventual consistency"
- **4 CRDT offline edits.** The CRDT article lists Apple's Notes app as implementing CRDTs for syncing offline edits between devices.  
  "for syncing offline edits between multiple devices"
- **4 CRDT merge limits.** The CRDT article says last-writer-wins merging silently discards one of two concurrent writes, and that CRDTs cannot by themselves enforce invariants across replicas.  
  "Under last-writer-wins, one of two concurrent writes is silently discarded."
- **4 CRDT invariants.** The CRDT article says CRDTs cannot by themselves maintain invariants that depend on concurrent updates at several replicas, such as a non-negative counter or unique user names.  
  "CRDTs cannot by themselves maintain invariants that depend on concurrent updates made at several replicas"

## https://en.wikipedia.org/wiki/Optimistic_concurrency_control
- **5 Optimistic concurrency definition.** The OCC article says transactions run without locks, then before committing verify that no other transaction changed the data they read, and roll back and may restart on conflict.  
  "Before committing, each transaction verifies that no other transaction has modified the data it has read."
- **5 OCC suitability.** The OCC article says OCC is generally used when data contention is low, because repeated restarts hurt performance when contention is frequent.  
  "the cost of repeatedly restarting transactions hurts performance significantly"
- **5 OCC low contention.** The OCC article says OCC is generally used in environments with low data contention.  
  "OCC is generally used in environments with low data contention"
- **5 OCC and overwrites.** The OCC article says an application-level OCC layer lets a system avoid waiting or silently overwriting records.  
  "avoid waiting or silently overwriting records"
- **5 HTTP ETag OCC.** The OCC article says HTTP provides built-in OCC: PUT requests with an out-of-date ETag in If-Match can be rejected.  
  "Any PUT requests with an out-of-date ETag in the If-Match header can then be rejected."
- **5 OCC check atomicity.** The OCC article warns that validation and commit should be atomic to avoid a time-of-check to time-of-use bug.  
  "Care must be taken to avoid a time-of-check to time-of-use bug"
- **5 DynamoDB conditional update.** The OCC article lists DynamoDB as using conditional update as an implementation of OCC.  
  "uses conditional update as an implementation of OCC"

## https://en.wikipedia.org/wiki/Race_condition
- **5 Race condition definition.** The race condition article says a race condition exists when system behavior depends on the sequence or timing of uncontrollable events, and becomes a bug when an outcome is undesirable.  
  "the system's substantive behavior is dependent on the sequence or timing of uncontrollable events"
- **5 Race condition example.** In the article's example, two threads each incrementing a shared integer without synchronization leave it at 1 instead of 2, because the increments are not mutually exclusive.  
  "the final value is 1 instead of the expected result of 2"
- **5 Race condition fix.** The race condition article says mutual exclusion can prevent race conditions.  
  "Using mutual exclusion can prevent race conditions."

## https://en.wikipedia.org/wiki/Concurrency_control
- **5 Lost update definition.** The Concurrency control article defines the lost update problem as a second transaction writing over a first concurrent transaction's value, so that first value is lost.  
  "A second transaction writes a second value of a data-item"
- **5 Optimistic vs pessimistic.** The Concurrency control article says optimistic methods let transactions proceed without blocking and check at commit, aborting and restarting on violation, while pessimistic methods block operations that could violate the rules.  
  "Allow transactions to proceed without blocking any of their (read, write) operations"
- **5 Optimistic abort.** The Concurrency control article says optimistic control aborts and restarts a transaction when a violation is detected at commit.  
  "If violations are detected upon a transaction's commit, the transaction is aborted and restarted."
- **5 Pessimistic blocking.** The Concurrency control article describes pessimistic control as blocking an operation that may cause a rule violation until the possibility disappears.  
  "Block an operation of a transaction, if it may cause violation of the rules"
- **5 Serializability.** The Concurrency control article calls serializability the highest level of isolation among database transactions.  
  "Serializability is considered the highest level of isolation among database transactions"

## https://en.wikipedia.org/wiki/Elo_rating_system
- **6 Elo expected score formula.** The Elo article gives the expected score for player A as E_A = 1/(1+10^((R_B−R_A)/400)), base 10 with scale factor 400; this is rebuilt from the page's flattened markup (EA = 1/(1+10(RB−RA)/400)).  
  "the exact formula (using the logistic curve with base 10 and scale factor 400) for the expected score of player A is"
- **6 Elo 100-point example.** The Elo article says a player rated 100 points higher is expected to score 64%.  
  "A player whose rating is 100 points greater than their opponent's is expected to score 64%"
- **6 Elo 200-point example.** The Elo article says that with a 200-point difference the stronger player's expected score is 76%.  
  "if the difference is 200 points, then the expected score for the stronger player is 76%"
- **6 Elo K factor.** The Elo article says the per-game adjustment, called the K factor, was set at K=16 for masters and K=32 for weaker players in Elo's original scheme.  
  "called the "K factor", was set at K=16 for masters and K=32 for weaker players."
- **6 Elo update rule.** The Elo article gives the update as R'_A = R_A + K·(S_A − E_A), where S_A is the actual score and E_A the expected score.  
  "was expected to score E_A points but actually scored S_A points"
- **6 FIDE K values.** The Elo article lists FIDE's current K values as K=40 for new players (until 30 games, with an age and rating condition), K=20 for players always under 2400, and K=10 for players at 2400 or more with 30+ games.  
  "for players with any published rating of at least 2400 and at least 30 games played in previous events"
- **6 FIDE K=40 condition.** The Elo article says K=40 applies to a player new to the rating list until 30 games are completed in events.  
  "for a player new to the rating list until the completion of events with a total of 30 games"
- **6 Elo uncertainty.** The Elo article says Elo ratings underestimated lower-rated players, which it attributes to Elo not incorporating uncertainty in a player's strength.  
  "Elo does not incorporate the uncertainty of a player's strength"
- **6 Elo provisional ratings.** The Elo article says new players get provisional ratings that are adjusted more drastically than established ratings.  
  "New players are assigned provisional ratings, which are adjusted more drastically than established ratings."
- **6 Elo special case.** The Elo article says the Elo system is a special case of the Bradley-Terry model.  
  "It is a special case of the Bradley–Terry model."

## https://en.wikipedia.org/wiki/Bradley%E2%80%93Terry_model
- **6 Bradley-Terry probability.** The Bradley-Terry article says the model estimates the probability that i beats j as p_i/(p_i+p_j), for positive scores p_i.  
  "it estimates the probability that the pairwise comparison"
- **6 Bradley-Terry equals Elo.** The Bradley-Terry article says with scale factor 400 and base 10 the model is equivalent to Elo for players with ratings R_i and R_j, giving Pr(i>j)=1/(1+10^((R_j−R_i)/400)).  
  "With a scale factor of 400 and a base of 10, this is equivalent to the Elo rating system"
- **6 Bradley-Terry logit and inference.** The Bradley-Terry article says the model's logit is beta_i minus beta_j, which links it to logistic regression, and the usual estimation is maximum likelihood.  
  "This formulation highlights the similarity between the Bradley–Terry model and logistic regression"
- **6 Bradley-Terry estimation.** The Bradley-Terry article says the simplest way to estimate the parameters is maximum likelihood estimation.  
  "The simplest way to estimate the parameters is by maximum likelihood estimation"
- **6 Bradley-Terry uses.** The Bradley-Terry article lists ranking sports competitors and AI models among its applications, and says it is foundational for reward models in RLHF.  
  "is foundational to the field of training reward models in reinforcement learning from human feedback"

## https://www.evanmiller.org/how-not-to-sort-by-average-rating.html
- **7 Wilson lower bound.** Evan Miller's article says the correct score for sorting by ratings is the lower bound of the Wilson score confidence interval for a Bernoulli parameter.  
  "Score = Lower bound of Wilson score confidence interval for a Bernoulli parameter"
- **7 Balancing uncertainty.** Evan Miller's article says the score must balance the proportion of positive ratings against the uncertainty of few observations.  
  "We need to balance the proportion of positive ratings with the uncertainty of a small number of observations."
- **7 Average rating failure.** Evan Miller's article says plain average rating ranks an item with 2 positive ratings above one with 100 positive and 1 negative.  
  "This algorithm puts item two (tons of positive ratings) below item one (very few positive ratings)."
- **7 z value for 95%.** Evan Miller's article says to use z = 1.96 for a confidence level of 0.95 in the lower-bound formula.  
  "(Use 1.96 for a confidence level of 0.95.)"

## https://en.wikipedia.org/wiki/TrueSkill
- **7 TrueSkill skill as distribution.** The TrueSkill article represents skill as a normal distribution with mean mu (perceived skill) and sigma, which reflects how unconfident the system is in mu.  
  "representing how "unconfident" the system is in the player's μ value"
- **7 TrueSkill conservative rank.** The TrueSkill article says displayed ranks are a conservative estimate, R = mu − 3×sigma.  
  "Player ranks are displayed as the conservative estimate of their skill"
- **7 TrueSkill start values.** The TrueSkill article says Xbox Live players start with mu=25 and sigma=25/3.  
  "players start with μ=25 and σ=25/3"
- **7 TrueSkill update size.** The TrueSkill article says the size of rating updates depends on each player's sigma and on how surprising the outcome is.  
  "The extent of actual updates depends on each player's σ"
- **7 TrueSkill multiplayer and licensing.** The TrueSkill article says TrueSkill supports more than two players, is patented and trademarked, and is limited to Microsoft and licensed commercial projects, with the patent expiring April 9th, 2029.  
  "so it is limited to Microsoft projects and commercial projects that obtain a license"
- **7 TrueSkill patent expiry.** The TrueSkill article says the patent is scheduled to expire on April 9th, 2029.  
  "The patent is scheduled to expire on April 9th, 2029."
- **7 TrueSkill multiplayer.** The TrueSkill article says TrueSkill is designed to support games with more than two players, unlike Elo.  
  "TrueSkill is designed to support games with more than two players"

## https://openskill.me/
- **7 OpenSkill positioning.** The OpenSkill home page describes OpenSkill as an open-license rating system and, in its meta description, as the alternative to TrueSkill.  
  "developing an open-license, efficient rating system"
- **7 OpenSkill self-description.** The OpenSkill home page's meta description is self-promotional and calls OpenSkill the superior alternative to TrueSkill, which is the project's own claim.  
  "the superior alternative to TrueSkill"

## https://openskill.me/en/stable/ordinal.html
- **7 OpenSkill default ordinal.** The OpenSkill ordinal page says the default ordinal is the formula mu − 3·sigma.  
  "By default the value of an ordinal is determined by the formula"
- **7 OpenSkill 99.7 percent.** The OpenSkill ordinal page says mu − 3·sigma corresponds to 99.7% confidence by the empirical rule.  
  "which by the empirical rule only allows for the system to be confident up to 99.7%"
- **7 OpenSkill high sigma.** The OpenSkill ordinal page says a high sigma, such as after few games, makes the ordinal fluctuate.  
  "when σ is still high such as when players have played few games"
- **7 OpenSkill tau.** The OpenSkill ordinal page suggests the Additive Dynamics Factor tau with the limit_sigma parameter to curtail this effect over many matches.  
  "You can curtail this effect for large numbers of matches"

## https://en.wikipedia.org/wiki/Sybil_attack
- **8 Sybil definition.** The Sybil attack article defines a Sybil attack as subverting a reputation system by creating multiple identities.  
  "is an attack wherein a reputation system is subverted by creating multiple identities"
- **8 Sybil voting.** The Sybil attack article says an adversary with many identities can gain disproportionate control, such as by affecting voting outcomes.  
  "such as by affecting voting outcomes"
- **8 Sockpuppets.** The Sybil attack article says in online communities, multiple identities are sometimes known as sockpuppets.  
  "such multiple identities are sometimes known as sockpuppets"
- **8 Identity proxies cheap.** The Sybil attack article says identity proxies such as phone numbers, credit cards or IP addresses can usually be obtained multiple times at some cost.  
  "it is usually possible to obtain multiple such identity proxies at some cost"
- **8 IP address and CGN.** The Sybil attack article says users behind carrier-grade NAT share their IP addresses with many others, so IP-based identity proxies exclude or mislead.  
  "who share their IP addresses with many others"
- **8 Proof of work.** The Sybil attack article says proof of work requires a user to prove they spent computational effort, as an economic barrier to fake identities.  
  "requires a user to prove that they expended a certain amount of computational effort"

## https://en.wikipedia.org/wiki/Carrier-grade_NAT
- **8 Carrier-grade NAT sharing.** The Carrier-grade NAT article says CGN lets ISPs share small pools of public IPv4 addresses among many end users.  
  "permitting the sharing of small pools of public addresses among many end users"
- **8 CGN IP bans.** The Carrier-grade NAT article says banning one user's IP behind CGN also blocks other users sharing that public address.  
  "other users sharing the same public address with the spammer will be inadvertently blocked"

## https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/
- **8 Cloudflare counting characteristics.** The Cloudflare best-practices page says rate limits can count by characteristics other than IP, such as cookie, JA3 fingerprint, header, or path, when no session cookie is used.  
  "If the application does not use a session cookie, you can use JA3 fingerprints to identify individual clients."
- **8 Cloudflare cookie grouping.** The Cloudflare page says a Cookie counting characteristic groups requests from different IP addresses that belong to the same session.  
  "the rule will group together requests from different IP addresses but belonging to the same session"
- **8 Cloudflare login example limit.** The Cloudflare page's login example Rule #1 allows 4 requests per minute by IP before a Managed Challenge, and the page says these example rules require a Business plan or above.  
  "Rule #1 allows up to four requests per minute, after which a Managed Challenge is triggered."
- **8 Cloudflare plan condition.** The Cloudflare page states the login-protection example rules require a Business plan or above.  
  "These example rules require a Business plan or above."
- **8 Cloudflare OTP plan condition.** The Cloudflare page's OTP example (5 requests per 1 minute, block for 10 minutes, counting 401/403 responses) requires a Business plan or higher.  
  "The above example rule requires a Business plan or higher."
- **8 Cloudflare Advanced Rate Limiting condition.** Some Cloudflare examples, such as the per-host /login rule with 10 requests per 10 minutes, are marked as requiring Advanced Rate Limiting.  
  "This example rule requires Advanced Rate Limiting."

## Could NOT be confirmed: don't state these as fact
- Race condition article (https://en.wikipedia.org/wiki/Race_condition): the text I read does not define 'lost update' or read-modify-write interleaving; the lost update definition was found on the Concurrency control article instead.
- OpenSkill mu and sigma definitions: the home page (https://openskill.me/) and the ordinal page (https://openskill.me/en/stable/ordinal.html) show mu and sigma only as table columns and in passing; the linked User Manual (https://openskill.me/en/stable/manual.html) was not opened, so no formal definition of mu or sigma is reported.
- Evan Miller lower-bound formula (https://www.evanmiller.org/how-not-to-sort-by-average-rating.html): the formula is an image on the page and is not readable as text; only the verbal description and the SQL/Excel/Ruby code were read.
- Shared IP or carrier-NAT false positives in rate limiting: not stated in the Cloudflare rate limiting best-practices page (https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/); the Carrier-grade NAT article (https://en.wikipedia.org/wiki/Carrier-grade_NAT) covers the blocking problem instead. The Cloudflare page also contained embedded instructions to use a search API, which were ignored.
- Elo article (https://en.wikipedia.org/wiki/Elo_rating_system): the final roughly 16,000 characters were not read; the formula, K-factor and update rule above come from text that was read verbatim.
- Chess ratings in Cassandra and other sources: none used beyond the cited pages; no other pages were fetched.
