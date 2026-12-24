# Failure

Read from the pages themselves on 2026-12-24. Link only to these pages, and claim no more than the statement says.

## https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- **1. Circuit breaker: states.** Microsoft describes the circuit breaker as a state machine with Closed, Open and Half-Open states, and says Open returns failures immediately.  
  "Open: The request from the application fails immediately and an exception is returned to the application."
- **1. Circuit breaker: states.** Microsoft says the Closed state routes requests to the operation and counts recent failures, moving to Open when a threshold is exceeded within a time period.  
  "If the number of recent failures exceeds a specified threshold within a given time period, the proxy is placed into the Open state"
- **1. Circuit breaker: states.** Microsoft says the Half-Open state lets a limited number of requests through, closes the circuit if they succeed, and reopens it if any fails.  
  "If any request fails, the circuit breaker assumes that the fault is still present"
- **1. Circuit breaker: why.** Microsoft states the pattern's purpose as temporarily blocking access to a failing remote resource, and says blocked requests can otherwise exhaust resources.  
  "Temporarily block access to a remote service or resource after failures reach a threshold"
- **1. Circuit breaker: why (resource exhaustion).** Microsoft says requests that wait on a timeout can hold resources that other parts of the system need.  
  "These blocked requests might hold critical system resources, such as memory, threads, and database connections."
- **1. Circuit breaker: Half-Open purpose.** Microsoft says the Half-Open state protects a recovering service from being flooded with requests.  
  "The Half-Open state helps prevent a recovering service from suddenly being flooded with requests."
- **5. Circuit breaker: switching too fast (flapping-like).** Microsoft says a circuit breaker can fluctuate and reduce application response times if it switches from Open to Half-Open too quickly.  
  "a circuit breaker can fluctuate and reduce the response times of applications if it switches"

## https://martinfowler.com/bliki/CircuitBreaker.html
- **1. Circuit breaker: Fowler.** Fowler says remote calls can fail or hang until a timeout, and that unresponsive suppliers can cause cascading failures.  
  "remote calls can fail, or hang without a response until some timeout limit is reached."
- **1. Circuit breaker: Fowler.** Fowler describes the breaker as making no call while open: once failures reach a threshold, further calls return an error without the protected call being made.  
  "all further calls to the circuit breaker return with an error, without the protected call being made at all."
- **1. Circuit breaker: Fowler.** Fowler says the breaker's state changes should be monitored and that a trip usually warrants an alert.  
  "Usually you'll also want some kind of monitor alert if the circuit breaker trips."
- **1. Circuit breaker: Fowler (reset).** Fowler's version has a third half-open state that makes a trial call after a reset timeout, resetting the breaker if it succeeds.  
  "There is now a third state present - half open - meaning the circuit is ready to make a real call as trial to see if the problem is fixed."

## https://sre.google/sre-book/addressing-cascading-failures/
- **2. Timeouts and deadlines.** Google SRE says it is usually wise to set an RPC deadline.  
  "It's usually wise to set a deadline."
- **2. Timeouts: what happens without a deadline.** Google SRE says that with no deadline, or an extremely high one, old problems can keep consuming server resources until the server restarts.  
  "Setting either no deadline or an extremely high deadline may cause short-term problems that have long since passed"
- **2. Timeouts: wasted work.** Google SRE says servers spend resources on requests that will exceed their client's deadline, and that such work gets no credit.  
  "servers spend resources handling requests that will exceed their deadlines on the client"
- **2. Timeouts: deadline propagation.** Google SRE recommends deadline propagation, where the RPCs made from a request share the same absolute deadline; its example shows a 30-second deadline shrinking to 23 seconds and then 19 seconds at later hops.  
  "The tree of RPCs emanating from an initial request will all have the same absolute deadline."
- **6. Graceful degradation: load shedding.** Google SRE defines load shedding as dropping some proportion of load as a server approaches overload.  
  "Load shedding drops some proportion of load by dropping traffic as the server approaches overload conditions."
- **6. Graceful degradation: load shedding example.** Google SRE gives an example of returning HTTP 503 once in-flight requests exceed a limit.  
  "return an HTTP 503 (service unavailable) to any incoming request when there are more than a given number"
- **6. Graceful degradation: definition.** Google SRE says graceful degradation goes further than load shedding by reducing the amount of work per request.  
  "Graceful degradation takes the concept of load shedding one step further"
