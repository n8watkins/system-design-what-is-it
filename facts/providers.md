# Providers

Read from the pages themselves on 2026-12-24. Link only to these pages, and claim no more than the statement says.

## https://turso.tech/pricing
- **Turso ownership.** The Turso pricing page says Turso is now part of Supabase and that use is governed by Supabase terms.  
  "Turso is now part of Supabase. Your use of Turso is governed by the Supabase Terms of Service."
- **Turso plans: Free.** Free plan is listed at $0/month with 100 databases, 5GB storage, 500 Million monthly rows read, 10 Million monthly rows written, and 3GB monthly syncs (table text is flattened in the fetch).  
  "Start free, no credit card required."
- **Turso plans: Developer.** Developer plan is $4.99/month billed yearly, with unlimited databases, 9GB storage (+$0.75/GB over), 2.5 Billion rows read (+$1/Billion), 25 Million rows written (+$1/Million), and 10GB syncs (+$0.35/GB).  
  "Developer $4.99/month billed yearly Save $1/month"
- **Turso plans: Scaler.** Scaler plan is $24.92/month billed yearly, with unlimited databases, 24GB storage (+$0.50/GB), 100 Billion rows read (+$0.80/Billion), 100 Million rows written (+$0.80/Million), and 24GB syncs (+$0.25/GB).  
  "Scaler $24.92/month billed yearly Save $4.08/month"
- **Turso plans: Pro and Enterprise.** Pro is $416.58/month billed yearly with unlimited databases, 50GB storage (+$0.45/GB), 250 Billion rows read (+$0.75/Billion), 250 Million rows written (+$0.75/Million), 100GB syncs (+$0.15/GB); Enterprise is custom pricing with the same base allowances without overage rates listed.  
  "Pro $416.58/month billed yearly Save $82.42/month"
- **Turso overage and idle cost.** Usage beyond a plan's included amounts is billed at per-unit rates once overages are enabled, and idle databases cost only storage.  
  "Extra storage, reads, writes, and syncs beyond your plan are billed automatically once enabled"

## https://docs.turso.tech/help/usage-and-billing
- **Turso hard usage limits.** The usage page says that on plans with monthly quotas, a query over the limits fails with a BLOCKED error; it names the Starter and Scaler plans, which do not match the plan names on the current pricing page.  
  "any query that exceeds these limits will result in a failure, indicated by the BLOCKED error code."
- **Turso rows read definition.** The usage page defines rows read as row scans during statement execution, so queries can scan more rows than they return, and each updated row results in at least one row scan.  
  "SQL Updates: Each updated row results in at least one row scan."

## https://docs.turso.tech/features/embedded-replicas/introduction
- **Embedded replica writes.** With embedded replicas, reads are served locally and writes go to the remote primary by default, not to the local file first.  
  "They are NOT written to the local file first."
- **Embedded replica read-your-writes.** After a successful write, the replica that made the write sees the new data right away, even without calling sync().  
  "the replica that initiated the write will always be able to see the new data right away"
- **Embedded replica staleness for other replicas.** Other replicas see new data only when they call sync() or at the next periodic sync; the page gives no staleness bound beyond the sync interval example.  
  "Other replicas will see the new data when they call sync(), or at the next sync period"
- **Embedded replica periodic sync.** Periodic sync is set with syncInterval (example value 60), and the page advises calling sync in the background, for example every 5 minutes.  
  "call it every 5 minutes or every time the application starts"
- **Embedded replicas vs Turso Sync.** The embedded replicas page recommends Turso Sync for new projects that need sync.  
  "For new projects that need sync, we recommend Turso Sync."

## https://docs.turso.tech/cloud/concurrent-writes.md
- **Turso write concurrency.** Turso Cloud concurrent writes via BEGIN CONCURRENT let multiple writers proceed in parallel instead of waiting for a single write lock, and the feature is labeled beta on Cloud.  
  "let multiple writers proceed in parallel instead of waiting for a single write lock."
