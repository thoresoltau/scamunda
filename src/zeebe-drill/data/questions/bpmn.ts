import type { Question } from '../../types';

export const BPMN_QUESTIONS: Question[] = [
  {
    id: 'bpmn-01',
    domain: 'config',
    topic: 'Message Correlation & TTL',
    difficulty: 'brutal',
    c7Trap: true,
    prompt:
      'An upstream payment service publishes a `payment_received` message with `correlationKey = "ord-42"` and `timeToLive = 0` (`PT0S`) 150ms BEFORE the process instance token arrives at the Message Intermediate Catch Event. What happens in Zeebe?',
    options: [
      {
        label: 'A',
        text: 'Zeebe buffers the message for the broker default TTL (typically 1 hour) and correlates it as soon as the token opens the subscription.',
        rationale:
          'Wrong. There is no fallback to a broker default when `timeToLive` is explicitly 0. Zero means zero buffering.',
      },
      {
        label: 'B',
        text: 'The publish command fails with a `NOT_FOUND` gRPC/REST rejection because no open subscription matches `ord-42`.',
        rationale:
          'Wrong—that is Camunda 7 `correlateMessage()` trauma speaking. Zeebe decouples publish from subscription existence; it accepts the message and checks open subscriptions asynchronously.',
      },
      {
        label: 'C',
        text: 'The message is checked against active subscriptions once, finds none, is immediately discarded, and the later process instance sits at the catch event indefinitely.',
        rationale:
          'Correct. In Zeebe, `TTL = 0` means "correlate immediately if a subscription is already open right now; otherwise drop it." No buffer, no error to the publisher, and your catch event waits forever.',
      },
      {
        label: 'D',
        text: 'Zeebe raises an unhandled message incident on the target process definition so an operator can replay it from Operate.',
        rationale:
          'Wrong. Uncorrelated messages never create incidents. Zeebe does not know whether an orphan message is a race condition or noise.',
      },
    ],
    correctIndex: 2,
    trapSummary: {
      trap: 'Assuming Zeebe rejects uncorrelated messages like C7 or applies a default TTL when you pass 0.',
      reality: 'TTL=0 means zero buffering: correlate against currently open subscriptions or silently expire. Always set a positive TTL for async race windows.',
    },
  },
  {
    id: 'bpmn-02',
    domain: 'config',
    topic: 'Message Deduplication (messageId)',
    difficulty: 'hard',
    prompt:
      'Your Kafka consumer replays the same `shipment_dispatched` event twice within 10 seconds with the exact same `messageId = "evt-991"`, `correlationKey = "ord-7"`, and `timeToLive = PT5M`. The process already correlated the first message and moved on. What does Zeebe do with the duplicate?',
    options: [
      {
        label: 'A',
        text: 'Rejects the second publish command with `ALREADY_EXISTS` while the first message TTL has not expired.',
        rationale:
          'Correct. Zeebe tracks `(name, correlationKey, messageId)` for the duration of the message TTL. Any duplicate publish with the same `messageId` within that TTL window is rejected with `ALREADY_EXISTS` for idempotency.',
      },
      {
        label: 'B',
        text: 'Accepts and buffers the second message because the first one was already consumed and removed from the message log.',
        rationale:
          'Wrong. Correlating a message does NOT erase its deduplication record; the `messageId` guard lives until the original TTL expires.',
      },
      {
        label: 'C',
        text: 'Silently drops the second message and returns HTTP 200 / gRPC OK.',
        rationale:
          'Wrong. Zeebe explicitly rejects duplicates (`ALREADY_EXISTS` / 409) so your producer knows it was deduplicated rather than newly accepted.',
      },
      {
        label: 'D',
        text: 'Triggers a second process instance if the process also has a Message Start Event with the same message name.',
        rationale:
          'Wrong. Even for Message Start Events, `messageId` deduplication blocks duplicate creation within the TTL window.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking messageId deduplication disappears once the message is correlated.',
      reality: 'Zeebe enforces idempotency on (name, correlationKey, messageId) for the full TTL window, returning ALREADY_EXISTS on replays.',
    },
  },
  {
    id: 'bpmn-03',
    domain: 'config',
    topic: 'Zeebe User Tasks vs Job Worker User Tasks',
    difficulty: 'hard',
    c7Trap: true,
    prompt:
      'In Camunda 8.8, you switch a User Task from the deprecated Job Worker implementation to a native **Zeebe User Task** (`<zeebe:userTask />`). Your team has a custom microservice polling jobs of type `io.camunda.zeebe:userTask` to sync tasks into an internal portal. What breaks immediately?',
    options: [
      {
        label: 'A',
        text: 'Nothing breaks; Zeebe emits both a native User Task record and an `io.camunda.zeebe:userTask` job for backward compatibility.',
        rationale:
          'Wrong. Native Zeebe User Tasks do NOT create `io.camunda.zeebe:userTask` jobs. That was the entire point of replacing the job-worker shim.',
      },
      {
        label: 'B',
        text: 'The custom worker never receives any jobs because Zeebe manages the User Task lifecycle natively; you must use Task Listeners or the Orchestration Cluster User Task API instead.',
        rationale:
          'Correct. `<zeebe:userTask />` is engine-managed (assigned/completed via the User Task API, with Zeebe Task Listeners for lifecycle hooks like `creating`, `assigning`, `completing`), not a job-worker queue.',
      },
      {
        label: 'C',
        text: 'Zeebe throws a deployment error because native User Tasks cannot exist in a cluster that has registered job workers.',
        rationale:
          'Wrong. Deployment succeeds cleanly; your worker just sits idle polling a job type nobody produces anymore.',
      },
      {
        label: 'D',
        text: 'Camunda Tasklist stops displaying the task because Tasklist only reads job-based user tasks.',
        rationale:
          'Wrong—literally backwards. Tasklist natively supports Zeebe User Tasks, and Job Worker user tasks are the deprecated path.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Zeebe User Tasks still emit io.camunda.zeebe:userTask jobs under the hood.',
      reality: 'Native Zeebe User Tasks bypass job workers completely. Hook lifecycle transitions with User Task Listeners or interact via the Orchestration Cluster REST API.',
    },
  },
  {
    id: 'bpmn-04',
    domain: 'config',
    topic: 'Variable Scope & Shadowing',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'xml',
      label: 'Embedded Subprocess + Output Mapping',
      code: `<!-- Root scope has: status = "PENDING" -->
<bpmn:subProcess id="Sub_Review">
  <bpmn:extensionElements>
    <zeebe:ioMapping>
      <zeebe:input source="=&quot;IN_SUB&quot;" target="status" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
  <!-- Service task inside sets local/job output: { "status": "APPROVED", "notes": "ok" } -->
</bpmn:subProcess>`,
    },
    prompt:
      'Root scope starts with `status = "PENDING"`. The embedded subprocess defines an input mapping `status = "IN_SUB"`, and NO output mapping. Inside the subprocess, a service task completes with `{ "status": "APPROVED", "notes": "ok" }` (no output mapping on the task). After the subprocess finishes, what are the root scope variables?',
    options: [
      {
        label: 'A',
        text: '`status = "APPROVED"` and `notes = "ok"`.',
        rationale:
          'Wrong. Because the subprocess input mapping created a local `status` variable in the subprocess scope, the service task mutated the SHADOWED local `status`, not the root one.',
      },
      {
        label: 'B',
        text: '`status = "PENDING"` and `notes = "ok"`.',
        rationale:
          'Correct. Variable propagation walks upward to the nearest enclosing scope that ALREADY owns that variable name, or falls back to root if none does. `status` existed locally on `Sub_Review` (thanks to the input mapping), so `"APPROVED"` updated the local copy and died when the subprocess ended. `notes` did not exist locally, so it propagated all the way to root!',
      },
      {
        label: 'C',
        text: '`status = "PENDING"` and `notes` is undefined (discarded with the subprocess).',
        rationale:
          'Wrong. Variables without an explicit input/output mapping do NOT stay local to a subprocess unless a variable of that name already exists in that scope.',
      },
      {
        label: 'D',
        text: '`status = "IN_SUB"` and `notes = "ok"`.',
        rationale:
          'Wrong. Input mappings create local variables in the subprocess scope; they never overwrite the parent scope variable.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Believing subprocesses isolate all variables OR that job completions always write to root.',
      reality: 'Zeebe merges unmapped variables into the nearest scope that already declares that name, else root. An input mapping shadows that name locally, trapping updates inside the subprocess unless explicitly mapped out.',
    },
  },
  {
    id: 'bpmn-05',
    domain: 'config',
    topic: 'Call Activity Variable Propagation',
    difficulty: 'hard',
    codeSnippet: {
      language: 'xml',
      label: 'Call Activity config',
      code: `<bpmn:callActivity id="Call_KYC" name="Run KYC">
  <bpmn:extensionElements>
    <zeebe:calledElement
      processId="kyc-check"
      propagateAllChildVariables="false"
      propagateAllParentVariables="false" />
    <zeebe:ioMapping>
      <zeebe:input source="=customerId" target="applicantId" />
      <zeebe:output source="=kycPassed" target="isVerified" />
    </zeebe:ioMapping>
  </bpmn:extensionElements>
</bpmn:callActivity>`,
    },
    prompt:
      'In the Call Activity above, `kyc-check` modifies `applicantId`, creates `kycPassed = true`, and creates `rawReport = {...}`. What variables does `Call_KYC` write to the parent process on completion, and what would change if `propagateAllChildVariables` were left at its default?',
    options: [
      {
        label: 'A',
        text: 'Only `isVerified`. At the default (`true`), ALL child variables would ALSO be merged into the parent.',
        rationale:
          'Wrong about the default. It is `true`, but the Call Activity defines an output mapping, and then only the mapped variables are propagated.',
      },
      {
        label: 'B',
        text: 'Only `isVerified`. At the default (`true`), the result would be the same, because an output mapping is defined.',
        rationale:
          'Correct! As soon as a Call Activity has output mappings, only the variables defined there are propagated. Without any output mapping, the default `true` would copy every child variable into the parent.',
      },
      {
        label: 'C',
        text: '`applicantId` and `isVerified` are written to parent because input mappings are bidirectional.',
        rationale:
          'Wrong. `<zeebe:input>` mappings are strictly one-way (parent -> child on activation).',
      },
      {
        label: 'D',
        text: 'An incident is thrown because `propagateAllParentVariables="false"` forbids `<zeebe:input>` mappings from reading `customerId`.',
        rationale:
          'Wrong. `propagateAllParentVariables="false"` only disables automatic bulk copying of all parent variables; explicit `<zeebe:input>` mappings are the exact intended replacement.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming that `propagateAllChildVariables="true"` copies all child variables in addition to the output mappings.',
      reality: 'No output mapping + default `true` = all child variables. Output mapping = only the mapped variables. No output mapping + `false` = nothing. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/call-activities/',
    },
  },
  {
    id: 'bpmn-06',
    domain: 'config',
    topic: 'BPMN Error vs Technical Incident',
    difficulty: 'hard',
    prompt:
      'A payment worker calls Stripe and receives `HTTP 402 Card Declined`. A second call receives `HTTP 503 Service Unavailable`. Which Zeebe worker commands should be invoked, and what happens if the BPMN Error has no catching boundary event or error event subprocess?',
    options: [
      {
        label: 'A',
        text: 'Use `throwError` for 402 and `failJob` (with retries > 0) for 503. An uncaught BPMN Error turns into an incident in Operate.',
        rationale:
          'Correct. Business failures that alter control flow use `throwError` (matched by errorCode to a boundary event or Error Event Subprocess). Transient infra glitches use `failJob` with decremented retries and backoff. If nothing catches a thrown BPMN Error, Zeebe raises an incident rather than silently terminating.',
      },
      {
        label: 'B',
        text: 'Use `throwError` for 402 and `failJob` for 503. An uncaught BPMN Error silently terminates the current process instance with status `CANCELED`.',
        rationale:
          'Wrong. An uncaught BPMN Error does NOT cancel the instance; it freezes the token and raises an incident in Operate so you know your model missed a catch handler.',
      },
      {
        label: 'C',
        text: 'Use `failJob` with `retries = 0` for 402 so an Error Boundary Event catches the incident, and `failJob` with `retries > 0` for 503.',
        rationale:
          'Wrong. Error Boundary Events NEVER catch technical incidents (retries = 0). Incidents are operational stops, not BPMN error events.',
      },
      {
        label: 'D',
        text: 'Use `throwError` for both; Zeebe automatically retries `throwError` three times before routing to the Error Boundary Event.',
        rationale:
          'Wrong. `throwError` does zero retries—it immediately interrupts the job/activity and searches enclosing scopes for a matching Error Catch Event.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Error Boundary Events catch failed jobs (retries=0) or that uncaught BPMN errors terminate the process.',
      reality: 'throwError = business path (no retries; becomes incident if uncaught). failJob = technical failure (retries + backoff; becomes incident at retries=0, never caught by Error Boundary Events).',
    },
  },
  {
    id: 'bpmn-07',
    domain: 'modeling',
    topic: 'Event-Based Gateway Semantics',
    difficulty: 'hard',
    prompt:
      'A token enters an Event-Based Gateway connected to: (1) a Message Catch Event `customer_confirmed`, (2) a Timer Catch Event `PT24H`, and (3) a Service Task `Send Reminder`. What happens when you try to deploy this BPMN diagram to Zeebe?',
    options: [
      {
        label: 'A',
        text: 'It deploys fine; Zeebe activates the Service Task immediately and cancels it if the message arrives first.',
        rationale:
          'Wrong. Service Tasks are not valid targets of an Event-Based Gateway in BPMN 2.0 or Zeebe.',
      },
      {
        label: 'B',
        text: 'Deployment is rejected: every outgoing sequence flow of an Event-Based Gateway must target a supported intermediate catching event (Message, Timer, Signal), and cannot have condition expressions.',
        rationale:
          'Correct. Event-Based Gateways race external/time triggers, not active tasks. Zeebe strictly validates this at deployment time (and rejects conditional flows or unsupported task types after the gateway).',
      },
      {
        label: 'C',
        text: 'It deploys, but raises a runtime incident as soon as a token reaches the gateway.',
        rationale:
          'Wrong. Zeebe catches illegal Event-Based Gateway targets during BPMN deployment validation, before any instance can start.',
      },
      {
        label: 'D',
        text: 'It deploys only if the Service Task is marked as the default flow.',
        rationale:
          'Wrong. Event-Based Gateways cannot have default flows or conditional expressions at all—the first event to fire wins.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Attaching Service/User tasks or conditional expressions directly after an Event-Based Gateway.',
      reality: 'Event-Based Gateways only race catching events (Timer, Message or Signal). A Receive Task is not allowed. The flows have no conditions and no default flow, and invalid targets fail at deployment. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/event-based-gateways/',
    },
  },
  {
    id: 'bpmn-08',
    domain: 'modeling',
    topic: 'Inclusive Gateway (OR) Merging',
    difficulty: 'brutal',
    prompt:
      'A diverging Inclusive Gateway (OR) has 3 outgoing flows. For an order, flows 1 and 2 evaluate to `true` and flow 3 evaluates to `false`. Flows 1 and 2 later converge at a merging Parallel Gateway (AND) that ALSO has a third incoming flow from flow 3. What happens at runtime?',
    options: [
      {
        label: 'A',
        text: 'The merging Parallel Gateway inspects the upstream OR gateway, sees only 2 branches were taken, and proceeds once both arrive.',
        rationale:
          'Wrong. Parallel Gateways are completely blind to upstream gateways; they strictly wait for a token on EVERY incoming sequence flow.',
      },
      {
        label: 'B',
        text: 'Deadlock: the merging Parallel Gateway waits forever for a token on incoming flow 3, which will never arrive.',
        rationale:
          'Correct. Classic BPMN execution trap. A converging AND gateway requires 1 token per incoming edge. Pairing a diverging OR with a converging AND deadlocks whenever fewer than all branches fire. You must pair a diverging OR with a converging OR gateway.',
      },
      {
        label: 'C',
        text: 'Zeebe detects the static deadlock at deployment time and rejects the BPMN.',
        rationale:
          'Wrong. Zeebe does not perform full reachability/soundness deadlock proofs at deployment. It will happily deploy your deadlock to production.',
      },
      {
        label: 'D',
        text: 'After the 2 tokens arrive, Zeebe raises a `GATEWAY_MERGE_TIMEOUT` incident.',
        rationale:
          'Wrong. There is no such incident. The process instance simply sits `ACTIVE` at the joining AND gateway until eternity (or someone runs Process Instance Modification).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming a merging Parallel (AND) gateway knows how many branches an upstream OR gateway actually activated.',
      reality: 'Joining AND waits for ALL incoming sequence flows unconditionally -> permanent deadlock if any branch wasn’t taken. Always pair diverging OR with converging OR.',
    },
  },
  {
    id: 'bpmn-09',
    domain: 'config',
    topic: 'ISO-8601 Timers (Cycle vs Duration vs Date)',
    difficulty: 'hard',
    prompt:
      'You configure a **non-interrupting** Timer Boundary Event on a User Task with timer definition `R3/PT2H`. What does Zeebe execute if the user never completes the task?',
    options: [
      {
        label: 'A',
        text: 'Fires immediately on task entry, then again at 2h and 4h (3 total), and keeps the User Task active.',
        rationale:
          'Wrong. `R3/PT2H` does NOT fire immediately at t=0. The first trigger fires after the first 2-hour interval (t=2h, t=4h, t=6h).',
      },
      {
        label: 'B',
        text: 'Fires at 2h, 4h, and 6h (3 times total) without canceling the User Task, then stops firing.',
        rationale:
          'Correct. `R3/PT2H` is an ISO-8601 repeating cycle with 3 repetitions every 2 hours. Because the boundary event is non-interrupting, each firing spawns a new token on the boundary path while leaving the User Task open. After the 3rd trigger, the cycle exhausts.',
      },
      {
        label: 'C',
        text: 'Deployment fails because repeating cycles (`R.../PT...`) are only allowed on Timer Start Events, never on Boundary Events.',
        rationale:
          'Wrong. Repeating cycles ARE allowed on **non-interrupting** Timer Boundary Events (and non-interrupting Timer Event Subprocesses). They are forbidden on **interrupting** boundary events and intermediate catch events because those can only fire once.',
      },
      {
        label: 'D',
        text: 'Fires every 2 hours forever until the User Task completes, because `R3` sets a 3-hour grace window.',
        rationale:
          'Wrong. `R3` means exactly 3 repetitions. Infinite repetition is `R/PT2H` (no count after `R`).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing R3/PT2H with firing at t=0 or assuming cycles are illegal on boundary events.',
      reality: 'Cycles (R3/PT2H, R/PT2H) work on Timer Start Events and non-interrupting Timer Boundary/Event-Subprocess events. First firing happens after one full interval.',
    },
  },
  {
    id: 'bpmn-10',
    domain: 'modeling',
    topic: 'Terminate End Event Scope',
    difficulty: 'brutal',
    prompt:
      'Inside an **embedded subprocess** that runs in parallel with Task X in the parent process, a token hits a **Terminate End Event**. What happens to Task X and to other active tokens inside the same embedded subprocess?',
    options: [
      {
        label: 'A',
        text: 'Both the other tokens in the embedded subprocess AND Task X in the parent process are immediately terminated.',
        rationale:
          'Wrong. A Terminate End Event only terminates the **immediate enclosing scope** (the embedded subprocess here), never sibling tokens in the parent process.',
      },
      {
        label: 'B',
        text: 'All active tokens inside the embedded subprocess are terminated and the subprocess completes normally along its outgoing flow; Task X in the parent process is NOT affected.',
        rationale:
          'Correct! In BPMN 2.0 and Zeebe, a Terminate End Event placed inside an embedded subprocess terminates ONLY that subprocess scope—canceling sibling tokens inside the subprocess and letting the subprocess exit normally—without killing parallel tokens (Task X) in the parent process.',
      },
      {
        label: 'C',
        text: 'Zeebe rejects deployment because Terminate End Events are only legal at the root process level.',
        rationale:
          'Wrong. Terminate End Events are explicitly supported inside embedded subprocesses (and event subprocesses) in Zeebe.',
      },
      {
        label: 'D',
        text: 'Only the single token that hit the Terminate End Event ends; sibling tokens inside the subprocess continue running.',
        rationale:
          'Wrong. That describes a plain None End Event, not a Terminate End Event.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming a Terminate End Event inside an embedded subprocess kills the entire root process instance.',
      reality: 'A Terminate End Event kills all tokens inside its immediate enclosing scope (root process if at root, or just that embedded subprocess if placed inside one).',
    },
  },
  {
    id: 'bpmn-11',
    domain: 'config',
    topic: 'Multi-Instance Completion Condition',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'xml',
      label: 'Parallel Multi-Instance User Task',
      code: `<bpmn:multiInstanceLoopCharacteristics>
  <bpmn:extensionElements>
    <zeebe:loopCharacteristics
      inputCollection="=reviewers"
      inputElement="reviewer"
      outputCollection="decisions"
      outputElement="=decision" />
  </bpmn:extensionElements>
  <bpmn:completionCondition xsi:type="bpmn:tFormalExpression">
    =some d in decisions satisfies d = "REJECT"
  </bpmn:completionCondition>
</bpmn:multiInstanceLoopCharacteristics>`,
    },
    prompt:
      'There are 5 reviewers in `reviewers`. Reviewer #1 completes their task with `decision = "REJECT"` while reviewers #2–#5 still have open User Tasks. What does Zeebe do next?',
    options: [
      {
        label: 'A',
        text: 'Cancels the 4 remaining active User Tasks immediately, writes `decisions` with the collected `"REJECT"` to the parent scope, and moves the token past the multi-instance activity.',
        rationale:
          'Correct. Zeebe evaluates `completionCondition` after each instance completes (its `outputElement` is inserted at the same index as its input element). Since `some d in decisions satisfies d = "REJECT"` is `true`, Zeebe terminates all remaining active instances and proceeds.',
      },
      {
        label: 'B',
        text: 'Waits for all 5 reviewers to finish, then evaluates `completionCondition` once at the end.',
        rationale:
          'Wrong. Evaluating at the end would defeat the entire purpose of short-circuiting a multi-instance loop.',
      },
      {
        label: 'C',
        text: 'Raises an incident because `decisions` is only initialized after all 5 instances complete.',
        rationale:
          'Wrong. Zeebe initializes `outputCollection` as a list before instances run and updates it as each instance finishes so `completionCondition` can inspect it live.',
      },
      {
        label: 'D',
        text: 'Cancels the remaining 4 tasks, but discards `decisions` because the loop exited early.',
        rationale:
          'Wrong. Collected outputs from already-completed instances are preserved and propagated.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming outputCollection is unavailable inside completionCondition or that remaining instances stay open.',
      reality: 'completionCondition runs after every instance completion with the updated outputCollection; when true, Zeebe immediately terminates all remaining active instances. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/multi-instance/',
    },
  },
  {
    id: 'bpmn-12',
    domain: 'config',
    topic: 'Multi-Instance Empty inputCollection',
    difficulty: 'hard',
    prompt:
      'A token reaches a Multi-Instance Service Task whose `inputCollection` expression `=order.lineItems` evaluates to `[]` (an empty list). What happens in Zeebe?',
    options: [
      {
        label: 'A',
        text: 'Zeebe raises an incident because a multi-instance body requires at least one element.',
        rationale:
          'Wrong. An empty list `[]` is a valid list—Zeebe raises an incident only if `inputCollection` evaluates to `null` or a non-list type (like a string or number).',
      },
      {
        label: 'B',
        text: 'The multi-instance activity completes immediately with 0 executions (creating an empty `outputCollection` `[]` if configured) and the token continues down the outgoing sequence flow.',
        rationale:
          'Correct. Empty list = 0 iterations, clean pass-through. If `outputCollection` is configured, it is set to `[]`. If `inputCollection` were `null`, THAT would create an incident.',
      },
      {
        label: 'C',
        text: 'The service task executes once with `inputElement = null`.',
        rationale:
          'Wrong. Zeebe does not invent a phantom null iteration.',
      },
      {
        label: 'D',
        text: 'The token stalls at the activity until a variable update populates `order.lineItems`.',
        rationale:
          'Wrong. Zeebe evaluates `inputCollection` once on activation; it never watches variables for future mutations.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Treating empty list [] and null the same in multi-instance inputCollection.',
      reality: '[] cleanly executes 0 times and skips forward. null (or non-array) throws an incident immediately.',
    },
  },
  {
    id: 'bpmn-13',
    domain: 'modeling',
    topic: 'Event Subprocess: Interrupting vs Non-Interrupting',
    difficulty: 'hard',
    prompt:
      'An **interrupting** Message Event Subprocess (`cancel_order`) is defined at root process level. While a token is waiting inside an embedded subprocess on a User Task, `cancel_order` correlates. What happens to the main flow and to the process instance after the Event Subprocess finishes?',
    options: [
      {
        label: 'A',
        text: 'The main flow (including the embedded subprocess and User Task) is immediately canceled; when the Event Subprocess reaches its None End Event, the entire process instance completes.',
        rationale:
          'Correct. An interrupting Event Subprocess cancels all other active tokens in its enclosing scope (here, the root process). Once the Event Subprocess ends, there are no remaining tokens, so the process instance ends.',
      },
      {
        label: 'B',
        text: 'The main flow is paused until the Event Subprocess finishes, then resumes at the User Task.',
        rationale:
          'Wrong. BPMN Event Subprocesses never "pause and resume" tokens. Interrupting cancels them permanently; non-interrupting lets them run concurrently.',
      },
      {
        label: 'C',
        text: 'The User Task inside the embedded subprocess survives because embedded subprocesses shield their children from root-level Event Subprocesses.',
        rationale:
          'Wrong. Canceling the root scope cascades recursively down into every nested embedded subprocess (and even cancels active Call Activity child instances!).',
      },
      {
        label: 'D',
        text: 'The process instance finishes with state `TERMINATED` instead of `COMPLETED`.',
        rationale:
          'Wrong. Finishing through an interrupting Event Subprocess’s End Event still completes the process instance normally (`COMPLETED`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking interrupting Event Subprocesses pause-and-resume the main path or fail to cancel nested scopes.',
      reality: 'Interrupting Event Subprocesses permanently cancel all sibling tokens (recursively into child subprocesses/call activities) and complete the enclosing scope when they end.',
    },
  },
  {
    id: 'bpmn-14',
    domain: 'modeling',
    topic: 'Signal Events vs Message Events',
    difficulty: 'hard',
    prompt:
      'You need to notify ALL currently waiting order-fulfillment process instances (across 400 active instances) that a warehouse strike has started—without knowing their individual correlation keys. Why should you use a Signal Event instead of a Message Event, and what is the biggest Signal gotcha in Zeebe?',
    options: [
      {
        label: 'A',
        text: 'Signals broadcast to all matching Signal Catch/Start events without a correlation key; the gotcha is that Signals are NEVER buffered (no TTL)—any instance that arrives 1ms later misses it.',
        rationale:
          'Correct. Signals are pure broadcast (1-to-many, no correlation key) and strictly fire-and-forget with zero buffering. Messages are 1-to-1 per correlationKey (per subscription) and support TTL buffering.',
      },
      {
        label: 'B',
        text: 'Signals broadcast to all matching subscriptions and buffer for 24 hours by default, which can cause memory bloat if overused.',
        rationale:
          'Wrong. Signals have NO TTL and NO buffering in Zeebe. If a subscription isn’t open at the exact moment of broadcast, it never sees the signal.',
      },
      {
        label: 'C',
        text: 'Signals only work within a single process instance; you must use a Message Event with wildcard `correlationKey = "*"` for cross-instance broadcast.',
        rationale:
          'Wrong. There is no wildcard correlationKey in Zeebe Messages, and Signals explicitly broadcast across all instances and Signal Start Events across the cluster (within the same tenant).',
      },
      {
        label: 'D',
        text: 'Signals cannot carry variables, whereas Messages can.',
        rationale:
          'Wrong. Zeebe Signal broadcasts (`BroadcastSignal`) DO support a variables payload.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Signals have a TTL buffer like Messages, or that Messages support wildcard correlation.',
      reality: 'Signals broadcast 1-to-many with variables and no correlation key, but have ZERO buffering (no TTL). Miss the moment, miss the signal.',
    },
  },
  {
    id: 'bpmn-15',
    domain: 'modeling',
    topic: 'Escalation Events',
    difficulty: 'hard',
    prompt:
      'A Call Activity invokes a child process. Halfway through the child process, an Intermediate **Escalation Throw Event** (`code = "SLA_RISK"`) fires. The parent process has a **non-interrupting** Escalation Boundary Event (`code = "SLA_RISK"`) on the Call Activity. What happens?',
    options: [
      {
        label: 'A',
        text: 'The child process is immediately aborted and the parent follows the boundary flow.',
        rationale:
          'Wrong. That would happen with an Error Event (or an interrupting Escalation boundary). Non-interrupting Escalation leaves the child process running uninterrupted.',
      },
      {
        label: 'B',
        text: 'The parent’s non-interrupting boundary event triggers in parallel while the child process continues executing past the Escalation Throw Event.',
        rationale:
          'Correct. That is the exact superpower of Escalation vs. Error: an Intermediate Escalation Throw Event notifies an enclosing scope (embedded subprocess or Call Activity parent) WITHOUT aborting the child execution when caught non-interruptingly.',
      },
      {
        label: 'C',
        text: 'Nothing happens; Escalation events do not cross Call Activity boundaries—only embedded subprocesses.',
        rationale:
          'Wrong. Escalations DO propagate across Call Activity boundaries to the calling parent process in Zeebe.',
      },
      {
        label: 'D',
        text: 'An incident is raised because Escalations can only be thrown from End Events, not Intermediate Throw Events.',
        rationale:
          'Wrong. Unlike BPMN Errors (which are only End Events or worker `throwError`), Escalations support both Intermediate Throw Events and End Events.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Conflating Escalation with Error or thinking Escalation cannot cross Call Activity boundaries.',
      reality: 'Escalations support Intermediate Throw Events, propagate across subprocesses and Call Activities, and can be caught non-interruptingly so the child keeps running.',
    },
  },
  {
    id: 'bpmn-16',
    domain: 'modeling',
    topic: 'Compensation Events',
    difficulty: 'brutal',
    prompt:
      'Tasks A (`Reserve Inventory`) and B (`Charge Card`) are in the same scope, and both have a Compensation Boundary Event with an undo task. Task A completes. Task B then fails with a BPMN Error, which is caught by an Error Boundary Event **on Task B**. Its path leads to a **Compensation Intermediate Throw Event** in the same scope that references no specific activity. Which compensation handlers run?',
    options: [
      {
        label: 'A',
        text: 'Both `Undo Charge Card` and `Release Inventory`, in reverse order.',
        rationale:
          'Wrong twice. Task B was terminated by the error, so its handler is not invoked. And Camunda invokes all handlers at once, without any specific order.',
      },
      {
        label: 'B',
        text: 'Only `Release Inventory` (for Task A), because Task B never completed.',
        rationale:
          'Correct! The throw event invokes the handlers of all completed activities in its scope. The handlers of active or terminated activities are not invoked.',
      },
      {
        label: 'C',
        text: 'None, because the throw event does not name an activity to compensate.',
        rationale:
          'Wrong. Without a specific activity, the event triggers compensation for all completed activities in its scope.',
      },
      {
        label: 'D',
        text: 'None. An incident is raised, because only a Compensation End Event can trigger compensation.',
        rationale:
          'Wrong. Both the intermediate throw event and the end event trigger compensation.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming that a failed or aborted task is compensated together with the tasks before it.',
      reality: 'Only completed activities in the scope of the throw event are compensated. If the activities are inside an embedded subprocess that was terminated, none of its handlers run. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/compensation-events/',
    },
  },
  {
    id: 'bpmn-17',
    domain: 'config',
    topic: 'Execution Listeners (Camunda 8.6–8.8)',
    difficulty: 'brutal',
    prompt:
      'You attach a `start` Execution Listener (job type `audit-start`) to a Service Task (`charge-card`). When the token enters the Service Task, in what exact order does Zeebe execute things, and what happens if `audit-start` fails all retries?',
    options: [
      {
        label: 'A',
        text: 'Both `audit-start` and `charge-card` jobs are created in parallel so auditing doesn’t add latency.',
        rationale:
          'Wrong. Execution Listeners are strictly synchronous/blocking gates in the element lifecycle, not fire-and-forget sidecars.',
      },
      {
        label: 'B',
        text: 'Input mappings run, then `audit-start` listener job runs and must complete BEFORE the `charge-card` job is even created; if `audit-start` runs out of retries, an incident halts execution before `charge-card` ever starts.',
        rationale:
          'Correct. Start Execution Listeners execute as blocking Zeebe jobs before the element’s main work (`charge-card`) is created. Bonus exam fact: `start` listeners run sequentially in configured order, and any variables they return are merged before the task itself runs.',
      },
      {
        label: 'C',
        text: 'The `charge-card` job runs first, and `audit-start` runs right after the worker activates it.',
        rationale:
          'Wrong. Start Execution Listeners fire before the activity’s primary job is activated/created.',
      },
      {
        label: 'D',
        text: 'If `audit-start` fails, Zeebe logs a warning and proceeds to `charge-card` so listeners cannot break business flows.',
        rationale:
          'Wrong. A failed Execution Listener raises a real incident and blocks the token—just like any other Zeebe job.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Treating Execution Listeners as non-blocking async hooks or C7 in-JVM JavaDelegates.',
      reality: 'In C8, Execution Listeners are regular Zeebe jobs that execute sequentially and block the element lifecycle. If a listener fails all retries, it raises an incident and blocks the activity.',
    },
  },
  {
    id: 'bpmn-18',
    domain: 'config',
    topic: 'Script Task: FEEL vs Job Worker',
    difficulty: 'hard',
    c7Trap: true,
    prompt:
      'Coming from Camunda 7, a developer wants to run a short calculation inside a **Script Task** without deploying any external microservice/worker. How does Camunda 8.8 support this natively inside the Zeebe engine?',
    options: [
      {
        label: 'A',
        text: 'Embed JavaScript (GraalJS) or Groovy directly inside `<bpmn:script>`—Zeebe executes JVM scripts natively.',
        rationale:
          'Wrong—classic C7 trap. Zeebe NEVER executes arbitrary Groovy/JS/Python inside the broker (that would nuke broker determinism and throughput).',
      },
      {
        label: 'B',
        text: 'Use a **FEEL expression** implementation on the Script Task with a `resultVariable`; Zeebe evaluates FEEL natively on the broker without a job worker.',
        rationale:
          'Correct. Camunda 8 Script Tasks support two implementations: (1) Native **FEEL expression** (evaluated directly by Zeebe with a `resultVariable`, zero external workers), or (2) **Job Worker** (delegated to an external worker via `<zeebe:taskDefinition type="..." />`).',
      },
      {
        label: 'C',
        text: 'Zeebe has no native script execution at all; every Script Task requires an external Job Worker.',
        rationale:
          'Wrong. That was true in very early C8 versions, before native FEEL Script Tasks were introduced. In 8.8, FEEL Script Tasks run directly inside Zeebe.',
      },
      {
        label: 'D',
        text: 'Use a Manual Task with an output mapping, because Script Tasks are deprecated in Camunda 8.8.',
        rationale:
          'Wrong. Script Tasks with FEEL are supported and idiomatic in 8.8, not deprecated. A Manual Task calculates nothing, and Zeebe ignores an output mapping on it.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Zeebe runs inline JavaScript/Groovy in Script Tasks like C7, OR thinking Script Tasks always need a worker.',
      reality: 'Zeebe executes FEEL Script Tasks natively in-engine (set FEEL expression + resultVariable). For JS/Python/Java, you must switch the Script Task to a Job Worker implementation.',
    },
  },
  {
    id: 'bpmn-19',
    domain: 'config',
    topic: 'XOR Gateway Default Flow & Unmatched Conditions',
    difficulty: 'hard',
    prompt:
      'A token arrives at a diverging Exclusive Gateway (XOR) with two conditional outgoing flows (`=amount > 100` and `=amount < 100`) and NO default flow. At runtime, `amount = 100`. What happens?',
    options: [
      {
        label: 'A',
        text: 'The token takes the first sequence flow defined in the XML as an implicit fallback.',
        rationale:
          'Wrong. Zeebe never silently guesses a fallback when no default flow is marked.',
      },
      {
        label: 'B',
        text: 'The process instance completes silently because no outgoing path matched.',
        rationale:
          'Wrong. A dead-end XOR gateway is an execution error, not a valid termination.',
      },
      {
        label: 'C',
        text: 'Zeebe raises an incident at the XOR gateway because no outgoing sequence flow evaluated to `true` and no default flow exists.',
        rationale:
          'Correct. In Zeebe, if every outgoing condition on an XOR (or OR) gateway evaluates to `false` and there is no default flow, Zeebe immediately raises an incident at the gateway.',
      },
      {
        label: 'D',
        text: 'Deployment fails because Zeebe statically checks that conditions cover all numeric ranges.',
        rationale:
          'Wrong. Zeebe does not run an SMT solver on your FEEL expressions at deploy time.',
      },
    ],
    correctIndex: 2,
    trapSummary: {
      trap: 'Assuming an unmatched XOR gateway silently ends the token or picks the first branch.',
      reality: 'An XOR gateway without a matching condition and without a default flow raises an incident. A condition that evaluates to null raises an incident too, even with a default flow. Always define a Default Flow or guarantee exhaustive boolean conditions. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/exclusive-gateways/',
    },
  },
  {
    id: 'bpmn-20',
    domain: 'modeling',
    topic: 'Manual Task & Send Task in Zeebe',
    difficulty: 'hard',
    prompt:
      'How does Zeebe execute a **Manual Task** vs. a **Send Task** at runtime?',
    options: [
      {
        label: 'A',
        text: 'Manual Task creates a task in Camunda Tasklist without a form; Send Task automatically publishes a Zeebe Message.',
        rationale:
          'Wrong on BOTH counts! Manual Tasks never show up in Tasklist (that’s a User Task), and Send Tasks do NOT auto-publish messages—they behave identically to Service Tasks.',
      },
      {
        label: 'B',
        text: 'Manual Task is a pass-through (activates and immediately completes, without a job); Send Task creates a Zeebe Job requiring a Job Worker (or Outbound Connector) just like a Service Task.',
        rationale:
          'Correct! Manual Task = zero wait, instant pass-through (useful to document a step that happens outside the system; Zeebe ignores an output mapping on it). Send Task = requires `<zeebe:taskDefinition type="..." />` and is executed by a Job Worker / Connector identically to a Service Task.',
      },
      {
        label: 'C',
        text: 'Manual Task pauses the token until an operator completes it in Operate; Send Task broadcasts a Signal.',
        rationale:
          'Wrong. Manual Tasks never wait—they immediately pass the token through.',
      },
      {
        label: 'D',
        text: 'Both Manual Task and Send Task are ignored by Zeebe as non-executable documentation elements.',
        rationale:
          'Wrong. Send Task requires a task definition and creates a job; a Manual Task is activated and completed right away, so the token passes through it.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Manual Task creates a human task in Tasklist or that Send Task natively publishes a Zeebe message.',
      reality: 'Manual Task = instant pass-through (no wait). Send Task = Job Worker task identical in runtime mechanics to Service Task.',
    },
  },
  {
    id: 'bpmn-21',
    domain: 'modeling',
    topic: 'Pools, Lanes & Execution Semantics',
    difficulty: 'hard',
    prompt:
      'A developer places two User Tasks inside a Lane named `"Finance Team"` inside Pool A, and draws a Message Flow arrow from a Send Task in Pool A to a Message Start Event in Pool B. Which of the following is ACTUALLY enforced by Zeebe at runtime?',
    options: [
      {
        label: 'A',
        text: 'Zeebe automatically assigns both User Tasks to candidate group `"Finance Team"`, and automatically routes the Send Task directly to Pool B’s Message Start Event.',
        rationale:
          'Wrong on BOTH counts. Lanes are pure visual documentation in Zeebe, and Message Flows are pure visual documentation too!',
      },
      {
        label: 'B',
        text: 'Neither Lanes nor Message Flows affect Zeebe execution: you must configure `candidateGroups` on each User Task and explicitly publish a matching Zeebe Message from the Send Task’s worker/connector.',
        rationale:
          'Correct. Exam favorite! Lanes carry zero runtime semantics in Zeebe (no auto-assignment). Message Flows between pools are visual only—the Send Task worker must call `PublishMessage` with the exact message name configured on Pool B’s Message Start Event.',
      },
      {
        label: 'C',
        text: 'Lanes are visual-only, but Zeebe automatically executes Message Flows between two executable pools deployed in the same diagram.',
        rationale:
          'Wrong. Even when two executable pools live in the same `.bpmn` file, Zeebe never auto-publishes across a Message Flow line.',
      },
      {
        label: 'D',
        text: 'Zeebe rejects any `.bpmn` file containing more than one executable Pool.',
        rationale:
          'Wrong. A single `.bpmn` collaboration diagram CAN deploy multiple executable pools—each becomes its own deployed process definition.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Lanes auto-assign User Tasks or Message Flows automatically send Zeebe messages between pools.',
      reality: 'Both Lanes and Message Flows have ZERO runtime execution behavior in Zeebe. Configure candidate groups and explicit PublishMessage calls yourself.',
    },
  },
  {
    id: 'bpmn-22',
    domain: 'config',
    topic: 'Message Correlation Across Multiple Open Subscriptions',
    difficulty: 'brutal',
    prompt:
      'Two different active instances of Process P (Instance 101 and Instance 102) BOTH happen to have an open Message Catch Event for message `invoice_paid` with the exact same `correlationKey = "CUST-9"`. One `invoice_paid` message with `correlationKey = "CUST-9"` is published. What happens?',
    options: [
      {
        label: 'A',
        text: 'Both Instance 101 and Instance 102 correlate the message because they share the same correlation key.',
        rationale:
          'Wrong. A single published message correlates at most ONCE per process definition (not to every matching instance of the same process).',
      },
      {
        label: 'B',
        text: 'Zeebe rejects the publish command with an `AMBIGUOUS_CORRELATION` error.',
        rationale:
          'Wrong—that is Camunda 7’s `MismatchingMessageCorrelationException`! Zeebe does NOT fail on multiple matching subscriptions.',
      },
      {
        label: 'C',
        text: 'Zeebe correlates the message to ONE matching instance (which one is non-deterministic, so you must not rely on it), while the other instance stays waiting; note that if a DIFFERENT process definition Q also had a matching subscription, Q could also receive a correlation.',
        rationale:
          'Correct! In Zeebe, a published message is correlated to at most one subscription per `bpmnProcessId` (process definition). Between two instances of the SAME process, only one gets it and the other keeps waiting—no exception thrown. (That’s why unique correlation keys per instance matter!)',
      },
      {
        label: 'D',
        text: 'Zeebe raises an incident on both instances to prevent split-brain correlation.',
        rationale:
          'Wrong. No incident is raised; one instance silently gets the message and the other stays stuck waiting.',
      },
    ],
    correctIndex: 2,
    trapSummary: {
      trap: 'Expecting C7’s MismatchingMessageCorrelationException or thinking one message wakes all instances with the same key.',
      reality: 'Zeebe correlates a message to at most one open subscription per process definition ID, silently leaving any duplicate-key sibling instance waiting. Source: https://docs.camunda.io/docs/8.8/components/concepts/messages/',
    },
  },
  {
    id: 'bpmn-23',
    domain: 'config',
    topic: 'Message Start Event & Correlation Key',
    difficulty: 'hard',
    prompt:
      'A process has a **Message Start Event** (`name = "order_created"`). You publish `order_created` with `correlationKey = "ORD-1"` and `messageId = "m-1"`, and an instance starts. While it is still active, you publish `order_created` again with the same `correlationKey = "ORD-1"`, but `messageId = "m-2"` and a TTL of one hour. What happens?',
    options: [
      {
        label: 'A',
        text: 'No second instance starts for now. The message is buffered and starts a new instance if the first one ends within the hour.',
        rationale:
          'Correct! While an instance that was started with the same correlation key is active, the message is not correlated to the start event. With a TTL > 0 it waits in the buffer. With a TTL of 0 it would be discarded.',
      },
      {
        label: 'B',
        text: 'A second instance starts at once, because Message Start Events ignore the correlation key.',
        rationale:
          'Wrong. You configure no correlation key on the start event in the model, but the key of the published message still controls whether a new instance is created.',
      },
      {
        label: 'C',
        text: 'The second publish is rejected, because a message with the same correlation key already exists.',
        rationale:
          'Wrong. A message is only rejected if the name, the correlation key AND the message ID match a message that is still buffered. Here the IDs differ.',
      },
      {
        label: 'D',
        text: 'The message is correlated to the running instance and updates its variables.',
        rationale:
          'Wrong. The running instance has no open subscription for this message. The start event only creates new instances.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking that a Message Start Event ignores the correlation key, or that the key alone makes a message a duplicate.',
      reality: 'One active instance per correlation key on a Message Start Event. Deduplication is a separate mechanism that needs the message ID. Sources: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/message-events/ and https://docs.camunda.io/docs/8.8/components/concepts/messages/',
    },
  },
  {
    id: 'bpmn-24',
    domain: 'modeling',
    topic: 'Overlapping Conditions: XOR vs Inclusive (OR) Gateway',
    difficulty: 'hard',
    prompt:
      'A diverging gateway has two conditional outgoing sequence flows: `=isVip` -> Task B and `=total > 100` -> Task C. At runtime, `isVip = true` AND `total = 250`, so both conditions are fulfilled. What happens if the gateway is an **Exclusive (XOR) Gateway**, and what if it is an **Inclusive (OR) Gateway**?',
    options: [
      {
        label: 'A',
        text: 'XOR and OR both activate Task B and Task C, because every fulfilled condition is taken.',
        rationale:
          'Wrong for XOR. An exclusive gateway never takes more than one outgoing flow, even if several conditions are fulfilled.',
      },
      {
        label: 'B',
        text: 'XOR activates exactly ONE of the two tasks. OR activates BOTH.',
        rationale:
          'Correct! An exclusive gateway selects a single flow. Which one wins depends on the order of the flows in the BPMN XML, so the docs tell you to write conditions that exclude each other. An inclusive gateway takes all flows whose condition is fulfilled.',
      },
      {
        label: 'C',
        text: 'XOR raises an incident because two conditions are fulfilled at once. OR activates BOTH.',
        rationale:
          'Wrong for XOR. Overlapping conditions are no incident. An incident is created if NO condition is fulfilled and there is no default flow. That makes the overlap dangerous: nothing warns you.',
      },
      {
        label: 'D',
        text: 'XOR activates exactly ONE of the two tasks. OR does too, unless a default flow is marked.',
        rationale:
          'Wrong for OR. An inclusive gateway takes every fulfilled flow. The default flow only matters if no condition is fulfilled.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Expecting an incident or two tokens when several XOR conditions are fulfilled.',
      reality: 'XOR takes one flow, OR takes all fulfilled flows. Write XOR conditions that exclude each other. Sources: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/exclusive-gateways/ and https://docs.camunda.io/docs/8.8/components/modeler/bpmn/inclusive-gateways/',
    },
  },
  {
    id: 'bpmn-25',
    domain: 'modeling',
    topic: 'Implicit Merge on an Activity (Multiple Incoming Flows)',
    difficulty: 'hard',
    prompt:
      'Two parallel branches from a diverging Parallel (AND) Gateway both connect directly into the same Service Task `Send Confirmation` (without a joining gateway in between). What happens when both parallel branches finish?',
    options: [
      {
        label: 'A',
        text: '`Send Confirmation` waits for both tokens to arrive and executes once.',
        rationale:
          'Wrong! Multiple incoming flows directly into an activity act as an **implicit XOR merge**, NEVER an AND join!',
      },
      {
        label: 'B',
        text: '`Send Confirmation` executes **TWICE**—once as each parallel token arrives independently.',
        rationale:
          'Correct! Every incoming sequence flow directly into a task triggers that task independently (implicit uncontrolled merge / XOR join). If you want synchronization, you MUST place an explicit converging Parallel (AND) Gateway before `Send Confirmation`.',
      },
      {
        label: 'C',
        text: 'Deployment is rejected because activities can only have one incoming sequence flow.',
        rationale:
          'Wrong. Multiple incoming flows are completely legal BPMN (and common after XOR splits), which is why forgetting an AND join compiles cleanly and sends duplicate emails in prod.',
      },
      {
        label: 'D',
        text: 'The second token is silently dropped because `Send Confirmation` already completed once in this process instance.',
        rationale:
          'Wrong. Tasks in BPMN can execute arbitrarily many times in the same instance.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming multiple incoming arrows into a Task synchronize parallel tokens.',
      reality: 'Multiple incoming flows on a Task act as an implicit XOR merge—each arriving token fires the task again. Synchronize parallel flows with an explicit converging AND gateway.',
    },
  },
  {
    id: 'bpmn-26',
    domain: 'modeling',
    topic: 'Interrupting Boundary Event Canceling Child Call Activity',
    difficulty: 'hard',
    prompt:
      'An **interrupting** Timer Boundary Event (`PT1H`) is attached to a **Call Activity** (`Call_Payment`). After 1 hour, the child process instance is currently sitting on a User Task. The timer fires. What happens to the child process instance?',
    options: [
      {
        label: 'A',
        text: 'Only the parent Call Activity token moves to the boundary path; the child process instance continues running as an orphan.',
        rationale:
          'Wrong. Zeebe maintains a strict parent-child lifecycle link between Call Activities and called child instances.',
      },
      {
        label: 'B',
        text: 'Zeebe cancels (`TERMINATED`) the child process instance (and its active User Task) before taking the parent’s Timer Boundary Event outgoing flow.',
        rationale:
          'Correct! Canceling a Call Activity (via an interrupting boundary event, interrupting event subprocess, terminate end event, or parent cancellation) cascades down and terminates the child process instance cleanly.',
      },
      {
        label: 'C',
        text: 'The Timer Boundary Event waits until the child User Task completes before firing.',
        rationale:
          'Wrong. An interrupting timer interrupts immediately when due—it never waits for the child to finish.',
      },
      {
        label: 'D',
        text: 'An incident is thrown because Call Activities cannot have interrupting Timer Boundary Events.',
        rationale:
          'Wrong. Interrupting Timer/Message/Error/Escalation boundary events on Call Activities are standard Zeebe patterns.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking a canceled Call Activity leaves an orphaned child process running.',
      reality: 'Interrupting/canceling a Call Activity cascades cancellation down to its active child process instance (and recursively to grandchildren).',
    },
  },
  {
    id: 'bpmn-27',
    domain: 'config',
    topic: 'BPMN Error Propagation Across Scopes & Call Activities',
    difficulty: 'brutal',
    prompt:
      'A Service Task inside Child Process B throws BPMN Error `ERR_FRAUD`. Child Process B has NO handler for `ERR_FRAUD`, only a catch-all Error Event Subprocess (`errorCode = ""`) inside Child Process B, while Parent Process A has a specific Error Boundary Event (`errorCode = "ERR_FRAUD"`) on the Call Activity. Which handler catches `ERR_FRAUD`?',
    options: [
      {
        label: 'A',
        text: 'Parent Process A’s specific `ERR_FRAUD` boundary event wins because an exact error code always beats a catch-all.',
        rationale:
          'Wrong! Scope proximity beats specificity across scope boundaries! Zeebe checks the **innermost enclosing scope first** (Child Process B) before propagating outward to Parent Process A.',
      },
      {
        label: 'B',
        text: 'Child Process B’s catch-all Error Event Subprocess catches it, because Zeebe resolves error catchers bottom-up scope-by-scope and stops at the first enclosing scope that has ANY matching handler (specific OR catch-all).',
        rationale:
          'Correct! Classic exam trap: Zeebe walks upward one scope at a time. Within the SAME scope, a specific `errorCode` beats a catch-all. Across scopes, ANY matching handler (including a catch-all) in the inner scope intercepts the error before the outer/parent scope ever sees it!',
      },
      {
        label: 'C',
        text: 'Both handlers trigger simultaneously.',
        rationale:
          'Wrong. A BPMN Error is caught at most once—never duplicated across scopes.',
      },
      {
        label: 'D',
        text: 'BPMN Errors never propagate across Call Activity boundaries anyway, so only Child Process B could ever catch it.',
        rationale:
          'Wrong! If Child Process B had NO catch-all handler, `ERR_FRAUD` WOULD propagate out of Child Process B straight to Parent Process A’s Error Boundary Event on the Call Activity!',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking an exact errorCode in a parent scope beats a catch-all handler in an inner scope, OR that BPMN errors cannot cross Call Activities.',
      reality: 'Error resolution walks strictly bottom-up scope by scope (and DOES cross Call Activities). Within one scope specific beats catch-all; across scopes, the innermost matching handler wins.',
    },
  },
  {
    id: 'bpmn-28',
    domain: 'config',
    topic: 'Multi-Instance Sequential vs Parallel & `loopCounter`',
    difficulty: 'hard',
    prompt:
      'In a **Sequential** Multi-Instance Service Task iterating over `inputCollection = ["A", "B", "C"]`, what value does the built-in Zeebe local variable `loopCounter` have during the very first iteration?',
    options: [
      {
        label: 'A',
        text: '`0` (zero-based like Java arrays).',
        rationale:
          'Wrong! Just like FEEL list indexing, Zeebe’s `loopCounter` is **1-based**!',
      },
      {
        label: 'B',
        text: '`1` (1-based: `1`, `2`, `3` across the three iterations).',
        rationale:
          'Correct! Zeebe exposes `loopCounter` as a local variable on each multi-instance element starting at `1` (`1, 2, 3`), matching FEEL’s 1-based list convention.',
      },
      {
        label: 'C',
        text: '`loopCounter` only exists on Parallel multi-instance tasks, not Sequential ones.',
        rationale:
          'Wrong. Both Parallel and Sequential multi-instance activities receive `loopCounter` (1-based).',
      },
      {
        label: 'D',
        text: '`loopCounter` is a Camunda 7 variable that was removed in Camunda 8.',
        rationale:
          'Wrong. `loopCounter` is natively supported in Zeebe! (What *doesn’t* exist as built-in C7 magic variables in C8 are `nrOfInstances`, `nrOfActiveInstances`, `nrOfCompletedInstances`—in C8 the `completionCondition` can use `numberOfInstances`, `numberOfActiveInstances`, `numberOfCompletedInstances` and `numberOfTerminatedInstances` instead.)',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming `loopCounter` starts at 0 OR trying to use C7’s `nrOfCompletedInstances` in C8.',
      reality: '`loopCounter` exists in Zeebe and is 1-based (1..N). C7 variables like `nrOfCompletedInstances` do NOT exist in C8. Inside a `completionCondition` use `numberOfCompletedInstances`. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/multi-instance/',
    },
  },
  {
    id: 'bpmn-29',
    domain: 'config',
    topic: 'Execution Listener Order vs Input & Output Mappings',
    difficulty: 'brutal',
    prompt:
      'A Service Task has **Input Mappings**, a **`start` Execution Listener**, **Output Mappings**, and an **`end` Execution Listener**. In what EXACT order does Zeebe execute all five phases?',
    options: [
      {
        label: 'A',
        text: '`start` Listener → Input Mappings → Service Task Job → `end` Listener → Output Mappings',
        rationale:
          'Wrong! Input Mappings run BEFORE `start` Listeners, and Output Mappings run BEFORE `end` Listeners!',
      },
      {
        label: 'B',
        text: 'Input Mappings → `start` Listener → Service Task Job → Output Mappings → `end` Listener',
        rationale:
          'Correct! Crucial Zeebe lifecycle order: (1) Input Mappings initialize local variables, (2) `start` Listeners execute (so they can read those local variables!), (3) Core Service Task job runs, (4) Output Mappings propagate results to parent scope, (5) `end` Listeners run with access to the mapped outputs.',
      },
      {
        label: 'C',
        text: 'Input Mappings → `start` Listener → Service Task Job → `end` Listener → Output Mappings',
        rationale:
          'Wrong on the tail end: in Zeebe, Output Mappings are evaluated BEFORE `end` Execution Listeners.',
      },
      {
        label: 'D',
        text: '`start` and `end` Listeners run concurrently with Input/Output Mappings.',
        rationale:
          'Wrong. Every phase is strictly sequential on the partition log.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Guessing that start listeners run before input mappings or that end listeners run before output mappings.',
      reality: 'Exact Zeebe order: Input Mappings → start Listeners → Core Work → Output Mappings → end Listeners.',
    },
  },
  {
    id: 'bpmn-30',
    domain: 'config',
    topic: 'Timer Date in the Past & Timer Cycle on Redeploy',
    difficulty: 'hard',
    prompt:
      'A process has a Timer Intermediate Catch Event whose FEEL Date expression evaluates to `"2025-01-01T00:00:00Z"` (a timestamp already in the past relative to broker clock). What happens when a token reaches that timer?',
    options: [
      {
        label: 'A',
        text: 'Zeebe raises an incident because a timer cannot fire backward in time.',
        rationale:
          'Wrong. Past timestamps are completely legal in Zeebe timers.',
      },
      {
        label: 'B',
        text: 'The timer triggers **immediately** and the token advances without waiting.',
        rationale:
          'Correct! Any Timer Date (or Duration <= `PT0S`) whose computed due date is `<= now` fires immediately. (Same for a Timer Start Event with a past fixed date—it starts one instance immediately upon deployment!)',
      },
      {
        label: 'C',
        text: 'The timer is silently skipped and the token stalls forever because the target timestamp will never occur again.',
        rationale:
          'Wrong. Zeebe checks `dueDate <= currentTime`, so past timestamps trigger immediately rather than deadlocking.',
      },
      {
        label: 'D',
        text: 'Zeebe automatically adds 1 year until the date is in the future.',
        rationale:
          'Wrong. Zeebe never mutates your date calculation.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking a Timer Date in the past throws an incident or stalls forever.',
      reality: 'Any timer whose due date is in the past (or duration <= 0) fires immediately in Zeebe.',
    },
  },
  {
    id: 'bpmn-31',
    domain: 'modeling',
    topic: 'Link Intermediate Throw & Catch Events',
    difficulty: 'hard',
    prompt:
      'You place a **Link Intermediate Throw Event** (`name = "jump_retry"`) inside an **Embedded Subprocess**, and a matching **Link Intermediate Catch Event** (`name = "jump_retry"`) in the **parent root process** outside the subprocess. What happens when you deploy?',
    options: [
      {
        label: 'A',
        text: 'It deploys and acts like a `goto` that cleanly exits the subprocess and resumes at the root Link Catch Event.',
        rationale:
          'Wrong! Link Events are strictly scoped to a **single process/subprocess level**—they NEVER cross subprocess boundaries!',
      },
      {
        label: 'B',
        text: 'Deployment is rejected: every Link Throw Event MUST have a matching Link Catch Event with the same name inside the **exact same enclosing scope** (process or subprocess).',
        rationale:
          'Correct! Link Events are pure visual "off-page connectors" (equivalent to a normal sequence flow) within the exact same scope. You can have multiple Link Throw Events pointing to one Link Catch Event in the same scope, but you cannot jump in/out of subprocesses or duplicate Link Catch Event names in the same scope.',
      },
      {
        label: 'C',
        text: 'It deploys, but throws a runtime incident when the Link Throw Event is reached.',
        rationale:
          'Wrong. Zeebe validates matching Link Catch Events statically at deployment time.',
      },
      {
        label: 'D',
        text: 'Link Events can cross subprocesses, and can even jump across two separate Pools.',
        rationale:
          'Wrong. Link Events never cross Pools or subprocess boundaries.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Using Link Events to jump out of an embedded subprocess or across pools.',
      reality: 'Link Events are strict same-scope sequence-flow shortcuts (many throws -> 1 catch per scope). Crossing subprocess boundaries fails deployment validation.',
    },
  },
  {
    id: 'bpmn-32',
    domain: 'modeling',
    topic: 'Receive Task vs Message Intermediate Catch Event',
    difficulty: 'hard',
    prompt:
      'In Zeebe, you need a workflow to wait for an `invoice_approved` message—AND if the message doesn’t arrive within 48 hours, you want a Timer Boundary Event attached directly to the wait state to escalate. Should you model a **Message Intermediate Catch Event** or a **Receive Task**?',
    options: [
      {
        label: 'A',
        text: '**Receive Task**—because in BPMN 2.0 and Zeebe, Boundary Events can ONLY be attached to activities (Tasks/Subprocesses), NOT to Intermediate Catch Events! (Alternatively, use an Event-Based Gateway with Message + Timer Catch Events.)',
        rationale:
          'Correct! Runtime correlation mechanics for Receive Task and Message Intermediate Catch Event are identical in Zeebe, EXCEPT a **Receive Task** is an Activity—so you can attach Boundary Events (like non-interrupting reminder timers or interrupting escalation timers) directly onto it!',
      },
      {
        label: 'B',
        text: 'Message Intermediate Catch Event—Receive Tasks require a Job Worker in Zeebe.',
        rationale:
          'Wrong! Receive Tasks do NOT use Job Workers (you’re thinking of Send Tasks!). Receive Tasks wait for Zeebe Messages via message name + correlation key.',
      },
      {
        label: 'C',
        text: 'Either one—Zeebe lets you attach Timer Boundary Events directly to Message Intermediate Catch Events.',
        rationale:
          'Wrong. BPMN 2.0 forbids attaching Boundary Events to Events; only Activities (Tasks, Subprocesses, Call Activities) accept Boundary Events.',
      },
      {
        label: 'D',
        text: 'Neither—only User Tasks support Timer Boundary Events.',
        rationale:
          'Wrong. Service, Receive, User, Business Rule, Script, Subprocesses, and Call Activities all support Boundary Events.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing Receive Task with Send Task (thinking it needs a worker) or forgetting why Receive Task exists alongside Message Catch Event.',
      reality: 'Receive Task waits for a Zeebe Message (no worker) AND being an Activity, supports attached Boundary Events (unlike a Message Intermediate Catch Event).',
    },
  },
  {
    id: 'bpmn-33',
    domain: 'config',
    topic: 'Dynamic Call Activity processId via FEEL',
    difficulty: 'hard',
    codeSnippet: {
      language: 'xml',
      label: 'Dynamic Call Activity',
      code: `<zeebe:calledElement processId="=&quot;fulfill-&quot; + countryCode" />`,
    },
    prompt:
      'At runtime, `countryCode = "JP"`, so the FEEL expression evaluates to `"fulfill-JP"`, which has NOT been deployed to Zeebe yet. What happens?',
    options: [
      {
        label: 'A',
        text: 'Zeebe raises an incident on the Call Activity; an operator can deploy `fulfill-JP` (or fix `countryCode`) and click Retry Incident in Operate.',
        rationale:
          'Correct! Call Activity `processId` supports dynamic FEEL expressions. If the resolved process ID isn’t deployed, Zeebe raises an incident—which is cleanly recoverable in Operate once the missing process is deployed.',
      },
      {
        label: 'B',
        text: 'Deployment of the parent process fails because `processId` must be a static string literal.',
        rationale:
          'Wrong. Dynamic FEEL expressions in `processId` are explicitly supported in Zeebe.',
      },
      {
        label: 'C',
        text: 'Zeebe skips the Call Activity and continues down the outgoing sequence flow.',
        rationale:
          'Wrong. A missing target process never silently no-ops.',
      },
      {
        label: 'D',
        text: 'Zeebe waits indefinitely until someone deploys `fulfill-JP`, then automatically resumes without an incident.',
        rationale:
          'Wrong. It immediately raises an incident rather than silently hanging.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Call Activity processId must be hardcoded or that missing child processes fail at parent deploy time.',
      reality: 'Call Activity processId accepts FEEL expressions and resolves dynamically at runtime; missing target processes raise a recoverable incident.',
    },
  },
  {
    id: 'bpmn-34',
    domain: 'modeling',
    topic: 'Non-Interrupting Event Subprocess Triggered Repeatedly',
    difficulty: 'hard',
    prompt:
      'A long-running order process has a **non-interrupting** Message Event Subprocess (`address_changed`). While the main order is waiting at a User Task, the customer submits TWO separate `address_changed` messages (with different `messageId`s) 5 seconds apart. What happens?',
    options: [
      {
        label: 'A',
        text: 'Only the first message triggers the Event Subprocess; the second message is ignored because an Event Subprocess can run at most once per process instance.',
        rationale:
          'Wrong! A **non-interrupting** Event Subprocess stays subscribed for the entire lifetime of its enclosing scope and spawns a fresh concurrent activation for EVERY correlated message!',
      },
      {
        label: 'B',
        text: 'Zeebe activates TWO concurrent instances of the `address_changed` Event Subprocess while the main User Task stays active.',
        rationale:
          'Correct! Non-interrupting Event Subprocesses can trigger 0, 1, or N times concurrently while the enclosing scope is active. (Also note: the main process instance CANNOT complete while a triggered non-interrupting Event Subprocess is still active!)',
      },
      {
        label: 'C',
        text: 'The second message cancels the first Event Subprocess instance and restarts it.',
        rationale:
          'Wrong. A non-interrupting Event Subprocess does not cancel earlier activations of itself.',
      },
      {
        label: 'D',
        text: 'The second message causes a `CONCURRENT_EVENT_SUBPROCESS` incident.',
        rationale:
          'Wrong. Concurrent non-interrupting Event Subprocess activations are standard BPMN/Zeebe behavior.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming a non-interrupting Event Subprocess can only fire once, or that the parent process completes while it is still running.',
      reality: 'Non-interrupting Event Subprocesses stay open and can spawn N concurrent instances; the enclosing scope waits for active Event Subprocesses to finish before completing.',
    },
  },
  {
    id: 'bpmn-35',
    domain: 'modeling',
    topic: 'Inclusive Gateway (OR) Default Flow Semantics',
    difficulty: 'hard',
    prompt:
      'A diverging Inclusive Gateway (OR) has two conditional flows (`=a > 0`, `=b > 0`) AND a Default Flow (`Fallback`). At runtime, `a = 5` and `b = 0`. Which flows are taken?',
    options: [
      {
        label: 'A',
        text: 'ONLY the `=a > 0` flow—the Default Flow on an OR gateway is taken ONLY when **zero** conditional flows evaluate to `true`.',
        rationale:
          'Correct! Just like XOR, an OR gateway’s Default Flow is a strict fallback when ALL conditional expressions return `false`. It does NOT fire when at least one other condition matched.',
      },
      {
        label: 'B',
        text: 'BOTH `=a > 0` AND `Fallback` (because `b > 0` was false).',
        rationale:
          'Wrong. A Default Flow is not an `else` for individual false branches—it only triggers if ZERO branches matched.',
      },
      {
        label: 'C',
        text: 'Deployment fails because Inclusive (OR) Gateways cannot have a Default Flow.',
        rationale:
          'Wrong. Both XOR and OR gateways support Default Flows (AND and Event-Based gateways do NOT).',
      },
      {
        label: 'D',
        text: 'ONLY `Fallback`, because `b > 0` evaluated to `false`.',
        rationale:
          'Wrong. `a > 0` was `true`, so that branch is taken and `Fallback` is ignored.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking an OR gateway’s default flow fires whenever ANY branch is false, or that OR gateways don’t support default flows.',
      reality: 'On both XOR and OR gateways, the Default Flow is taken ONLY if zero conditional flows evaluate to true (and every condition must still return a strict boolean!).',
    },
  },
  {
    id: 'bpmn-36',
    domain: 'modeling',
    topic: 'Signal Throw Event Inside a Process',
    difficulty: 'hard',
    prompt:
      'Process A hits a **Signal Intermediate Throw Event** (`signalName = "price_freeze"`). Inside the same tenant, Process B has a **Signal Start Event** (`"price_freeze"`) AND 12 active instances of Process C are waiting on a **Signal Boundary Event** (`"price_freeze"`). What happens?',
    options: [
      {
        label: 'A',
        text: 'Process B starts a new instance AND all 12 waiting Process C instances trigger their Signal Boundary Event—while Process A immediately continues past the Throw Event.',
        rationale:
          'Correct! A Signal Throw/End Event broadcasts cluster-wide within the tenant, hitting every matching Signal Start Event (latest deployed version) AND every open Signal Catch/Boundary/Event-Subprocess subscription simultaneously.',
      },
      {
        label: 'B',
        text: 'Only active Catch/Boundary events trigger; Signal Throw Events inside BPMN cannot start new processes via Signal Start Events.',
        rationale:
          'Wrong. Signal broadcasts (whether from BPMN Signal Throw/End or the API) trigger BOTH matching Signal Start Events and active Signal Catch/Boundary subscriptions.',
      },
      {
        label: 'C',
        text: 'Only one randomly chosen instance of Process C receives the signal.',
        rationale:
          'Wrong—that’s Message correlation! Signals are 1-to-many broadcasts.',
      },
      {
        label: 'D',
        text: 'Process A blocks at the Signal Throw Event until all 12 Process C instances complete.',
        rationale:
          'Wrong. Signal Throw is fire-and-forget; Process A moves on immediately.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Signal Throw Events only hit active catch events (not Start Events) or block until receivers finish.',
      reality: 'Signal Throw/End broadcasts fire-and-forget to ALL matching Signal Start Events and active Signal Catch/Boundary subscriptions in the same tenant.',
    },
  },
  {
    id: 'bpmn-37',
    domain: 'config',
    topic: 'Multi-Instance Input Element Variable Scope',
    difficulty: 'hard',
    prompt:
      'A Parallel Multi-Instance Service Task iterates over `inputCollection = items` with `inputElement = "item"` and NO `outputCollection`. Each worker completes with `{ "processedId": item.id }`. Where does `processedId` end up?',
    options: [
      {
        label: 'A',
        text: 'Each parallel worker overwrites the **same root process variable `processedId`** in a race condition (last worker wins!), because `processedId` was not declared locally in the multi-instance scope.',
        rationale:
          'Correct! Classic parallel multi-instance bug in Zeebe! Without an `outputCollection` + `outputElement` (or local variable isolation via input mapping), variables returned by parallel multi-instance workers propagate straight up to the parent/root scope and clobber each other!',
      },
      {
        label: 'B',
        text: 'Zeebe automatically collects all `processedId` values into a list `[id1, id2, ...]` at root scope.',
        rationale:
          'Wrong! Zeebe ONLY collects per-iteration outputs into a list when you explicitly configure `outputCollection` and `outputElement`!',
      },
      {
        label: 'C',
        text: 'All variables returned by a multi-instance worker are discarded automatically unless `outputCollection` is set.',
        rationale:
          'Wrong. Unmapped variables propagate upward to parent scope just like any other task—causing silent overwrites across parallel branches.',
      },
      {
        label: 'D',
        text: 'Zeebe rejects deployment of any Multi-Instance task that omits `outputCollection`.',
        rationale:
          'Wrong. `outputCollection` is optional.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming multi-instance iterations automatically isolate worker outputs or auto-aggregate them into a list.',
      reality: 'Unmapped worker outputs from parallel multi-instance tasks propagate to parent scope and overwrite each other! Always use `outputCollection` + `outputElement` (or local input mappings) to avoid races.',
    },
  },
  {
    id: 'bpmn-38',
    domain: 'config',
    topic: 'Message End Event & Message Intermediate Throw Event',
    difficulty: 'hard',
    c7Trap: true,
    prompt:
      'In Zeebe (Camunda 8.8), how are **Message Intermediate Throw Events** and **Message End Events** implemented at runtime?',
    options: [
      {
        label: 'A',
        text: 'Zeebe natively publishes a Zeebe Message directly to another process instance—no worker or connector needed.',
        rationale:
          'Wrong! Classic exam trap! Unlike Signal Throw Events (which Zeebe broadcasts natively), Message Throw Events and Message End Events are implemented via **Job Workers / Outbound Connectors** (`<zeebe:taskDefinition type="..." />`)—identically to Send Tasks!',
      },
      {
        label: 'B',
        text: 'They create a Zeebe Job requiring a **Job Worker** (or Outbound Connector) via `<zeebe:taskDefinition>`, just like a Service Task or Send Task.',
        rationale:
          'Correct! Because "sending a message" in BPMN can mean Kafka, HTTP, RabbitMQ, email, OR calling Zeebe `PublishMessage`, Zeebe does NOT hardcode Message Throw/End Events to internal Zeebe messages—you attach a job type (worker or connector) to execute the send.',
      },
      {
        label: 'C',
        text: 'They are purely visual no-ops in Zeebe, identical to None End Events.',
        rationale:
          'Wrong. Deploying a Message Throw/End Event without a `<zeebe:taskDefinition>` fails validation in Zeebe!',
      },
      {
        label: 'D',
        text: 'Message End Events are unsupported in Camunda 8.8.',
        rationale:
          'Wrong. Both Message Intermediate Throw Events and Message End Events are fully supported via job workers/connectors.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Message Throw / Message End Events natively publish an internal Zeebe message like Signal Throw Events do.',
      reality: 'Message Intermediate Throw, Message End, and Send Task ALL create Zeebe Jobs (`zeebe:taskDefinition`) executed by a Job Worker or Outbound Connector.',
    },
  },
  {
    id: 'bpmn-39',
    domain: 'modeling',
    topic: 'Compensation Handler Constraints & Variable Snapshot',
    difficulty: 'brutal',
    prompt:
      'You attach a Compensation Boundary Event to `Reserve Hotel` (`id="Task_Hotel"`) and link it via a dashed Compensation Association to `Cancel Hotel`. Which modeling rule is enforced by BPMN/Zeebe for `Cancel Hotel`?',
    options: [
      {
        label: 'A',
        text: '`Cancel Hotel` MUST have the `isForCompensation="true"` marker and MUST NOT have any incoming or outgoing normal sequence flows.',
        rationale:
          'Correct! Compensation handlers are strictly invoked by the engine via the Compensation Association—never by normal sequence flows—and must have zero incoming/outgoing sequence flows.',
      },
      {
        label: 'B',
        text: '`Cancel Hotel` must be wired back into the main process flow with an outgoing sequence flow to an End Event.',
        rationale:
          'Wrong! Wiring a normal outgoing sequence flow from a compensation handler is illegal BPMN and rejected by Zeebe.',
      },
      {
        label: 'C',
        text: 'Compensation handlers can only be Manual Tasks or Script Tasks, never Service Tasks.',
        rationale:
          'Wrong. Service Tasks (and embedded subprocesses) are the primary compensation handlers in real sagas.',
      },
      {
        label: 'D',
        text: 'A single Compensation Throw Event can trigger the same completed activity’s compensation handler multiple times if thrown twice.',
        rationale:
          'Wrong. Once a completed activity has been compensated, its compensation subscription is consumed and will not run a second time.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Drawing outgoing sequence flows from a Compensation Handler to an End Event.',
      reality: 'Compensation handlers have `isForCompensation="true"`, connect ONLY via a Compensation Association, have zero sequence flows, and run at most once per completed activity.',
    },
  },
  {
    id: 'bpmn-40',
    domain: 'modeling',
    topic: 'Cancel / Terminate Behavior on Non-Interrupting Parallel Branches',
    difficulty: 'brutal',
    prompt:
      'A root process splits via a Parallel (AND) Gateway into Branch 1 (`Charge Card`) and Branch 2 (`Fraud Check`). Branch 2 detects fraud and hits a **None End Event** (NOT a Terminate End Event). What happens to Branch 1 (`Charge Card`)?',
    options: [
      {
        label: 'A',
        text: 'Branch 1 is immediately canceled because the process hit an End Event.',
        rationale:
          'Wrong! A plain **None End Event** ONLY consumes the single token that entered it—it NEVER cancels sibling parallel tokens!',
      },
      {
        label: 'B',
        text: 'Branch 2’s token ends, while Branch 1 (`Charge Card`) KEEPS RUNNING until its own token reaches an End Event. Only a **Terminate End Event** kills sibling tokens in the same scope.',
        rationale:
          'Correct! Fundamental BPMN token rule that trips up devs constantly: None End Event = consume THIS token only. Terminate End Event = nuke ALL active tokens in the enclosing scope immediately.',
      },
      {
        label: 'C',
        text: 'Zeebe raises an incident because two parallel branches cannot end at different End Events.',
        rationale:
          'Wrong. Multiple None End Events in a parallel process are completely legal; the instance completes once the LAST active token ends.',
      },
      {
        label: 'D',
        text: 'Branch 1 pauses until an operator approves completion in Operate.',
        rationale:
          'Wrong. Branch 1 continues executing completely unaffected.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Using a plain None End Event to abort a process when parallel tokens are still active.',
      reality: 'A None End Event only ends its own token; parallel branches keep running! Use a Terminate End Event when you want to kill all sibling tokens in the scope.',
    },
  },
];