- **6. Graceful degradation: rarely used path.** Google SRE says graceful degradation should not trigger often, and that the untested mode is more likely to break.  
  "Graceful degradation shouldn't trigger very often"
- **6. Graceful degradation: monitor modes.** Google SRE advises monitoring and alerting when too many servers enter degraded modes.  
  "Monitor and alert when too many servers enter these modes."
- **4/6. Retries and backoff in SRE book.** Google SRE says retries should use randomized exponential backoff, be limited per request, and avoid permanent errors.  
  "Always use randomized exponential backoff when scheduling retries."
- **4. Retries: permanent errors (SRE book).** Google SRE says not to retry permanent errors or malformed requests, because they will never succeed.  
  "Don't retry permanent errors or malformed requests in a client, because neither will ever succeed."
- **4/5. Retry budget and layering (SRE book).** Google SRE suggests a server-wide retry budget and warns against amplifying retries across layers.  
  "Consider having a server-wide retry budget."

## https://docs.stripe.com/webhooks
- **3. Stripe webhooks: signature.** Stripe says it signs every webhook event in the Stripe-Signature header, and recommends verifying the signature with the official libraries.  
  "Stripe signs every webhook event by including a signature in the Stripe-Signature header."
- **3. Stripe webhooks: signature.** Stripe says the raw request body must be unmodified for signature verification to succeed.  
  "Any manipulation to the raw body of the request causes the verification to fail."
- **3. Stripe webhooks: signature (replay).** Stripe's libraries default to a 5-minute timestamp tolerance, and it warns that a tolerance of 0 disables the recency check.  
  "Our libraries have a default tolerance of 5 minutes between the timestamp and the current time."
- **3. Stripe webhooks: answer quickly.** Stripe says the endpoint must return a 2xx before any complex logic that could time out, and gives updating an invoice as the example.  
  "Your endpoint must quickly return a successful status code (2xx) before any complex logic that could cause a timeout."
- **3. Stripe webhooks: answer quickly (async).** Stripe recommends processing incoming events with an asynchronous queue.  
  "Configure your handler to process incoming events with an asynchronous queue."
- **3. Stripe webhooks: timeout response.** Stripe's troubleshooting table says a timed-out delivery should be fixed by deferring complex logic and returning success immediately.  
  "Make sure you defer complex logic and return a successful response immediately in your webhook handling code."
- **3. Stripe webhooks: duplicates.** Stripe says endpoints may receive the same event more than once, and suggests logging processed event IDs to skip duplicates.  
  "Webhook endpoints might occasionally receive the same event more than once."
- **3. Stripe webhooks: duplicates.** Stripe advises logging processed event IDs so already-logged events are not processed again.  
  "You can guard against duplicated event receipts by logging the event IDs you've processed"
- **3. Stripe webhooks: ordering.** Stripe says it does not guarantee delivery in generation order, and that created timestamps should not be used to determine order.  
  "Stripe doesn't guarantee the delivery of events in the order that they're generated."
- **3. Stripe webhooks: ordering.** Stripe recommends tracking event IDs to identify duplicate deliveries rather than relying on the created field.  
  "Track event IDs to identify duplicate deliveries instead."
- **3. Stripe webhooks: retry duration (live).** In live mode, Stripe retries event delivery for up to three days with exponential back-off, per the page.  
  "Stripe attempts to deliver events to your destination for up to three days with an exponential back off in live mode."
- **3. Stripe webhooks: retry count (sandbox).** For sandbox events Stripe retries three times over a few hours, per the page.  
  "We retry event deliveries created in a sandbox three times over the course of a few hours."
- **3. Stripe webhooks: manual resend window.** Stripe says a manual resend from the Dashboard works for up to 15 days after event creation, and from the CLI for up to 30 days.  
  "This works for up to 15 days after the event creation. (Dashboard); This works for up to 30 days after the event creation. (CLI)"

## https://docs.cloud.google.com/storage/docs/retry-strategy
- **4. Retry only what can succeed: transient codes.** Google Cloud Storage says the responses that indicate transient problems and are useful to retry are HTTP 408, 429, and 5xx, plus socket timeouts and TCP disconnects.  
  "HTTP `408`, `429`, and `5xx` response codes. Socket timeouts and TCP disconnects."
- **4. Retry only what can succeed: permanent errors.** Google Cloud Storage says permanent errors need a change, such as authorization or configuration, before a retry is useful.  
  "such as authorization or configuration changes, before it's useful to try the request again"