- **Turso concurrent write conflicts and setup.** Concurrent writes require a database created with the --tursodb flag; row-level conflicts make one transaction fail, which the app must retry.  
  "If two concurrent transactions write to the same rows, one of them fails with a conflict error."

## https://docs.turso.tech/turso-cloud.md
- **Turso default concurrency claim.** Turso's cloud overview says Turso supports concurrent writes and multi-user access by default.  
  "Turso supports concurrent writes and multi-user access by default"

## https://docs.turso.tech/cloud/limitations.md
- **Turso concurrency management.** Turso Cloud manages concurrency internally, so busy_timeout has no effect and is not supported.  
  "Turso Cloud manages concurrency internally, so setting a busy timeout has no effect."

## https://docs.turso.tech/cli/group/create.md
- **Turso primary region.** A group belongs to a primary region, chosen automatically as the closest region unless --location is given; creating more than one group requires the Scaler, Pro or Enterprise plan.  
  "Groups belong to a primary region."

## https://docs.turso.tech/llms.txt
- **Turso replicas per region.** The docs index describes group instances as the primary or replica databases in each region defined by the group, which indicates multi-region replicas exist; this was seen only in the index description, not on the instance page.  
  "Instances are the individual primary or replica databases in each region defined by the group."

## https://developers.telnyx.com/docs/messaging/messages/receiving-webhooks.md
- **Telnyx webhook response time.** Telnyx requires a 2xx response within 10 seconds to acknowledge a messaging webhook.  
  "Return a 2xx status code within 10 seconds to acknowledge receipt."
- **Telnyx retries and failover.** If delivery fails, Telnyx tries the failover URL if configured, then retries the whole sequence once more immediately with no delay between attempts.  
  "There is no delay between attempts."
- **Telnyx retry count.** Up to 2 attempts per URL: 2 without a failover URL, 4 with one, and the webhook is dropped after the last attempt with no later retry.  
  "Up to 2 per URL: 2 without a failover URL, 4 with one (primary, failover, primary, failover)"
- **Telnyx dropped webhooks.** After the last attempt the webhook is dropped and not retried later.  
  "The webhook is dropped and is not retried later"
- **Telnyx success and failure codes.** Any 2xx is success; any non-2xx, including 3xx redirects, is a failure.  
  "Any non-2xx response, including 3xx redirects"
- **Telnyx failover URL configuration.** Per-message webhook_url and webhook_failover_url take priority, then messaging profile URLs, and if neither is set no webhook is delivered.  
  "If neither is set, no webhook is delivered"
- **Telnyx attempt metadata.** meta.attempt is 1 for the webhook URL and 2 for the failover URL, and does not increase when retried.  
  "It doesn't increase when the delivery is retried"
- **Telnyx duplicate webhooks.** Webhooks may be delivered more than once, so data.id should be used as an idempotency key.  
  "Webhooks may be delivered more than once. Use the data.id field as an idempotency key."
- **Telnyx out-of-order webhooks.** Telnyx does not guarantee delivery order, so occurred_at should be used to sequence events.  
  "Telnyx does not guarantee delivery order."
- **Telnyx signature headers and algorithm.** Each webhook carries telnyx-signature-ed25519 (base64 Ed25519 signature) and telnyx-timestamp (Unix time when signed), and the signature covers the string {timestamp}|{json_payload}.  
  "The signature is computed over the string {timestamp}|{json_payload}."
- **Telnyx replay window.** Telnyx's messaging guide says to reject webhooks whose telnyx-timestamp is more than 5 minutes old.  
  "reject webhooks where telnyx-timestamp is more than 5 minutes old."

## https://developers.telnyx.com/docs/development/api-fundamentals/webhooks/receiving-webhooks.md
- **Telnyx raw body requirement.** Signature verification must use the exact body bytes received, not re-serialized JSON.  
  "Verification requires the exact body bytes received by the server."
- **Telnyx webhook schemas are product-specific.** The platform-wide webhook page says retry schedules and failover behavior are product-specific, so messaging rules come from the messaging page.  
  "Event schemas, retry schedules, failover behavior, and configuration fields are product-specific."

