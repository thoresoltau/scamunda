import type { Question } from '../../types';

export const EXTENSIONS_QUESTIONS: Question[] = [
  {
    id: 'ext-01',
    domain: 'extensions',
    topic: 'Zeebe Architecture: Partitions & Raft Quorum',
    difficulty: 'hard',
    prompt:
      'You run a 3-broker Zeebe cluster with `replicationFactor = 3` and `partitionsCount = 6`. Broker 2 crashes hard and stays offline. What is the impact on processing?',
    options: [
      {
        label: 'A',
        text: 'All 6 partitions stop accepting writes because `replicationFactor = 3` requires all 3 replicas to acknowledge every command.',
        rationale:
          'Wrong. Raft requires a **majority quorum** (`floor(RF/2) + 1` = 2 of 3), not unanimous agreement.',
      },
      {
        label: 'B',
        text: 'Partitions whose leader was on Broker 2 elect a new leader on Broker 1 or Broker 3, and all 6 partitions keep processing normally because quorum (2 of 3) is intact.',
        rationale:
          'Correct. With `RF = 3`, quorum is 2. Losing 1 broker triggers Raft leader re-election for any partitions Broker 2 led, and all 6 partitions remain fully available for reads and writes.',
      },
      {
        label: 'C',
        text: 'Two partitions go offline until Broker 2 recovers, while the other 4 keep running.',
        rationale:
          'Wrong. Every partition has replicas on all 3 brokers (`RF = 3`), so losing 1 broker leaves 2 replicas for every single partition.',
      },
      {
        label: 'D',
        text: 'The Zeebe Gateway fails over to an in-memory buffer and stops routing to any partition until Broker 2 rejoins.',
        rationale:
          'Wrong. The stateless Gateway updates its topology view via gossip and immediately routes commands to the newly elected partition leaders.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing replicationFactor with unanimous commit or assuming a dead broker takes down its partitions permanently.',
      reality: 'Raft needs strict majority quorum (floor(RF/2)+1). With RF=3, 1 broker failure triggers leader failover with zero partition downtime; losing 2 brokers breaks quorum.',
    },
  },
  {
    id: 'ext-02',
    domain: 'extensions',
    topic: 'Zeebe Exporters & Disk Exhaustion',
    difficulty: 'brutal',
    prompt:
      'Elasticsearch goes down for 12 hours while your Zeebe cluster continues processing high-throughput workflows. Which failure mode will eventually hit your Zeebe brokers, and why?',
    options: [
      {
        label: 'A',
        text: 'Nothing happens to Zeebe; Exporters are fire-and-forget and drop events after a 60-second buffer.',
        rationale:
          'Wrong. Zeebe Exporters guarantee at-least-once delivery—they do NOT silently drop records.',
      },
      {
        label: 'B',
        text: 'Brokers cannot compact/delete log segments that have not yet been acknowledged by the Elasticsearch Exporter, so broker disk fills up until Zeebe hits disk watermark and pauses processing.',
        rationale:
          'Correct! Crucial operational architecture rule: a broker only compacts/deletes log segments up to the lowest exported position across all enabled exporters. A stalled exporter pins the log tail and eventually fills broker disks.',
      },
      {
        label: 'C',
        text: 'The Zeebe Gateway immediately rejects new `CreateProcessInstance` calls with `EXPORTER_UNAVAILABLE`.',
        rationale:
          'Wrong. Exporters are strictly asynchronous off the hot execution path—ES outages do not immediately stop Zeebe execution until disk limits are reached.',
      },
      {
        label: 'D',
        text: 'Operate automatically falls back to reading directly from RocksDB inside the Zeebe brokers.',
        rationale:
          'Wrong. Operate/Tasklist/Optimize NEVER query broker RocksDB directly; they depend on the exported secondary storage (Elasticsearch/OpenSearch).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Exporters either synchronously block every command OR silently drop records when downstream storage dies.',
      reality: 'Exporters are async but at-least-once: brokers cannot delete unexported log segments, so a stalled exporter eventually causes broker disk exhaustion.',
    },
  },
  {
    id: 'ext-03',
    domain: 'extensions',
    topic: 'Job Workers: Streaming vs Polling',
    difficulty: 'hard',
    prompt:
      'You enable **Job Streaming** (`streamEnabled = true`) on a Camunda 8.8 Job Worker. Why should you STILL keep polling active (which the SDK does by default), and how do streaming and polling interact?',
    options: [
      {
        label: 'A',
        text: 'Job Streaming only pushes **newly created** jobs; jobs that already existed before the stream opened (or failed/timed out earlier) are picked up by polling.',
        rationale:
          'Correct. Classic exam detail! A job stream pushes freshly created jobs in real time (near-zero latency, no poll storms), while polling sweeps pre-existing, retried, or previously timed-out jobs that weren’t pushed onto an open stream.',
      },
      {
        label: 'B',
        text: 'Job Streaming only works over the Orchestration Cluster REST API, whereas polling is required for gRPC.',
        rationale:
          'Wrong—literally inverted! Job Streaming is a **gRPC-only** server-streaming feature; REST workers use long-polling (`POST /v2/jobs/activation`).',
      },
      {
        label: 'C',
        text: 'Streaming pushes job headers only; polling is required to fetch process variables.',
        rationale:
          'Wrong. Streamed `ActivatedJob` payloads include the full variables (filtered by `fetchVariables` if set).',
      },
      {
        label: 'D',
        text: 'Polling is strictly deprecated when streaming is enabled and causes duplicate job activation if left on.',
        rationale:
          'Wrong. Zeebe locks activated jobs atomically on the partition; streaming and polling never double-activate the same unlocked job.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Job Streaming delivers old/backlog jobs or works over REST.',
      reality: 'Job Streaming is gRPC-only and only pushes newly created jobs in real time; keep polling enabled to pick up pre-existing, retried, and timed-out jobs.',
    },
  },
  {
    id: 'ext-04',
    domain: 'extensions',
    topic: 'Job Worker Lock Timeout & Duplicate Execution',
    difficulty: 'brutal',
    prompt:
      'A Job Worker activates a `generate-pdf` job with `timeout = 30s` and `retries = 3`. The PDF takes 45 seconds to render. At t=35s, a second worker instance picks up the exact same job. At t=45s, Worker 1 calls `completeJob(jobKey)`. What happens?',
    options: [
      {
        label: 'A',
        text: 'Worker 1’s `completeJob` is rejected with `FAILED_PRECONDITION` because Worker 2 now holds the lock.',
        rationale:
          'Wrong! Zeebe job locks are NOT fencing tokens checked against worker identity. If the job is still in `ACTIVATED` state (now locked by Worker 2), Worker 1’s `completeJob(jobKey)` SUCCEEDS! Then Worker 2’s later `completeJob(jobKey)` fails with `NOT_FOUND`.',
      },
      {
        label: 'B',
        text: 'Worker 1’s `completeJob` succeeds (advancing the process), Worker 2 finishes 35 seconds later and gets `NOT_FOUND`, and you just executed non-idempotent side effects twice.',
        rationale:
          'Correct! Brutal distributed-systems reality in Zeebe: `timeout` only releases the job back to `ACTIVATABLE` so another worker can activate it—it does NOT decrement `retries`, and `completeJob` only requires the job to exist and be active, not that the caller is the latest lock holder. Always set `timeout > max job duration` (or update timeout) and make workers idempotent.',
      },
      {
        label: 'C',
        text: 'At t=30s, Zeebe decrements `retries` to 2 and cancels Worker 1’s execution via gRPC.',
        rationale:
          'Wrong on both counts: job lock expiration does NOT decrement `retries`, and Zeebe cannot remotely kill your worker thread.',
      },
      {
        label: 'D',
        text: 'Zeebe merges both workers’ variable outputs when both call `completeJob`.',
        rationale:
          'Wrong. A job can only complete once; the second `completeJob` is rejected with `NOT_FOUND`.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming job lock timeout decrements retries or acts as a strict fencing token rejecting the slow worker.',
      reality: 'Lock timeout does NOT decrement retries and Zeebe does not verify worker identity on completeJob—whichever worker completes first wins, and the second gets NOT_FOUND. Size timeouts properly and design idempotently.',
    },
  },
  {
    id: 'ext-05',
    domain: 'extensions',
    topic: 'failJob Retries & retryBackoff',
    difficulty: 'hard',
    prompt:
      'Your worker catches a transient `429 Too Many Requests` with `Retry-After: 30`. You call `failJob` passing `retries = job.getRetries() - 1` and `retryBackoff = Duration.ofSeconds(30)`. What happens if `job.getRetries()` was `1`?',
    options: [
      {
        label: 'A',
        text: 'Zeebe waits 30 seconds, then retries the job one final time.',
        rationale:
          'Wrong. `1 - 1 = 0`. Once `retries` hits `0`, Zeebe ignores `retryBackoff` and immediately raises an incident.',
      },
      {
        label: 'B',
        text: 'Because `retries` becomes `0`, Zeebe immediately raises an incident (ignoring `retryBackoff`) and halts the token until an operator updates retries and resolves the incident.',
        rationale:
          'Correct. `retryBackoff` only delays reactivation when the new `retries` count is `> 0`. At `retries = 0`, the incident is created right away.',
      },
      {
        label: 'C',
        text: 'Zeebe automatically decrements `retries` itself, so passing `job.getRetries() - 1` decrements it twice.',
        rationale:
          'Wrong. Zeebe does NOT auto-decrement retries on `failJob`—the client explicitly passes the new remaining retry count (though high-level SDKs like Spring Zeebe auto-compute `retries - 1` when an uncaught exception is thrown).',
      },
      {
        label: 'D',
        text: 'The job is sent to a Dead Letter Queue topic in Kafka.',
        rationale:
          'Wrong. Zeebe has no Kafka DLQ; failed jobs with 0 retries become Incidents in Operate.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking retryBackoff delays incident creation when retries=0, or that Zeebe auto-decrements retries in raw failJob calls.',
      reality: 'failJob takes the explicit remaining retries count. When retries > 0, retryBackoff delays re-activation; when retries == 0, an incident fires immediately.',
    },
  },
  {
    id: 'ext-06',
    domain: 'extensions',
    topic: 'maxJobsActive & Worker Backpressure',
    difficulty: 'hard',
    prompt:
      'A Java Job Worker has `maxJobsActive = 32` and `fetchVariables = ["orderId"]`. Under load, it activates 32 jobs at once, processes them sequentially on 1 thread at 5 seconds per job, and `timeout = 30s`. What goes wrong?',
    options: [
      {
        label: 'A',
        text: 'Jobs #7 through #32 sit in the worker’s local queue past the 30s lock timeout before the thread even touches them, causing Zeebe to re-dispatch them to other workers.',
        rationale:
          'Correct. Classic throughput-tuning footgun! `maxJobsActive` locks ALL 32 jobs immediately on activation. If `maxJobsActive / concurrency * jobDuration > timeout`, queued jobs expire before execution even starts, causing duplicate work storms.',
      },
      {
        label: 'B',
        text: 'Zeebe pauses the lock timer for jobs waiting in the client SDK’s internal buffer until the handler method actually starts.',
        rationale:
          'Wrong. Zeebe has zero visibility into your client’s internal queue; the lock clock starts ticking the millisecond the broker emits `Job.ACTIVATED`.',
      },
      {
        label: 'C',
        text: '`fetchVariables = ["orderId"]` prevents the worker from writing any variable OTHER than `orderId` when completing the job.',
        rationale:
          'Wrong. `fetchVariables` only restricts which variables are sent TO the worker (great for bandwidth/memory); the worker can still return any new variables on completion.',
      },
      {
        label: 'D',
        text: 'Nothing goes wrong because the Zeebe client automatically extends locks every 10 seconds by default.',
        rationale:
          'Wrong. Automatic lock renewal is NOT enabled by default in Zeebe clients.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Cranking maxJobsActive high without matching worker concurrency and lock timeout.',
      reality: 'Lock timers start at broker activation, not handler invocation. Keep maxJobsActive aligned with concurrency so queued jobs never time out in-flight. Source: https://docs.camunda.io/docs/8.8/apis-tools/java-client/job-worker/',
    },
  },
  {
    id: 'ext-07',
    domain: 'extensions',
    topic: 'Orchestration Cluster API (Camunda 8.8)',
    difficulty: 'hard',
    c7Trap: true,
    prompt:
      'You are building a new backend service against Camunda 8.8 that needs to start process instances, complete Zeebe User Tasks, search active process instances, and resolve incidents. Which API strategy aligns with Camunda 8.8 architecture?',
    options: [
      {
        label: 'A',
        text: 'Use four separate component REST APIs: Zeebe gRPC for starting, Tasklist REST v1 for user tasks, and Operate REST v1 for querying and incidents.',
        rationale:
          'Wrong—that is the legacy pre-8.8 fragmented pattern. In Camunda 8.8, the Operate v1 and Tasklist v1 APIs are deprecated in favor of the unified Orchestration Cluster API.',
      },
      {
        label: 'B',
        text: 'Use the unified **Orchestration Cluster REST API** (`/v2/...`), with optional gRPC specifically if you need Job Streaming or high-throughput binary RPC for workers.',
        rationale:
          'Correct! Camunda 8.8 consolidates Zeebe, Operate, Tasklist, and Identity operations into the single **Orchestration Cluster API** (REST `/v2/...`), eliminating the old multi-API sprawl while keeping gRPC available for high-throughput job workers & job streaming.',
      },
      {
        label: 'C',
        text: 'Use the Zeebe gRPC API for everything, including searching historical process instances and incidents.',
        rationale:
          'Wrong. Zeebe gRPC is command-only (write path); it has never supported querying/searching process instances or incidents.',
      },
      {
        label: 'D',
        text: 'Use the Web Modeler API to deploy and run instances, and the Optimize API to query active incidents.',
        rationale:
          'Wrong. Web Modeler API manages design-time projects/files/versions; Optimize API is for analytics/KPIs, not operational incident triage.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming you still need separate Operate v1 + Tasklist v1 + Zeebe APIs in Camunda 8.8, or thinking Zeebe gRPC supports search queries.',
      reality: 'Camunda 8.8 unifies execution, user tasks, and operational queries under the Orchestration Cluster REST API (/v2/...); gRPC remains for command/job-streaming throughput.',
    },
  },
  {
    id: 'ext-08',
    domain: 'extensions',
    topic: 'Camunda 8 API Ecosystem Boundaries',
    difficulty: 'hard',
    prompt:
      'Your platform team wants a CI/CD pipeline to: (1) fetch the latest published BPMN XML from a Web Modeler file version, (2) deploy it to a cluster, and (3) create a new SaaS API client credential programmatically. Which APIs are required?',
    options: [
      {
        label: 'A',
        text: 'Orchestration Cluster API handles all three.',
        rationale:
          'Wrong. The Orchestration Cluster API executes/deploys/queries runtime artifacts, but does not manage Web Modeler design projects or Camunda Console SaaS cluster credentials.',
      },
      {
        label: 'B',
        text: '(1) Web Modeler API, (2) Orchestration Cluster API (or Zeebe gRPC `DeployResource`), and (3) Console / Admin API.',
        rationale:
          'Correct. Clean API boundary question straight out of the blueprint: Web Modeler API = design-time files/versions; Orchestration Cluster API = runtime deploy/execute/query; Administration / Console API = SaaS clusters, clients, IP allowlists, backups.',
      },
      {
        label: 'C',
        text: '(1) Optimize API, (2) Zeebe gRPC, and (3) Tasklist API.',
        rationale:
          'Wrong. None of those manage Web Modeler versions or SaaS cluster administration.',
      },
      {
        label: 'D',
        text: '(1) Git API only, because Web Modeler has no REST API; (2) Operate API; (3) Identity API.',
        rationale:
          'Wrong. Web Modeler has a full REST API for projects/files/versions, and Operate API never deploys BPMN resources.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Mixing up Orchestration Cluster API, Web Modeler API, Optimize API, and Console/Admin API.',
      reality: 'Design-time = Web Modeler API. Runtime deploy/run/tasks/search = Orchestration Cluster API (REST v2 / gRPC). Analytics = Optimize API. Cluster/Client provisioning = Console/Admin API.',
    },
  },
  {
    id: 'ext-09',
    domain: 'extensions',
    topic: 'FEEL: 1-Based Indexing & Negative Indices',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Given items = ["alpha", "beta", "gamma"]',
      code: '{ first: items[0], second: items[1], last: items[-1] }',
    },
    prompt:
      'What does Zeebe’s FEEL engine return for the context expression above?',
    options: [
      {
        label: 'A',
        text: '`{ first: "alpha", second: "beta", last: "gamma" }`',
        rationale:
          'Wrong! Every Java/JS/Python engineer falls for this once. FEEL lists are **1-based**, NOT 0-based.',
      },
      {
        label: 'B',
        text: '`{ first: null, second: "alpha", last: "gamma" }`',
        rationale:
          'Correct! FEEL is 1-based (`items[1] == "alpha"`), supports Python-style negative indexing from the end (`items[-1] == "gamma"`), and returns `null` for out-of-bounds index `0` instead of throwing an exception!',
      },
      {
        label: 'C',
        text: 'An incident is thrown (`INDEX_OUT_OF_BOUNDS`) because `items[0]` and `items[-1]` are invalid.',
        rationale:
          'Wrong. FEEL is null-safe on list indexing (`items[0]` -> `null`) and explicitly supports negative indices.',
      },
      {
        label: 'D',
        text: '`{ first: null, second: "alpha", last: null }`',
        rationale:
          'Wrong. Negative indices are valid in FEEL (`items[-1]` returns the last element).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Using 0-based indexing in FEEL or expecting an IndexOutOfBounds error.',
      reality: 'FEEL lists are 1-based (list[1] is first), negative indices count from the end (list[-1] is last), and list[0] silently returns null.',
    },
  },
  {
    id: 'ext-10',
    domain: 'extensions',
    topic: 'FEEL: null Propagation & Comparisons',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Given order = { total: 100 } (note: discount is missing)',
      code: 'order.total - order.discount > 50',
    },
    prompt:
      'This expression is used on an outgoing XOR gateway sequence flow (with a default flow also present). `order.discount` does not exist. What does FEEL evaluate it to, and what happens at the XOR gateway?',
    options: [
      {
        label: 'A',
        text: 'Evaluates to `true` (treating missing `order.discount` as `0`) and takes the conditional flow.',
        rationale:
          'Wrong. FEEL NEVER coerces `null` to `0` in arithmetic.',
      },
      {
        label: 'B',
        text: 'Evaluates to `false` (because `null > 50` is false) and takes the default flow.',
        rationale:
          'Wrong! `100 - null` evaluates to `null`, and `null > 50` evaluates to **`null`** (NOT `false`!).',
      },
      {
        label: 'C',
        text: 'Evaluates to `null`, causing Zeebe to raise an incident because XOR gateway conditions MUST evaluate to a boolean (`true` or `false`), even when a default flow exists.',
        rationale:
          'Correct! Brutal FEEL + Zeebe combo trap: `100 - null` -> `null`, `null > 50` -> `null`. Zeebe requires every evaluated gateway condition to be a strict boolean; `null` triggers an incident even if a default flow is modeled!',
      },
      {
        label: 'D',
        text: 'Evaluates to `100 > 50` -> `true` because FEEL ignores missing context keys in subtraction.',
        rationale:
          'Wrong. Missing context properties evaluate to `null`, which propagates through arithmetic and ordering comparisons.',
      },
    ],
    correctIndex: 2,
    trapSummary: {
      trap: 'Thinking null > 50 is false, or that a default flow rescues a condition that evaluates to null.',
      reality: 'Arithmetic or ordering comparisons with null return null (not false). A non-boolean gateway condition ALWAYS throws an incident—guard with `if order.discount != null` or `is defined()`. Source: https://docs.camunda.io/docs/8.8/components/concepts/incidents/',
    },
  },
  {
    id: 'ext-11',
    domain: 'extensions',
    topic: 'FEEL: not() vs Unary Tests & Short-Circuiting',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Evaluating a FEEL boolean expression',
      code: 'not(isApproved)',
    },
    prompt:
      'If `isApproved` is `null` (missing variable), what does `not(isApproved)` return in FEEL, and what does `false and (1 / 0 > 0)` return?',
    options: [
      {
        label: 'A',
        text: '`not(null)` returns `true`; `false and (1 / 0 > 0)` returns `false`.',
        rationale:
          'Wrong on `not(null)`! In FEEL’s three-valued logic, `not(null)` returns **`null`**, NOT `true`! (Only `not(false)` is `true`.)',
      },
      {
        label: 'B',
        text: '`not(null)` returns `null`; `false and (1 / 0 > 0)` returns `false`.',
        rationale:
          'Correct! FEEL uses ternary logic: `not(null)` -> `null`, `false and null` -> `false`, `true or null` -> `true`. Division by zero in FEEL evaluates to `null` (not a crash), and `false and anything` short-circuits to `false`.',
      },
      {
        label: 'C',
        text: '`not(null)` returns `false`; `false and (1 / 0 > 0)` throws a division-by-zero incident.',
        rationale:
          'Wrong on both. `not(null)` is `null`, and `1 / 0` in FEEL returns `null` rather than throwing.',
      },
      {
        label: 'D',
        text: 'Both return `null`.',
        rationale:
          'Wrong. In FEEL ternary logic, `false and null` is deterministically `false`.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Treating FEEL `not(x)` like JavaScript `!x` where null is falsy.',
      reality: 'FEEL has three-valued logic (true/false/null): `not(null)` is `null` (not true!). Use `isApproved != true` or `if is defined(isApproved) then not(isApproved) else true` if you need strict booleans.',
    },
  },
  {
    id: 'ext-12',
    domain: 'extensions',
    topic: 'FEEL: List Filtering & Context Projection',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Given items = [{ sku: "A", price: 10 }, { sku: "B", price: 50 }, { sku: "C", price: 30 }]',
      code: 'items[price >= 30].sku',
    },
    prompt:
      'What does `items[price >= 30].sku` evaluate to in Zeebe FEEL?',
    options: [
      {
        label: 'A',
        text: '`["B", "C"]`',
        rationale:
          'Correct! Filtering a list of contexts returns a list of matching contexts, and applying `.sku` to a list of contexts projects that field across every element, producing `["B", "C"]`.',
      },
      {
        label: 'B',
        text: '`"B"` (first matching element only)',
        rationale:
          'Wrong. Filter brackets always return a list (even for 1 match!). To get a single scalar, you’d index `[1]`.',
      },
      {
        label: 'C',
        text: '`null`, because you cannot use `.sku` on a list—you must write `for x in items[price >= 30] return x.sku`.',
        rationale:
          'Wrong. FEEL natively supports path projection on lists of contexts (`list.field`).',
      },
      {
        label: 'D',
        text: '`[{ sku: "B" }, { sku: "C" }]`',
        rationale:
          'Wrong. Path projection `.sku` extracts the values directly into a flat list `["B", "C"]`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming list.property is invalid in FEEL or that a filter returns a single item.',
      reality: 'FEEL list filters always return a list, and `.prop` on a list of contexts cleanly projects to a flat list of values.',
    },
  },
  {
    id: 'ext-13',
    domain: 'extensions',
    topic: 'Zeebe Architecture: Partition Routing & Message Correlation',
    difficulty: 'brutal',
    prompt:
      'How does Zeebe guarantee that a published message (`PublishMessage`) finds the right process instance subscription across a multi-partition cluster without broadcasting every message to every partition?',
    options: [
      {
        label: 'A',
        text: 'The Gateway queries Elasticsearch first to locate the process instance’s partition, then routes the message there.',
        rationale:
          'Wrong. Zeebe’s hot path NEVER queries Elasticsearch (which is eventually consistent and external to brokers).',
      },
      {
        label: 'B',
        text: 'Both the Message Subscription and the published Message are hashed by `correlationKey` to the same target partition; cross-partition inter-broker commands handle correlation when the process instance lives on another partition.',
        rationale:
          'Correct! Zeebe hashes `correlationKey` (`hash(correlationKey) % partitionCount`) so the message and the broker-side message subscription always land on the exact same partition—even if the process instance itself lives on a different partition (connected via inter-partition commands).',
      },
      {
        label: 'C',
        text: 'All messages are routed exclusively to Partition 1, which acts as the global correlation coordinator.',
        rationale:
          'Wrong. Partition 1 handles deployments/cluster-wide metadata distribution, NOT all message correlation (that would be a massive bottleneck).',
      },
      {
        label: 'D',
        text: 'The client SDK must explicitly specify `partitionId` when publishing messages.',
        rationale:
          'Wrong. Partitioning is completely transparent to clients; the Gateway hashes `correlationKey` automatically.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Partition 1 handles all messages or that the Gateway checks Elasticsearch to route messages.',
      reality: 'The Gateway deterministically hashes `correlationKey` to a partition so messages and subscriptions always meet on the same partition.',
    },
  },
  {
    id: 'ext-14',
    domain: 'extensions',
    topic: 'Zeebe Architecture: Embedded vs Standalone Gateway',
    difficulty: 'hard',
    prompt:
      'When scaling a production Camunda 8.8 cluster on Kubernetes, the **Embedded Gateway** is the default, also in the Helm charts. Which advantage would a **Standalone Gateway** have if you have a specific reason to run one?',
    options: [
      {
        label: 'A',
        text: 'Embedded Gateways do not support gRPC Job Streaming or the Orchestration Cluster REST API.',
        rationale:
          'Wrong. The embedded gateway exposes the same protocols; the difference is resource isolation and scaling.',
      },
      {
        label: 'B',
        text: 'Standalone Gateways are stateless, scale horizontally independently of Raft brokers, and isolate TLS/HTTP/gRPC connection load from stateful broker CPU/memory.',
        rationale:
          'Correct. Gateways hold no durable state—only gossip topology. Separating them lets you autoscale ingress connections without touching Raft quorum membership or starving broker RocksDB/log threads.',
      },
      {
        label: 'C',
        text: 'Embedded Gateways can only route requests to partitions hosted on that same broker.',
        rationale:
          'Wrong. An embedded gateway still participates in gossip and routes to any partition leader in the cluster.',
      },
      {
        label: 'D',
        text: 'Standalone Gateways are required to run Exporters.',
        rationale:
          'Wrong. Exporters run inside the **Brokers** (one exporter loop per partition leader), never on Gateways.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing where Exporters run (Brokers, not Gateways) or thinking embedded gateways only talk to local partitions.',
      reality: 'Since 8.8 the embedded gateway is the default and the recommended choice. Gateways are stateless routers; standalone gateways isolate network/TLS load and scale horizontally without disturbing stateful Raft brokers. Source: https://docs.camunda.io/docs/8.8/self-managed/components/orchestration-cluster/zeebe/zeebe-gateway/overview/',
    },
  },
  {
    id: 'ext-15',
    domain: 'extensions',
    topic: 'Job Worker Custom Headers vs Process Variables',
    difficulty: 'hard',
    prompt:
      'You are writing a reusable `send-notification` Job Worker shared across 15 different Service Tasks in multiple processes. Each task needs a static template ID (`"welcome_v2"`, `"invoice_due"`). Should you pass `templateId` as a **Task Header** (`<zeebe:taskHeaders>`) or a **Process Variable**, and why?',
    options: [
      {
        label: 'A',
        text: 'Process Variable via Input Mapping, because Task Headers are deprecated in Camunda 8.8.',
        rationale:
          'Wrong. Task Headers are first-class and idiomatic for static task-level configuration (and Element Templates rely heavily on them).',
      },
      {
        label: 'B',
        text: 'Task Header: it is scoped strictly to that BPMN element’s metadata, never pollutes the process instance variable state, and is read via `job.getCustomHeaders()`.',
        rationale:
          'Correct. Task Headers are static string key-value metadata attached to the task definition (perfect for worker config like HTTP method, templateId, or connector routing) without bloating process variable storage or risking name collisions. Caveat: headers are plain strings—NOT evaluated as FEEL!',
      },
      {
        label: 'C',
        text: 'Task Header, because Zeebe evaluates FEEL expressions inside Task Headers automatically before activating the job.',
        rationale:
          'Wrong! Massive exam trap: `<zeebe:taskHeaders>` values are **literal strings**, NOT FEEL-evaluated. If you need dynamic values, use `<zeebe:input>` mappings.',
      },
      {
        label: 'D',
        text: 'Process Variable, because Task Headers cannot be accessed via the Orchestration Cluster REST API.',
        rationale:
          'Wrong. Activated jobs return `customHeaders` in both gRPC and REST v2.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Task Headers evaluate FEEL expressions, or polluting process variables with static task config.',
      reality: 'Task Headers are static string metadata scoped to the task (no variable pollution), never FEEL-evaluated. Dynamic per-instance values belong in Input Mappings.',
    },
  },
  {
    id: 'ext-16',
    domain: 'extensions',
    topic: 'CreateProcessInstanceWithResult (Await Completion)',
    difficulty: 'hard',
    prompt:
      'Your synchronous REST endpoint calls `CreateProcessInstanceWithResult` (`awaitCompletion = true`, `requestTimeout = 10s`) on a process that contains a **User Task** waiting for human approval. What happens?',
    options: [
      {
        label: 'A',
        text: 'The call returns immediately as soon as the token pauses at the User Task, returning variables up to that wait state.',
        rationale:
          'Wrong. `CreateProcessInstanceWithResult` waits for the **entire process instance to complete**, not the first wait state.',
      },
      {
        label: 'B',
        text: 'The client request times out after 10s (`DEADLINE_EXCEEDED` / 504), while the process instance itself KEEPS RUNNING in Zeebe at the User Task.',
        rationale:
          'Correct! Exam trap: timing out an `awaitCompletion` RPC does NOT cancel or roll back the started process instance! The instance continues executing asynchronously in Zeebe.',
      },
      {
        label: 'C',
        text: 'Zeebe automatically rolls back and cancels the process instance when the 10s request timeout expires.',
        rationale:
          'Wrong. There is no rollback on client timeout; you just lost the synchronous HTTP/gRPC waiter.',
      },
      {
        label: 'D',
        text: 'Zeebe rejects the request immediately with `INVALID_ARGUMENT` because the BPMN model contains a User Task.',
        rationale:
          'Wrong. Zeebe does not inspect the model to forbid wait states on `awaitCompletion`—it happily lets you shoot yourself in the foot with a timeout.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming a timed-out CreateProcessInstanceWithResult cancels the process or returns at the first wait state.',
      reality: 'awaitCompletion waits for full process completion. If the request times out, the process instance STILL runs in Zeebe.',
    },
  },
  {
    id: 'ext-17',
    domain: 'extensions',
    topic: 'Zeebe Broker Backpressure (RESOURCE_EXHAUSTED)',
    difficulty: 'hard',
    prompt:
      'During a flash sale, your ingestion service receives gRPC `RESOURCE_EXHAUSTED` (HTTP `503` on REST) from the Zeebe Gateway. What triggered this, and what is the correct client-side response?',
    options: [
      {
        label: 'A',
        text: 'The broker ran out of RocksDB heap memory and is about to crash; immediately restart the broker pods.',
        rationale:
          'Wrong. `RESOURCE_EXHAUSTED` is healthy, deliberate **adaptive backpressure** protecting the broker from overload—restarting brokers during a traffic spike makes it 10x worse.',
      },
      {
        label: 'B',
        text: 'Zeebe’s adaptive backpressure limiter rejected the incoming command because in-flight partition requests exceeded sustainable throughput; the client should retry with **exponential backoff + jitter**.',
        rationale:
          'Correct! Zeebe uses adaptive backpressure (AIMD/Vegas limiters) to keep broker latency bounded under load rather than OOMing. Clients should back off with jitter and retry idempotently (and consider scaling partitions/brokers if sustained).',
      },
      {
        label: 'C',
        text: 'You exceeded the 60-second job lock timeout on a worker.',
        rationale:
          'Wrong. Job timeouts do not emit `RESOURCE_EXHAUSTED`.',
      },
      {
        label: 'D',
        text: 'Increase `maxJobsActive` to 10,000 on all workers to clear the queue faster.',
        rationale:
          'Wrong—cranking `maxJobsActive` increases payload/write pressure and causes lock timeout storms.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Treating RESOURCE_EXHAUSTED / 503 as a fatal bug or restarting brokers during backpressure.',
      reality: 'RESOURCE_EXHAUSTED is Zeebe’s adaptive backpressure protecting partition stability. Handle it with exponential backoff + jitter (and tune partitions/resources for sustained load). Source: https://docs.camunda.io/docs/8.8/apis-tools/orchestration-cluster-api-rest/orchestration-cluster-api-rest-overview/',
    },
  },
  {
    id: 'ext-18',
    domain: 'extensions',
    topic: 'Extending Job Lock Timeout Mid-Execution',
    difficulty: 'hard',
    prompt:
      'A video-transcoding Job Worker activates a job with initial `timeout = 60s`. Some 4K uploads take 10 minutes, while corrupt files fail in 2 seconds. You do NOT want a 15-minute static timeout (because a crashed worker would stall recovery for 15 minutes). What Zeebe API feature solves this cleanly?',
    options: [
      {
        label: 'A',
        text: 'Call **UpdateJobTimeout** (`PATCH /v2/jobs/:jobKey` / `newUpdateTimeoutCommand`) periodically as a heartbeat while transcoding is still alive.',
        rationale:
          'Correct! `UpdateJobTimeout` resets the job’s lock deadline from `now + newTimeout` while the worker is actively making progress—giving you fast failover on worker crashes AND zero premature lock expiration on legitimately long jobs.',
      },
      {
        label: 'B',
        text: 'Call `failJob` every 50 seconds with `retries = 3` to reset the timer.',
        rationale:
          'Wrong! Calling `failJob` immediately releases the job back to `ACTIVATABLE` so ANOTHER worker grabs it in parallel!',
      },
      {
        label: 'C',
        text: 'Use `UpdateJobRetries`—increasing retries automatically extends the lock timeout.',
        rationale:
          'Wrong. `UpdateJobRetries` only changes the remaining retry counter, never the lock deadline.',
      },
      {
        label: 'D',
        text: 'Zeebe forbids jobs running longer than 60 seconds; you must always use an async Message Catch Event.',
        rationale:
          'Wrong. While async request-reply via Message Catch Event is great for hours/days of waiting, `UpdateJobTimeout` explicitly supports heartbeat lock extension for long-running workers.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Setting huge static lock timeouts (slow crash recovery) or confusing UpdateJobRetries with UpdateJobTimeout.',
      reality: 'Use UpdateJobTimeout as a worker heartbeat for variable-length jobs—or switch to an async Send/Receive pattern for multi-hour external waits.',
    },
  },
  {
    id: 'ext-19',
    domain: 'extensions',
    topic: 'SetVariables API: local=true vs local=false',
    difficulty: 'brutal',
    prompt:
      'You call `SetVariables` targeting an active Embedded Subprocess’s `elementInstanceKey` with `{ "discount": 15 }` and `local = false` (the default). The root process ALREADY has `discount = 5`, while the embedded subprocess does NOT have a local `discount`. What happens?',
    options: [
      {
        label: 'A',
        text: 'Creates a new local `discount = 15` on the embedded subprocess, leaving root’s `discount = 5` untouched.',
        rationale:
          'Wrong! That ONLY happens when `local = true`!',
      },
      {
        label: 'B',
        text: 'Walks upward from the subprocess scope, finds `discount` on the root process scope, and overwrites root’s `discount` to `15`!',
        rationale:
          'Correct! With `local = false` (default), `SetVariables` propagates upward to the nearest enclosing scope that already defines that variable (or root if none does). Pass `local = true` ONLY when you want to force-create/update the variable strictly on that exact `elementInstanceKey` scope.',
      },
      {
        label: 'C',
        text: 'Rejects the command with `INVALID_ARGUMENT` because `discount` already exists in root.',
        rationale:
          'Wrong. Overwriting existing variables is the normal behavior of `SetVariables`.',
      },
      {
        label: 'D',
        text: '`SetVariables` can only target the root `processInstanceKey`, never a subprocess `elementInstanceKey`.',
        rationale:
          'Wrong. `SetVariables` accepts any active `elementInstanceKey` (process instance, subprocess, multi-instance body, activity).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming passing a subprocess elementInstanceKey to SetVariables automatically scopes the variable locally.',
      reality: 'SetVariables defaults to `local = false` (propagating up to the nearest owning scope or root). Set `local = true` to confine the write to that specific scope.',
    },
  },
  {
    id: 'ext-20',
    domain: 'extensions',
    topic: 'Spring Zeebe @JobWorker autoComplete Trap',
    difficulty: 'hard',
    codeSnippet: {
      language: 'java',
      label: 'Spring Boot Camunda 8 Worker',
      code: `@JobWorker(type = "ship-order")
public void handle(JobClient client, ActivatedJob job) {
  client.newCompleteCommand(job.getKey())
    .variables(Map.of("shipped", true))
    .send().join();
}`,
    },
    prompt:
      'What goes wrong at runtime with the `@JobWorker` method above (using default annotation attributes)?',
    options: [
      {
        label: 'A',
        text: 'Nothing—returning `void` tells Spring Zeebe that you completed the job manually.',
        rationale:
          'Wrong! `@JobWorker` has `autoComplete = true` by **DEFAULT**—even on `void` methods!',
      },
      {
        label: 'B',
        text: 'Because `autoComplete` defaults to `true`, Spring Zeebe tries to complete the job a SECOND time right after the method returns, logging a `NOT_FOUND` gRPC/REST error on every single execution!',
        rationale:
          'Correct! Famous Spring Zeebe footgun: `@JobWorker` defaults to `autoComplete = true`. Either return a `Map`/POJO and let Spring auto-complete it, OR set `@JobWorker(type = "ship-order", autoComplete = false)` whenever you manually call `complete`, `fail`, or `throwError` via `JobClient`.',
      },
      {
        label: 'C',
        text: 'The job is never completed because `.send().join()` is ignored inside `@JobWorker`.',
        rationale:
          'Wrong. Your manual `.send().join()` succeeds first; it’s the automatic second completion that fails with `NOT_FOUND`.',
      },
      {
        label: 'D',
        text: 'Spring Boot refuses to start the application when a `@JobWorker` injects `JobClient` with `autoComplete = true`.',
        rationale:
          'Wrong. It compiles and starts cleanly, then spams `NOT_FOUND` on every job at runtime.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Manually calling client.newCompleteCommand() inside @JobWorker without setting autoComplete = false.',
      reality: '@JobWorker defaults to autoComplete = true (even on void methods). Either return variables and let the SDK complete it, or explicitly set autoComplete = false.',
    },
  },
  {
    id: 'ext-21',
    domain: 'extensions',
    topic: 'FEEL: is defined(x) vs x != null',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Context A: { "flag": null }   vs   Context B: {} (flag omitted)',
      code: '{ defined: is defined(flag), notNull: flag != null }',
    },
    prompt:
      'What does Zeebe FEEL return for **Context A** (`{ "flag": null }`) vs. **Context B** (`{}`)?',
    options: [
      {
        label: 'A',
        text: 'Both Context A and Context B return `{ defined: false, notNull: false }`.',
        rationale:
          'Correct! Surprise FEEL exam edge case: in Camunda’s FEEL engine, `is defined(x)` returns `false` when `x` is absent **OR** when `x` evaluates to `null`! (To distinguish an explicit `null` key inside a context from a missing key, use `list contains(get entries(ctx).key, "flag")` or check context keys!)',
      },
      {
        label: 'B',
        text: 'Context A returns `{ defined: true, notNull: false }`; Context B returns `{ defined: false, notNull: false }`.',
        rationale:
          'Wrong—that’s what JavaScript devs expect (`"flag" in obj`), NOT what Camunda FEEL’s `is defined(x)` does! In FEEL, `is defined(null)` is `false`.',
      },
      {
        label: 'C',
        text: 'Context B throws a `NO_VARIABLE_FOUND` incident because `flag` does not exist.',
        rationale:
          'Wrong. `is defined(flag)` specifically suppresses the missing-variable warning and evaluates cleanly to `false`.',
      },
      {
        label: 'D',
        text: 'Context B returns `{ defined: false, notNull: null }`.',
        rationale:
          'Wrong. Equality/inequality with `null` in FEEL always returns a strict boolean (`null != null` is `false`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `is defined(flag)` returns `true` for `{ "flag": null }`.',
      reality: 'In Camunda FEEL, `is defined(x)` returns `false` for BOTH missing variables AND variables explicitly set to `null` (its main benefit is avoiding missing-variable warnings).',
    },
  },
  {
    id: 'ext-22',
    domain: 'extensions',
    topic: 'FEEL Context Merging & Key Precedence',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Merging two FEEL contexts',
      code: 'context merge([ { a: 1, b: 2 }, { b: 99, c: 3 } ])',
    },
    prompt:
      'What does `context merge([ { a: 1, b: 2 }, { b: 99, c: 3 } ])` return in Camunda 8 FEEL?',
    options: [
      {
        label: 'A',
        text: '`{ a: 1, b: 99, c: 3 }` — later contexts overwrite duplicate keys from earlier contexts.',
        rationale:
          'Correct! Just like `Object.assign({}, c1, c2)` in JS, `context merge` merges left-to-right so later entries override earlier keys (`b: 99`). Handy for updating nested process variable objects without losing sibling fields!',
      },
      {
        label: 'B',
        text: '`{ a: 1, b: 2, c: 3 }` — the first key wins.',
        rationale:
          'Wrong. Rightmost/later contexts win on key collision.',
      },
      {
        label: 'C',
        text: '`{ a: 1, b: [2, 99], c: 3 }` — duplicate keys are merged into a list.',
        rationale:
          'Wrong. `context merge` overwrites, never wraps into lists.',
      },
      {
        label: 'D',
        text: '`null` — duplicate keys are illegal in `context merge`.',
        rationale:
          'Wrong. Overriding defaults with updated keys is the #1 use case of `context merge` and `context put`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting how to safely update one field of a nested object in FEEL without wiping sibling fields.',
      reality: 'Use `context put(ctx, "key", val)` or `context merge([defaults, overrides])`—later keys win and original contexts remain immutable.',
    },
  },
  {
    id: 'ext-23',
    domain: 'extensions',
    topic: 'FEEL Zoned vs Local Date-Time Comparison',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Comparing two date-time values in FEEL',
      code: 'date and time("2026-06-01T10:00:00Z") > date and time("2026-06-01T09:00:00")',
    },
    prompt:
      'Notice the left side has a timezone (`Z`) and the right side has NO timezone (local date-time). What does Zeebe FEEL evaluate this comparison to?',
    options: [
      {
        label: 'A',
        text: '`true` — FEEL assumes UTC when a timezone is omitted.',
        rationale:
          'Wrong! FEEL NEVER guesses UTC for a timezone-less local date-time!',
      },
      {
        label: 'B',
        text: '`null` — comparing a date-time WITH a timezone against a date-time WITHOUT a timezone is undefined in FEEL and returns `null` (which will blow up an XOR gateway with an incident!).',
        rationale:
          'Correct! Brutal real-world Camunda 8 trap! `now()` returns a **zoned** date-time, so comparing `now() > date and time("2026-06-01T09:00:00")` (missing `Z` or offset!) silently evaluates to `null`! Always include explicit offsets/timezones (`Z`, `+02:00`, `@Europe/Berlin`) on both sides.',
      },
      {
        label: 'C',
        text: '`false` — incompatible types always evaluate ordering comparisons to `false`.',
        rationale:
          'Wrong. Incompatible ordering comparisons in FEEL return `null`, not `false`.',
      },
      {
        label: 'D',
        text: 'It converts the right side to the Zeebe broker’s OS timezone and compares.',
        rationale:
          'Wrong. Broker OS timezone is never implicitly injected into timezone-less date-time literals.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Comparing `now()` (zoned) against a local `date and time("2026-06-01T09:00:00")` (unzoned).',
      reality: 'Comparing zoned vs unzoned date-times returns `null` in FEEL (crashing gateways!). Always ensure both sides carry a timezone offset (`Z` or `+02:00`) or both omit it.',
    },
  },
  {
    id: 'ext-24',
    domain: 'extensions',
    topic: 'Zeebe Partition 1 Special Role',
    difficulty: 'hard',
    prompt:
      'In a 6-partition Zeebe cluster, process instances are distributed round-robin across Partitions 1–6. What special coordination responsibility does **Partition 1** uniquely hold?',
    options: [
      {
        label: 'A',
        text: 'Partition 1 handles ALL message correlations for the entire cluster.',
        rationale:
          'Wrong. Message correlations are hashed across ALL partitions by `correlationKey`.',
      },
      {
        label: 'B',
        text: 'Partition 1 is the **deployment & timer-start coordinator**: `DeployResource` commands land on Partition 1 (which distributes definitions to Partitions 2–6), and process instances started by Timer Start Events are always created on Partition 1.',
        rationale:
          'Correct! Partition 1 distributes deployments and creates the instances of Timer Start Events. `CreateProcessInstance` commands are spread round-robin. A message for a Message Start Event goes to the partition of its correlation key, and the instance is created there.',
      },
      {
        label: 'C',
        text: 'Partition 1 is the only partition that runs Exporters.',
        rationale:
          'Wrong. EVERY partition leader runs its own Exporter instance for its own log stream.',
      },
      {
        label: 'D',
        text: 'Partition 1 acts as the Raft leader for all other partitions.',
        rationale:
          'Wrong. Each partition is an independent Raft consensus group with its own leader distributed across brokers.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking all partitions are 100% symmetric OR thinking Partition 1 runs all exporters/messages.',
      reality: 'Partition 1 uniquely coordinates DeployResource distribution and creates the instances of Timer Start Events; runtime instances, jobs, messages, and exporters scale across all partitions. Source: https://docs.camunda.io/docs/8.8/components/zeebe/technical-concepts/partitions/',
    },
  },
  {
    id: 'ext-25',
    domain: 'extensions',
    topic: 'Orchestration Cluster Search API Eventual Consistency',
    difficulty: 'hard',
    prompt:
      'Your microservice starts a process via `POST /v2/process-instances` (gets back `processInstanceKey = 2251799813685249`) and **10 milliseconds later** calls `POST /v2/user-tasks/search` filtering by `processInstanceKey` to show the first User Task in your custom UI. It returns an empty list `[]`—even though the process already reached the User Task. Why?',
    options: [
      {
        label: 'A',
        text: 'Because `POST /v2/user-tasks/search` queries the asynchronously **exported secondary storage** (Elasticsearch/OpenSearch), which has a brief **eventual consistency lag** behind Zeebe’s write log.',
        rationale:
          'Correct! Classic CQRS architecture rule in Camunda 8: write commands hit Zeebe Raft partitions synchronously, whereas `/search` endpoints query exported secondary storage asynchronously. Expect milliseconds-to-seconds of export lag—design UIs with polling/retry, or push updates from a user task listener job worker, rather than assuming immediate read-after-write visibility!',
      },
      {
        label: 'B',
        text: 'Because Zeebe User Tasks are not created until a human opens Tasklist for the first time.',
        rationale:
          'Wrong. Zeebe creates the User Task immediately when the token enters the element.',
      },
      {
        label: 'C',
        text: 'Because `POST /v2/process-instances` does not start execution until `POST /v2/process-instances/:key/start` is called.',
        rationale:
          'Wrong. Creating a process instance starts execution immediately.',
      },
      {
        label: 'D',
        text: 'Because User Tasks are only searchable via gRPC, not the Orchestration Cluster REST API.',
        rationale:
          'Wrong. gRPC doesn’t even have search endpoints; Orchestration Cluster REST `/v2/user-tasks/search` is the exact right API—it’s just eventually consistent.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Expecting strict read-after-write consistency when calling `/v2/*/search` immediately after a Zeebe write command.',
      reality: 'Camunda 8 is CQRS: write commands commit to Zeebe Raft; search/query endpoints read from asynchronously exported secondary storage (eventual consistency).',
    },
  },
  {
    id: 'ext-26',
    domain: 'extensions',
    topic: 'Long-Polling requestTimeout on ActivateJobs',
    difficulty: 'hard',
    prompt:
      'Your custom Job Worker calls `ActivateJobs` in a tight loop with `requestTimeout = -1`. When the cluster is idle (no jobs available), what happens and how do you fix it?',
    options: [
      {
        label: 'A',
        text: 'Every request completes immediately and empty, so the worker keeps polling for nothing. Set `requestTimeout` to `0` (gateway default) or to a positive value to use **long polling**.',
        rationale:
          'Correct! A negative value disables long polling. With `0` the gateway uses its configured long-polling timeout (10 seconds by default), with a positive value it waits that long for a job.',
      },
      {
        label: 'B',
        text: 'A negative value means "wait forever until a job arrives". Set it to `0` to get an immediate answer.',
        rationale:
          'Wrong, it is the other way round. A value below `0` completes the request immediately, and `0` uses the long-polling timeout of the gateway.',
      },
      {
        label: 'C',
        text: '`requestTimeout` controls how long the job stays locked after activation.',
        rationale:
          'Wrong! Lock duration is `timeout`; long-poll wait duration is `requestTimeout`. Mixing these two up is a super common exam trap!',
      },
      {
        label: 'D',
        text: 'The gateway rejects the request, because `requestTimeout` must be at least 5 seconds.',
        rationale:
          'Wrong. There is no such minimum. A negative value is allowed and disables long polling.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking that `0` disables long polling, or confusing `requestTimeout` with `timeout` (how long an activated job stays locked).',
      reality: '`requestTimeout` > 0 = wait that long, 0 = gateway default, < 0 = no long polling. Source: https://docs.camunda.io/docs/8.8/apis-tools/zeebe-api/gateway-service/',
    },
  },
  {
    id: 'ext-27',
    domain: 'extensions',
    topic: 'Variables Passed in throwError Command',
    difficulty: 'brutal',
    prompt:
      'A worker throws a BPMN Error via `newThrowErrorCommand(jobKey).errorCode("DECLINED").variables(Map.of("declineReason", "INSUFFICIENT_FUNDS"))`. An Error Boundary Event on the Service Task catches `"DECLINED"`. The Service Task has an Output Mapping. A task later in the process needs `declineReason`. What do you have to know?',
    options: [
      {
        label: 'A',
        text: 'The Service Task’s Output Mapping runs first, then `declineReason` is merged into the aborted task.',
        rationale:
          'Wrong! When a BPMN Error interrupts a Service Task, the Service Task is **terminated**, so its Output Mappings do **NOT** execute!',
      },
      {
        label: 'B',
        text: 'The Service Task’s Output Mappings are SKIPPED. `declineReason` is passed to the **Error Boundary Event**, and an output mapping on that event merges it into the process instance.',
        rationale:
          'Correct! The error aborts the task, so its own output mappings do not run. The catching event gets the variables in its local scope. Define an output mapping there, for example `=declineReason` -> `declineReason`, or the later task will not see it.',
      },
      {
        label: 'C',
        text: '`throwError` does not support a `variables` payload—only `errorCode` and `errorMessage`.',
        rationale:
          'Wrong. `throwError` accepts `variables`, which are passed to the event that catches the error.',
      },
      {
        label: 'D',
        text: '`declineReason` is only visible in Operate’s incident log and cannot be read by downstream FEEL expressions.',
        rationale:
          'Wrong. The variable reaches the catching event. With an output mapping on that event, later tasks, forms and gateways can use it.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming that the task’s output mappings still run after `throwError`, or that error variables reach the parent scope on their own.',
      reality: '`throwError` skips the output mappings of the aborted task and passes its `variables` to the catching error event. Merge them with an output mapping on that event. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/error-events/',
    },
  },
  {
    id: 'ext-28',
    domain: 'extensions',
    topic: 'Start Instructions (Starting Mid-Process)',
    difficulty: 'hard',
    prompt:
      'You want an automated integration test (or a recovery script) to start a process instance directly at `Task_SendInvoice`—completely bypassing the Start Event and the first 4 tasks. How can you do this in Camunda 8 without modifying the BPMN diagram?',
    options: [
      {
        label: 'A',
        text: 'Pass **`startInstructions`** (`elementId = "Task_SendInvoice"`) in the `CreateProcessInstance` command along with the required variables.',
        rationale:
          'Correct! `CreateProcessInstance` accepts `startInstructions` (targeting one or more element IDs—activating before those elements and automatically activating enclosing subprocess scopes). Huge productivity weapon in tests and recovery!',
      },
      {
        label: 'B',
        text: 'You must start at the Start Event first, then call Process Instance Modification to cancel the first task and jump to `Task_SendInvoice`.',
        rationale:
          'Wrong—that races against workers picking up Task 1! `startInstructions` starts atomically at `Task_SendInvoice` without ever touching Task 1.',
      },
      {
        label: 'C',
        text: 'Add a second None Start Event wired to `Task_SendInvoice` and pass its ID.',
        rationale:
          'Wrong—a process cannot even have two None Start Events (and you don’t need to touch the BPMN!).',
      },
      {
        label: 'D',
        text: 'Starting mid-process is forbidden in Zeebe because every instance must begin at a Start Event.',
        rationale:
          'Wrong. `startInstructions` is a first-class feature of `CreateProcessInstance` in gRPC and Orchestration Cluster REST v2.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking you must run Tasks 1–4 (or race with Modification) just to test Task 5.',
      reality: 'Pass `startInstructions` in CreateProcessInstance to start atomically at any target element ID with your seeded variables.',
    },
  },
  {
    id: 'ext-29',
    domain: 'extensions',
    topic: 'FEEL String Functions & null Handling',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Building a CSV tag string in FEEL',
      code: 'string join(["urgent", null, "vip"], ", ")',
    },
    prompt:
      'What does `string join(["urgent", null, "vip"], ", ")` evaluate to in Zeebe FEEL?',
    options: [
      {
        label: 'A',
        text: '`"urgent, vip"` — `string join` skips `null` entries cleanly.',
        rationale:
          'Correct! Handy FEEL quirk: `string join` ignores `null` elements in the list (producing `"urgent, vip"`), whereas passing a non-string element like a number (`[1, 2]`) returns `null`!',
      },
      {
        label: 'B',
        text: '`"urgent, null, vip"`',
        rationale:
          'Wrong. Unlike JavaScript `String(null)`, FEEL’s `string join` filters out `null` entries rather than printing `"null"`.',
      },
      {
        label: 'C',
        text: '`null` — any `null` inside the list poisons `string join`.',
        rationale:
          'Wrong. `null` items are ignored; only non-string non-null values (like numbers/booleans) poison `string join` to `null`.',
      },
      {
        label: 'D',
        text: '`"urgent, , vip"`',
        rationale:
          'Wrong. It omits the `null` slot completely—no empty delimiter gap.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Guessing `string join` prints "null" or returns null on null list items.',
      reality: '`string join` skips `null` items (`"urgent, vip"`), but returns `null` if any item is a non-string type (like a number) unless converted with `string(...)`.',
    },
  },
  {
    id: 'ext-30',
    domain: 'extensions',
    topic: 'Camunda 8.8 Identity & Resource-Based Authorizations',
    difficulty: 'hard',
    prompt:
      'In Camunda 8.8 Self-Managed, your backend service authenticates via OIDC Client Credentials to call the Orchestration Cluster REST API (`POST /v2/process-instances`). It gets `HTTP 403 Forbidden` even though the JWT signature and audience are valid. What is the most likely cause in 8.8?',
    options: [
      {
        label: 'A',
        text: 'The client/user lacks the required **resource-based Authorization** (e.g., `CREATE_PROCESS_INSTANCE` on `PROCESS_DEFINITION` `*` or that specific process ID) configured in Orchestration Cluster Identity.',
        rationale:
          'Correct! Camunda 8.8 enforces fine-grained **Resource-Based Authorizations** directly inside the Orchestration Cluster (managed via Orchestration Cluster Identity / Roles / Groups / Mapping Rules). Valid OIDC authentication (`401` passed) without matching resource permissions yields `403 Forbidden`.',
      },
      {
        label: 'B',
        text: 'OIDC Client Credentials tokens only work for Zeebe gRPC; REST API requires Basic Auth.',
        rationale:
          'Wrong. Orchestration Cluster REST v2 natively supports OIDC Bearer JWTs (as well as Basic Auth when configured).',
      },
      {
        label: 'C',
        text: 'You must call `POST /v2/login` first to exchange the OIDC JWT for a Zeebe session cookie.',
        rationale:
          'Wrong. M2M Bearer JWTs are sent directly in `Authorization: Bearer <token>` with no login exchange.',
      },
      {
        label: 'D',
        text: 'Camunda 8.8 removed Identity and relies solely on Kubernetes NetworkPolicies.',
        rationale:
          'Wrong. Camunda 8.8 specifically splits Identity into Orchestration Cluster Identity (runtime RBAC/authorizations) and Management Identity (Web Modeler/Optimize/Console).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming a valid OIDC token automatically grants access to all processes in Camunda 8.8.',
      reality: 'Camunda 8.8 enforces fine-grained Resource-Based Authorizations in Orchestration Cluster Identity; valid JWT without explicit permissions returns 403.',
    },
  },
];
