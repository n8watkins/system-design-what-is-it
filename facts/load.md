# Load

Read from the pages themselves on 2026-12-24. Link only to these pages, and claim no more than the statement says.

## https://research.google/pubs/the-tail-at-scale/
- **Tail at Scale: authors and venue.** The Tail at Scale is by Jeffrey Dean and Luiz André Barroso, published in Communications of the ACM, vol. 56 (2013), pp. 74-80.  
  "Jeffrey Dean Luiz André Barroso Communications of the ACM, 56 (2013), pp. 74-80"
- **Tail at Scale: tail latency with scale.** The abstract says keeping the latency tail low gets harder as system size grows or overall utilization increases.  
  "It is challenging to keep the tail of the latency distribution low for interactive services as the size and complexity of the system scales up or as overall utilization increases."

## https://gist.github.com/jboner/2841832
- **Latency numbers: main memory and SSD.** The gist lists main memory reference as 100 ns and random 4K SSD read as 150,000 ns (150 us), with the list headed as about 2012 values.  
  "Latency Comparison Numbers (~2012 except when noted) Main memory reference 100 ns 20x L2 cache, 200x L1 cache Read 4K randomly from SSD* 150,000 ns 150 us ~1GB/sec SSD"
- **Latency numbers: 1 MB reads.** The gist lists reading 1 MB sequentially from memory as 250,000 ns (250 us) and from SSD as 1,000,000 ns (1,000 us, 1 ms).  
  "Read 1 MB sequentially from memory 250,000 ns 250 us Round trip within same datacenter 500,000 ns 500 us Read 1 MB sequentially from SSD* 1,000,000 ns 1,000 us 1 ms"
- **Latency numbers: round trips.** The gist lists a datacenter round trip as 500,000 ns (500 us) and a CA to Netherlands round trip as 150,000,000 ns (150 ms).  
  "Round trip within same datacenter 500,000 ns 500 us Send packet CA->Netherlands->CA 150,000,000 ns 150,000 us 150 ms"
- **Latency numbers: attribution.** The gist credits the list to Jeff Dean, originally by Peter Norvig, and calls it a community effort.  
  "By Jeff Dean: https://x.com/JeffDean Originally by Peter Norvig"

## https://www.rfc-editor.org/rfc/rfc5861
- **RFC 5861 stale-while-revalidate.** RFC 5861 says stale-while-revalidate lets a cache return a stale response immediately while revalidating it in the background, hiding latency from clients.  
  "allows a cache to immediately return a stale response while it revalidates it in the background, thereby hiding latency"
- **RFC 5861 stale-while-revalidate example.** RFC 5861 gives the example Cache-Control: max-age=600, stale-while-revalidate=30, meaning fresh for 600 seconds and possibly served stale for up to 30 more seconds during asynchronous validation.  
  "indicates that it is fresh for 600 seconds, and it may continue to be served stale for up to an additional 30 seconds while an asynchronous validation is attempted."
- **RFC 5861 stale-if-error.** RFC 5861 defines an error for stale-if-error as any situation resulting in a 500, 502, 503, or 504 response, and says the cache may use a stale response then.  
  "In this context, an error is any situation that would result in a 500, 502, 503, or 504 HTTP response status code being returned."
- **RFC 5861 stale-if-error example.** RFC 5861 says max-age=600, stale-if-error=1200 lets a stale response be used for an extra 1200 seconds when an error is encountered.  
  "it may be used if an error is encountered after becoming stale for an additional 1200 seconds."

## https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control
- **MDN Cache-Control stale-while-revalidate.** MDN says stale-while-revalidate lets the cache reuse a stale response while it revalidates in the background, with the example max-age=604800, stale-while-revalidate=86400.  
  "Revalidation will make the cache be fresh again, so it appears to clients that it was always fresh during that period — effectively hiding the latency penalty of revalidation from them."
- **MDN Cache-Control stale-if-error.** MDN says stale-if-error lets a cache reuse a stale response when an upstream server errors, where an error is a 500, 502, 503, or 504 status.  
  "Here, an error is considered any response with a status code of 500, 502, 503, or 504."
