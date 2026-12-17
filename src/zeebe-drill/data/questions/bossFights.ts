import type { Question } from '../../types';

export const BOSS_FIGHT_QUESTIONS: Question[] = [
  {
    id: 'boss-01',
    domain: 'extensions',
    topic: 'Job Streaming + Timeout + Concurrency + Parallel Overwrite',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'java',
      label: 'Spring Boot Worker on Parallel Branch A (Branch B sets `fraudChecked = true`)',
      code: `@JobWorker(type = "score-shipping", maxJobsActive = 64, timeout = 15_000, streamEnabled = true)
public Map<String, Object> scoreShipping(ActivatedJob job) {
  Map<String, Object> allVars = job.getVariablesAsMap();
  // Calls external carrier API: p50 = 4s, p95 = 18s (single-threaded pool size = 4)
  allVars.put("shippingQuote", carrierApi.quote((String) allVars.get("zip")));
  return allVars;
}`,
    },
    prompt:
      'In production under peak traffic, operations reports three simultaneous symptoms on this parallel workflow: (1) carrier API bills show duplicate quotes for the same order, (2) `fraudChecked = true` written by Branch B intermittently reverts to `false` right after Branch A completes, and (3) some older jobs from before a pod restart sit untouched for 45 seconds even though `streamEnabled = true`. Which root-cause diagnosis accounts for ALL THREE symptoms accurately in Zeebe?',
    options: [
      {
        label: 'A',
        text: '(1) `maxJobsActive = 64` with 4 threads and `timeout = 15s` queues jobs in-memory past their broker lock deadline AND p95=18s exceeds 15s, releasing locks to sibling pods without fencing; (2) returning `allVars` from `getVariablesAsMap()` blindly echoes stale `fraudChecked = false` over Branch B’s newer write; (3) Job Streaming only pushes newly created jobs, so pre-restart backlog relies on the polling interval.',
        rationale:
          'Correct! All three classic Zeebe worker failure modes chained into one production incident: lock expiration from undersized timeout + oversized client buffer (`maxJobsActive / threads * latency > timeout`), parallel overwrite from returning the full input variable map instead of `Map.of("shippingQuote", ...)`, and Job Streaming only pushing newly created jobs while pre-existing backlog waits for poll cycles.',
      },
      {
        label: 'B',
        text: '(1) `streamEnabled = true` disables broker job locking so multiple pods activate the same job; (2) Zeebe rejects `allVars` only when `fetchVariables` is omitted; (3) Job Streaming requires Orchestration Cluster REST v2 rather than gRPC.',
        rationale:
          'Wrong on all three: streaming still atomically locks jobs on the partition, Zeebe never rejects `allVars` (it silently overwrites!), and Job Streaming is gRPC-only.',
      },
      {
        label: 'C',
        text: '(1) `timeout = 15_000` is measured in minutes, so timeouts aren’t happening—duplicates are caused by `autoComplete = true`; (2) Branch B’s variables are isolated inside its own parallel scope; (3) restarting a pod permanently drops streamed jobs unless `retries` is bumped.',
        rationale:
          'Wrong: `timeout` is milliseconds (15s), parallel branches inside the same process share the root scope (no isolation!), and unlocked jobs are re-picked by polling without bumping retries.',
      },
      {
        label: 'D',
        text: '(1) Every `timeout` expiry decrements `retries` until an incident fires, causing duplicate calls; (2) returning `allVars` is required so Zeebe keeps existing variables; (3) disabling polling fixes the 45s backlog delay.',
        rationale:
          'Wrong: lock timeout does NOT decrement retries, returning omitted variables is NEVER required (Zeebe merges only keys you send), and disabling polling makes pre-restart backlog NEVER get picked up!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Missing how lock timeout, maxJobsActive, full input-map return, and Job Streaming backlog interact simultaneously.',
      reality: 'Size timeout > (queue wait + p99 work), set `fetchVariables`, return ONLY mutated keys (`Map.of(...)`), and keep polling active alongside gRPC Job Streaming for backlog/retried jobs.',
    },
  },
  {
    id: 'boss-02',
    domain: 'extensions',
    topic: 'FEEL Zoned vs Local DateTime + is defined() + Null Propagation',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'feel',
      label: 'XOR Gateway Condition (with a Default Flow modeled on the gateway)',
      code: `=is defined(slaDeadline) and (now() > date and time(slaDeadline)) and (not(isExempt))`,
    },
    prompt:
      'A process instance arrives at this XOR gateway with variables `{ "slaDeadline": "2026-01-01T09:00:00", "isExempt": null }`. Notice: `slaDeadline` has NO timezone offset (`Z` or `+02:00`), `isExempt` is explicitly `null`, and the XOR gateway has a marked Default Flow. Trace Zeebe’s exact `feel-scala` evaluation and outcome:',
    options: [
      {
        label: 'A',
        text: '`is defined(slaDeadline)` is `true`, `now() > date and time("2026-01-01T09:00:00")` evaluates to **`null`** (zoned vs. timezone-naive comparison!), `not(null)` evaluates to **`null`**, so the full `and` expression returns **`null`** — causing Zeebe to raise an **incident** instead of taking the Default Flow!',
        rationale:
          'Correct! Triple FEEL trap in one line: (1) `now()` is zoned while `"2026-01-01T09:00:00"` is local -> ordering comparison returns `null`; (2) `not(null)` returns `null` (three-valued logic); (3) `true and null and null` -> `null`; (4) a Default Flow NEVER catches a `null` condition—Zeebe raises an incident immediately!',
      },
      {
        label: 'B',
        text: 'Because `slaDeadline` is in the past and `isExempt` is `null` (falsy), `not(isExempt)` returns `true` and the token takes the conditional SLA-breach branch.',
        rationale:
          'Wrong on two counts: `now()` vs unzoned `date and time` returns `null` (never assumes UTC), and `not(null)` in FEEL is `null` (never `true`).',
      },
      {
        label: 'C',
        text: 'The expression evaluates to `null`, which Zeebe treats as `false` because a Default Flow is configured, routing the token safely down the Default Flow.',
        rationale:
          'Wrong! Default Flows ONLY trigger when all conditional flows evaluate to boolean `false`. A `null` (or non-boolean) condition ALWAYS triggers an incident.',
      },
      {
        label: 'D',
        text: '`is defined(slaDeadline)` returns `false` because `slaDeadline` is a string rather than a `date and time`, short-circuiting the `and` to `false` and taking the Default Flow.',
        rationale:
          'Wrong. `is defined(slaDeadline)` only checks whether the variable exists and is non-null—it returns `true` for the string `"2026-01-01T09:00:00"`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Combining `now()` with timezone-less date-time strings and `not(nullableBool)` inside an XOR condition expecting the Default Flow to save you.',
      reality: 'Zoned vs local date-time comparison = `null`; `not(null)` = `null`; `true and null` = `null`; non-boolean XOR condition = an incident even with a Default Flow. Fix: add timezone offset and write `isExempt != true`. Source: https://docs.camunda.io/docs/8.8/components/concepts/incidents/',
    },
  },
  {
    id: 'boss-03',
    domain: 'extensions',
    topic: 'Orchestration Cluster REST v2 Eventual Consistency + Multi-Tenant Worker + ThrowError',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'http',
      label: 'Backend BFF synchronous checkout flow (Camunda 8.8, Multi-Tenancy ON)',
      code: `1. POST /v2/process-instances  { "processDefinitionId": "checkout", "tenantId": "eu-west", "variables": { "cartId": "C-9" } }
   -> 200 OK { "processInstanceKey": "2251799813685901" }
2. (15ms later) POST /v2/user-tasks/search { "filter": { "processInstanceKey": "2251799813685901" } }
   -> 200 OK { "items": [] }`,
    },
    prompt:
      'Your BFF starts `checkout` under tenant `eu-west`. Task 1 is a fast Service Task (`validate-cart`), followed immediately by a Zeebe User Task (`Confirm Address`). Your `validate-cart` worker runs with `tenantIds = ["<default>"]`, AND your BFF calls `/v2/user-tasks/search` 15ms after starting the instance. Even if you fix the worker, why can Step 2 STILL return `items: []`, and what are BOTH bugs here?',
    options: [
      {
        label: 'A',
        text: 'Bug 1: A worker configured for `tenantIds = ["<default>"]` will NEVER activate jobs for `tenantId = "eu-west"` (strict tenant isolation in Zeebe), so the token stalls forever at `validate-cart`. Bug 2: Even after fixing `tenantIds = ["eu-west"]`, `POST /v2/user-tasks/search` reads from **asynchronously exported secondary storage** (CQRS eventual consistency), so querying 15ms later can legitimately race ahead of the exporter and return `[]`.',
        rationale:
          'Correct! Two real-world Camunda 8.8 production issues stacked together: multi-tenancy strictly isolates jobs by `tenantId`, AND `/v2/*/search` endpoints query asynchronously exported secondary storage (never broker RocksDB directly), requiring retry/backoff or push notifications (e.g. via a `creating` User Task Listener) rather than assuming instant read-after-write visibility.',
      },
      {
        label: 'B',
        text: 'Bug 1: `POST /v2/process-instances` does not accept `tenantId`—you must pass tenant in the BPMN XML; Bug 2: Zeebe User Tasks are only searchable after someone claims them in Tasklist.',
        rationale:
          'Wrong on both: REST v2 accepts `tenantId` (if authorized), and unassigned (`CREATED`) Zeebe User Tasks are searchable as soon as exported.',
      },
      {
        label: 'C',
        text: 'Bug 1: `validate-cart` needs `streamEnabled = false` for multi-tenancy; Bug 2: you should call Zeebe gRPC `SearchUserTasks` instead because gRPC reads strongly consistent RocksDB state.',
        rationale:
          'Wrong: Job Streaming works fine with multi-tenancy (just configure `tenantIds`), and Zeebe gRPC has NO search/query RPCs at all.',
      },
      {
        label: 'D',
        text: 'There is only one bug: the BFF forgot `awaitCompletion: true` on Step 1; adding `awaitCompletion: true` makes Step 1 pause and return the active User Task key as soon as the token reaches `Confirm Address`.',
        rationale:
          'Wrong! `awaitCompletion: true` waits for the **entire process instance to complete**, NOT the first User Task—it would just time out while the instance keeps running!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Overlooking multi-tenant worker isolation OR expecting instant read-after-write consistency from `/v2/*/search` endpoints.',
      reality: 'Workers must explicitly subscribe to authorized `tenantIds`, AND all Orchestration Cluster `/search` APIs are eventually consistent (CQRS exporter lag).',
    },
  },
  {
    id: 'boss-04',
    domain: 'extensions',
    topic: 'Raft Quorum, Exporter Backpressure & Partition 1 Coordination',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'A production Camunda 8.8 Self-Managed cluster runs **3 Zeebe brokers**, `partitionsCount = 6`, `replicationFactor = 3`, with the Elasticsearch Exporter enabled. At 02:00, **Elasticsearch goes completely offline** while traffic continues at 500 instances/sec. At 04:00, **Broker 3 crashes** (disks intact, pod evicted). At 06:00, Brokers 1 and 2 hit 95% disk usage and pause processing. Which architectural explanation is 100% accurate?',
    options: [
      {
        label: 'A',
        text: 'At 02:00 Zeebe kept running because Exporters are async off the hot path; at 04:00 losing Broker 3 still preserved Raft quorum (`2 of 3`) on all 6 partitions (including Partition 1, which failed over its deployment/timer-start leadership cleanly); at 06:00 brokers paused because **log segments cannot be compacted/deleted past the lowest unexported Exporter position**, causing disk watermarks to trip.',
        rationale:
          'Correct! Complete mastery of Zeebe distributed systems internals: async exporters don’t halt execution on ES outage, `RF=3` survives 1 broker loss (quorum = 2/3) across all 6 partitions, and unacknowledged exporter positions pin the Raft log tail on disk until broker disk watermarks trigger backpressure/pause.',
      },
      {
        label: 'B',
        text: 'At 02:00 the Zeebe Gateway began buffering commands in RAM because Exporters run on Gateways; at 04:00 losing Broker 3 broke quorum for 2 of the 6 partitions; at 06:00 RocksDB corrupted.',
        rationale:
          'Wrong on all three: Exporters run on **Brokers** (never Gateways), `RF=3` keeps quorum (2/3) on ALL 6 partitions when 1 broker dies, and disk watermark cleanly pauses processing rather than corrupting RocksDB.',
      },
      {
        label: 'C',
        text: 'At 04:00 Partition 1 went permanently offline until Broker 3 returned because Partition 1 only replicates on Broker 3; the disk spike at 06:00 was caused by completed process history retained inside RocksDB.',
        rationale:
          'Wrong: Partition 1 replicates across all 3 brokers (`RF=3`) and elects a new leader automatically; completed process state is deleted from RocksDB—it’s the unexported Raft log segments that filled the disk!',
      },
      {
        label: 'D',
        text: 'The pause at 06:00 was unrelated to Elasticsearch because Zeebe drops unexported records after 15 minutes; the real cause was missing a Standalone Gateway.',
        rationale:
          'Wrong: Exporters are at-least-once and NEVER drop unexported records after a timeout—that is literally why a prolonged ES outage fills broker disks.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing where Exporters run, how Raft RF=3 survives 1 broker failure, or why broker disks fill during an Elasticsearch outage.',
      reality: 'RF=3 survives 1 dead broker across all partitions (quorum 2/3). Exporters run async on Brokers with at-least-once guarantees, pinning log compaction until acknowledged. Source: https://docs.camunda.io/docs/8.8/self-managed/concepts/exporters/',
    },
  },
  {
    id: 'boss-05',
    domain: 'extensions',
    topic: 'Custom Inbound Connector + Deduplication + SetVariables local=true',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'java',
      label: 'Custom Inbound Connector & External Variable Update',
      code: `// 1. Custom Inbound Connector on Message Intermediate Catch Event inside Sub_Payment
context.correlate(CorrelationRequest.builder()
  .variables(payload)
  .messageId(payload.eventId())
  .build());

// 2. Separately, an ops tool calls SetVariables on Sub_Payment's elementInstanceKey:
client.newSetVariablesCommand(subPaymentElementInstanceKey)
  .variables(Map.of("retryCount", 2))
  .local(false)
  .send().join();`,
    },
    prompt:
      'In the setup above, root scope has `retryCount = 0` and `Sub_Payment` does NOT declare a local `retryCount`. Additionally, the external message broker replays the same `payload` (`eventId = "ev-77"`) 30 seconds later while the message TTL is `PT5M`. Which statement describes BOTH runtime outcomes accurately?',
    options: [
      {
        label: 'A',
        text: '(1) The replayed event with `messageId = "ev-77"` is rejected/deduplicated by Zeebe (`ALREADY_EXISTS`) because `(name, correlationKey, messageId)` is guarded for the full `PT5M` TTL even after the first message was correlated; (2) because `local(false)` was passed, `SetVariables` propagates upward from `Sub_Payment` and overwrites **root scope’s `retryCount`** from `0` to `2`.',
        rationale:
          'Correct! Sharp double-check of both Zeebe guarantees: `messageId` deduplication lives for the entire `timeToLive` window (not cleared upon correlation), AND `SetVariables` with `local(false)` walks upward to the nearest scope already owning `retryCount` (root!), overwriting root’s value instead of creating a local copy on `Sub_Payment`.',
      },
      {
        label: 'B',
        text: '(1) Because the first message already correlated, `ev-77` is accepted a second time and buffered for `PT5M`; (2) passing `subPaymentElementInstanceKey` creates a local `retryCount = 2` on `Sub_Payment` regardless of `local(false)`.',
        rationale:
          'Wrong on BOTH counts: `messageId` dedup persists for the full TTL, and `local(false)` explicitly propagates upward out of `Sub_Payment` to root!',
      },
      {
        label: 'C',
        text: '(1) Custom Inbound Connectors cannot use `messageId` deduplication—only OOTB Kafka Connectors can; (2) `SetVariables` rejects `subPaymentElementInstanceKey` because only `processInstanceKey` is allowed.',
        rationale:
          'Wrong on both: `CorrelationRequest` natively supports `messageId`, and `SetVariables` accepts any active scope `elementInstanceKey`.',
      },
      {
        label: 'D',
        text: '(1) `ev-77` raises an `UNHANDLED_DUPLICATE_MESSAGE` incident in Operate; (2) `local(false)` deletes `retryCount` from root and moves it to `Sub_Payment`.',
        rationale:
          'Wrong: duplicate `messageId` returns an `ALREADY_EXISTS` command rejection (never an incident), and `SetVariables` never moves/deletes variables between scopes.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `messageId` dedup expires upon correlation OR that passing a subprocess key to `SetVariables` with `local=false` keeps the write local.',
      reality: '`messageId` dedup holds for the full TTL even after correlation; `SetVariables(local=false)` walks up to the nearest owning scope (or root)—use `local=true` to confine writes.',
    },
  },
  {
    id: 'boss-06',
    domain: 'config',
    topic: 'Call Activity Propagation + Variable Shadowing + throwError Output Skip',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'xml',
      label: 'Parent Process -> Call Activity -> Child Process Service Task',
      code: `<!-- Parent root has: status = "NEW", auditTrail = "init" -->
<bpmn:callActivity id="Call_Underwrite">
  <bpmn:extensionElements>
    <zeebe:calledElement processId="underwrite"
      propagateAllParentVariables="false"
      propagateAllChildVariables="false" />
    <zeebe:ioMapping>
      <zeebe:input source="=status" target="status" />
      <zeebe:output source="=decision" target="status" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:callActivity>
<!-- Attached to Call_Underwrite: Error Boundary Event (errorCode="HIGH_RISK", NO output mapping) -->`,
    },
    prompt:
      'Inside child process `underwrite`, a Service Task `Check_Credit` (which has an Output Mapping `creditScore -> score`) throws a BPMN Error via `newThrowErrorCommand(jobKey).errorCode("HIGH_RISK").variables(Map.of("riskReason", "SANCTIONED", "status", "BLOCKED"))`. `underwrite` has NO internal error catcher, so the error propagates to the parent’s Error Boundary Event on `Call_Underwrite`. What variables exist in the **parent root scope** right after the Error Boundary Event fires?',
    options: [
      {
        label: 'A',
        text: '`status = "NEW"` and `auditTrail = "init"`. `riskReason` and `status = "BLOCKED"` exist only in the local scope of the Error Boundary Event, because it has no output mapping.',
        rationale:
          'Correct! (1) `Check_Credit` and `Call_Underwrite` were terminated, so neither output mapping ran. (2) No handler in `underwrite` catches `HIGH_RISK`, so the parent’s Error Boundary Event does. (3) The error variables are passed to that event. They only get into the process instance if the event defines an output mapping, for example `=riskReason` -> `riskReason`.',
      },
      {
        label: 'B',
        text: '`status = "BLOCKED"`, `auditTrail = "init"` and `riskReason = "SANCTIONED"`, because error variables are merged into the parent automatically.',
        rationale:
          'Wrong. The catching event receives the variables, but without an output mapping on that event they stay local to it. `status` in the root keeps the value `"NEW"`.',
      },
      {
        label: 'C',
        text: 'An incident fires inside `underwrite` because BPMN Errors cannot cross Call Activity boundaries when `propagateAllChildVariables="false"`.',
        rationale:
          'Wrong. BPMN Errors ALWAYS propagate across Call Activity boundaries regardless of `propagateAllChildVariables`.',
      },
      {
        label: 'D',
        text: '`status = null` (because `Call_Underwrite`’s output mapping `decision -> status` still executed on exit), `auditTrail = "init"`, and `score` was mapped.',
        rationale:
          'Wrong. Output Mappings NEVER execute when an activity or Call Activity is terminated by an interrupting Error Event.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming that `throwError` variables land in the root scope on their own, or that output mappings still run after an error.',
      reality: 'A BPMN Error skips the output mappings of the aborted task and Call Activity. Its variables reach the catching event, and an output mapping on that event merges them into the process instance. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/error-events/',
    },
  },
  {
    id: 'boss-07',
    domain: 'config',
    topic: 'Execution Listener Order + Listener Failure + Shadowing Interaction',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'xml',
      label: 'Service Task with I/O Mappings AND start/end Execution Listeners',
      code: `<bpmn:serviceTask id="Task_Charge">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="charge-card" retries="3" />
    <zeebe:ioMapping>
      <zeebe:input source="=amount * 100" target="amountCents" />
      <zeebe:output source="=txId" target="paymentTxId" />
    </zeebe:ioMapping>
    <zeebe:executionListeners>
      <zeebe:executionListener eventType="start" type="audit-pre" retries="2" />
      <zeebe:executionListener eventType="end" type="audit-post" retries="1" />
    </zeebe:executionListeners>
  </bpmn:extensionElements>
</bpmn:serviceTask>`,
    },
    prompt:
      'Trace the exact lifecycle of `Task_Charge` when (1) `audit-pre` wants to read `amountCents`, (2) `charge-card` completes with `{ "txId": "TX-99" }`, and (3) `audit-post` fails its 1 retry because the audit log service is down. Which statement is 100% accurate?',
    options: [
      {
        label: 'A',
        text: '`audit-pre` CAN read `amountCents` (Input Mappings run BEFORE `start` listeners); `audit-post` runs AFTER `Output Mappings` (so `paymentTxId = "TX-99"` is ALREADY visible in scope); and when `audit-post` exhausts its 1 retry, Zeebe raises an **incident blocking the token on `Task_Charge`**—and `charge-card` will NOT be re-executed when the operator retries the `audit-post` incident!',
        rationale:
          'Correct! Exact Zeebe 8.8 Execution Listener mechanics: Input Mappings → `start` listeners → `charge-card` job → Output Mappings → `end` listeners. Because `charge-card` already completed, an incident on `audit-post` halts ONLY the `end` listener—retrying it in Operate resumes `audit-post` without double-charging the card!',
      },
      {
        label: 'B',
        text: '`audit-pre` sees `amountCents = null` because `start` listeners run BEFORE Input Mappings; and retrying `audit-post` in Operate re-runs `charge-card` from scratch.',
        rationale:
          'Wrong on BOTH counts: Input Mappings run BEFORE `start` listeners, and retrying a failed `end` listener job NEVER re-runs the already-completed main task job.',
      },
      {
        label: 'C',
        text: 'Because `audit-post` is an `end` listener, Zeebe logs a warning on failure and lets the token proceed downstream so auditing never blocks business execution.',
        rationale:
          'Wrong! Execution Listeners are strictly blocking Zeebe jobs—an exhausted listener ALWAYS raises an incident and halts the token.',
      },
      {
        label: 'D',
        text: '`audit-post` sees `txId` but NOT `paymentTxId`, because Output Mappings only execute after ALL `end` listeners complete.',
        rationale:
          'Wrong! In Zeebe, Output Mappings execute **BEFORE** `end` Execution Listeners.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Getting Execution Listener order backwards or fearing an `end` listener incident will re-run the main Service Task on retry.',
      reality: 'Order: Input Mappings → start Listeners → Main Job → Output Mappings → end Listeners. An incident on an `end` listener blocks the token until resolved, without re-executing the main job.',
    },
  },
  {
    id: 'boss-08',
    domain: 'config',
    topic: 'Multi-Instance Parallel Collection + Completion Condition + Empty List + Race',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'xml',
      label: 'Parallel Multi-Instance Approval Subprocess',
      code: `<bpmn:multiInstanceLoopCharacteristics>
  <bpmn:extensionElements>
    <zeebe:loopCharacteristics
      inputCollection="=approvers"
      inputElement="approver"
      outputCollection="votes"
      outputElement="=vote" />
  </bpmn:extensionElements>
  <bpmn:completionCondition>=count(votes[item = "REJECT"]) >= 1</bpmn:completionCondition>
</bpmn:multiInstanceLoopCharacteristics>`,
    },
    prompt:
      'Immediately after this Parallel Multi-Instance User Task, an XOR Gateway routes to `Execute Payout` when `=every v in votes satisfies v = "APPROVE"` (and Default Flow -> `Reject Payout`). Three edge cases hit production: Case 1: `approvers = []` (empty list); Case 2: `approvers = null`; Case 3: 3 approvers exist and Approver #1 submits `{ "vote": "REJECT", "comment": "bad ibans" }` (with NO input mapping for `comment`). What happens in ALL THREE cases?',
    options: [
      {
        label: 'A',
        text: 'Case 1 (`[]`): MI skips cleanly with `votes = []`, and then the XOR gateway **DANGEROUSLY routes to `Execute Payout`** because `every v in [] satisfies ...` is vacuously `true`! Case 2 (`null`): Zeebe raises an **incident** on the MI activity. Case 3: Approvers #2 & #3 are immediately canceled, the collected `"REJECT"` stays in `votes` at the index of Approver #1, AND unmapped `comment` propagates up to root scope.',
        rationale:
          'Correct! Pure exam gold combining 4 Zeebe/FEEL traps: (1) `inputCollection = []` produces `votes = []` (no incident!), which then triggers vacuous truth `every v in []` -> `true` -> accidental payout! (2) `inputCollection = null` throws an incident; (3) `completionCondition` cancels remaining active User Tasks immediately while `votes` keeps the results collected so far; (4) unmapped variables like `comment` still propagate to root scope!',
      },
      {
        label: 'B',
        text: 'Case 1 (`[]`): Zeebe raises an `EMPTY_COLLECTION` incident; Case 2 (`null`): skips cleanly; Case 3: waits for Approvers #2 & #3 to finish before checking `completionCondition`.',
        rationale:
          'Wrong on all three: `[]` skips cleanly (no incident), `null` raises an incident, and `completionCondition` short-circuits immediately canceling remaining instances.',
      },
      {
        label: 'C',
        text: 'Case 1 (`[]`): `every v in []` evaluates to `false`, safely routing to `Reject Payout`; Case 2 (`null`): sets `votes = []`; Case 3: `comment` is discarded with the inner scope.',
        rationale:
          'Wrong on all three: `every` on `[]` is `true` (vacuous truth!), `null` throws an incident, and unmapped `comment` propagates up to root.',
      },
      {
        label: 'D',
        text: 'Case 1 (`[]`): executes once with `approver = null`; Case 2 (`null`): raises an incident; Case 3: `votes` is discarded when early completion triggers.',
        rationale:
          'Wrong on Case 1 (0 executions, never a null iteration) and Case 3 (the results collected so far are kept on early completion).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Chaining `inputCollection = []` (producing `outputCollection = []`) into an XOR `every x in list satisfies ...` approval gate.',
      reality: '`[]` = 0 iterations (`votes = []`); `null` = incident; `every` on `[]` = `true` (always guard with `count(votes) > 0`); early `completionCondition` cancels remaining tasks while keeping collected `votes`.',
    },
  },
  {
    id: 'boss-09',
    domain: 'config',
    topic: 'Agentic Ad-Hoc Subprocess + cancelRemainingInstances + DMN Guardrail + Compensation',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'xml',
      label: 'Camunda 8.8 Agentic Triage Ad-Hoc Subprocess',
      code: `<bpmn:adHocSubProcess id="AdHoc_SupportAgent" cancelRemainingInstances="false">
  <bpmn:extensionElements>
    <!-- toolsToRun: element IDs picked by an AI Agent Task in front of the subprocess -->
    <zeebe:adHoc activeElementsCollection="=toolsToRun" />
  </bpmn:extensionElements>
  <!-- Contains: Tool A (Issue Credit - compensatable),
       Tool B (Send Apology Email), Tool C (Escalate Manager User Task) -->
  <bpmn:completionCondition>=agentDone = true</bpmn:completionCondition>
</bpmn:adHocSubProcess>`,
    },
    prompt:
      'During a support ticket run, the AI Agent picks BOTH `Tool A (Issue Credit)` and `Tool C (Escalate Manager User Task)`. `Tool A` completes and sets `agentDone = true`, while `Tool C` is still open. Later downstream, a deterministic DMN compliance audit catches that the agent issued an unauthorized credit and hits a Compensation Throw Event. What happens at BOTH moments?',
    options: [
      {
        label: 'A',
        text: '(1) Because `cancelRemainingInstances="false"`, setting `agentDone = true` does **NOT** abort the open `Escalate Manager User Task`—the Ad-Hoc Subprocess waits for `Tool C` to finish before exiting; (2) downstream, the Compensation Throw Event runs the compensation handler for `Tool A` (since it completed!) to automatically undo the AI’s credit.',
        rationale:
          'Correct! Exact Camunda 8.8 Ad-Hoc Subprocess + Compensation semantics: `cancelRemainingInstances="false"` lets already-active inner tasks drain to completion once `completionCondition` becomes true (whereas `true` cancels them immediately), and BPMN Compensation reliably undoes completed AI tool actions!',
      },
      {
        label: 'B',
        text: '(1) `agentDone = true` immediately cancels `Escalate Manager User Task` regardless of `cancelRemainingInstances`; (2) Compensation cannot undo activities that ran inside an Ad-Hoc Subprocess.',
        rationale:
          'Wrong on both: `cancelRemainingInstances="false"` explicitly prevents canceling active inner elements, and Compensation works on completed compensatable activities.',
      },
      {
        label: 'C',
        text: '(1) All 3 tools (`A`, `B`, `C`) ran automatically on entry because Ad-Hoc Subprocesses run every inner element in parallel; (2) Compensation re-runs the LLM to ask it to apologize.',
        rationale:
          'Wrong: Ad-Hoc Subprocesses only activate elements explicitly triggered (by `activeElementsCollection` or the AI Agent loop), and Compensation executes the deterministic BPMN compensation handler.',
      },
      {
        label: 'D',
        text: '(1) `Escalate Manager User Task` is illegal inside an Ad-Hoc Subprocess because AI agents can only call Outbound Connectors; (2) `agentDone = true` raises an incident.',
        rationale:
          'Wrong! Human-in-the-loop User Tasks, DMN Business Rule Tasks, and Connectors are all first-class elements inside Camunda 8.8 Ad-Hoc Subprocesses.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `completionCondition = true` always kills active tasks inside an Ad-Hoc Subprocess, ignoring `cancelRemainingInstances`.',
      reality: 'When `completionCondition` is met: `cancelRemainingInstances="true"` aborts active inner tasks immediately; `false` drains active inner tasks before exiting. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/ad-hoc-subprocesses/',
    },
  },
  {
    id: 'boss-10',
    domain: 'config',
    topic: 'Dynamic Task Type + Document Handling + Email Connector + IDP Pipeline',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'An enterprise claims workflow receives PDF attachments via an **Inbound Email Connector**, classifies them with a **Web Modeler IDP Application**, routes low-confidence extractions to a **Zeebe User Task** with a **Camunda Form**, and archives the PDF via a **Send Task** that must route dynamically between `archive-legacy` (EU) and `archive-s3` (US) without adding extra BPMN gateways. Which design satisfies EVERY requirement cleanly in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Let the Email Connector upload attachments to the **Document Store** and emit **Document References** into process variables; feed that reference to IDP and (on low confidence via XOR/DMN) to a Form **Document Preview** component; configure the final Send Task with a **dynamic FEEL `taskDefinition.type`** (`=if region = "EU" then "archive-legacy" else "archive-s3"`) whose worker streams the binary via `/v2/documents/:documentId`.',
        rationale:
          'Correct! Clean end-to-end Camunda 8.8 architecture uniting four blueprint pillars: Document Store + lightweight Document References (no Base64 in Raft), Web Modeler IDP + HITL confidence gate + Form Document Preview, and dynamic FEEL `taskDefinition.type` keeping the BPMN diagram concise and stable.',
      },
      {
        label: 'B',
        text: 'Encode email attachments as Base64 strings inside process variables so Zeebe replicates them to IDP and Forms; use a `zeebe:taskHeaders` FEEL expression on the Send Task to switch between `archive-legacy` and `archive-s3`.',
        rationale:
          'Wrong on TWO levels: Base64 PDFs blow past Zeebe’s broker message size limits, AND `zeebe:taskHeaders` are static literal strings (never FEEL-evaluated and don’t route job types—`zeebe:taskDefinition type` does!).',
      },
      {
        label: 'C',
        text: 'Configure IDP to throw a technical incident whenever extraction confidence < 0.85 so an Error Boundary Event routes to the User Task; use a Manual Task with output mapping for archiving.',
        rationale:
          'Wrong on THREE levels: low confidence is a business branch (not an incident), Error Boundary Events NEVER catch incidents, and Manual Tasks are instant pass-throughs (no worker execution).',
      },
      {
        label: 'D',
        text: 'Store PDFs in Elasticsearch Operate indices; use a FEEL Script Task to call the archive REST API dynamically based on `region`.',
        rationale:
          'Wrong: Elasticsearch is never a document store, and FEEL Script Tasks cannot make network/HTTP calls.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Trying to use `zeebe:taskHeaders` for dynamic worker routing, Base64 in Zeebe variables, or Error Boundary Events to catch technical incidents.',
      reality: 'Use Document References across Email Connector → IDP → Form Document Preview → Workers (`/v2/documents`), and use FEEL in `zeebe:taskDefinition type` for dynamic worker routing.',
    },
  },
  {
    id: 'boss-11',
    domain: 'modeling',
    topic: 'Terminate End Event Inside Embedded Subprocess vs Parallel Root Branch + Event Subprocess',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'A root process splits via a Parallel (AND) Gateway into two concurrent paths: Path 1 enters an **Embedded Subprocess `Sub_Verify`** (which itself splits into `Check_A` and `Check_B`, where `Check_B` can hit a **Terminate End Event** inside `Sub_Verify`), while Path 2 runs `Reserve_Stock` at root level. Meanwhile, root level also has a **non-interrupting Message Event Subprocess** (`audit_ping`) currently active. If `Check_B` hits the Terminate End Event inside `Sub_Verify`, what is the exact state of `Check_A`, `Reserve_Stock`, and `audit_ping`?',
    options: [
      {
        label: 'A',
        text: '`Check_A` (sibling inside `Sub_Verify`) is immediately **terminated** and `Sub_Verify` exits cleanly down its outgoing sequence flow; BOTH `Reserve_Stock` (parallel at root) AND `audit_ping` (active at root) **continue running completely unaffected** — and the root process cannot complete until `Reserve_Stock`, the path after `Sub_Verify`, AND `audit_ping` have all finished!',
        rationale:
          'Correct! Precision BPMN token semantics in Zeebe: a Terminate End Event inside an Embedded Subprocess terminates ONLY that subprocess scope (`Check_A`), letting `Sub_Verify` exit normally without touching parent tokens (`Reserve_Stock`) or active parent Event Subprocesses (`audit_ping`)—and an active non-interrupting Event Subprocess keeps the parent instance alive until it ends.',
      },
      {
        label: 'B',
        text: 'ALL active tokens across the entire process instance (`Check_A`, `Reserve_Stock`, and `audit_ping`) are immediately terminated and the process instance ends.',
        rationale:
          'Wrong! That ONLY happens if the Terminate End Event is placed at the **root process level**, NOT inside an Embedded Subprocess.',
      },
      {
        label: 'C',
        text: '`Check_A` and `Reserve_Stock` are both terminated, while `audit_ping` survives because Event Subprocesses cannot be terminated.',
        rationale:
          'Wrong on both counts: `Reserve_Stock` is unaffected by a subprocess-level Terminate End Event, AND a root-level Terminate End Event WOULD terminate `audit_ping` too.',
      },
      {
        label: 'D',
        text: 'Only `Check_B` ends; `Check_A` keeps running inside `Sub_Verify` until it reaches its own End Event.',
        rationale:
          'Wrong—that describes a plain **None End Event**, not a **Terminate End Event**.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming a Terminate End Event inside an Embedded Subprocess kills the entire root process (or forgetting active non-interrupting Event Subprocesses hold the parent instance open).',
      reality: 'Terminate End Event kills all tokens strictly inside its immediate enclosing scope (the embedded subprocess here), leaving parent parallel paths and parent Event Subprocesses running.',
    },
  },
  {
    id: 'boss-12',
    domain: 'modeling',
    topic: 'OR Split + XOR Join + Non-Interrupting Timer: Count the Tokens',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'An order process is modeled like this: (1) a diverging **Inclusive (OR) Gateway** has the flows `=a > 0` -> Task 2 and `=b > 0` -> Task 3; (2) Task 2 and Task 3 are joined by an **Exclusive (XOR) Gateway** that leads to `Task 4 (Notify)`; (3) `Task 4` has a **non-interrupting** Timer Boundary Event with the cycle `R2/PT1H`, whose path (`Send Escalation`) is joined with the normal path of `Task 4` by another XOR Gateway before `Task 5 (Close)`. For an order with `a = 5, b = 5`, where every run of `Task 4` takes 2.5 hours, how many times does `Task 5 (Close)` run?',
    options: [
      {
        label: 'A',
        text: '**6 times**: the OR split creates 2 tokens, the XOR join passes both on, so `Task 4` runs twice. Each run adds 2 timer tokens and 1 normal token: `2 × (2 + 1) = 6`.',
        rationale:
          'Correct! (1) The inclusive gateway takes all flows with a fulfilled condition. (2) A joining exclusive gateway has a pass-through semantic and does not merge concurrent flows. (3) `R2/PT1H` triggers up to two times, here after 1h and 2h, and a non-interrupting timer leaves `Task 4` running.',
      },
      {
        label: 'B',
        text: '**1 time**: the XOR join waits for both tokens, and the timer cancels `Task 4` when it triggers first.',
        rationale:
          'Wrong twice. An XOR join never waits for other tokens, and a non-interrupting timer does not cancel the task.',
      },
      {
        label: 'C',
        text: '**4 times**: `Task 4` runs twice, but a boundary timer triggers only once per run, so each run adds 1 timer token and 1 normal token.',
        rationale:
          'Wrong. That is true for a time DURATION like `PT1H`. A time cycle with repetitions schedules the timer again until the number of repetitions is reached.',
      },
      {
        label: 'D',
        text: '**3 times**: the XOR join merges both tokens into one, so `Task 4` runs once and adds 2 timer tokens and 1 normal token.',
        rationale:
          'Wrong. The XOR join does not merge concurrent tokens. To continue once after an OR split, join with an inclusive gateway.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Joining an OR split with an XOR gateway and leading a non-interrupting timer path back into the main flow.',
      reality: 'An XOR join passes every token on. Join an OR split with an OR gateway, and end a reminder path at its own End Event. Sources: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/exclusive-gateways/, https://docs.camunda.io/docs/8.8/components/modeler/bpmn/inclusive-gateways/ and https://docs.camunda.io/docs/8.8/components/modeler/bpmn/timer-events/',
    },
  },
  {
    id: 'boss-13',
    domain: 'modeling',
    topic: 'Escalation vs Error vs Signal vs Compensation Across Call Activities',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'In Parent Process P: Task 1 (`Book Flight`, compensatable) completes, then P invokes Child Process C via a Call Activity (which also has a Compensation Boundary Event attached to the Call Activity itself). Inside C: an **Intermediate Escalation Throw Event** (`code = "DELAY_WARN"`) fires (caught by a **non-interrupting** Escalation Boundary Event on P’s Call Activity), then Task 2 (`Book Hotel`, compensatable) throws a **BPMN Error** (`code = "NO_ROOMS"`, uncaught in C, caught by an Error Boundary Event on P’s Call Activity), which hits a **Compensation Throw Event** in P. Which statement is true?',
    options: [
      {
        label: 'A',
        text: 'P’s non-interrupting Escalation Boundary Event fires while C **keeps running** to Task 2; when Task 2 throws `NO_ROOMS`, it propagates up to P’s Error Boundary Event (aborting C); then P’s Compensation Throw Event compensates **`Book Flight` ONLY** — neither the aborted Call Activity nor `Book Hotel` inside Child C is compensated (compensation never crosses Call Activities, and aborted activities are never compensated).',
        rationale:
          'Correct! Tests all three event semantics in one chain: (1) Escalation crosses Call Activity boundaries and—when caught non-interruptingly—lets Child C keep running; (2) uncaught BPMN Error crosses Call Activity boundaries to P’s Error Boundary Event, aborting C; (3) P’s Compensation Throw Event compensates completed `Book Flight` in P, while neither the aborted Call Activity nor `Book Hotel` inside Child C runs compensation (aborted tasks never register compensation, AND compensation never crosses Call Activity boundaries!).',
      },
      {
        label: 'B',
        text: 'The Intermediate Escalation Throw Event fails deployment because Escalations can only be End Events and cannot cross Call Activity boundaries.',
        rationale:
          'Wrong. Escalations explicitly support Intermediate Throw Events AND propagate across Call Activities to the parent.',
      },
      {
        label: 'C',
        text: 'When `NO_ROOMS` is caught in P, `Undo Book Flight`, the Call Activity’s compensation handler, AND `Undo Book Hotel` inside C all execute in reverse order.',
        rationale:
          'Wrong! Neither the Call Activity nor `Book Hotel` completed successfully (both were aborted by the error), AND compensation thrown in Parent P never crosses a Call Activity boundary into Child C.',
      },
      {
        label: 'D',
        text: 'Because `DELAY_WARN` triggered on P’s Call Activity, C was immediately terminated before Task 2 ever started.',
        rationale:
          'Wrong. P’s Escalation Boundary Event is **non-interrupting**, so C continued uninterrupted to Task 2.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Mixing up Escalation (non-interrupting + crosses Call Activity), Error (interrupting + crosses Call Activity), and Compensation (completed same-scope tasks only—never aborted tasks or across Call Activities).',
      reality: 'Non-interrupting Escalation lets the child continue; uncaught Error aborts the child and bubbles to parent; Compensation runs ONLY for completed activities in scope and never crosses Call Activities.',
    },
  },
  {
    id: 'boss-14',
    domain: 'ops',
    topic: 'Process Instance Migration + Boundary Events + Modification Disambiguation',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'You have 800 active instances of `loan-v1` waiting at a User Task `Task_Review` (which has an attached `Timer_48h` boundary event). In `loan-v2`, you: (a) renamed `Task_Review`’s element ID to `Task_Underwrite` (still a User Task), (b) removed `Timer_48h` and added a new Message Boundary Event `Msg_Withdraw`, and (c) changed a downstream Service Task `Task_Score` into a Business Rule Task (none of the 800 instances have reached `Task_Score` yet!). You submit a **Process Instance Migration** plan mapping `Task_Review -> Task_Underwrite`. What happens?',
    options: [
      {
        label: 'A',
        text: 'Migration **SUCCEEDS** for all 800 instances: element ID changes are allowed when mapped to the **same BPMN type** (User Task -> User Task), `Timer_48h` is unsubscribed, `Msg_Withdraw` is newly subscribed, and changing the downstream inactive `Task_Score` (Service -> Business Rule) is completely allowed because no active token is currently on `Task_Score`!',
        rationale:
          'Correct! Nuanced Camunda 8 Migration mastery: the "same BPMN element type" rule applies ONLY to **currently active mapped elements** (`Task_Review -> Task_Underwrite`, both User Tasks!). Changing unvisited downstream elements, renaming IDs via mapping instructions, removing unmapped boundary events, and subscribing newly added boundary events are all supported cleanly!',
      },
      {
        label: 'B',
        text: 'Migration is **REJECTED** because `Task_Score` changed from a Service Task to a Business Rule Task in `loan-v2`.',
        rationale:
          'Wrong! Because no active token is sitting on `Task_Score`, it doesn’t need a mapping instruction and changing its element type in V2 does NOT block migration!',
      },
      {
        label: 'C',
        text: 'Migration is **REJECTED** because `Task_Review` changed its BPMN element ID to `Task_Underwrite` AND its boundary events changed.',
        rationale:
          'Wrong! Mapping instructions exist specifically so element IDs can change (`sourceElementId -> targetElementId`), and boundary events can be added/removed during migration.',
      },
      {
        label: 'D',
        text: 'You must use **Process Instance Modification** instead of Migration because only Modification can move instances from `loan-v1` to `loan-v2`.',
        rationale:
          'Wrong—literally backwards! Modification stays on the **same version** (`loan-v1`); moving between versions (`loan-v1` → `loan-v2`) is **Migration**.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Process Instance Migration fails if an INACTIVE downstream task changed type, or if an active task’s ID or boundary events changed.',
      reality: 'Migration requires matching BPMN element types ONLY for active mapped elements; ID renames, boundary event add/remove, and inactive downstream model refactors are all allowed.',
    },
  },
  {
    id: 'boss-15',
    domain: 'ops',
    topic: 'Camunda Process Test (CPT) Async Time-Travel + Mocking + Incident Assertions',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'java',
      label: 'Flaky JUnit 5 Camunda Process Test',
      code: `@Test
void shouldEscalateAfter24h() {
  var pi = client.newCreateInstanceCommand()
    .bpmnProcessId("support-sla").latestVersion().send().join();

  processTestContext.increaseTime(Duration.ofHours(25)); // <-- Line X
  assertThat(pi).hasCompletedElements("Task_Escalate").isCompleted();
}`,
    },
    prompt:
      'In `support-sla`, Step 1 is a fast Service Task `Load_Ticket` (mocked via `mockJobWorker("load-ticket").thenComplete()`), Step 2 is a User Task `Agent_Reply` with an interrupting `PT24H` Timer Boundary Event leading to `Task_Escalate` (mocked). The test above fails intermittently on CI with a timeout waiting for `Task_Escalate`. Why, and what is the exact idiomatic fix?',
    options: [
      {
        label: 'A',
        text: 'Line X advances the simulated clock BEFORE `Load_Ticket` finishes and BEFORE `Agent_Reply` opens its `PT24H` timer subscription—so the timer gets scheduled 24h AFTER the shifted clock! Fix: insert `assertThat(pi).hasActiveElements("Agent_Reply");` (waiting for the User Task & timer subscription to be active) right BEFORE calling `processTestContext.increaseTime(Duration.ofHours(25))`.',
        rationale:
          'Correct! The #1 flaky-test bug in ZPT/CPT: `createProcessInstance` is asynchronous and `Load_Ticket` runs asynchronously. You MUST await/assert `hasActiveElements("Agent_Reply")` BEFORE calling `increaseTime(...)` so the timer subscription is guaranteed to exist at the earlier timestamp!',
      },
      {
        label: 'B',
        text: 'Add `Thread.sleep(5000)` before `assertThat(pi)`—Line X is fine, `CamundaAssert` just checks once immediately without polling.',
        rationale:
          'Wrong on both: `CamundaAssert` already polls automatically (never use `Thread.sleep`), and the real bug is advancing the clock BEFORE the timer subscription exists!',
      },
      {
        label: 'C',
        text: 'Pass `Duration.ofHours(24)` instead of `25`—overshooting a timer’s exact due date by 1 hour causes Zeebe to miss it.',
        rationale:
          'Wrong. Any timer with `dueDate <= currentSimulatedTime` triggers cleanly when overshooting.',
      },
      {
        label: 'D',
        text: 'Replace `createProcessInstance` with `CreateProcessInstanceWithResult` so `Load_Ticket` finishes before Line X.',
        rationale:
          'Wrong! `CreateProcessInstanceWithResult` waits for the **entire process** to complete—which would deadlock/time out at `Agent_Reply` before Line X is ever reached!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Calling `increaseTime()` before asserting that the timer’s host activity is actually active, or adding `Thread.sleep()` / `withResult()`.',
      reality: 'Always `assertThat(pi).hasActiveElements("WaitElement")` FIRST, then call `processTestContext.increaseTime(...)`, then assert the escalated path.',
    },
  },
  {
    id: 'boss-16',
    domain: 'ops',
    topic: 'DeleteResource Draining + Operate Instance Deletion + Batch Operations',
    difficulty: 'brutal',
    bossFight: true,
    prompt:
      'A faulty `billing-v4` process definition has **250 active instances** stuck on incidents and **100 already-completed instances**. Your tech lead wants to: (1) prevent ANY new instances of `billing-v4` from starting immediately, (2) wipe the 250 stuck active instances cleanly from Operate history, and (3) remove `billing-v4` completely from Zeebe. Which sequence of actions actually works in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: '(1) Call `DeleteResource` on `billing-v4` (immediately enters **Draining** state, blocking new starts with `NOT_FOUND`); (2) in Operate, filter the 250 active instances and run a **Batch Cancel** operation; (3) once canceled (finished), **delete** those instances in Operate with their Delete button—and once the last active instance is canceled, Zeebe automatically completes removing the Draining `billing-v4` definition!',
        rationale:
          'Correct! Chains three exact Camunda 8.8 operational rules together: `DeleteResource` puts active definitions into `Draining` (blocking new starts immediately), active instances in Operate MUST be **canceled** before they can be **deleted**, and finishing/canceling the last active instance automatically completes draining deletion of `billing-v4`!',
      },
      {
        label: 'B',
        text: 'Simply call `DeleteResource` on `billing-v4`—it atomically cancels all 250 active instances, deletes all 350 instances from Operate, and removes the definition in one command.',
        rationale:
          'Wrong! `DeleteResource` NEVER cancels active instances—it puts the definition into `Draining` state until active instances complete or are canceled separately.',
      },
      {
        label: 'C',
        text: 'In Operate, select the 250 active instances and **delete** them directly without canceling them first, then deploy an empty BPMN file with ID `billing-v4` to overwrite it.',
        rationale:
          'Wrong on both: Operate forbids deleting **active** instances (must cancel first), and deploying a new file creates Version 5 without deleting Version 4.',
      },
      {
        label: 'D',
        text: 'You cannot call `DeleteResource` until all 100 completed instances are deleted from Elasticsearch first.',
        rationale:
          'Wrong. Completed instances never block `DeleteResource`—only active running instances keep a deleted definition in `Draining` state.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking `DeleteResource` kills active instances OR that Operate lets you delete active instances without canceling them first.',
      reality: '`DeleteResource` -> Draining (blocks new starts). Operate -> Batch Cancel active instances -> delete the finished/canceled instances -> Draining definition auto-removes. Source: https://docs.camunda.io/docs/8.8/components/operate/userguide/delete-finished-instances/',
    },
  },
  {
    id: 'boss-17',
    domain: 'dmn',
    topic: 'DRD + COLLECT SUM Zero-Match Null + XOR Gateway Incident Chain',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'feel',
      label: 'BPMN Flow: Business Rule Task (`resultVariable = "surchargeTotal"`) -> XOR Gateway',
      code: `// Decision Table "Calculate Surcharges": Hit Policy = COLLECT SUM (C+), 1 numeric output column
// Outgoing XOR flow 1: =surchargeTotal > 0
// Outgoing XOR flow 2: Default Flow (No Surcharge)`,
    },
    prompt:
      'For a standard domestic order, **ZERO rules match** in the `COLLECT SUM (C+)` Decision Table. The Business Rule Task finishes and the token moves to the XOR Gateway (`=surchargeTotal > 0` + Default Flow). What happens at runtime?',
    options: [
      {
        label: 'A',
        text: 'The DMN table succeeds cleanly and sets `surchargeTotal = null` (NOT `0`!); then the XOR Gateway evaluates `null > 0` → **`null`** (NOT `false`!), raising an **incident** on the XOR Gateway even though a Default Flow exists!',
        rationale:
          'Correct! Brutal DMN + FEEL + XOR chain reaction! (1) Unmatched DMN `COLLECT SUM (C+)` returns `null`; (2) `null > 0` returns `null` in FEEL; (3) non-boolean `null` on an XOR gateway raises an incident despite the Default Flow! Fix: add a catch-all `0` rule OR guard the XOR condition with `=surchargeTotal != null and surchargeTotal > 0`.',
      },
      {
        label: 'B',
        text: 'The DMN table returns `0` (sum of empty matches), `0 > 0` evaluates to `false`, and the token takes the Default Flow cleanly.',
        rationale:
          'Wrong! `COLLECT SUM (C+)` with 0 matched rules returns **`null`**, NOT `0`!',
      },
      {
        label: 'C',
        text: 'The Business Rule Task itself immediately raises a `DECISION_NO_MATCH` incident before the token ever reaches the XOR Gateway.',
        rationale:
          'Wrong. Zero matched rules NEVER raises an incident in DMN—the Business Rule Task completes cleanly with `surchargeTotal = null`, and the bomb explodes one step later on the XOR Gateway!',
      },
      {
        label: 'D',
        text: 'The DMN table returns `[]`, and `[] > 0` evaluates to `false`, taking the Default Flow.',
        rationale:
          'Wrong. Only plain `COLLECT` (no aggregator) returns `[]`; `COLLECT SUM (C+)` returns `null` on zero matches.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `COLLECT SUM (C+)` returns `0` on zero matches (or that a Default Flow catches `null > 0`).',
      reality: 'Unmatched `C+` returns `null` -> `null > 0` is `null` -> XOR Gateway throws an incident even with a Default Flow! Guard with `surchargeTotal != null and surchargeTotal > 0`. Source: https://docs.camunda.io/docs/8.8/components/concepts/incidents/',
    },
  },
  {
    id: 'boss-18',
    domain: 'dmn',
    topic: 'DMN Hit Policy Matrix: ANY vs COLLECT Multi-Column',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'feel',
      label: '3-Rule Decision Table (2 output columns: `action`, `reason`)',
      code: `Input: country="US", amount=1000, flag=null
Row 1: country: "US"          | flag: not("SAFE") | -> action: "REVIEW", reason: "High risk"
Row 2: country: "US", "CA"    | flag: -           | -> action: "REVIEW", reason: "North America check"
Row 3: country: -             | flag: null        | -> action: "HOLD",   reason: "Missing flag"`,
    },
    prompt:
      'For input `{ "country": "US", "amount": 1000, "flag": null }`, which rows match, and what happens under Hit Policies **`ANY`** vs. **`COLLECT` (no aggregator)**?',
    options: [
      {
        label: 'A',
        text: '**ALL THREE rows match** (remember: `null` MATCHES `not("SAFE")` because `null = "SAFE"` is `false` -> `not(false)` = `true`!). Under **`ANY`**, Zeebe raises an **incident** because the matched outputs differ (`reason` and `action` disagree!). Under **`COLLECT` (no aggregator)**, Zeebe returns a **list of 3 context objects** `[{ action, reason }, ...]`.',
        rationale:
          'Correct! Quadruple DMN check: (1) `not("SAFE")` matches `null`! (2) `-` matches anything; (3) `ANY` requires ALL matched rows to agree on EVERY output column, else an incident; (4) `COLLECT` without aggregator + multiple output columns = array of JSON objects.',
      },
      {
        label: 'B',
        text: 'Only Rows 2 and 3 match (because `null` never matches `not("SAFE")`); under `ANY`, Row 2 wins because it appears first.',
        rationale:
          'Wrong on BOTH: `not("SAFE")` DOES match `null` in DMN unary tests, AND `ANY` never picks "first"—conflicting outputs throw an incident!',
      },
      {
        label: 'C',
        text: 'All three rows match; under `ANY`, Zeebe returns `{ action: "REVIEW", reason: "High risk" }` (Row 1); under `COLLECT`, deployment fails because `COLLECT` only allows 1 output column.',
        rationale:
          'Wrong on both: `ANY` fails on conflicting outputs, and plain `COLLECT` (without `+`/`<`/`>`/`#`) allows multiple output columns.',
      },
      {
        label: 'D',
        text: 'Only Row 1 and Row 2 match (because `-` doesn’t match `"US"` when Row 1 already matched); under `ANY`, it succeeds because both have `action = "REVIEW"`.',
        rationale:
          'Wrong on both: Row 3 ALSO matches, and even between Row 1 & Row 2 their second output column (`reason`) disagrees, which still violates `ANY`!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting `not("SAFE")` matches `null` in DMN, or thinking `ANY` ignores differences in a second output column.',
      reality: '`not("SAFE")` matches `null`. `ANY` demands ALL matched rows agree across ALL output columns (else incident). Plain `COLLECT` with N output columns returns an array of N-key objects.',
    },
  },
  {
    id: 'boss-19',
    domain: 'connectors',
    topic: 'Outbound REST Connector: Secrets in FEEL + Result Variable Bloat + jobError/bpmnError',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'feel',
      label: 'Outbound REST Connector Config',
      code: `Headers:           ={ "X-Api-Key": secrets.PARTNER_KEY }
Result Variable:   fullHttpResp
Result Expression: ={ status: response.status, tokenId: response.body.id }
Error Expression:  =if error.code = "409" then bpmnError("DUP_TX", "Duplicate")
                    else if error.code = "503" then jobError("Upstream down", {}, 4, @"PT1M")
                    else null`,
    },
    prompt:
      'Review all four fields of this Outbound REST Connector configuration. Identify BOTH latent defects (one breaks authentication immediately; the other causes silent process-state bloat on `200 OK`) AND confirm what happens on HTTP `500` (`else null`):',
    options: [
      {
        label: 'A',
        text: '(1) Auth defect: inside a FEEL expression (`=...`), `secrets.PARTNER_KEY` evaluates to `null` in Zeebe—it MUST be quoted as `"{{secrets.PARTNER_KEY}}"` so the Connector Runtime resolves it; (2) Bloat defect: setting BOTH `Result Variable` and `Result Expression` is **additive**, dumping the entire raw HTTP response into `fullHttpResp` alongside `status` and `tokenId`; (3) HTTP `500` (`else null`) falls through to standard technical `failJob` retries/incident (does NOT swallow the error!).',
        rationale:
          'Correct! Three interlocking Camunda 8 Connector realities in one config review: unquoted `secrets.KEY` fails in Zeebe FEEL (`"{{secrets.KEY}}"` is required), Result Variable + Result Expression execute additively (leave Result Variable blank to avoid bloating Raft state), and `else null` in Error Expression delegates to standard technical failure rather than ignoring HTTP 500.',
      },
      {
        label: 'B',
        text: '(1) `secrets.PARTNER_KEY` works natively in Zeebe; (2) `Result Expression` overrides and suppresses `Result Variable`; (3) HTTP `500` returning `null` silently ignores the error and completes the task.',
        rationale:
          'Wrong on EVERY single one of the three points—literally the exact three misconceptions this exam tests!',
      },
      {
        label: 'C',
        text: '(1) `Headers` works only in SaaS; (2) `fullHttpResp` receives `{ status, tokenId }`; (3) `jobError(...)` throws a BPMN Error with code `"503"`.',
        rationale:
          'Wrong on all three: `secrets.PARTNER_KEY` fails in both SaaS & Self-Managed, `Result Variable` stores the raw response (not the Result Expression output), and `jobError` triggers `failJob` (not `throwError`).',
      },
      {
        label: 'D',
        text: '(1) Secrets cannot be used inside `Headers` at all; (2) setting both Result fields fails BPMN deployment; (3) HTTP `500` automatically throws a BPMN Error with `errorCode = "500"`.',
        rationale:
          'Wrong on all three: Secrets in headers via `"{{secrets.NAME}}"` are standard, both Result fields deploy cleanly together, and `null` in Error Expression triggers technical `failJob` (never an automatic BPMN Error).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Writing unquoted `secrets.X` in FEEL, setting both Result Variable + Result Expression, or thinking `else null` swallows HTTP 500.',
      reality: 'Quote `"{{secrets.X}}"` inside FEEL; leave Result Variable empty when using Result Expression; `null` in Error Expression falls back to standard technical `failJob`. Source: https://docs.camunda.io/docs/8.8/components/connectors/use-connectors/',
    },
  },
  {
    id: 'boss-20',
    domain: 'forms',
    topic: 'Zeebe User Task `creating` Corrections + `completing` Denial',
    difficulty: 'brutal',
    bossFight: true,
    codeSnippet: {
      language: 'java',
      label: 'Result of the `completing` listener job for an invalid email domain',
      code: `jobClient
  .newCompleteCommand(job)
  .withResult(r -> r.forUserTask().deny(true))
  .send();`,
    },
    prompt:
      'A Zeebe User Task without an assignee in the model has a `creating` Task Listener, which corrects the assignee to `eva` and the priority to `80`. Eva opens the form, enters an email address with a forbidden domain and submits it. The `completing` Task Listener answers with the code above. What is the state afterwards?',
    options: [
      {
        label: 'A',
        text: 'The task is still open, assigned to `eva` with priority `80`. The process does not move on.',
        rationale:
          'Correct! A denied transition leaves the task as if the lifecycle event never occurred. The corrections of the `creating` listener belong to an earlier transition that was finished, so they stay.',
      },
      {
        label: 'B',
        text: 'The task is open again, but without an assignee and with the default priority `50`, because a denial discards all corrections.',
        rationale:
          'Wrong. A denial discards only corrections made by preceding listeners within the same lifecycle transition. The `creating` transition was finished long before.',
      },
      {
        label: 'C',
        text: 'An incident is raised on the user task, because a denied listener job counts as failed.',
        rationale:
          'Wrong. The listener job is completed successfully. The denial is its result. An incident needs a failed job without retries.',
      },
      {
        label: 'D',
        text: 'The task is completed, because only `creating` and `canceling` can be denied.',
        rationale:
          'Wrong. It is the other way round. `assigning`, `updating` and `completing` can be denied, creation and cancelation cannot.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking a denial raises an incident or resets corrections from earlier transitions.',
      reality: 'Denied = the transition never happened. State and data of the task are preserved, and only corrections of the same transition are discarded. Only `assigning`, `updating` and `completing` can be denied. Source: https://docs.camunda.io/docs/8.8/components/concepts/user-task-listeners/',
    },
  },
];