## https://developers.telnyx.com/docs/messaging/messages/rate-limiting.md
- **Telnyx SMS account-level rates.** Default account limits are 50 messages/second for SMS, 15 for MMS, and 1 for RCS.  
  "SMS | 50 messages/second | 720,000"
- **Telnyx SMS per-number rates.** Default per-number rates are 0.1 MPS for Long Code, 20 MPS for Toll-Free, 1,000 MPS for Short Code, and 0.1 MPS per Sender ID for Alphanumeric.  
  "Toll-Free | 20 MPS | Number | 288,000"
- **Telnyx US long code scope.** The default Long Code 0.1 MPS applies to non-US destinations; for US destinations throughput is set per campaign from 10DLC registration.  
  "The default Long Code rate limit applies to non-US destinations."
- **Telnyx queueing and overflow.** Messages over the rate are queued for up to 4 hours in FIFO order; when a queue is full, further messages return error 40318.  
  "Messages held up to 4 hours, released in FIFO order"

## https://developers.telnyx.com/docs/messaging/10dlc/10dlc-rate-limits.md
- **Telnyx AT&T 10DLC throughput.** AT&T throughput is per campaign by message class and vetting score: class A (score 75-100) 4,500 SMS TPM, class E (1-49) 240 SMS TPM, class W (Sole Proprietor) 15 SMS TPM; AT&T measures per minute.  
  "AT&T measures throughput in messages per minute, not per second."
- **Telnyx T-Mobile 10DLC daily caps.** T-Mobile daily SMS caps are per brand, shared across campaigns: 200,000 (score 75-100), 40,000 (50-74), 10,000 (25-49), 2,000 (1-24), and 1,000 for Sole Proprietor.  
  "T-Mobile caps are per brand, not per campaign."
- **Telnyx Verizon 10DLC.** Verizon has not published specific 10DLC throughput numbers and uses content-based filtering.  
  "Verizon has not published specific throughput numbers for 10DLC."

## https://developers.telnyx.com/docs/development/api-fundamentals/reliability/rate-limiting.md
- **Telnyx API rate limits are per region.** REST API rate limits are counted per region and differ by endpoint; they are separate from message throughput.  
  "Limits are counted per region."

## Could NOT be confirmed: don't state these as fact
- Turso: any stated limit on concurrent writes or queries per second. Checked turso.tech/pricing, docs.turso.tech/help/usage-and-billing, docs.turso.tech/cloud/concurrent-writes.md, docs.turso.tech/cloud/limitations.md, docs.turso.tech/turso-cloud.md. None states a QPS or concurrent-write number.
- Turso: an explicit statement that default (non-BEGIN CONCURRENT) writes are one at a time. Only inferred from the concurrent-writes page saying BEGIN CONCURRENT avoids 'waiting for a single write lock'.
- Turso: whether a database can have replicas in several regions on each plan, and what replicas cost. Read docs.turso.tech/cli/group/create.md, docs.turso.tech/cli/db/locations.md, docs.turso.tech/api-reference/locations/list.md, and the llms.txt index description of list-instances. The instance page itself was not opened.
- Turso: a staleness bound for embedded replicas (time or frame lag). The introduction page only gives syncInterval and manual sync() guidance.
- Turso: the plan-level limits on database count or replicas for the Developer and Pro plans beyond the pricing table; the usage page refers to 'Starter and Scaler' plans, which do not appear on the current pricing page.
- Telnyx: https://developers.telnyx.com/docs/messaging/messages/webhook-signature-verification returned HTTP 404 (permanent; not retried). The signature content was taken from the messaging receiving-webhooks page and the platform webhook-fundamentals page instead.
- Telnyx: https://support.telnyx.com was not opened in this session, so nothing from it is reported.
- Telnyx: a per-campaign messages-per-second figure for 10DLC. Only AT&T per-minute TPM and T-Mobile daily caps are documented; Verizon publishes none.
- Telnyx: the 10DLC tier names differ between two Telnyx pages (messaging rate-limiting page: Top / High Mid / Low Mid / Low; 10DLC rate-limits page: Top / High / Medium / Basic). The numbers match where both give them.