- **MDN Cache-Control max-age.** MDN says max-age=N keeps a response fresh until N seconds after the origin generated it, not after it was received.  
  "the response remains fresh until N seconds after the response is generated."

## https://developers.cloudflare.com/cache/concepts/revalidation/
- **Cloudflare revalidation and stale serving.** Cloudflare serves stale content during revalidation only if the origin sends stale-while-revalidate; without it, visitors wait for the origin.  
  "Cloudflare only serves stale content during revalidation if your origin includes the stale-while-revalidate directive in its Cache-Control header."
- **Cloudflare asynchronous revalidation.** Cloudflare says the first request after expiry triggers background revalidation and gets stale content with an UPDATING status instead of blocking.  
  "the first request that arrives after expiry triggers revalidation in the background. That request immediately receives stale content with an UPDATING status"

## https://stripe.com/blog/rate-limiters
- **Stripe token bucket.** Stripe says it uses the token bucket algorithm, with a bucket that gets tokens on each request removed and tokens dripped in over time, rejecting requests when empty.  
  "We use the token bucket algorithm to do rate limiting. This algorithm has a centralized bucket host where you take tokens on each request, and slowly drip more tokens into the bucket."
- **Stripe request rate limiter.** Stripe's request rate limiter restricts each user to N requests per second, and Stripe says it can briefly burst above the cap for spikes.  
  "This rate limiter restricts each user to N requests per second."
- **Stripe 429 vs 503 choice.** Stripe advises choosing between HTTP 429 and HTTP 503 for rate-limit errors, depending on the situation.  
  "you should decide if you want HTTP 429 (Too Many Requests) or HTTP 503 (Service Unavailable)"

## https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
- **AWS API Gateway token bucket.** AWS API Gateway throttles with the token bucket algorithm, where a token counts for a request, and clients may get 429 responses once limits are exceeded.  
  "API Gateway throttles requests to your API using the token bucket algorithm, where a token counts for a request."
- **AWS API Gateway rate and burst definitions.** AWS defines throttling rate as the rate at which tokens are added to the bucket, and burst as the bucket's capacity.  
  "You can specify a throttling rate, which is the rate, in requests per second, that tokens are added to the token bucket. You can also specify a throttling burst, which is the capacity of the token bucket."
- **AWS API Gateway default numbers.** The AWS page says limits are best-effort targets and that account-level defaults exist, but it gives no numeric default values.  
  "Both throttles and quotas are applied on a best-effort basis and should be thought of as targets rather than guaranteed request ceilings."

## https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
- **HTTP 429 and Retry-After.** MDN says 429 indicates the client sent too many requests in a given time, and a Retry-After header may say how long to wait before retrying.  
  "A Retry-After header may be included to this response to indicate how long a client should wait before making the request again."
- **HTTP 429 spec reference.** MDN lists RFC 6585 section 4 as the specification for the 429 status code.  
  "RFC 6585 # section-4"

## https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling
- **Queue-based load leveling purpose.** Microsoft says a queue between a task and a service buffers intermittent heavy loads that might otherwise make the service fail or the task time out.  
  "This approach smooths intermittent heavy loads that might cause the service to fail or the task to time out."
- **Queue-based load leveling cost and queue growth.** Microsoft says the pattern lets you provision for average load rather than peak, and warns that if producer rate exceeds consumer rate, the queue grows and latency rises.  
  "You only need enough service instances to meet the requirements for an average load rather than the peak load."
- **Queue-based load leveling queue growth.** Microsoft warns that if the average producer rate exceeds the consumer rate, the queue keeps growing and latency increases.  
  "If your average producer rate exceeds the consumer rate, the queue continues to grow and latency increases."

## https://sre.google/sre-book/addressing-cascading-failures/
- **Google SRE queues and latency.** Google SRE says queued requests consume memory and increase latency, and that a full queue usually leads the server to reject new requests.  
  "Queued requests consume memory and increase latency. ... Usually, if the queue is full, the server will reject new requests."
