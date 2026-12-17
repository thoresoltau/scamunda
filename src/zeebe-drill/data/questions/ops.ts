import type { Question } from '../../types';

export const OPS_QUESTIONS: Question[] = [
  {
    id: 'ops-01',
    domain: 'ops',
    topic: 'Process Versioning & Active Instances',
    difficulty: 'hard',
    prompt:
      'You deploy Version 2 of process `order-checkout` (same `bpmnProcessId`, updated flow). There are 1,200 active instances running on Version 1. What happens to those 1,200 instances and to newly started instances?',
    options: [
      {
        label: 'A',
        text: 'Existing instances continue running on Version 1 until completion (unless explicitly migrated); new instances started by `bpmnProcessId` (latest) use Version 2.',
        rationale:
          'Correct. Deployments in Zeebe are immutable and versioned. Running instances stay pinned to their exact `processDefinitionKey` (Version 1), while new starts without a pinned version resolve to the latest deployed version (Version 2).',
      },
      {
        label: 'B',
        text: 'Existing instances automatically upgrade to Version 2 at their next wait state.',
        rationale:
          'Wrong. Zeebe never silently upgrades running instances—that requires an explicit Process Instance Migration command.',
      },
      {
        label: 'C',
        text: 'Zeebe rejects the Version 2 deployment until all Version 1 instances are completed or canceled.',
        rationale:
          'Wrong. Multiple versions coexist concurrently with zero friction.',
      },
      {
        label: 'D',
        text: 'Message Start Events on Version 1 AND Version 2 both trigger when a message arrives, creating duplicate instances.',
        rationale:
          'Wrong. When Version 2 deploys, Zeebe automatically closes Message/Timer/Signal Start Event subscriptions on Version 1 and opens them only for the latest version (Version 2).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking new versions upgrade running instances automatically OR that old Message/Timer Start Events stay active.',
      reality: 'Running instances stay pinned to their deployed version; Start Event subscriptions move exclusively to the latest deployed version.',
    },
  },
  {
    id: 'ops-02',
    domain: 'ops',
    topic: 'Deployment Deduplication',
    difficulty: 'hard',
    prompt:
      'Your CI/CD pipeline runs on every commit and blindly deploys `checkout.bpmn` even when the file bytes have not changed since Version 4. What does Zeebe do?',
    options: [
      {
        label: 'A',
        text: 'Creates Version 5 with a new `processDefinitionKey` every time.',
        rationale:
          'Wrong. Zeebe hashes the deployed resource content against the latest version of that process ID.',
      },
      {
        label: 'B',
        text: 'Recognizes the identical resource checksum and returns the existing Version 4 metadata without bumping the version number.',
        rationale:
          'Correct. Zeebe deduplicates identical consecutive deployments—re-deploying unchanged XML does not increment the version. (Note: if you deploy A -> B -> A, the second A *does* create a new Version 3 because it differs from the latest Version 2.)',
      },
      {
        label: 'C',
        text: 'Rejects the deployment with `ALREADY_EXISTS`.',
        rationale:
          'Wrong. It succeeds idempotently and returns the existing version/key.',
      },
      {
        label: 'D',
        text: 'Overwrites Version 4 in place and restarts all active instances.',
        rationale:
          'Wrong. Process definitions are strictly immutable.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming every DeployResource call increments the process version or fails on unchanged files.',
      reality: 'Zeebe compares the new resource checksum to the latest version: if identical, it idempotently returns the existing version without incrementing.',
    },
  },
  {
    id: 'ops-03',
    domain: 'ops',
    topic: 'Process Testing: Simulated Clock & Time Travel',
    difficulty: 'hard',
    codeSnippet: {
      language: 'java',
      label: 'JUnit 5 Process Test with Timer Boundary Event (PT24H)',
      code: `processTestContext.increaseTime(Duration.ofHours(25));
assertThat(processInstance)
  .hasCompletedElements("Timer_SLA_Breach")
  .hasActiveElements("Task_Escalate");`,
    },
    prompt:
      'In a Camunda 8 JUnit 5 process test (Zeebe Process Test / Camunda Process Test), you have a process with a `PT24H` Timer Boundary Event on a User Task. You call `increaseTime(Duration.ofHours(25))` IMMEDIATELY after `createProcessInstance`, before the process instance has even reached the User Task. Why does this test flake or fail?',
    options: [
      {
        label: 'A',
        text: '`increaseTime` only works for durations under 1 hour in the test engine.',
        rationale:
          'Wrong. You can jump hours, days, or years with the simulated clock.',
      },
      {
        label: 'B',
        text: 'Advancing the clock BEFORE the token activates the User Task shifts the baseline time, so when the timer is finally created 5ms later it schedules for `T + 25h + 24h` instead of firing. You must assert the User Task is active first, THEN call `increaseTime`.',
        rationale:
          'Correct! Classic async test race condition in ZPT/CPT. Because Zeebe executes asynchronously, you MUST wait/assert that the element (and its timer subscription) is active before advancing the simulated clock.',
      },
      {
        label: 'C',
        text: 'You must pass exactly `Duration.ofHours(24)`—overshooting to 25h skips the timer.',
        rationale:
          'Wrong. Overshooting fires any due timers whose due date <= current simulated clock.',
      },
      {
        label: 'D',
        text: 'Simulated time travel only works for Timer Start Events, not Timer Boundary Events.',
        rationale:
          'Wrong. Simulated clock time travel works for all timer events (Start, Intermediate, Boundary, and job retry backoff).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Calling increaseTime() immediately after starting an instance without waiting for the timer subscription to exist.',
      reality: 'Zeebe runs asynchronously in tests. Always assert the wait state is active FIRST, then advance the simulated clock.',
    },
  },
  {
    id: 'ops-04',
    domain: 'ops',
    topic: 'Zeebe Process Test vs Camunda Process Test (8.8)',
    difficulty: 'hard',
    prompt:
      'Why does Camunda 8.8 introduce/recommend **Camunda Process Test (CPT)** alongside/superseding the legacy embedded **Zeebe Process Test (ZPT)**?',
    options: [
      {
        label: 'A',
        text: 'Because ZPT runs an in-memory Zeebe engine without the full Orchestration Cluster (REST API v2, connectors, full Operate/Tasklist query semantics), whereas CPT runs a real containerized Orchestration Cluster runtime with unified assertions and mock workers.',
        rationale:
          'Correct. Legacy ZPT used an in-memory Java Zeebe engine that drifted from real cluster behavior (no unified REST v2 search, connectors, or full 8.8 runtime parity). CPT runs the real Camunda 8.8 runtime (via Testcontainers/managed runtime) with `CamundaAssert`, job worker mocking, and time travel.',
      },
      {
        label: 'B',
        text: 'Because ZPT cannot test BPMN timers or message correlation.',
        rationale:
          'Wrong. ZPT supported timers (`increaseTime`) and message correlation.',
      },
      {
        label: 'C',
        text: 'Because CPT removes JUnit 5 support and requires Cypress browser tests.',
        rationale:
          'Wrong. CPT is a JUnit 5 / Spring Boot Java testing library (`@CamundaProcessTest` / `@CamundaSpringProcessTest`).',
      },
      {
        label: 'D',
        text: 'Because ZPT required a paid Camunda Enterprise license whereas CPT is free.',
        rationale:
          'Wrong. Both are developer testing libraries; the architectural shift is real Orchestration Cluster fidelity vs in-memory engine.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Not knowing the difference between legacy in-memory ZPT and Camunda 8.8’s Camunda Process Test (CPT).',
      reality: 'CPT runs against the real Orchestration Cluster runtime (Testcontainers) supporting REST v2, connectors, time travel, and CamundaAssert, superseding legacy in-memory ZPT.',
    },
  },
  {
    id: 'ops-05',
    domain: 'ops',
    topic: 'Operate Incident Resolution Order',
    difficulty: 'hard',
    prompt:
      'An XOR gateway has the condition `=orderValue >= 100`. The process was started with `orderValue = "99"` (a string), so the condition cannot be evaluated and the gateway has an incident. In **Operate**, an engineer changes the variable to the number `99` and walks away. Why is the instance STILL stuck?',
    options: [
      {
        label: 'A',
        text: 'Variable edits in Operate only take effect after a broker restart.',
        rationale:
          'Wrong. The new value is available as soon as the change is saved. No restart is needed.',
      },
      {
        label: 'B',
        text: 'Updating the variable does NOT resolve the incident. The engineer must ALSO trigger a **retry** in Operate, so that the condition is evaluated again.',
        rationale:
          'Correct! Fixing the cause and resolving the incident are two separate steps. Until the incident is resolved, the instance stays at the gateway.',
      },
      {
        label: 'C',
        text: 'An incident at a gateway cannot be resolved in Operate. The instance must be canceled and started again.',
        rationale:
          'Wrong. Fix the variable, trigger the retry, and the instance continues.',
      },
      {
        label: 'D',
        text: 'The engineer must first increase the retries of the gateway’s job.',
        rationale:
          'Wrong. That is a step for incidents of failed jobs. This gateway has no job, only a condition.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming that editing a variable clears the incident, or mixing up expression incidents with job incidents.',
      reality: 'First fix the variable, then retry (resolve the incident). Only incidents of failed jobs also need more retries. Sources: https://docs.camunda.io/docs/8.8/components/operate/userguide/resolve-incidents-update-variables/ and https://docs.camunda.io/docs/8.8/components/concepts/incidents/',
    },
  },
  {
    id: 'ops-06',
    domain: 'ops',
    topic: 'Process Instance Modification in Operate',
    difficulty: 'brutal',
    prompt:
      'An active process instance took the wrong branch after a bug in an XOR gateway and is now sitting on Task B. Using **Process Instance Modification** in Operate, you want to undo Task B and move the token to Task A. What is true about Process Instance Modification?',
    options: [
      {
        label: 'A',
        text: 'Modification lets you cancel the token at Task B and activate a new token at Task A (optionally adding/updating variables) in a single atomic batch—without changing the process definition version.',
        rationale:
          'Correct! Process Instance Modification operates within the **same** process definition version: you can cancel active tokens, add new tokens on target elements, move tokens (cancel + activate), and set scope variables in one atomic command.',
      },
      {
        label: 'B',
        text: 'Modification automatically rewinds and reverses any external API calls made by already-completed tasks.',
        rationale:
          'Wrong. Zeebe cannot un-charge a credit card. Modification only manipulates BPMN tokens and variables; it does not run compensation or undo external side effects.',
      },
      {
        label: 'C',
        text: 'Modification upgrades the instance to the latest deployed version of the BPMN model.',
        rationale:
          'Wrong—that is **Process Instance Migration**, NOT Modification! Exam loves testing Modification (same version, move/add/cancel tokens) vs. Migration (change version).',
      },
      {
        label: 'D',
        text: 'You can modify a process instance to jump straight onto a Boundary Event or an End Event without activating the parent scope.',
        rationale:
          'Wrong. You cannot place a token directly on a Boundary Event (and activating an element inside a subprocess automatically activates its ancestor scope, or fails if targeting unsupported elements like Start Events / Boundary Events).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing Process Instance Modification with Process Instance Migration.',
      reality: 'Modification = same version, move/add/cancel tokens & edit variables atomically. Migration = move running instances from Version N to Version M.',
    },
  },
  {
    id: 'ops-07',
    domain: 'ops',
    topic: 'Process Instance Migration Constraints',
    difficulty: 'brutal',
    prompt:
      'You want to migrate 500 running instances from Process V1 to Process V2 using **Process Instance Migration** in Operate / API. In V1, instances are waiting at a Service Task `Task_Pay` (`id="Task_Pay"`). In V2, you replaced `Task_Pay` with a **User Task** (`id="Task_ManualPay"`). What happens if you try to map `Task_Pay` -> `Task_ManualPay`?',
    options: [
      {
        label: 'A',
        text: 'Migration succeeds and converts the active Service Task job into a Zeebe User Task.',
        rationale:
          'Wrong. Process Instance Migration strictly forbids mapping an active element to a **different BPMN element type** (e.g., Service Task -> User Task).',
      },
      {
        label: 'B',
        text: 'Migration is rejected: active elements can only be mapped to target elements of the **same BPMN element type** (e.g., Service Task -> Service Task, User Task -> User Task).',
        rationale:
          'Correct! Exam goldmine: Process Instance Migration requires matching element types for mapped active elements (and compatible event types/boundary events). Changing a Service Task into a User Task requires either a multi-step migration or Modification/cancellation.',
      },
      {
        label: 'C',
        text: 'Migration succeeds only if both elements have the exact same BPMN element ID.',
        rationale:
          'Wrong. IDs CAN change (that’s why you provide mapping instructions `sourceElementId -> targetElementId`), as long as the element types match!',
      },
      {
        label: 'D',
        text: 'Migration automatically creates an incident on all 500 instances so operators can convert them manually.',
        rationale:
          'Wrong. Invalid migration plans are rejected outright by Zeebe before mutating the instance.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Process Instance Migration can morph a Service Task into a User Task, OR thinking IDs cannot change during migration.',
      reality: 'Migration allows changing element IDs via explicit mapping instructions, but strictly requires source and target elements to have the SAME BPMN element type.',
    },
  },
  {
    id: 'ops-08',
    domain: 'ops',
    topic: 'Web Modeler vs Desktop Modeler',
    difficulty: 'hard',
    prompt:
      'A development team splits modeling work between **Web Modeler** and **Desktop Modeler**. Which capability is uniquely available in **Web Modeler** (and NOT in standalone Desktop Modeler)?',
    options: [
      {
        label: 'A',
        text: 'Editing raw BPMN XML and exporting `.bpmn` / `.dmn` files locally.',
        rationale:
          'Wrong. Desktop Modeler is actually the local-file/Git powerhouse for `.bpmn`/`.dmn`/`.form` files (and plugins).',
      },
      {
        label: 'B',
        text: 'Real-time collaborative editing, a version history, shared Element Templates across projects, and built-in **Camunda Play** interactive testing.',
        rationale:
          'Correct. Web Modeler provides multi-user collaboration, comments, versions, organization-wide Element Templates/Connectors catalog, and Camunda Play. Desktop Modeler excels at offline Git workflows, custom plugins, and deploying directly to local clusters.',
      },
      {
        label: 'C',
        text: 'Deploying a process diagram directly to a local Self-Managed Zeebe cluster on `localhost:26500`.',
        rationale:
          'Wrong. Desktop Modeler connects directly to `localhost` clusters; SaaS Web Modeler cannot reach your laptop’s `localhost`.',
      },
      {
        label: 'D',
        text: 'Modeling DMN Decision Tables and Camunda Forms.',
        rationale:
          'Wrong. Both Web Modeler and Desktop Modeler support BPMN, DMN, and Camunda Forms.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing Web Modeler vs Desktop Modeler strengths.',
      reality: 'Web Modeler = real-time collab, versions, shared templates, Play. Desktop Modeler = local files, Git-first offline dev, custom plugins, localhost cluster deploy. Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/versions/',
    },
  },
  {
    id: 'ops-09',
    domain: 'ops',
    topic: 'Camunda Play',
    difficulty: 'hard',
    prompt:
      'During rapid prototyping in **Camunda Play** (inside Web Modeler), you have a process containing Service Tasks, User Tasks, Timers, and Message Catch Events, but none of your microservices/workers are built yet. What can Camunda Play do?',
    options: [
      {
        label: 'A',
        text: 'It runs a static BPMN token simulator in the browser without an actual Zeebe engine.',
        rationale:
          'Wrong! Unlike bpmn-js-token-simulation, **Camunda Play executes against a real Zeebe engine on the development cluster you select**—meaning real FEEL evaluation, real DMN execution, and real incidents!',
      },
      {
        label: 'B',
        text: 'It runs the model on a real Zeebe engine while letting you manually complete/fail/throw-error on Service Task jobs, complete Forms inline, publish Messages, and fast-forward Timers without writing any workers.',
        rationale:
          'Correct! Camunda Play is backed by a real Zeebe engine and lets developers mock worker completions/errors, test real Forms & DMN tables, trigger messages, and jump timers interactively.',
      },
      {
        label: 'C',
        text: 'It automatically generates and deploys Spring Boot Job Workers from your BPMN XML.',
        rationale:
          'Wrong. Play lets you interactively simulate worker responses; it doesn’t scaffold/deploy Spring Boot apps.',
      },
      {
        label: 'D',
        text: 'It replays production instances from Operate against your draft diagram.',
        rationale:
          'Wrong. Play is an isolated development sandbox, not a production replay proxy.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Camunda Play is just a fake browser animation rather than real Zeebe execution.',
      reality: 'Camunda Play runs on a real Zeebe engine, allowing interactive mocking of jobs, errors, messages, forms, DMN, and time-traveling timers before writing worker code. Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/collaboration/play-your-process/',
    },
  },
  {
    id: 'ops-10',
    domain: 'ops',
    topic: 'Multi-Tenancy Isolation',
    difficulty: 'hard',
    prompt:
      'Your Self-Managed Camunda 8.8 cluster has Multi-Tenancy enabled with tenants `tenant-a` and `tenant-b`. A worker configured for `tenantIds = ["tenant-a"]` polls for job type `send-email`. A process running under `tenant-b` creates a `send-email` job. What happens?',
    options: [
      {
        label: 'A',
        text: 'The worker activates the `tenant-b` job because job types are global across tenants.',
        rationale:
          'Wrong. Multi-tenancy strictly isolates deployments, instances, jobs, messages, and signals by `tenantId`.',
      },
      {
        label: 'B',
        text: 'The worker never sees the `tenant-b` job; it only activates jobs belonging to `tenantIds` it is explicitly authorized and configured for.',
        rationale:
          'Correct. Every tenant-owned resource (definitions, instances, jobs, messages, signals) is isolated. A worker can listen to multiple tenants (`tenantIds = ["tenant-a", "tenant-b"]`) if authorized, otherwise it only receives jobs for its assigned tenant(s).',
      },
      {
        label: 'C',
        text: 'Zeebe raises a `TENANT_MISMATCH` incident on `tenant-b`’s process instance.',
        rationale:
          'Wrong. The job simply remains `ACTIVATABLE` waiting for a worker serving `tenant-b`.',
      },
      {
        label: 'D',
        text: 'Multi-tenancy isolates Operate/Tasklist UI views only; Zeebe brokers share a single default tenant.',
        rationale:
          'Wrong. Tenant isolation is enforced directly at the Zeebe broker & authorization layer.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking multi-tenancy is only a UI filter or that job types/signals cross tenant boundaries.',
      reality: 'Multi-tenancy is enforced in Zeebe itself: definitions, instances, jobs, messages, and signals are strictly isolated per tenantId.',
    },
  },
  {
    id: 'ops-11',
    domain: 'ops',
    topic: 'Process Definition Version Tag Binding',
    difficulty: 'hard',
    prompt:
      'A parent process uses a Call Activity (or Business Rule Task / Form) with `bindingType = "versionTag"` and `versionTag = "v2.0"`. You later deploy a new version of the child process with `versionTag = "v2.1"` (leaving `"v2.0"` deployed). Which version does the parent invoke at runtime?',
    options: [
      {
        label: 'A',
        text: 'Always the latest deployed version (`v2.1`) because `versionTag` is purely informational metadata.',
        rationale:
          'Wrong. When `bindingType` is `"versionTag"`, Zeebe specifically resolves the latest version carrying that exact `versionTag` (`"v2.0"`).',
      },
      {
        label: 'B',
        text: 'The latest deployed version whose `versionTag` equals `"v2.0"`, ignoring `"v2.1"`.',
        rationale:
          'Correct! Camunda 8 supports three resource binding types: `latest` (default: newest version overall), `deployment` (version deployed in the exact same deployment bundle), and `versionTag` (newest version matching that specific tag).',
      },
      {
        label: 'C',
        text: 'It fails with an incident because only one version tag can exist per process ID.',
        rationale:
          'Wrong. Different versions can carry different tags—or even the same tag (in which case the newest version with that tag wins).',
      },
      {
        label: 'D',
        text: 'It picks whichever version was deployed in the same bundle as the parent process.',
        rationale:
          'Wrong—that describes `bindingType = "deployment"`, not `"versionTag"`.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing the three binding types: latest, deployment, and versionTag.',
      reality: 'latest = newest overall; deployment = exact version deployed in the same DeployResource call; versionTag = newest version matching the specified versionTag string. Source: https://docs.camunda.io/docs/8.8/components/best-practices/modeling/choosing-the-resource-binding-type/',
    },
  },
  {
    id: 'ops-12',
    domain: 'ops',
    topic: 'DeleteResource & Draining Process Definitions',
    difficulty: 'brutal',
    prompt:
      'You call `DeleteResource` targeting Process Definition `legacy-billing` (Version 3), which currently still has **14 active process instances** running. What does Zeebe do?',
    options: [
      {
        label: 'A',
        text: 'Immediately cancels (`TERMINATED`) all 14 active instances and deletes Version 3.',
        rationale:
          'Wrong! `DeleteResource` NEVER silently kills running instances.',
      },
      {
        label: 'B',
        text: 'Transitions Version 3 into a **Draining** state: start events are deactivated and new instance starts return `NOT_FOUND`, the 14 running instances continue to completion, and Zeebe automatically removes the definition once the last active instance finishes.',
        rationale:
          'Correct! Camunda 8’s graceful draining behavior protects in-flight work: new starts are blocked immediately while existing instances drain cleanly before final removal.',
      },
      {
        label: 'C',
        text: 'Rejects `DeleteResource` with `FAILED_PRECONDITION` until you manually cancel all 14 instances first.',
        rationale:
          'Wrong. Zeebe accepts the deletion and places the definition into `Draining` state instead of blocking the command.',
      },
      {
        label: 'D',
        text: 'Migrates the 14 active instances automatically to Version 2.',
        rationale:
          'Wrong. Zeebe never performs automatic backward migration.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming DeleteResource either kills active instances or rejects deletion while instances are running.',
      reality: 'Deleting a process definition with active instances puts it in Draining state: new starts are blocked immediately, active instances finish normally, then it is removed.',
    },
  },
  {
    id: 'ops-13',
    domain: 'ops',
    topic: 'Operate Batch Operations',
    difficulty: 'hard',
    prompt:
      'An external ERP outage caused 4,500 process instances to hit incidents on `Task_SyncERP` (no job retries left). The ERP is back online. How should you recover all 4,500 instances in Operate?',
    options: [
      {
        label: 'A',
        text: 'Filter for active instances with incidents on `Task_SyncERP`, select all matching instances, and trigger a **Batch Retry Operation** (which resolves the incidents asynchronously in the background).',
        rationale:
          'Correct! Operate supports asynchronous **Batch Operations** (Retry Incidents, Cancel Instances, Migrate Instances, Modify Instances) over filtered search results, with a dedicated Batch Operations progress tracker.',
      },
      {
        label: 'B',
        text: 'You must click Retry on each of the 4,500 instances individually because Operate caps bulk actions at 50 instances.',
        rationale:
          'Wrong. Operate Batch Operations handle thousands of filtered instances asynchronously across pages.',
      },
      {
        label: 'C',
        text: 'Restart the Zeebe brokers—broker startup automatically retries all open incidents.',
        rationale:
          'Wrong. Incidents persist durably in RocksDB/Raft across broker restarts; restarting brokers resolves zero incidents.',
      },
      {
        label: 'D',
        text: 'Redeploy the BPMN diagram with `retries = 5`—Zeebe automatically applies the new retry count to the 4,500 existing incidents.',
        rationale:
          'Wrong. Redeploying creates a new version and does not touch existing Version 1 instances or open incidents.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking broker restarts or redeployments clear incidents.',
      reality: 'Use Operate Batch Operations (or the Orchestration Cluster Batch Operations API) to asynchronously retry, cancel, modify, or migrate thousands of filtered instances. Source: https://docs.camunda.io/docs/8.8/components/concepts/batch-operations/',
    },
  },
  {
    id: 'ops-14',
    domain: 'ops',
    topic: 'Camunda Process Test: Mocking Workers & Assertions',
    difficulty: 'hard',
    codeSnippet: {
      language: 'java',
      label: 'Camunda Process Test (JUnit 5)',
      code: `processTestContext.mockJobWorker("charge-card")
  .thenThrowBpmnError("CARD_DECLINED", Map.of("reason", "expired"));

var instance = client.newCreateInstanceCommand()
  .bpmnProcessId("checkout").latestVersion().send().join();

assertThat(instance)
  .hasCompletedElements("Task_NotifyDeclined")
  .isCompleted();`,
    },
    prompt:
      'In the Camunda 8.8 JUnit 5 test above, why does `assertThat(instance).hasCompletedElements(...)` work reliably WITHOUT writing `Thread.sleep(2000)` even though Zeebe processes commands asynchronously?',
    options: [
      {
        label: 'A',
        text: 'Because `CamundaAssert` automatically polls/awaits the Orchestration Cluster state up to a configurable assertion timeout until the condition is satisfied (or fails cleanly with a diagnostic dump on timeout).',
        rationale:
          'Correct! `CamundaAssert` (powered by Awaitility under the hood) handles async eventually-consistent state polling automatically—never pollute process tests with brittle `Thread.sleep()` calls.',
      },
      {
        label: 'B',
        text: 'Because `newCreateInstanceCommand().send().join()` blocks until the entire process reaches an End Event.',
        rationale:
          'Wrong! `newCreateInstanceCommand()` returns as soon as the instance is CREATED—not completed! (Only `withResult()` awaits completion.)',
      },
      {
        label: 'C',
        text: 'Because `mockJobWorker` runs synchronously inside the JUnit main thread before `send().join()` returns.',
        rationale:
          'Wrong. Mock job workers still activate and complete/throw-error asynchronously against the test runtime.',
      },
      {
        label: 'D',
        text: 'Because Camunda Process Test disables asynchronous execution and runs single-threaded.',
        rationale:
          'Wrong. CPT runs a real asynchronous Orchestration Cluster runtime.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Writing Thread.sleep() in Camunda Process Tests or thinking CreateProcessInstance blocks until completion.',
      reality: 'CamundaAssert automatically awaits/polls until assertions hold (or times out with a full instance trace).',
    },
  },
  {
    id: 'ops-15',
    domain: 'ops',
    topic: 'Process Instance Modification Inside Multi-Instance / Subprocesses',
    difficulty: 'brutal',
    prompt:
      'An instance has TWO active parallel iterations of an Embedded Subprocess `Sub_Item` (Instance Key `1001` and `1002`). Using the Process Instance Modification API, you want to activate `Task_Reverify` specifically inside iteration `1002`. What happens if you omit `ancestorElementInstanceKey`?',
    options: [
      {
        label: 'A',
        text: 'Zeebe rejects the modification command because multiple active ancestor scopes of `Sub_Item` exist and `ancestorElementInstanceKey` is required to disambiguate which scope to activate inside.',
        rationale:
          'Correct! When activating an element inside a subprocess that has >1 active scope instance (e.g., parallel multi-instance subprocess), you MUST provide `ancestorElementInstanceKey` (here `1002`) so Zeebe knows which local variable scope the new token belongs to.',
      },
      {
        label: 'B',
        text: 'Zeebe activates `Task_Reverify` inside BOTH `1001` and `1002`.',
        rationale:
          'Wrong. Zeebe refuses to guess or duplicate activations across ambiguous scopes.',
      },
      {
        label: 'C',
        text: 'Zeebe always picks the oldest active scope (`1001`).',
        rationale:
          'Wrong. Ambiguous ancestor scopes are explicitly rejected.',
      },
      {
        label: 'D',
        text: 'Modification cannot target any element inside an Embedded Subprocess.',
        rationale:
          'Wrong. Modification supports targeting elements inside subprocesses (even creating a brand-new subprocess scope if none is currently active!).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting `ancestorElementInstanceKey` when modifying tokens inside multi-instance subprocesses.',
      reality: 'If >1 instance of an enclosing subprocess is active, Modification requires `ancestorElementInstanceKey` to target the exact local scope; otherwise the command is rejected.',
    },
  },
  {
    id: 'ops-16',
    domain: 'ops',
    topic: 'Process Instance Migration with Boundary Events',
    difficulty: 'brutal',
    prompt:
      'You migrate active instances from V1 to V2. In V1, `Task_Approve` (User Task) has a Timer Boundary Event `Timer_24h` (`PT24H`). In V2, you keep `Task_Approve`, REMOVE `Timer_24h`, and ADD a new Message Boundary Event `Msg_Cancel`. When you migrate an instance currently waiting at `Task_Approve` (mapping `Task_Approve` -> `Task_Approve`), what happens to the boundary events?',
    options: [
      {
        label: 'A',
        text: 'Migration unsubscribes the removed `Timer_24h` boundary event AND automatically opens a new subscription for the newly added `Msg_Cancel` boundary event on V2!',
        rationale:
          'Correct! Awesome Camunda 8 migration capability: unmapped old boundary events on a migrated activity are canceled/unsubscribed, newly added boundary events on the target V2 activity are automatically subscribed, and mapped boundary events (`Timer_24h -> Timer_24h`) preserve their existing timer/due-date subscription!',
      },
      {
        label: 'B',
        text: 'Migration is rejected because V1 and V2 must have the exact same set of Boundary Events on every active task.',
        rationale:
          'Wrong. Adding, removing, or mapping boundary events during Process Instance Migration is explicitly supported in Camunda 8.',
      },
      {
        label: 'C',
        text: '`Timer_24h` continues ticking in V2 as a ghost timer even though it doesn’t exist in V2.',
        rationale:
          'Wrong. Unmapped boundary events from V1 are cleanly unsubscribed during migration.',
      },
      {
        label: 'D',
        text: '`Msg_Cancel` will never trigger for migrated instances—only for newly started V2 instances.',
        rationale:
          'Wrong. Zeebe evaluates the correlation key expression and opens the new `Msg_Cancel` subscription right during migration.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Process Instance Migration cannot add or remove Boundary Events on an active element.',
      reality: 'During Migration, unmapped V1 boundary events are unsubscribed, mapped ones keep their existing state, and newly added V2 boundary events are automatically subscribed.',
    },
  },
  {
    id: 'ops-17',
    domain: 'ops',
    topic: 'Hot Backups in Camunda 8 Operations',
    difficulty: 'hard',
    prompt:
      'Your SRE team needs consistent backups of a running production Camunda 8.8 cluster (Zeebe + Operate/Tasklist/Optimize indices) WITHOUT halting workflow execution. How does Camunda 8 achieve this?',
    options: [
      {
        label: 'A',
        text: 'Use the **backup APIs of the components** for a coordinated **Hot Backup**: Zeebe softly pauses exporting and backs up every partition to external backup storage (S3/GCS/Azure Blob) while brokers keep processing, coordinated with secondary storage (ES/OpenSearch) snapshots using the same `backupId`.',
        rationale:
          'Correct! Camunda 8 supports zero-downtime hot backups via the backup endpoints of the management API, using a shared `backupId` across Zeebe brokers and secondary storage.',
      },
      {
        label: 'B',
        text: 'Copy the live RocksDB files directly off each broker’s PVC using `tar` while the broker is writing.',
        rationale:
          'Wrong—copying live RocksDB SST/WAL files mid-write produces corrupted snapshots and out-of-sync Raft partitions.',
      },
      {
        label: 'C',
        text: 'You must scale all Zeebe brokers to 0 replicas first; Camunda 8 only supports cold backups.',
        rationale:
          'Wrong. Hot backups without stopping processing are a core production operations feature.',
      },
      {
        label: 'D',
        text: 'Back up Elasticsearch only; Zeebe brokers automatically reconstruct their entire Raft state from Elasticsearch on restore.',
        rationale:
          'Wrong! Elasticsearch is an async read-model projection—Zeebe CANNOT rebuild its operational Raft state from Elasticsearch.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking you can rebuild Zeebe from Elasticsearch OR that backups require stopping the cluster.',
      reality: 'Camunda 8 supports zero-downtime Hot Backups (Zeebe partition backups to S3/GCS/Azure + coordinated ES/OpenSearch snapshots under a shared backupId). Source: https://docs.camunda.io/docs/8.8/self-managed/operational-guides/backup-restore/backup-and-restore/',
    },
  },
  {
    id: 'ops-18',
    domain: 'ops',
    topic: 'Operate vs Optimize Architectural Boundaries',
    difficulty: 'hard',
    prompt:
      'Product management asks for a live dashboard showing average end-to-end SLA duration by customer segment, BPMN activity heatmap bottlenecks over the last 6 months, and Slack alerts when refund rates exceed 3%. Should you build this on **Operate** or **Optimize**?',
    options: [
      {
        label: 'A',
        text: '**Optimize** — it is built for historical BI analytics, BPMN heatmaps, outlier analysis, KPI reports, and threshold alerts (by email or webhook), whereas **Operate** is for real-time technical troubleshooting (incidents, tokens, modification, migration).',
        rationale:
          'Correct! Clear separation of concerns: Operate = SRE/developer operational monitoring & remediation; Optimize = business intelligence, SLA heatmaps, historical trends, and KPI alerting.',
      },
      {
        label: 'B',
        text: '**Operate** — Optimize only supports Camunda 7 and was removed in Camunda 8.8.',
        rationale:
          'Wrong. Optimize is a core Camunda 8 component for process analytics.',
      },
      {
        label: 'C',
        text: '**Zeebe gRPC** — query historical completed process instances directly from broker RocksDB.',
        rationale:
          'Wrong. Zeebe removes the state of completed instances from RocksDB, it stores zero historical analytics.',
      },
      {
        label: 'D',
        text: '**Tasklist** — Tasklist tracks all automated Service Task durations and heatmaps.',
        rationale:
          'Wrong. Tasklist is solely for human User Tasks and Start Forms.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Conflating Operate (technical ops & incident triage) with Optimize (KPIs, heatmaps, historical analytics).',
      reality: 'Operate = live operational triage (incidents, modify, migrate). Optimize = historical BI, BPMN heatmaps, SLA alerts. Zeebe RocksDB = live active state only (no history). Source: https://docs.camunda.io/docs/8.8/components/optimize/userguide/additional-features/alerts/',
    },
  },
  {
    id: 'ops-19',
    domain: 'ops',
    topic: 'Web Modeler Versions vs Process Deployment Versions',
    difficulty: 'hard',
    prompt:
      'A business analyst creates **Version `v1.2`** of a BPMN file in **Web Modeler** and stops there. Does a newly started process instance on the production cluster immediately execute `v1.2`?',
    options: [
      {
        label: 'A',
        text: 'Yes—creating a Version in Web Modeler automatically deploys it to all linked clusters.',
        rationale:
          'Wrong! Versions are **design-time snapshots** inside Web Modeler (like Git tags), completely decoupled from runtime cluster deployments.',
      },
      {
        label: 'B',
        text: 'No—a Version is only an immutable design-time version snapshot in Web Modeler; it only affects runtime execution once explicitly deployed (via Web Modeler Deploy, Web Modeler API + CI/CD, or Git Sync pipeline).',
        rationale:
          'Correct! Versions give you immutable, diffable design-time checkpoints (and can be fetched programmatically via the Web Modeler API for CI/CD promotion), but creating a version never mutates a running Zeebe cluster by itself.',
      },
      {
        label: 'C',
        text: 'Yes, but only if the BPMN diagram has `bindingType = "versionTag"`.',
        rationale:
          'Wrong. `versionTag` is a runtime deployment attribute; an undeployed version does not exist on the cluster at all.',
      },
      {
        label: 'D',
        text: 'Versions are only available in Desktop Modeler.',
        rationale:
          'Wrong. Versions are a Web Modeler collaboration/versioning feature.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Confusing Web Modeler Versions (design-time snapshots) with Zeebe Deployment Versions (runtime).',
      reality: 'Creating a Version in Web Modeler does NOT deploy to Zeebe. Promote it explicitly via Deploy or CI/CD (Web Modeler API / Git Sync). Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/versions/',
    },
  },
];