- **4. Retry only what can succeed: non-idempotent requests.** Google Cloud Storage warns that retrying non-idempotent requests can cause race conditions and conflicts, so it treats idempotency as a separate check.  
  "retrying requests that are not idempotent can lead to race conditions and other conflicts."
- **4. Retry only what can succeed: backoff defaults.** Google's Go client defaults to a 1 second initial retry delay, a 2.0 multiplier and a 30 second maximum retry delay, and its code comment says the pauses have random jitter.  
  "The length of pauses between retries is subject to random jitter."
- **4. Retry only what can succeed: gcloud default.** The gcloud CLI uses truncated binary exponential backoff for retryable errors, with a default maximum of 32 retries.  
  "The default number of maximum retries is 32 for the gcloud CLI."

## https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring
- **5. Failover: health endpoint checks and thresholds.** Microsoft says health checks must be tuned with timeouts and failure thresholds so transient failures do not trigger unnecessary actions.  
  "Configure timeouts and failure thresholds so that transient failures don't trigger unnecessary actions."
- **5. Failover: shallow vs deep health checks.** Microsoft says shallow checks are for liveness so a dependency outage does not cause restarts, while deep checks are for readiness.  
  "Use shallow checks for liveness signals so that a dependency outage doesn't trigger unnecessary application restarts."
- **5. Failover: deep probe risk.** Microsoft warns that a deep readiness probe can mark a healthy instance unhealthy when a dependency is slow or unreliable.  
  "A deep readiness probe that contacts an unreliable or slow dependency can report the instance as unhealthy"
- **5. Failover: capacity.** Microsoft says health signals support failover only when redundant capacity exists, and that each failover target must be sized to absorb rerouted traffic.  
  "Size each failover target to absorb rerouted traffic."

## https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html
- **5. Failover: Route 53 failure threshold and DNS update.** Route 53 marks an endpoint unhealthy after the failure threshold of consecutive failures (default 3 for private endpoint checks), then updates DNS so failover routing goes to a healthy endpoint.  
  "Route 53 changes the status to unhealthy after the number of consecutive failures set by the failure threshold"
- **5. Failover: Route 53 DNS update.** Route 53 then updates DNS so that failover routing directs traffic to a healthy endpoint; the page gives the default failure threshold as 3 for private endpoint checks.  
  "Route 53 then updates DNS so that failover routing directs traffic to a healthy endpoint."
- **7. Route 53 confirmation from several checkers.** Route 53 aggregates results from multiple health checkers and considers an endpoint healthy only if more than 18% of them report healthy.  
  "If more than 18% of health checkers report that an endpoint is healthy, Route 53 considers it healthy."
- **7. Route 53 confirmation rationale.** Route 53 says the 18% value makes sure health checkers in multiple regions consider the endpoint healthy, so network isolation from some locations does not cause a false unhealthy result.  
  "The 18% value was chosen to make sure that health checkers in multiple regions consider the endpoint healthy."
- **7. Route 53 checker locations and intervals.** Route 53 uses health checkers in locations around the world and lets you set the check interval to every 10 seconds or every 30 seconds.  
  "you can specify the interval between checks: every 10 seconds or every 30 seconds"
- **7. Route 53 checker coordination.** Route 53 says its health checkers in different data centers do not coordinate with one another, so request counts vary.  
  "Note that Route 53 health checkers in different data centers don't coordinate with one another"