- **Google SRE queue sizing.** Google SRE says that for steady traffic, small queues relative to the thread pool (e.g., 50% or less) are usually better, so the server rejects early.  
  "it is usually better to have small queue lengths relative to the thread pool size (e.g., 50% or less)"
- **Google SRE retries and jitter.** Google SRE says automatic retries should use randomized exponential backoff and be limited per request.  
  "Always use randomized exponential backoff when scheduling retries."

## https://www.brendangregg.com/usemethod.html
- **USE method utilization and queueing.** Brendan Gregg's USE method page says utilization beyond about 70% can begin to be a problem because queueing delays become more frequent, but it gives no M/M/1 formula.  
  "High utilization (eg, beyond 70%) can begin to be a problem for a couple of reasons:"
- **USE method saturation.** Gregg defines saturation as the degree to which a resource has extra work it cannot service, often queued, and says any non-zero saturation can be a problem.  
  "saturation: the degree to which the resource has extra work which it can't service, often queued"

## Could NOT be confirmed: don't state these as fact
- Item 1 Little's law: no URL was fetched; the MIT John Little chapter and the university course page were not located from the given links, and I did not guess URLs.
- Item 2 M/M/1 formula (response time = service time / (1 - utilisation)) and the sharp-growth statement: not found on the USE method page; the Google SRE book chapters on monitoring or overload were not fetched.
- Item 3 the 1-in-100 slow servers / 100-server fan-out example: not in the Tail at Scale abstract on research.google/pubs (the full text is behind a download link). cacm.acm.org returned HTTP 403, a permanent failure, so it was not retried.
- Item 4 Colin Scott interactive latency page (https://colin-scott.github.io/personal_website/research/interactive_latency.html): fetched, but its values are computed by JavaScript and do not appear in the static text, so no numbers were confirmed from it. The gist covers the same items.
- Item 4 memory read: the gist lists 'Main memory reference 100 ns'; no separate 'memory read' line was found beyond that.
- Item 6 request collapsing / coalescing or thundering herd: the Cloudflare revalidation page (https://developers.cloudflare.com/cache/concepts/revalidation/) does not mention request collapsing or coalescing. Meta's 'Scaling Memcache at Facebook' paper (leases) was not fetched.
- Item 7 AWS API Gateway default account-level rate and burst numbers: the throttling page refers to the quotas page for numbers, which was not fetched.
- Item 5 MDN stale-if-error browser support: the MDN page says the request-side stale-if-error is not supported by any browser, but I did not confirm support for the response directive.

## https://en.wikipedia.org/wiki/Little%27s_law
- **Little's law.** The Wikipedia article states Little's law as L = λW, where L is the long-term average number in a stationary system, λ the effective arrival rate, and W the average time in the system.  
  "Expressed algebraically the law is L=λW."
- **Little's law.** The only condition the page gives for Little's law is that the system be ergodic.  
  "The only requirement is that the system be ergodic."
- **Little's law.** The page gives a worked example: a mean of 10 jobs in the system and a throughput of 50 per second yield a mean response time of 0.2 seconds.  
  "The mean response time is calculated as 0.2 seconds = 10 / 50 per second."

## https://en.wikipedia.org/wiki/M/M/1_queue
- **M/M/1 queue stability and utilisation.** The M/M/1 page defines utilization as ρ = λ/μ and requires ρ < 1 for the queue to be stable.  
  "We write ρ = λ/μ for the utilization of the buffer and require ρ < 1 for the queue to be stable."
- **M/M/1 queue average number in system.** The M/M/1 page gives the average number of customers in the system as ρ/(1 − ρ).  
  "Thus the average number of customers in the system is ρ/(1 − ρ)"
- **M/M/1 queue response time.** The M/M/1 page says the average response time, computed with Little's law, is 1/(μ − λ), and the average waiting time is ρ/(μ − λ).  
  "can be computed using Little's law as 1/(μ − λ)"

## https://sre.google/sre-book/handling-overload/
- **Google SRE per-customer limits.** The SRE chapter says service owners define per-customer quotas according to negotiated agreements, so that only misbehaving customers get errors during global overload.  
  "define per-customer quotas according to these agreements"
- **Google SRE criticality.** The SRE chapter says a request has one of four criticality values, and CRITICAL is the default for requests from production jobs.  
  "The default value for requests sent from production jobs."
- **Google SRE criticality.** The SRE chapter lists SHEDDABLE_PLUS as the default for batch jobs.  
  "This is the default for batch jobs, which can retry requests minutes or even hours later."
- **Google SRE client-side throttling.** The SRE chapter says each client keeps request and accept counts for the last two minutes and may keep issuing requests until requests is K times accepts, with K given as 2 as the preferred multiplier.  
  "Clients can continue to issue requests to the backend until requests is K times as large as accepts."
- **Google SRE client-side throttling.** The SRE chapter states that the 2x multiplier is generally preferred, and that the window is the last two minutes of client history.  
  "We generally prefer the 2x multiplier."
- **Google SRE retry budgets.** The SRE chapter says there is a per-request retry budget of up to three attempts.  
  "we implement a per-request retry budget of up to three attempts."
- **Google SRE retry budgets.** The SRE chapter says a per-client retry budget allows retries only while the retry ratio is below 10%.  
  "A request will only be retried as long as this ratio is below 10%."
- **Google SRE retry growth.** The SRE chapter says the worst-case request growth from retries is just below 3X, which the 10% per-client retry budget reduces to about 1.1x in the general case.  
  "reduces the growth to just 1.1x in the general case"
- **Google SRE overload retries.** The SRE chapter says that if a large subset of backend tasks is overloaded, requests should not be retried and errors should go back to the caller.  
  "requests should not be retried and errors should bubble up all the way to the caller"

## https://en.wikipedia.org/wiki/Cache_stampede
- **Cache stampede definition.** The Wikipedia article defines a cache stampede as a cascading failure under very high load in parallel systems with caching.  
  "can occur when massively parallel computing systems with caching mechanisms come under a very high load"
- **Cache stampede example.** The article's example says a 3-second render with 10 requests per second means 30 processes recompute the page at once when the cache entry expires.  
  "we have 30 processes simultaneously recomputing the rendering of the page"
- **Cache stampede locking.** The Wikipedia article describes locking so that only the process that acquires the key lock on a cache miss recomputes the value.  
  "recompute it only if it acquires it."
- **Cache stampede locking options.** The article lists keeping a stale item in the cache as one option for processes that do not get the lock.  
  "Keep a stale item in the cache to be used while the new value is recomputed"
- **Cache stampede early recomputation.** The article describes probabilistic early expiration, where each process may recompute before expiry, and says beta=1 works well in practice.  
  "setting beta=1 works well in practice"

## https://en.wikipedia.org/wiki/Thundering_herd_problem
- **Thundering herd definition.** The Wikipedia article defines the thundering herd problem as processes or threads waking together when a large number of them are simultaneously awakened.  
  "when a large number of processes or threads are simultaneously awakened"
- **Thundering herd jitter.** The article says jitter in retry intervals is used to break client synchronization and avoid collisions.  
  "jitter can be purposefully introduced in order to break the synchronization across the clients"

## https://nginx.org/en/docs/http/ngx_http_proxy_module.html
- **NGINX proxy_cache_lock.** The NGINX docs give the default of proxy_cache_lock as off, and say that when on, only one request at a time populates a new cache element.  
  "only one request at a time will be allowed to populate a new cache element"
- **NGINX proxy_cache_lock.** The NGINX docs list the directive as proxy_cache_lock off by default, with context http, server, location, and it appeared in version 1.1.12.  
  "Default: proxy_cache_lock off; Context: http, server, location"
- **NGINX proxy_cache_lock_timeout.** The NGINX docs give the default of proxy_cache_lock_timeout as 5s and say that when it expires, the request goes to the proxied server but the response is not cached.  
  "When the time expires, the request will be passed to the proxied server, however, the response will not be cached."
- **NGINX proxy_cache_lock_age.** The NGINX docs give the default of proxy_cache_lock_age as 5s and say that after that time one more request may be passed to the proxied server.  
  "one more request may be passed to the proxied server"
- **NGINX proxy_cache_use_stale.** The NGINX docs give the default of proxy_cache_use_stale as off and say the updating parameter allows a stale cached response while it is being updated.  
  "the updating parameter permits using a stale cached response if it is currently being updated"
- **NGINX proxy_next_upstream.** By default nginx tries the next server after an error or a timeout. A 500, 502, 503, 504 or 429 only counts as a failed attempt if it's listed, and a 403 or 404 never does. Read on 2026-12-25.  
  "are considered unsuccessful attempts only if they are specified in the directive."
- **NGINX and requests that change something.** A POST, LOCK or PATCH that has already been sent isn't passed on to the next server, unless `non_idempotent` is listed. Read on 2026-12-25.  
  "are not passed to the next server if a request has been sent to an upstream server"

## https://nginx.org/en/docs/http/ngx_http_upstream_module.html
- **NGINX max_fails and fail_timeout.** One failed attempt within 10 seconds is enough, unless you change either number, and then the server is left out for those 10 seconds. What counts as failed is up to `proxy_next_upstream`. Read on 2026-12-25.  
  "What is considered an unsuccessful attempt is defined by the"

## https://en.wikipedia.org/wiki/Token_bucket
- **Token bucket mechanics.** The Wikipedia article says a token is added every 1/r seconds and the bucket holds at most b tokens.  
  "A token is added to the bucket every 1/r seconds."
- **Token bucket mechanics.** The article says the bucket can hold at most b tokens, and a token arriving at a full bucket is discarded.  
  "The bucket can hold at the most b tokens."
- **Token bucket long-run rate.** The article says that over the long run conforming output is limited by the token rate r.  
  "Over the long run the output of conformant packets is limited by the token rate, r."

## https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
- **AWS API Gateway throttling.** The API Gateway page says it throttles with the token bucket algorithm, where a token counts for a request.  
  "API Gateway throttles requests to your API using the token bucket algorithm, where a token counts for a request."
- **AWS API Gateway throttling.** The API Gateway page says the throttling rate is the rate at which tokens are added and the throttling burst is the bucket capacity; it gives no numeric defaults or worked example.  
  "You can also specify a *throttling burst*, which is the capacity of the token bucket."

## https://docs.aws.amazon.com/AWSEC2/latest/APIReference/throttling.html
- **AWS EC2 API token bucket.** The EC2 API page says throttling applies per AWS account on a per-Region basis and uses the token bucket algorithm.  
  "Amazon EC2 throttles EC2 API requests for each AWS account on a per-Region basis."
- **AWS EC2 API worked example.** The EC2 page's worked example for DescribeHosts says a bucket of 100 tokens refilled at 20 tokens per second takes 5 seconds to refill from empty if idle.  
  "This means that an empty bucket reaches its maximum capacity after 5 seconds if no requests are made during that time."
- **AWS EC2 API worked example.** The EC2 page says the DescribeHosts bucket is 100 tokens with a refill rate of 20 tokens per second, and that 100 requests in one second empty it.  
  "The bucket is then refilled by 20 tokens every second, until it reaches its maximum capacity of 100 tokens."
- **AWS EC2 API limits table.** The EC2 page's table gives mutating actions a bucket maximum of 50 and refill rate of 5, and non-mutating actions a maximum of 100 and refill rate of 20.  
  "Mutating actions | All mutating API actions that are not"
- **AWS EC2 resource token bucket.** The EC2 page says the resource token bucket for RunInstances is 1000 tokens with a refill rate of two tokens per second.  
  "the resource token bucket size for RunInstances is 1000 tokens, and the refill rate is two tokens per second"

## https://learn.microsoft.com/en-us/azure/networking/azure-network-latency
- **Azure latency dataset date.** The Azure page says its current latency dataset dates from July 30, 2026, covering the 30-day period ending that day, and its front matter shows updated_at 2026-12-16.  
  "The current dataset dates from July 30, 2026 and covers the 30-day period ending on July 30, 2026."
- **Azure latency units and metric.** The Azure page says the values are P50 round-trip times in milliseconds and that the P50 is the median.  
  "Latency values are in milliseconds (ms)."
- **Azure latency directionality.** The Azure page says each latency value is directional, so the reverse direction can differ.  
  "Each latency value is directional."
- **Azure latency East US to West Europe.** On the Azure Western Europe table, the East US source row gives 83 ms to West Europe (round-trip P50, dataset dated July 30, 2026).  
  "| East US | 90 | 88 | 84 | 81 | 98 | 90 | 83 |"
- **Azure latency East US to West US.** On the Azure West US table, the East US source row gives 69 ms to West US.  
  "| East US | 52 | 69 | 71 | 58 |"
- **Azure latency Japan East to Japan West.** On the Azure Japan table, the Japan East source row gives 11 ms to Japan West.  
  "| Japan East |  | 11 |"
- **Azure latency Australia East to Australia Southeast.** On the Azure Australia/NZ table, the Australia East source row gives 15 ms to Australia Southeast.  
  "| Australia East | 8 | 8 |  | 15 | 28 |"

## https://sre.google/sre-book/service-level-objectives/
- **Percentiles versus averages.** The SLO chapter says the mean and median cannot be assumed equal for computing data.  
  "we cannot assume that the mean and the median are the same"
- **Percentiles versus averages.** The SLO chapter says that averaging latencies can hide a long tail, with most requests fast and some much slower.  
  "it's entirely possible for most of the requests to be fast, but for a long tail of requests to be much, much slower"
- **Percentiles versus averages.** The SLO chapter's Figure 4-1 text says a typical request takes about 50 ms while 5% of requests are 20 times slower.  
  "although a typical request is served in about 50 ms, 5% of requests are 20 times slower!"
- **Percentiles versus averages.** The SLO chapter says Google generally prefers percentiles to the mean for work with latency.  
  "We generally prefer to work with percentiles rather than the mean"
- **SLO example targets.** The SLO chapter gives multiple-target examples such as 90% of Get calls under 1 ms, 99% under 10 ms, and 99.9% under 100 ms.  
  "99.9% of Get RPC calls will complete in less than 100 ms."

## https://sre.google/sre-book/monitoring-distributed-systems/
- **Monitoring tail latency.** The monitoring chapter says an average latency of 100 ms at 1,000 requests per second can still leave 1% of requests taking about 5 seconds.  
  "1% of requests might easily take 5 seconds"
- **Monitoring tail latency.** The monitoring chapter says the 99th percentile response time over a small window can be an early saturation signal.  
  "can give a very early signal of saturation"
- **Monitoring saturation.** The monitoring chapter says many systems degrade before reaching 100% utilization, so a utilization target is essential.  
  "many systems degrade in performance before they achieve 100% utilization"

## Could NOT be confirmed: don't state these as fact
- Wikipedia M/M/1 queue, explicit statement that waiting grows sharply as utilisation approaches 1: the page gives the formulas and a heavy-traffic note, but I did not see that wording. The auto-summary for that page said the formulas were missing, but they are in the verbatim text, so I used the verbatim text.
- Wikipedia Queueing theory page: not fetched (optional in the request).
- AWS API Gateway throttling page (https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html): no numeric defaults or worked example. The EC2 page (https://docs.aws.amazon.com/AWSEC2/latest/APIReference/throttling.html) supplied the numeric example instead.
- Google SRE Handling Overload: the client request rejection probability formula is an image on the page and its text is not readable here, so I did not report it.
- Wikipedia Thundering herd problem page: covers the definition and jitter, but does not mention locking or early recomputation; those come from the Cache stampede page.
- NGINX proxy module: the verbatim text contains proxy_cache_lock, proxy_cache_lock_age, proxy_cache_lock_timeout and proxy_cache_use_stale, even though the auto-summary said they were absent. I used the verbatim text. The remaining part of the page was not read.
- Azure latency: the page gives values for many region pairs; I reported only four. The page's own statement that the tables are not a full list of regions is in the page.
- Azure latency: the page says the tables are updated every 6 to 9 months, which I did not fetch as a separate fact.