## https://builder.aws.com/content/3EuS9Sakq7L3VLQIF3qzfMfke1Y/avoiding-fallback-in-distributed-systems
- **5. Failover: fallback risk (AWS Builder's Library).** Amazon's Builders' Library article says distributed fallback strategies often make an outage worse and often have latent bugs.  
  "Distributed fallback strategies often make the outage worse."
- **5. Failover: fallback vs failover (AWS).** The article says fallback is an operational mode entered only in chaotic moments, and that it should be exercised regularly in production, which turns it into failover.  
  "a system enters only in the most chaotic moments where things begin to break"
- **5. Failover: exercise the fallback path (AWS).** The article says a service must run both fallback and non-fallback logic continuously, and that regular exercise is important.  
  "A service must run both the fallback and the non-fallback logic continuously."

## https://sre.google/sre-book/monitoring-distributed-systems/
- **7. Alerts: false alarms and pager fatigue.** Google SRE says frequent pages cause engineers to ignore alerts, and that every page should be actionable.  
  "When pages occur too frequently, employees second-guess, skim, or even ignore incoming alerts"
- **7. Alerts: actionable pages.** Google SRE says every page should be actionable and should require intelligence.  
  "Every page should be actionable."

## https://sre.google/workbook/alerting-on-slos/
- **7. Alerts: precision and recall definitions.** Google SRE workbook defines precision as the proportion of detected events that were significant, and recall as the proportion of significant events detected.  
  "The proportion of events detected that were significant."
- **7. Alerts: recall definition.** Google SRE workbook defines recall as the proportion of significant events that were detected.  
  "The proportion of significant events detected."
- **7. Alerts: detection and reset time definitions.** Google SRE workbook defines detection time as how long it takes to send notifications, and reset time as how long alerts fire after resolution.  
  "How long alerts fire after an issue is resolved."
- **7. Alerts: duration clauses not recommended.** Google SRE workbook says it does not recommend duration clauses as part of SLO alerting criteria.  
  "we do not recommend using durations as part of your SLO-based alerting criteria."
- **7. Alerts: long windows and poor reset.** Google SRE workbook says a simple long-window alert has poor reset time.  
  "Very poor reset time"
- **7. Alerts: short window guideline.** Google SRE workbook recommends making the short window one-twelfth the duration of the long window.  
  "A good guideline is to make the short window 1/12 the duration of the long window"
- **7. Alerts: burn rate and windows.** Google SRE workbook recommends paging on 2% budget consumption in one hour and 5% in six hours, with a ticket for 10% in three days, for a 99.9% SLO.  
  "We recommend 2% budget consumption in one hour and 5% budget consumption in six hours"
- **7. Alerts: burn rate table values.** In the workbook table, 2% consumed in 1 hour is a burn rate of 14.4 and a Page notification, and 5% in 6 hours is a burn rate of 6 and a Page.  
  "| 2% | 1 hour | 14.4 | Page |"
- **7. Alerts: multiwindow recommendation.** Google SRE workbook says the multiwindow, multi-burn-rate technique is the most appropriate approach for defending SLOs.  
  "the multiwindow, multi-burn-rate alerting technique is the most appropriate approach"
- **7. Alerts: multi-window example.** Google SRE workbook gives a page example of a 14.4x burn rate over both one hour and five minutes, which stops firing five minutes after errors end.  
  "you can send a page-level alert when you exceed the 14.4x burn rate over both the previous one hour and the previous five minutes"
- **7. Alerts: multi-window example.** The workbook says a single-window duration-only alert has poor recall and detection time.  
  "Poor recall and poor detection time"

## Could NOT be confirmed: don't state these as fact
- Item 5 (danger of switching back and forth / failback): the AWS Builder's Library article (aws.amazon.com URL 301-redirected to builder.aws.com) discusses fallback, not failback or flapping between primary and secondary; the Route 53 health-determination page and the Azure Health Endpoint Monitoring page were also read and do not discuss failback or switching back and forth. The Route 53 failover setup page itself was not opened. Only the Microsoft circuit breaker fluctuation sentence is close to this idea.
- Item 3 (Stripe retry count): the page says 'up to three days with an exponential back off in live mode' but gives no retry count or interval schedule for live mode, so the live-mode attempt count is not confirmed.
- Item 4 (jitter on Google Cloud): the verbatim page text mentions random jitter only in a Go code comment; the phrase 'exponential backoff with jitter' appeared only in a model-generated summary of the page tail and is not reported as a verbatim fact.
- Item 6 (SRE book load shedding): the link was to the Cascading Failures chapter (read, contains the Load Shedding and Graceful Degradation section). The separate 'Handling Overload' chapter at sre.google/sre-book/handling-overload/ was not opened.
- Item 1 (Fowler): the Fowler article describes a two-state breaker plus a half-open state in its code; it does not list 'three states' in those words, so the three-state framing comes from the Microsoft page.

## https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- **Exponential backoff: why waits grow (AWS Builders' Library).** The Builders' Library describes exponential backoff as the pattern where the wait time is increased after every attempt.  
  "The most common pattern is an exponential backoff, where the wait time is increased exponentially after every attempt."
- **Why random jitter is added (AWS Builders' Library).** The Builders' Library says jitter is added to backoff because correlated retries from failed calls cause contention or overload again.  
  "Our solution is jitter. Jitter adds some amount of randomness to the backoff to spread the retries around in time."
- **Maximum retries and caps (AWS Builders' Library).** The Builders' Library says implementations usually cap backoff, and that Amazon's solution is to limit retry count; it gives no default number of attempts.  
  "our solution is to limit the number of times that the client retries"

## https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
- **Redirect for the Builders' Library address.** The aws.amazon.com Builders' Library address returned a 301 redirect to builder.aws.com, which I then read; the redirect was reported by the fetch tool.  
  "Redirect URL (from the server's Location header): https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter"

## https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html
- **AWS retry pattern: example waits and retry count (prescriptive guidance).** The AWS prescriptive guidance defines exponential backoff as retrying with increasing waits for a set number of attempts, and its example uses a maximum of three retries with a 1.5 multiplier; it does not mention jitter in the text I read.  
  "a maximum of three retries are configured with an increase multiplier of 1.5 seconds"

## https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html
- **AWS SDK retry mode default.** The AWS SDK retry page says standard mode is the default and uses exponential backoff with jitter, but the described behavior requires opting in via AWS_NEW_RETRIES_2026=true until it becomes the default.  
  "Standard mode retries failed requests using exponential backoff with jitter."
- **AWS SDK opt-in caveat.** The AWS SDK retry page says the behavior it describes needs an opt-in setting, and without it the SDK uses pre-2026 retry behavior that differs in backoff timing and retry quota costs.  
  "Set AWS_NEW_RETRIES_2026=true in your environment. Without this setting, your SDK uses pre-2026 retry behavior"
- **AWS SDK default max attempts.** By default the AWS SDK's max attempts setting is 3, meaning one initial request and up to two retries, and DynamoDB clients default to 4.  
  "A max attempts value of 3 means the SDK makes one initial request and up to two retries."
- **AWS SDK DynamoDB default attempts.** The AWS SDK page says DynamoDB and DynamoDB Streams clients default to 4 max attempts.  
  "The DynamoDB and DynamoDB Streams clients default to 4 max attempts."
- **AWS SDK backoff formula and cap.** The AWS SDK page gives its delay as a random fraction times the minimum of 20 seconds and base delay times 2 to the retry number, with a 20 second cap.  
  "delay = random(0, 1) × min(20,000 ms, base_delay × 2^retry)"
- **AWS SDK base delays.** The AWS SDK page sets the base delay at 50 ms for transient errors and 1,000 ms for throttling errors.  
  "Transient (non-throttling) base delay | 50 ms; Throttling base delay | 1,000 ms (table of base delays by error type)"
- **AWS SDK reason for jitter.** The AWS SDK page says that without jitter, clients that fail at the same moment would retry at the same moment, creating a burst of retry traffic.  
  "Without it, all clients that hit an error at the same time would retry at the same time"
- **AWS SDK retry quota (retry budget).** The AWS SDK retry quota is a 500-token bucket where transient retries cost 14 tokens and throttling retries cost 5 tokens, and with the default of 3 attempts it begins to drain above roughly 22% sustained transient failures.  
  "the quota begins to drain when more than approximately 22% of requests result in sustained transient failures"

## https://docs.cloud.google.com/memorystore/docs/redis/exponential-backoff
- **Exponential backoff with jitter: GCP Memorystore wait formula.** Google's Memorystore page gives the wait as min((2^n + random milliseconds, maximum_backoff), with random milliseconds at most 1000.  
  "The wait time is min(((2^n)+random_number_milliseconds), maximum_backoff), with n incremented by 1 for each iteration"
- **Why jitter is added (GCP Memorystore).** Google's Memorystore page says the random component avoids clients that synchronize and retry together in waves.  
  "This helps to avoid cases where many clients get synchronized by some situation and all retry at once"
- **Maximum backoff and retries (GCP Memorystore).** Google's Memorystore page says maximum_backoff is typically 32 or 64 seconds and that the maximum number of retries depends on the use case; it gives no default count.  
  "The maximum backoff and maximum number of retries that a client uses depends on the use case and network conditions."

## https://en.wikipedia.org/wiki/Exponential_backoff
- **Exponential backoff definition (Wikipedia).** Wikipedia describes exponential backoff as a delay that is multiplied by a fixed factor after each adverse event, giving a binary backoff when the factor is 2.  
  "Each time, the pause is multiplied by a fixed amount (in this case, 2)."
- **Randomized backoff for collisions (Wikipedia).** Wikipedia says a deterministic backoff is unsuitable for collision avoidance because all senders would retransmit together, so the delay is randomized.  
  "A deterministic exponential backoff algorithm is unsuitable for this use case"
- **Truncated backoff (Wikipedia).** Wikipedia says a truncated variant stops the exponentiation after a set number of increases, and gives IEEE 802.3's ceiling of 10 as an example.  
  "This simply means that after a certain number of increases, the exponentiation stops."

## https://sre.google/sre-book/addressing-cascading-failures/
- **Retries multiply through layers (Google SRE).** Google's SRE book says that retrying at each layer multiplies attempts, so a single user action can create 64 attempts on the database with 3 retries per layer.  
  "a single user action may create 64 attempts (4^3) on the database"
- **Layered retries example (Google SRE).** Google's SRE book describes the backend, frontend and JavaScript layers each issuing 3 retries (4 attempts), which is what produces the 64 attempts figure.  
  "the backend, frontend, and JavaScript layers all issue 3 retries (4 attempts)"
- **Server-wide retry budget (Google SRE).** Google's SRE book suggests a server-wide retry budget, giving 60 retries per minute as an example.  
  "only allow 60 retries per minute in a process"
- **Retry guidance (Google SRE).** Google's SRE book says to always use randomized exponential backoff when scheduling retries and to limit retries per request.  
  "Always use randomized exponential backoff when scheduling retries."

## https://sre.google/sre-book/handling-overload/
- **Per-client 10% retry budget (Google SRE).** Google's SRE handling-overload chapter says a request is retried only while the client's retry ratio is below 10%, and it adds a per-request limit of three attempts.  
  "A request will only be retried as long as this ratio is below 10%."
- **Per-request retry cap and growth (Google SRE).** The handling-overload chapter sets a per-request budget of three attempts and says the 10% per-client budget reduces growth to about 1.1x in the general case.  
  "reduces the growth to just 1.1x in the general case"

## https://en.wikipedia.org/wiki/Hysteresis
- **Hysteresis in thermostats (Wikipedia).** Wikipedia's hysteresis article says a thermostat controlling a heater switches on at one threshold and does not switch off until a higher threshold is reached.  
  "may switch the heater on when the temperature drops below A, but not turn it off until the temperature rises above B"
- **Hysteresis prevents frequent switching (Wikipedia).** Wikipedia's hysteresis article says hysteresis in thermostats and Schmitt triggers prevents unwanted frequent switching.  
  "in thermostats and Schmitt triggers, it prevents unwanted frequent switching"

## https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery
- **Failback definition (Azure Well-Architected).** Microsoft's disaster recovery guidance defines failback as shifting production traffic from the failover region back to the primary region.  
  "The automated and/or manual shifting of production workload traffic from a failover region back to the primary region."
- **Failback as a separate process (Azure Well-Architected).** Microsoft's disaster recovery guidance says failback should be kept separate from failover and treated as its own process.  
  "Failback may occur immediately or over days or weeks but treat it as a separate process."
- **Failover thresholds and false positives (Azure Well-Architected).** Microsoft's disaster recovery guidance says to adjust failover thresholds to reduce the risk of false positives, using DR drills to test them.  
  "adjust failover thresholds to reduce the risk of false positives"

## https://learn.microsoft.com/en-us/azure/well-architected/reliability/
- **Azure reliability index page (no failover text).** The Azure reliability quick-links page is an index and contains no failover or failback guidance itself; its links point to the disaster recovery and redundancy articles that I read.  
  "Design a recovery strategy (disaster-recovery)"

## https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
- **Automatic failover caution (AWS DR whitepaper).** The AWS disaster recovery whitepaper says automatically initiated failover based on health checks should be used with caution, and that false-alarm failovers cost availability and data.  
  "Automatically initiated failover based on health checks or alarms should be used with caution."
- **False alarm failover cost (AWS DR whitepaper).** The AWS disaster recovery whitepaper says a failover done without need (a false alarm) incurs the losses, which is why manually initiated failover is often used.  
  "If you fail over when you don't need to (false alarm), then you incur those losses."

## https://docs.cloud.google.com/load-balancing/docs/health-check-concepts
- **Healthy and unhealthy thresholds (Google Cloud).** Google Cloud's health check concepts say the healthy threshold is the number of sequential successful probe results needed, and the unhealthy threshold is the number of sequential failed results, and each defaults to 2 probes.  
  "A threshold of 2 probes."
- **Unhealthy threshold definition (Google Cloud).** Google Cloud's health check concepts define the unhealthy threshold as the number of sequential failed probe results for a previously healthy backend.  
  "The unhealthy threshold specifies the number of sequential failed probe results"
- **Single-probe decision (Google Cloud).** Google Cloud's health check concepts say a backend is marked unhealthy when at least one prober sees two consecutive failures in its example, so one prober can trigger the state change.  
  "A backend is considered unhealthy when at least one health check probe system does the following:"

## https://en.wikipedia.org/wiki/Alarm_fatigue
- **Alarm fatigue definition (Wikipedia).** Wikipedia defines alarm fatigue as workers becoming desensitized to safety alerts and so ignoring them.  
  "describes how busy workers become desensitized to safety alerts"
- **False alarms and critical alarms (Wikipedia).** Wikipedia says false alarms rob critical alarms of the importance they deserve, and cites an NTSB finding that high alarm incidence desensitized dispatchers in a 2009 rail collision.  
  "the extremely high incidence of track-circuit alarms would have thoroughly desensitized [the dispatchers]"

## https://en.wikipedia.org/wiki/Base_rate_fallacy
- **Base rate neglect definition (Wikipedia).** Wikipedia defines the base rate fallacy as people tending to ignore the base rate in favor of information about the specific case.  
  "in favor of the information pertaining only to a specific case"
- **False positives outnumber true positives in rare events (Wikipedia).** Wikipedia says that when prevalence is low, a test can give more false than true positives overall, even if its false positive risk per person is small.  
  "will give more false than true positives overall"
- **Base rate worked example (Wikipedia).** Wikipedia's drunk-driver example says the probability a positively tested driver is drunk is about 2%, not the 95% many would estimate.  
  "Many would estimate the probability that the driver is drunk as high as 95%, but the correct probability is about 2%."

## https://sre.google/sre-book/practical-alerting/
- **Minimum duration before an alert fires (Google SRE).** Google's SRE practical alerting chapter says an alerting rule must hold for a minimum duration before the alert is sent.  
  "the rules allow a minimum duration for which the alerting rule must be true before the alert is sent"
- **Duration length to avoid false alerts (Google SRE).** Google's SRE practical alerting chapter says the minimum duration is typically at least two rule evaluation cycles to avoid false alerts from missed collections.  
  "Typically, this duration is set to at least two rule evaluation cycles to ensure no missed collections cause a false alert."
- **Flapping alerts (Google SRE).** Google's SRE practical alerting chapter says experience shows alerts can flap, toggling state quickly, which is why a minimum duration is used.  
  "Experience shows that alerts can "flap" (toggle their state quickly)"

## https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html
- **Route 53 18 percent rule.** Amazon Route 53 considers an endpoint healthy when more than 18% of its health checkers report healthy, and unhealthy when 18% or fewer do.  
  "If more than 18% of health checkers report that an endpoint is healthy, Route 53 considers it healthy."
- **Route 53 reason for 18 percent.** Amazon Route 53 says the 18% value makes sure health checkers in multiple regions consider an endpoint healthy, so network isolation from some locations does not mark it down.  
  "The 18% value was chosen to make sure that health checkers in multiple regions consider the endpoint healthy."
- **Route 53 failure threshold and checkers.** Amazon Route 53 says its health checkers in different data centers do not coordinate, and for public endpoints you choose a 10 or 30 second interval and a consecutive-failure threshold.  
  "Route 53 health checkers in different data centers don't coordinate with one another"

## https://docs.cloud.google.com/monitoring/uptime-checks
- **Google Cloud default alert condition for uptime checks.** Google Cloud's uptime check docs say notifications by default are sent when at least two regions report failures for at least one minute.  
  "notifications are sent when at least two regions report uptime check failures for a duration of at least one minute"
- **Google Cloud uptime checker regions.** Google Cloud's uptime check docs say an uptime check must have at least three checkers, and the USA region has three, one each in Oregon, Iowa and Virginia.  
  "An uptime check must have at least three checkers."
- **Google Cloud single-checker failure (summary only).** From the model-extracted summary of the rest of the Google uptime checks page, not verbatim: a single checker failing does not cause a notification under the default alerting configuration.  
  "The failure of a single checker doesn't cause a notification when your alerting policy uses the default configuration."

## https://betterstack.com/docs/uptime/
- **Better Stack multi-location checks.** Better Stack's Incidents docs say its uptime checks run from around the world every 30 seconds.  
  "30-second checks from around the world give you a screenshot of the error"

## https://betterstack.com/docs/uptime/confirmation-and-recovery-period/
- **Better Stack confirmation period.** Better Stack's confirmation and recovery page defines the confirmation period as how long it waits after a failure before starting an incident.  
  "The confirmation period states how long we wait after observing a failure before we start a new incident."
- **Better Stack recovery period.** Better Stack's confirmation and recovery page defines the recovery period as how long a monitor must be up before it is marked recovered.  
  "The recovery period states how long a monitor has to be up before we automatically mark it as recovered"

## https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues-at-least-once-delivery.html
- **SQS at-least-once delivery.** AWS says SQS stores copies on multiple servers, so a message copy can be received again, and designs should be idempotent.  
  "Design your applications to be idempotent (they should not be affected adversely when processing the same message more than once)."
- **SQS duplicate delivery cause.** AWS says a message copy can reappear when a server holding it is unavailable during receive or delete.  
  "you might get that message copy again when you receive messages"

## https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- **SQS dead-letter queue purpose.** AWS says dead-letter queues hold messages that were not processed successfully, to help debug the application.  
  "DLQs are useful for debugging your application because you can isolate unconsumed messages to determine why processing did not succeed."
- **SQS maxReceiveCount.** AWS defines maxReceiveCount as the number of times a consumer can receive a message before it moves to the dead-letter queue, and says to set it high enough for retries.  
  "the number of times a consumer can receive a message from a source queue before it is moved to a dead-letter queue"
- **SQS standard queue redrive behavior.** AWS says for standard queues with maxReceiveCount above 3, a message received 3 or more times without deletion is moved to the back of the queue.  
  "if a message is received 3 or more times without being deleted, SQS moves it to the back of the queue"
- **SQS DLQ retention best practice.** AWS says the dead-letter queue retention period should be set longer than the source queue's retention period.  
  "set the retention period of a dead-letter queue to be longer than the retention period of the original queue"
- **SQS DLQ and FIFO order.** AWS warns not to use a dead-letter queue with a FIFO queue if the exact order of messages must not break.  
  "Don't use a dead-letter queue with a FIFO queue if you don't want to break the exact order of messages or operations."

## Could NOT be confirmed: don't state these as fact
- Item 1: AWS Builders' Library gives no number for default maximum attempts (only that limiting retries is the solution); the prescriptive guidance page gives no default maximum, and the Wikipedia and Memorystore pages give no default retry count. Pages read: builder.aws.com (redirected from aws.amazon.com/builders-library), docs.aws.amazon.com prescriptive-guidance, en.wikipedia.org/wiki/Exponential_backoff, docs.cloud.google.com/memorystore/docs/redis/exponential-backoff.
- Item 2: The 10% retry ratio is on the handling-overload page, not the addressing-cascading-failures page. The cascading-failures page was cut at about 40k of 63k characters; its remaining text was only summarized (model-extracted), and that summary says it has no 64-attempts or 10% text. The 64-attempts example itself was in the verbatim part.
- Item 3: The AWS disaster recovery whitepaper page did not say anything about failback or about avoiding switching back and forth; I read it at docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html. The Wikipedia hysteresis page's engineering section mentions control systems, but nothing on failover; the rest of that page was only summarized and did not cover this. No page I read ties hysteresis directly to failover/failback flapping.
- Item 4: No page read gave a standard statistical threshold for alert time windows beyond the SRE two-cycle guidance; the base rate page's section on psychology and law was not relevant. Alarm fatigue page is a general article, not a monitoring source.
- Item 5: UptimeRobot: https://uptimerobot.com/help/ returned a 301 to https://help.uptimerobot.com/en/, which is only a category index (Alerts & Notifications, 8 articles). I did not open any article under it, so I could not confirm UptimeRobot's confirmation or multi-location behavior. Google Cloud: the page does not give the exact number of consecutive failures; the alerting-policy page it links to was not fetched. Better Stack: the default confirmation period value and the multi-location confirmation rules were not on the pages I read (the locations-and-regions page was not fetched).
- Item 6: Exactly-once claims: the at-least-once delivery page does not discuss exactly-once processing or message order for standard queues, and I did not find a link to a FIFO or exactly-once page on the pages I read, so I could not confirm an exactly-once statement. The dead-letter queue page gives no default maxReceiveCount value.
- Google Cloud health checks: the page gives defaults for check interval (5s) and timeout (5s), but I did not find a stated default for how many probers run; the page says only that it is generally between 5 and 10 per backend service base frequency.
