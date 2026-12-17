import type { Question } from '../../types';

export const BLUEPRINT_GAP_QUESTIONS: Question[] = [
  // === MODELING (+6) ===
  {
    id: 'bp-mod-01',
    domain: 'modeling',
    topic: 'Embedded Subprocess vs Call Activity',
    difficulty: 'hard',
    prompt:
      'Three separate business processes (`Order`, `Subscription`, and `B2B Quote`) all need the exact same 6-step `Credit Check` workflow, and you want changes to `Credit Check` to be deployed independently without editing all three parent diagrams. Should you use an **Embedded Subprocess** or a **Call Activity**?',
    options: [
      {
        label: 'A',
        text: '**Call Activity** — it invokes an externally stored, independently versioned BPMN process reusable across multiple parents (appears collapsed in the parent and receives data via invocation/mappings), whereas an Embedded Subprocess lives inside one parent, inherits parent data, and is NOT reusable across processes.',
        rationale:
          'Correct! Classic BPMN modeling distinction straight from the blueprint: Embedded Subprocess = local scope grouping inside 1 parent (expanded or collapsed, inherits parent variables, NOT reusable). Call Activity = external reusable process (always collapsed in parent, invoked with explicit or propagated variable mappings).',
      },
      {
        label: 'B',
        text: '**Embedded Subprocess** (collapsed) — collapsed embedded subprocesses are automatically shared across all processes in the same Web Modeler project.',
        rationale:
          'Wrong. Collapsing an Embedded Subprocess is purely visual; it still lives inline inside that single `.bpmn` XML and cannot be reused by other processes.',
      },
      {
        label: 'C',
        text: '**Event Subprocess** — Event Subprocesses can be invoked from any other process in the cluster.',
        rationale:
          'Wrong. Event Subprocesses live inside one parent process and trigger only within that parent instance’s scope.',
      },
      {
        label: 'D',
        text: '**Ad-Hoc Subprocess** — Ad-Hoc Subprocesses store child definitions externally.',
        rationale:
          'Wrong. Ad-Hoc Subprocesses are embedded containers inside one process.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming a collapsed Embedded Subprocess is reusable across multiple processes.',
      reality: 'Embedded Subprocess = inline, 1 parent only, inherits parent scope. Call Activity = external, reusable across parents, independently deployed & versioned.',
    },
  },
  {
    id: 'bp-mod-02',
    domain: 'modeling',
    topic: 'BPMN Applicability & Anti-Patterns',
    difficulty: 'hard',
    prompt:
      'Which of the following engineering requirements is the **MOST suitable** use case to model and execute with **BPMN in Camunda 8**?',
    options: [
      {
        label: 'A',
        text: 'Real-time drag-and-drop canvas state management inside a collaborative browser whiteboard.',
        rationale:
          'Wrong. Millisecond frontend UI interaction state belongs in client-side/realtime app code, never a durable BPMN process engine.',
      },
      {
        label: 'B',
        text: 'Coordinating a multi-step employee onboarding workflow involving IT provisioning APIs, manager approval tasks, 48-hour SLA escalations, and HR notifications.',
        rationale:
          'Correct! BPMN shines for stateful, long-running orchestration across multiple participants (humans + microservices + timers + exception handling).',
      },
      {
        label: 'C',
        text: 'Executing pure high-frequency CRUD writes (upload/rename/delete) for user profile avatars.',
        rationale:
          'Wrong. Stateless single-service CRUD operations are an anti-pattern for BPMN orchestration.',
      },
      {
        label: 'D',
        text: 'Evaluating a pure 15-variable actuarial pricing formula with no wait states or external calls.',
        rationale:
          'Wrong. Pure decision/formula evaluation belongs in **DMN** (or application code), not a BPMN sequence flow.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Over-applying BPMN to stateless CRUD, realtime UI state, or pure mathematical rule evaluation.',
      reality: 'Use BPMN for stateful multi-step orchestration across people, services, timers, and errors; use DMN for pure decision rules; use normal services for CRUD/UI.',
    },
  },
  {
    id: 'bp-mod-03',
    domain: 'modeling',
    topic: 'BPMN Data Objects, Data Stores & Artifacts',
    difficulty: 'hard',
    prompt:
      'A business analyst adds a **Data Object** (`Invoice PDF`), a **Data Store** (`ERP Database`), and a **Text Annotation** connected via dotted associations to a Service Task in Web Modeler. What effect do these artifacts have when Zeebe executes the process?',
    options: [
      {
        label: 'A',
        text: 'Zero runtime effect — Data Objects, Data Stores, Groups, and Text Annotations are purely visual documentation artifacts in Zeebe (actual data flow is controlled strictly by process variables, I/O mappings, and Document References).',
        rationale:
          'Correct! Just like Lanes and Message Flows, BPMN Artifacts and Data Objects/Stores have **zero execution semantics** in Zeebe. They improve diagram readability for stakeholders, while Zeebe executes strictly on `zeebe:ioMapping` and variables.',
      },
      {
        label: 'B',
        text: 'Zeebe automatically creates a process variable named `Invoice PDF` and persists it into `ERP Database` when the Service Task completes.',
        rationale:
          'Wrong. Zeebe does not connect to databases or create variables from Data Object shapes.',
      },
      {
        label: 'C',
        text: 'Deployment is rejected because Zeebe forbids non-executable artifacts in executable BPMN diagrams.',
        rationale:
          'Wrong. Artifacts and Data Objects deploy cleanly and are simply ignored by the engine.',
      },
      {
        label: 'D',
        text: 'Data Objects enforce JSON Schema type validation on variables entering the Service Task.',
        rationale:
          'Wrong. Data Objects carry no runtime schema enforcement.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking BPMN Data Objects or Data Stores create variables or persist data in Zeebe.',
      reality: 'Data Objects, Data Stores, Groups, and Text Annotations are documentation-only in Zeebe—zero runtime behavior.',
    },
  },
  {
    id: 'bp-mod-04',
    domain: 'modeling',
    topic: 'BPMN Activity Markers in Camunda 8.8',
    difficulty: 'hard',
    prompt:
      'Which pairing correctly matches BPMN activity markers to their visual symbol and Camunda 8.8 runtime support?',
    options: [
      {
        label: 'A',
        text: 'Parallel Multi-Instance (`|||`), Sequential Multi-Instance (`≡`), Compensation (`«`), and Ad-Hoc (`~`) are all natively supported in Camunda 8.8; the standard **Loop marker** (`↻`) is visual-only / not directly executable (use an XOR loop-back flow or Multi-Instance instead).',
        rationale:
          'Correct! Exact BPMN Markers blueprint knowledge: `|||` = Parallel MI, `≡` = Sequential MI, `«` = Compensation handler, `~` = Ad-Hoc Subprocess (natively executable in 8.8!). Standard Loop (`↻`) is not directly supported for execution in Zeebe—model explicit XOR loop-backs instead.',
      },
      {
        label: 'B',
        text: 'The standard Loop marker (`↻`) executes a `while` loop natively in Zeebe, while Ad-Hoc (`~`) is documentation-only.',
        rationale:
          'Wrong—literally backwards for Camunda 8.8! Ad-Hoc Subprocesses (`~`) are first-class executable in 8.8 (including for AI Agents), whereas the standard Loop marker (`↻`) is not supported by Zeebe.',
      },
      {
        label: 'C',
        text: '`≡` (three horizontal bars) means Parallel Multi-Instance and `|||` (three vertical bars) means Sequential Multi-Instance.',
        rationale:
          'Wrong! Easy memory trick: vertical `|||` = parallel lanes running side-by-side; horizontal `≡` = sequential lines stacked one after another.',
      },
      {
        label: 'D',
        text: 'Compensation (`«`) is only allowed on gateways, never on tasks.',
        rationale:
          'Wrong. Compensation markers belong on compensation handler **activities** (tasks/subprocesses), never gateways.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing `|||` (Parallel) vs `≡` (Sequential), or assuming the standard Loop marker (`↻`) executes natively in Zeebe.',
      reality: '`|||` = Parallel MI, `≡` = Sequential MI, `«` = Compensation, `~` = Ad-Hoc (executable in 8.8!). For `while`-style loops, draw an explicit XOR gateway loop-back.',
    },
  },
  {
    id: 'bp-mod-05',
    domain: 'modeling',
    topic: 'Modeling for Agentic Orchestration: HITL & Compensation',
    difficulty: 'hard',
    prompt:
      'According to Camunda 8.8’s **Agentic Orchestration** modeling principles, why should AI agent actions be explicitly modeled in BPMN (combining Ad-Hoc Subprocesses, User Tasks, DMN, and Compensation) rather than hiding all logic inside an opaque Python agent script?',
    options: [
      {
        label: 'A',
        text: 'Explicit BPMN modeling guarantees end-to-end **auditability** via Operate audit trails, enforces compliance via **BPMN + DMN**, supports both **proactive and retroactive Human-in-the-Loop (HITL)** oversight, and enables **validation & compensation patterns** to catch and automatically undo AI mistakes.',
        rationale:
          'Correct! Camunda 8.8’s Agentic Orchestration design pillars: (1) explicit visual auditability & continuous improvement, (2) proactive (pre-action) AND retroactive (post-action/exception) HITL, (3) deterministic BPMN+DMN compliance guardrails, and (4) validation + BPMN compensation to undo erroneous agent side effects.',
      },
      {
        label: 'B',
        text: 'Because Zeebe runs LLM model weights directly inside RocksDB for faster token inference.',
        rationale:
          'Wrong. Zeebe orchestrates calls to external LLM APIs via Connectors/Workers; it never runs LLM inference inside brokers.',
      },
      {
        label: 'C',
        text: 'Because BPMN eliminates the need for any LLM prompts or AI Agent Connectors.',
        rationale:
          'Wrong. Agentic Orchestration pairs LLM reasoning (AI Agent Connector) WITH deterministic BPMN/DMN structure.',
      },
      {
        label: 'D',
        text: 'Because Human-in-the-Loop in Camunda 8.8 can only happen proactively before an AI runs, never retroactively.',
        rationale:
          'Wrong. Events + Ad-Hoc Subprocesses + Escalations/Compensation explicitly support BOTH proactive and retroactive HITL intervention.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Viewing Agentic Orchestration as "just call an LLM from a Service Task" instead of leveraging BPMN auditability, HITL, DMN, and Compensation.',
      reality: 'Explicit BPMN modeling around AI agents gives full Operate audit trails, proactive & retroactive HITL, deterministic DMN compliance, and automated compensation for AI mistakes.',
    },
  },
  {
    id: 'bp-mod-06',
    domain: 'modeling',
    topic: 'Horizontal Process Communication & Cancellation Patterns',
    difficulty: 'hard',
    prompt:
      'In Camunda 8 BPMN architecture, which three BPMN mechanisms enable **horizontal / inter-process communication**, and which three patterns are idiomatic for **canceling an in-flight scope** upon an external event?',
    options: [
      {
        label: 'A',
        text: 'Communication: **Call Activities**, **Message Events**, and **Signal Events**. Cancellation: **Interrupting Message Boundary Events**, **Event-Based Gateways**, and **Interrupting Event Subprocesses**.',
        rationale:
          'Correct! Exact Camunda 8 Process Communication taxonomy: Call Activities (hierarchical/sync-style reuse), Messages (1-to-1 correlated with TTL), Signals (1-to-many broadcast, no TTL) for cross-process communication; and Boundary Events, Event-Based Gateways, and Event Subprocesses for clean cancellation flows.',
      },
      {
        label: 'B',
        text: 'Communication: **Link Events**, **Lanes**, and **Text Annotations**. Cancellation: **Manual Tasks**, **Script Tasks**, and **None End Events**.',
        rationale:
          'Wrong. Link Events are strictly intra-scope, Lanes/Annotations are visual-only, and None End Events never cancel sibling tokens.',
      },
      {
        label: 'C',
        text: 'Communication: **XOR Gateways** and **Escalation Events** across unrelated Pools. Cancellation: **Non-Interrupting Timer Boundary Events**.',
        rationale:
          'Wrong. Escalations only propagate up parent scopes (not unrelated pools), and non-interrupting events never cancel anything.',
      },
      {
        label: 'D',
        text: 'Communication: **Data Stores** and **Message Flows** alone. Cancellation: **Compensation Throw Events**.',
        rationale:
          'Wrong. Data Stores and Message Flows have zero runtime effect in Zeebe, and Compensation undoes already-completed work rather than canceling active tokens.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Mixing up intra-scope elements (Link/Escalation/Non-Interrupting) with cross-process communication and cancellation patterns.',
      reality: 'Inter-process communication = Call Activities, Message Events, Signal Events. Cancellation patterns = Interrupting Boundary Events, Event-Based Gateways, Interrupting Event Subprocesses.',
    },
  },

  // === CONFIGURING PROCESSES (+5) ===
  {
    id: 'bp-cfg-01',
    domain: 'config',
    topic: 'Dynamic Task Type (FEEL) on Service Tasks',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'xml',
      label: 'Static job type',
      code: `<bpmn:serviceTask id="Book_Pickup" name="Book Pickup">
  <bpmn:extensionElements>
    <zeebe:taskDefinition type="pickup-dhl" retries="3" />
  </bpmn:extensionElements>
</bpmn:serviceTask>`,
    },
    prompt:
      'A warehouse process books parcel pickups. Each carrier team runs its own worker with its own job type (`pickup-dhl`, `pickup-ups`, ...), and a new carrier joins every quarter. The variable `carrier` holds the lowercase carrier name. Which change lets a new carrier go live **without deploying a new process version**?',
    options: [
      {
        label: 'A',
        text: 'Set the job type to the FEEL expression `="pickup-" + carrier`.',
        rationale:
          'Correct! `type` accepts a FEEL expression that Zeebe evaluates when the task is activated. A new carrier only needs a running worker that subscribes to the matching type.',
      },
      {
        label: 'B',
        text: 'Add an Exclusive Gateway with one Service Task per carrier and a default flow for unknown carriers.',
        rationale:
          'Wrong for the constraint. It executes fine, but every new carrier needs another branch and another deployment.',
      },
      {
        label: 'C',
        text: 'Keep the static type, let all workers subscribe to it, and have them fail jobs that belong to other carriers.',
        rationale:
          'Wrong. Each failure can burn a retry, so jobs run into incidents before the right worker happens to get them.',
      },
      {
        label: 'D',
        text: 'Keep the static type and let a dispatcher worker change the type of the activated job with an Update Job command.',
        rationale:
          'Wrong. Update Job changes retries and timeout. The type of an existing job is fixed.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `zeebe:taskDefinition type` must be a static string.',
      reality: 'Both `type` and `retries` in `zeebe:taskDefinition` accept FEEL expressions (`=...`). They are evaluated when the task is activated.',
    },
  },
  {
    id: 'bp-cfg-02',
    domain: 'config',
    topic: 'Element Templates vs Connector Templates (Web Modeler vs Desktop Modeler)',
    difficulty: 'hard',
    prompt:
      'How does a **Connector Template** relate to an **Element Template**, and how does template management differ between **Web Modeler** and **Desktop Modeler**?',
    options: [
      {
        label: 'A',
        text: 'A **Connector Template** is a specialized **Element Template** that also binds the BPMN element to a Connector; **Web Modeler** provides a built-in template editor, publishing, versioning, and an organization catalog, whereas **Desktop Modeler** loads template JSON files from local folders.',
        rationale:
          'Correct! Clean architectural distinction straight from the 8.8 blueprint: every Connector Template is an Element Template (targeting a connector job type/inbound type), and Web Modeler manages org-wide publishing & versions while Desktop Modeler reads `.camunda/element-templates/*.json` locally.',
      },
      {
        label: 'B',
        text: 'Element Templates only work in Desktop Modeler, whereas Connector Templates only work in Web Modeler.',
        rationale:
          'Wrong. Both Element Templates and Connector Templates work in BOTH Web Modeler and Desktop Modeler.',
      },
      {
        label: 'C',
        text: 'Connector Templates contain compiled Java bytecode; Element Templates are JSON files.',
        rationale:
          'Wrong. Both are pure JSON schema files; Java code lives separately in the Connector Runtime.',
      },
      {
        label: 'D',
        text: 'Desktop Modeler automatically syncs organization-wide published templates from Web Modeler without local files.',
        rationale:
          'Wrong. Desktop Modeler loads Element Templates from local `.camunda/element-templates` directories (typically version-controlled in Git).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Connector Templates are a totally separate format from Element Templates or that Desktop Modeler has an org template catalog.',
      reality: 'Connector Templates ARE Element Templates wired to a connector. Web Modeler provides template editor + publishing + versioning + org catalog; Desktop Modeler loads local JSON folders. Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/element-templates/manage-element-templates/',
    },
  },
  {
    id: 'bp-cfg-03',
    domain: 'config',
    topic: 'IDP Applications in Web Modeler & Email Connector Documents',
    difficulty: 'hard',
    prompt:
      'A workflow receives PDF invoices attached to incoming emails via the **Email Connector**, classifies/extracts structured fields with a **Camunda IDP Application** configured in Web Modeler, and forwards the original PDF to an archive service. How do the Email Connector and IDP task exchange the PDF?',
    options: [
      {
        label: 'A',
        text: 'The Email Connector automatically uploads attachments to the **Document Store** and outputs a list of **Document Reference** objects into process variables; the IDP task (and subsequent Email/REST connectors) consumes that Document Reference variable directly without copying raw bytes through Zeebe.',
        rationale:
          'Correct! Camunda 8.8 Document Handling unifies Inbound/Outbound Email Connectors, Forms Filepicker/Document Preview, and Web Modeler IDP Applications around the same lightweight **Document Reference** variable contract.',
      },
      {
        label: 'B',
        text: 'The Email Connector writes the PDF to `/tmp` on the Zeebe broker disk and passes the local file path string to IDP.',
        rationale:
          'Wrong. Brokers are stateless regarding document blobs and don’t share `/tmp` with Connector Runtimes or IDP.',
      },
      {
        label: 'C',
        text: 'IDP Applications can only process plain text variables, never Document References from Email Connectors.',
        rationale:
          'Wrong. IDP Applications specifically take Document Reference variables (from Filepicker, Email Connector, or `/v2/documents` API) for classification and extraction.',
      },
      {
        label: 'D',
        text: 'You must write a custom Java Job Worker to Base64-encode every email attachment before IDP can read it.',
        rationale:
          'Wrong. Document Handling works no-code out-of-the-box between Email Connector, IDP, and Camunda Forms.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Email Connectors, IDP, and Forms use incompatible file formats or Base64 strings.',
      reality: 'Camunda 8.8 Document References unify Email Connectors, Web Modeler IDP Applications, Forms Filepicker/Preview, and Outbound Connectors over the Document Store.',
    },
  },
  {
    id: 'bp-cfg-04',
    domain: 'config',
    topic: 'Complete Taxonomy of Zeebe Incident Triggers',
    difficulty: 'hard',
    prompt:
      'Which list contains ONLY valid triggers that cause Zeebe to raise an **Incident** halting token progress?',
    options: [
      {
        label: 'A',
        text: '(1) Job failed with `0` retries remaining, (2) Failed FEEL expression (e.g., gateway condition), (3) Failed variable I/O mapping, (4) Failed DMN decision evaluation, and (5) Unhandled BPMN Error (no matching catcher).',
        rationale:
          'Correct! Those are the exact 5 canonical Zeebe Incident categories tested on the Camunda 8.8 exam. Every one freezes execution at the failing element for manual/operational remediation in Operate.',
      },
      {
        label: 'B',
        text: '(1) Unmatched DMN Decision Table (0 rules matched), (2) Uncorrelated Zeebe Message with `TTL = 0`, and (3) Empty `inputCollection = []` on a Multi-Instance task.',
        rationale:
          'Wrong! ALL THREE of those do **NOT** raise incidents: an unmatched DMN table returns `null`, uncorrelated `TTL=0` message is silently discarded, and empty `[]` multi-instance skips cleanly with 0 iterations!',
      },
      {
        label: 'C',
        text: '(1) User Task `dueDate` expiring, (2) Worker job lock `timeout` expiring once, and (3) Parallel Gateway waiting for a second branch.',
        rationale:
          'Wrong! None of those raise an incident (`dueDate` is metadata, lock `timeout` makes the job re-activatable without decrementing retries, and a waiting AND join simply sits `ACTIVE`).',
      },
      {
        label: 'D',
        text: '(1) Job failed with `retries = 2` remaining, (2) Caught BPMN Error on a Boundary Event, and (3) Signal broadcast with 0 listeners.',
        rationale:
          'Wrong! `retries > 0` schedules a retry (no incident), caught BPMN errors follow the boundary flow cleanly, and signals with 0 listeners silently no-op.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing silent/normal behaviors (unmatched DMN, TTL=0 message, expired dueDate, lock timeout, empty MI list) with Incident triggers.',
      reality: 'The 5 real Incident triggers: (1) Job 0 retries, (2) Failed FEEL expression, (3) Failed I/O mapping, (4) Failed DMN evaluation, (5) Unhandled BPMN Error.',
    },
  },
  {
    id: 'bp-cfg-05',
    domain: 'config',
    topic: 'Agentic Orchestration: Memory, Single LLM vs Agent & MCP Client',
    difficulty: 'hard',
    prompt:
      'When designing an AI workflow in Camunda 8.8, how do a **single LLM Connector call**, an **AI Agent in an Ad-Hoc Subprocess**, and **Camunda’s MCP Client** differ?',
    options: [
      {
        label: 'A',
        text: 'A **single LLM call** runs a deterministic one-shot prompt (e.g., summarize/classify); an **AI Agent + Ad-Hoc Subprocess** runs a dynamic multi-step reasoning/tool-calling loop (with short-term conversation memory and optional external long-term memory); and **Camunda’s MCP Client** lets the agent dynamically discover and invoke external tools exposed by **Model Context Protocol (MCP) servers** alongside BPMN tools.',
        rationale:
          'Correct! Clean Camunda 8.8 Agentic Orchestration architecture: deterministic single LLM call (simple extraction/generation) vs. dynamic Ad-Hoc Subprocess AI Agent (iterative tool-calling + memory) + MCP Client Connector for standardized external MCP tool servers.',
      },
      {
        label: 'B',
        text: 'Camunda’s MCP Client replaces Zeebe gRPC for communication between brokers and gateways.',
        rationale:
          'Wrong. MCP = Model Context Protocol (standard for connecting AI agents to external tools/data sources), completely unrelated to Zeebe Raft/gRPC internals.',
      },
      {
        label: 'C',
        text: 'Every single LLM summarization call MUST be wrapped inside an Ad-Hoc Subprocess.',
        rationale:
          'Wrong. For simple deterministic one-shot tasks (e.g., classify an email, draft text), a plain OpenAI/Bedrock/Vertex Outbound Connector Service Task is simpler, cheaper, and more predictable than a full agent loop.',
      },
      {
        label: 'D',
        text: 'AI Agents in Camunda 8.8 have no short-term memory across tool-calling turns.',
        rationale:
          'Wrong. The AI Agent maintains short-term context/memory across turns within its Ad-Hoc Subprocess loop (and can integrate external vector/DB stores for long-term memory).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Using an Ad-Hoc AI Agent loop for simple one-shot LLM prompts OR not knowing what Camunda’s MCP Client does.',
      reality: 'One-shot deterministic prompt = single LLM Outbound Connector. Dynamic multi-step reasoning = AI Agent + Ad-Hoc Subprocess (+ short/long-term memory). External standardized agent tools = Camunda MCP Client.',
    },
  },

  // === CONFIGURING CONNECTORS (+4) ===
  {
    id: 'bp-conn-01',
    domain: 'connectors',
    topic: 'Webhook Endpoint Registration',
    difficulty: 'hard',
    prompt:
      'You rename the webhook ID of a deployed **HTTP Webhook Start Event** from `orders` to `orders-eu` in Web Modeler and save the diagram. The partner switches to `/inbound/orders-eu` right away and gets **HTTP 404**, while `/inbound/orders` still starts instances. What is missing?',
    options: [
      {
        label: 'A',
        text: 'A **deployment** of the changed diagram to that cluster.',
        rationale:
          'Correct! Saving only changes the file in Web Modeler. The connector runtime registers the new path once the diagram is deployed, and answers unknown paths with 404.',
      },
      {
        label: 'B',
        text: 'A **connector secret** named `orders-eu` on that cluster.',
        rationale:
          'Wrong. Secrets hold sensitive values for connector fields. They do not register webhook paths.',
      },
      {
        label: 'C',
        text: 'A **running process instance** of the new version.',
        rationale:
          'Wrong. A webhook start event creates the instance, so it cannot depend on one.',
      },
      {
        label: 'D',
        text: 'A matching **message subscription** created in Operate.',
        rationale:
          'Wrong. Operate monitors instances and repairs incidents. Subscriptions are not created there.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Treating a saved diagram as a live one.',
      reality: 'Webhook paths follow the deployed process, not the saved diagram. An unregistered path returns HTTP 404.',
    },
  },
  {
    id: 'bp-conn-02',
    domain: 'connectors',
    topic: 'Connector Secrets Syntax',
    difficulty: 'hard',
    prompt:
      'In Camunda 8.8, a connector field contains a FEEL expression that builds a header from the secret `MY_API_KEY`. Which notation is correct?',
    options: [
      {
        label: 'A',
        text: '`= { myHeader: "{{secrets.MY_API_KEY}}" }`',
        rationale:
          'Correct! You reference a secret with `{{secrets.NAME}}`. Inside a FEEL expression the placeholder needs double quotes. In a plain text field you write it without them: `Bearer {{secrets.MY_API_KEY}}`.',
      },
      {
        label: 'B',
        text: '`= { myHeader: "${env.MY_API_KEY}" }`',
        rationale:
          'Wrong. Connectors do not know the `${env.NAME}` notation, so the text would be sent as it is.',
      },
      {
        label: 'C',
        text: '`= { myHeader: secrets.MY_API_KEY }`',
        rationale:
          'Wrong. `secrets.*` without curly braces is a deprecated syntax. The docs tell you to use `{{secrets.*}}` instead.',
      },
      {
        label: 'D',
        text: '`= { myHeader: {{secrets.MY_API_KEY}} }`',
        rationale:
          'Wrong. The double quotes around the placeholder are missing. FEEL would have to read the curly braces as part of the expression.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Using the deprecated `secrets.NAME`, or forgetting the quotes around the placeholder in a FEEL expression.',
      reality: 'Text field: `{{secrets.NAME}}`. FEEL expression: `"{{secrets.NAME}}"`. The value itself never appears in the BPMN model. Sources: https://docs.camunda.io/docs/8.8/components/console/manage-clusters/manage-secrets/ and https://docs.camunda.io/docs/8.8/components/connectors/use-connectors/',
    },
  },
  {
    id: 'bp-conn-03',
    domain: 'connectors',
    topic: 'Choosing OOTB Connectors vs Job Workers vs Script Tasks',
    difficulty: 'hard',
    prompt:
      'A Process Designer needs to call an external REST API (`POST https://crm.example.com/leads`) with JSON payload and Bearer token authentication **without writing or deploying any custom code**. Which Camunda 8 feature fits directly?',
    options: [
      {
        label: 'A',
        text: '**Out-of-the-Box (OOTB) REST Outbound Connector** — configured no-code in Web/Desktop Modeler (searchable by action or via Camunda Marketplace) using Secrets for the Bearer token.',
        rationale:
          'Correct! OOTB Connectors (REST, Kafka, Slack, SendGrid, AWS, Email, etc.) exist specifically for no-code external integration without writing/hosting custom Job Workers.',
      },
      {
        label: 'B',
        text: '**Custom Job Worker** — Job Workers are configured completely no-code inside Modeler.',
        rationale:
          'Wrong. A Job Worker requires writing, building, and hosting custom code (Java, TypeScript, C#, Go, etc.).',
      },
      {
        label: 'C',
        text: '**FEEL Script Task** — use FEEL’s built-in `http post(...)` function.',
        rationale:
          'Wrong! FEEL is strictly pure/deterministic and has **zero** HTTP/network functions.',
      },
      {
        label: 'D',
        text: '**DMN Business Rule Task** — configure the REST URL as an Output Expression.',
        rationale:
          'Wrong. DMN evaluates pure decision logic and never performs outbound network calls.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking FEEL Script Tasks can make HTTP calls or choosing a Job Worker when the constraint explicitly says "without writing custom code".',
      reality: 'No-code external integrations = OOTB Connectors (discoverable in Modeler & Camunda Marketplace). Custom logic/SDKs = Job Workers or Custom Connectors.',
    },
  },
  {
    id: 'bp-conn-04',
    domain: 'connectors',
    topic: 'Customizing an Existing Connector Template',
    difficulty: 'hard',
    prompt:
      'Your platform team wants non-technical Process Designers to call an internal `Fraud Score` REST endpoint using the OOTB REST Connector, WITHOUT letting them see or accidentally change the base URL, HTTP method (`POST`), or auth headers. What is the idiomatic Camunda 8 approach?',
    options: [
      {
        label: 'A',
        text: '**Customize the OOTB REST Connector Template** in Web Modeler (fixing `url`, `method`, and `authentication` as `Hidden` properties with pre-filled values/secrets, exposing only `customerId` and `amount`), publish it to the organization catalog, and let designers drop it onto the canvas with zero new backend code.',
        rationale:
          'Correct! Customizing an existing Connector Template (or generating one from an OpenAPI spec) lets you lock down technical REST config as hidden fields while still executing on the standard OOTB REST Connector runtime—zero custom Java connector needed!',
      },
      {
        label: 'B',
        text: 'Fork the entire Camunda Connector Runtime GitHub repository and hardcode the URL in Java.',
        rationale:
          'Wrong. Total overkill when a customized Connector Template JSON solves it cleanly with zero custom runtime maintenance.',
      },
      {
        label: 'C',
        text: 'Put the URL and API key in a Text Annotation next to the task and ask designers to copy-paste it.',
        rationale:
          'Wrong—error-prone and leaks credentials into the diagram.',
      },
      {
        label: 'D',
        text: 'Use an Inbound Webhook Connector instead because Outbound Connectors cannot hide properties.',
        rationale:
          'Wrong. Element/Connector Templates explicitly support `"type": "Hidden"` properties for locked-down defaults.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Writing custom Java connectors just to wrap a fixed internal REST API with hidden URL/auth defaults.',
      reality: 'Customize an existing REST Connector Template (marking URL/method/auth as Hidden + `{{secrets.*}}`) and publish it to your Web Modeler org catalog.',
    },
  },

  // === DEVELOPING EXTENSIONS & INTEGRATIONS (+6) ===
  {
    id: 'bp-ext-01',
    domain: 'extensions',
    topic: 'Job Worker Variable Anti-Pattern: Parallel Overwrite Race',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'java',
      label: 'Subtle Concurrency Bug in a Job Worker',
      code: `@JobWorker(type = "enrich-shipping")
public Map<String, Object> handle(ActivatedJob job) {
  Map<String, Object> vars = job.getVariablesAsMap(); // fetched ALL vars!
  vars.put("shippingCost", 12.50);
  return vars; // returns the ENTIRE map back to Zeebe!
}`,
    },
    prompt:
      'The worker above runs on Branch A of a **Parallel Gateway** while Branch B concurrently runs `verify-fraud` and writes `fraudStatus = "CLEARED"`. Why is returning the entire `vars` map from `job.getVariablesAsMap()` a severe Camunda 8 anti-pattern?',
    options: [
      {
        label: 'A',
        text: 'Two compounding bugs: (1) fetching all variables without `fetchVariables` wastes **broker resources & network bandwidth**, and (2) sending back unchanged input variables in `completeJob` **silently overwrites** any variables modified by parallel jobs (like `fraudStatus`) between activation and completion!',
        rationale:
          'Correct! Huge official Camunda 8 SDK best-practice exam question: ALWAYS restrict reads with `fetchVariables` AND return **ONLY** the variables your worker actually created or modified (`Map.of("shippingCost", 12.50)`). Never echo back the full input map!',
      },
      {
        label: 'B',
        text: 'Zeebe automatically diffs the returned map against the snapshot at activation and ignores unchanged keys.',
        rationale:
          'Wrong! Zeebe blindly writes EVERY key present in the `CompleteJob` payload—overwriting fresher values written by parallel branches!',
      },
      {
        label: 'C',
        text: 'Zeebe rejects `CompleteJob` with `CONCURRENT_MODIFICATION` whenever two parallel jobs return the same key.',
        rationale:
          'Wrong. Zeebe does NOT perform optimistic locking on process variables—last write silently wins.',
      },
      {
        label: 'D',
        text: 'It is actually recommended so Zeebe doesn’t delete the existing process variables on job completion.',
        rationale:
          'Wrong! `CompleteJob` merges only the keys you send—omitted existing variables stay completely intact in Zeebe!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Reusing `job.getVariablesAsMap()` as the return map in a Job Worker (thinking you need to return unchanged vars or that Zeebe diffs them).',
      reality: 'Use `fetchVariables` to minimize read bandwidth AND return ONLY newly created/modified variables on completion—echoing input maps overwrites concurrent updates from parallel branches!',
    },
  },
  {
    id: 'bp-ext-02',
    domain: 'extensions',
    topic: 'Camunda 8.8 RPA Workers End-to-End Architecture',
    difficulty: 'hard',
    prompt:
      'Your process must automate a legacy Windows desktop ERP app that has no REST API using **Camunda 8.8 RPA**. What are the exact moving parts you must build, configure, and deploy?',
    options: [
      {
        label: 'A',
        text: 'Create & test an **RPA Script** (Robot Framework), configure an **RPA Connector task** in the BPMN diagram referencing that script, configure & run an **RPA Worker** on the target machine, and deploy **BOTH** the RPA Script and the BPMN diagram to the Orchestration Cluster (monitored in Operate).',
        rationale:
          'Correct! Exact Camunda 8.8 RPA workflow from the blueprint: (1) RPA Script (`.rpa`), (2) RPA Connector task in BPMN, (3) RPA Worker polling/executing jobs on the automation host, (4) Deploy **both** the RPA Script and the BPMN process, (5) Monitor/troubleshoot in Operate.',
      },
      {
        label: 'B',
        text: 'Deploy only the BPMN diagram; the RPA Connector automatically records and generates the RPA Script at runtime inside Zeebe.',
        rationale:
          'Wrong. Both the `.rpa` script resource and the `.bpmn` diagram must be authored and deployed.',
      },
      {
        label: 'C',
        text: 'Run the RPA Script directly inside the Zeebe Broker JVM using a FEEL Script Task.',
        rationale:
          'Wrong. UI/desktop automation runs on an external **RPA Worker** (Robot Framework runtime), never inside Zeebe brokers.',
      },
      {
        label: 'D',
        text: 'RPA is only supported via Camunda 7 external task clients and was dropped in Camunda 8.8.',
        rationale:
          'Wrong. Native RPA integration (RPA Scripts, RPA Connector, RPA Worker) is explicitly part of the Camunda 8.8 Developer certification blueprint (`Developing Extensions & Integrations`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting you must deploy BOTH the RPA Script and BPMN diagram, or thinking RPA runs inside Zeebe.',
      reality: 'Camunda 8.8 RPA flow: author/test RPA Script -> wire RPA Connector task in BPMN -> run RPA Worker -> deploy BOTH RPA Script and BPMN -> inspect in Operate.',
    },
  },
  {
    id: 'bp-ext-03',
    domain: 'extensions',
    topic: 'Building Custom Inbound Connectors with the Connector SDK',
    difficulty: 'brutal',
    prompt:
      'You need to build a **Custom Inbound Connector** in Java (using Maven and the Camunda Connector SDK) that listens to a proprietary internal message bus and starts or correlates BPMN processes. Which interface and lifecycle workflow are required?',
    options: [
      {
        label: 'A',
        text: 'Implement **`InboundConnectorExecutable`** (annotated with **`@InboundConnector`**), call `context.correlate(...)` inside your listener when matching events arrive, create & publish a **Connector Template** in Web Modeler or Desktop Modeler, package and deploy the JAR into a **Connector Runtime** environment, and test end-to-end.',
        rationale:
          'Correct! Custom Inbound Connectors implement `InboundConnectorExecutable` (`activate(InboundConnectorContext)` / `deactivate()`) and push matched events into Zeebe via `context.correlate(...)` (which handles activation conditions, correlation keys, deduplication, and result expressions automatically!).',
      },
      {
        label: 'B',
        text: 'Implement `OutboundConnectorFunction` and set `direction = "INBOUND"` in the Element Template.',
        rationale:
          'Wrong. Outbound connectors implement `OutboundConnectorFunction` (`execute`); Inbound connectors implement `InboundConnectorExecutable` (`activate` / `deactivate`).',
      },
      {
        label: 'C',
        text: 'Upload the compiled `.jar` directly into Web Modeler—Web Modeler executes custom Java connector JARs inside SaaS brokers automatically.',
        rationale:
          'Wrong. Custom connector JARs must be deployed into a **Connector Runtime** (Self-Managed / Hybrid Connector Runtime), never uploaded into Web Modeler or Zeebe brokers.',
      },
      {
        label: 'D',
        text: 'Custom Inbound Connectors must be written in TypeScript; the Connector SDK does not support Java.',
        rationale:
          'Wrong—the official Camunda Connector SDK is **Java / Maven**!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing `OutboundConnectorFunction` with `InboundConnectorExecutable` or thinking custom connector JARs upload to Web Modeler.',
      reality: 'Custom Inbound Connectors = Java/Maven Connector SDK implementing `InboundConnectorExecutable` + `context.correlate(...)`, paired with a published Connector Template and deployed to a Connector Runtime.',
    },
  },
  {
    id: 'bp-ext-04',
    domain: 'extensions',
    topic: 'FEEL 5 Temporal Data Types & Duration Split Trap',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Computing an SLA deadline in FEEL',
      code: 'date and time("2026-03-01T10:00:00Z") + duration("P1M2D")',
    },
    prompt:
      'Why does `duration("P1M2D")` evaluate to **`null`** in Zeebe’s FEEL engine (and how do you fix it)?',
    options: [
      {
        label: 'A',
        text: 'FEEL has **5 distinct temporal types** (`date`, `time`, `date and time`, **`year-month duration`**, and **`day-time duration`**) and strictly forbids mixing year/month units (`P1Y2M`) with day/time units (`P2DT4H`) inside a single `duration(...)` literal! Fix it by adding them separately: `+ duration("P1M") + duration("P2D")`.',
        rationale:
          'Correct! Nasty DMN/FEEL spec trap: `year-month duration` (`P1Y2M`) and `day-time duration` (`P2DT3H`) are completely separate data types in FEEL! Combining `M` and `D` in one `duration("P1M2D")` returns `null` (whereas `+ duration("P1M") + duration("P2D")` works cleanly!).',
      },
      {
        label: 'B',
        text: 'Because FEEL only supports `PT...` hour/minute durations and cannot represent months (`P1M`).',
        rationale:
          'Wrong. FEEL natively supports `year-month duration` (`duration("P1Y2M")`)—you just cannot mix it with days/hours in one literal.',
      },
      {
        label: 'C',
        text: 'Because `date and time(...)` cannot be added to ANY duration—only `date(...)` supports `+ duration(...)`.',
        rationale:
          'Wrong. `date and time(...)` supports adding both `year-month` and `day-time` durations (separately!).',
      },
      {
        label: 'D',
        text: 'It does NOT return `null`—`duration("P1M2D")` adds 32 days automatically.',
        rationale:
          'Wrong. FEEL rejects mixed year-month + day-time duration strings and returns `null`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Writing ISO-8601 durations like `duration("P1M2D")` that mix months/years with days/hours in FEEL.',
      reality: 'FEEL separates `year-month duration` (`P1Y2M`) and `day-time duration` (`P2DT4H`) into distinct types. Add them separately: `+ duration("P1M") + duration("P2D")`.',
    },
  },
  {
    id: 'bp-ext-05',
    domain: 'extensions',
    topic: 'FEEL List Functions: sublist, distinct values & duplicate values',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Given tags = ["a", "b", "a", "c", "b"]',
      code: '{ slice: sublist(tags, 2, 3), uniq: distinct values(tags), dups: duplicate values(tags) }',
    },
    prompt:
      'What exact context does Zeebe FEEL return for the expression above?',
    options: [
      {
        label: 'A',
        text: '`{ slice: ["b", "a", "c"], uniq: ["a", "b", "c"], dups: ["a", "b"] }`',
        rationale:
          'Correct! `sublist(list, start, length)` uses **1-based** `start` (`2` = `"b"`) and **`length`** (`3` items -> `["b", "a", "c"]`, NOT end-index like JS `slice(2, 3)`!). `distinct values` preserves first-seen order (`["a", "b", "c"]`), and `duplicate values` returns elements appearing >1 time (`["a", "b"]`).',
      },
      {
        label: 'B',
        text: '`{ slice: ["a"], uniq: ["a", "b", "c"], dups: ["a", "b"] }`',
        rationale:
          'Wrong on `sublist`! That’s JavaScript `Array.prototype.slice(2, 3)` (0-based start, exclusive end index). FEEL `sublist(list, start, length)` is **1-based start + item count (`length`)**!',
      },
      {
        label: 'C',
        text: '`{ slice: ["b", "a"], uniq: ["a", "b", "c"], dups: ["a", "a", "b", "b"] }`',
        rationale:
          'Wrong on both `sublist` (3rd arg is length 3, not end index 3) and `duplicate values` (returns each duplicated value once, not all copies).',
      },
      {
        label: 'D',
        text: '`{ slice: ["b", "a", "c"], uniq: ["c"], dups: ["a", "b"] }`',
        rationale:
          'Wrong. `distinct values` deduplicates the list (keeping one of each: `["a", "b", "c"]`), not only items with count == 1.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Treating FEEL `sublist(list, 2, 3)` like JS `slice(2, 3)` (0-based start + exclusive end).',
      reality: 'FEEL `sublist(list, start, length)` is 1-based `start` + `length` (item count). `distinct values` deduplicates; `duplicate values` returns items that occurred more than once.',
    },
  },
  {
    id: 'bp-ext-06',
    domain: 'extensions',
    topic: 'FEEL Custom Inline Functions & SDK Worker Timeout Tuning',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Inline FEEL helper function inside a Script Task / Mapping',
      code: `{
  withTax: function(net) net * 1.19,
  prices: for p in [100, 200] return withTax(p)
}.prices`,
    },
    prompt:
      'Can you define reusable custom functions inline inside a FEEL expression like `withTax: function(net) net * 1.19` in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Yes — FEEL natively supports inline **user-defined functions** (`function(arg1, arg2) expr`) inside contexts, and the expression above cleanly evaluates to `[119, 238]`.',
        rationale:
          'Correct! FEEL user-defined functions (`function(...) ...`) let you encapsulate repeated calculations cleanly inside complex FEEL expressions, Script Tasks, or DMN Literal Expressions with zero external workers.',
      },
      {
        label: 'B',
        text: 'No — custom functions in FEEL can only be registered via Java SPI plugins on the Zeebe broker.',
        rationale:
          'Wrong. Inline `function(x) ...` expressions are standard DMN/FEEL syntax supported out-of-the-box by Zeebe.',
      },
      {
        label: 'C',
        text: 'No — context entries cannot reference earlier entries inside the same `{ ... }` context literal.',
        rationale:
          'Wrong! Unlike JavaScript object literals, FEEL context entries ARE evaluated sequentially and CAN reference previously defined keys in the exact same context (`prices` can call `withTax`)!',
      },
      {
        label: 'D',
        text: 'It returns `null` because FEEL functions require an explicit `return` keyword inside the function body.',
        rationale:
          'Wrong. FEEL functions take a single expression body directly after `function(params)` with no `return` keyword.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking FEEL contexts cannot reference earlier keys in the same `{ ... }` block or that custom FEEL functions require broker plugins.',
      reality: 'FEEL contexts evaluate sequentially (later keys can reference earlier keys!) and natively support inline `function(args) expr` helpers.',
    },
  },

  // === MANAGING THE DEVELOPMENT PROCESS / OPS (+4) ===
  {
    id: 'bp-ops-01',
    domain: 'ops',
    topic: 'Bulk Incident Recovery After an Outage',
    difficulty: 'hard',
    prompt:
      'A payment provider was down overnight. 1,400 instances of one process now sit on the same service task with an incident, because their jobs have **no retries left**. The provider is back and the workers are healthy. What gets the instances moving with the **least effort**?',
    options: [
      {
        label: 'A',
        text: 'Filter the affected instances in **Operate**, select them all, and run a **batch retry**.',
        rationale:
          'Correct! Operate applies a retry to a whole selection of process instances, so one operation covers all 1,400.',
      },
      {
        label: 'B',
        text: 'Restart the job workers so they activate the failed jobs again.',
        rationale:
          'Wrong. A job without retries is not handed out, no matter how often a worker restarts.',
      },
      {
        label: 'C',
        text: 'Deploy the same process again as a new version.',
        rationale:
          'Wrong. Running instances stay on their version, and their incidents stay open.',
      },
      {
        label: 'D',
        text: 'Loop over the incidents and send only a Resolve Incident command for each one.',
        rationale:
          'Wrong. For job incidents you raise the retries of the job first and then resolve the incident. Without retries, the job stays unavailable.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Expecting healthy workers to pick up jobs that have run out of retries.',
      reality: 'Job incidents need new retries plus a resolve. Operate does this for many instances at once through a selection.',
    },
  },
  {
    id: 'bp-ops-02',
    domain: 'ops',
    topic: 'Deleting Process Instances in Operate',
    difficulty: 'hard',
    prompt:
      'A developer accidentally started 5 test process instances on a Staging cluster that are currently **ACTIVE** (waiting at a User Task). They want to **delete** those instances in Operate so they disappear from instance history. What must they do?',
    options: [
      {
        label: 'A',
        text: '**Cancel** the active process instances first — in Operate, **active instances cannot be deleted directly**; only **finished (completed or canceled)** process instances can be deleted.',
        rationale:
          'Correct! Exam-critical Operate lifecycle rule: you can only delete **finished** (completed or canceled) instances in Operate. Active instances must first be **canceled** (stopping Zeebe execution), and only then does the Delete action become available.',
      },
      {
        label: 'B',
        text: 'Click Delete directly on the active instances—Operate automatically cancels and wipes them in one click.',
        rationale:
          'Wrong. Operate deliberately separates **Cancel** (runtime state change in Zeebe) from **Delete** (removing finished instance records from Operate/secondary storage).',
      },
      {
        label: 'C',
        text: 'Process instances can NEVER be deleted in Operate—only completed instances expire after 30 days.',
        rationale:
          'Wrong. Finished (completed or canceled) instances CAN be explicitly deleted via Operate UI or API.',
      },
      {
        label: 'D',
        text: 'Delete the Process Definition first; that automatically deletes all active instances.',
        rationale:
          'Wrong. Deleting a Process Definition puts it into `Draining` state and lets active instances keep running!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming you can delete an ACTIVE process instance directly in Operate.',
      reality: 'In Operate, only finished (completed or canceled) instances can be deleted. Cancel active instances first, then delete them.',
    },
  },
  {
    id: 'bp-ops-03',
    domain: 'ops',
    topic: 'Web Modeler Modes: Design, Implement & Play',
    difficulty: 'hard',
    prompt:
      'You fixed a broken FEEL condition after an XOR gateway in Web Modeler and want to **verify the fix with sample variables BEFORE deploying** to your Staging cluster. Which feature should you use, and how does **Token Simulation** differ from **Play**?',
    options: [
      {
        label: 'A',
        text: 'Use **Play** to interactively execute the real model with example data/mocked workers before production deployment; **Token Simulation** in Web Modeler is a lightweight visual token walkthrough on the canvas that does NOT execute real FEEL/Zeebe logic.',
        rationale:
          'Correct! Nail the exact Web Modeler modes: **Design** (drafting and collaboration, with **Token Simulation** as a visual walkthrough), **Implement** (technical properties, FEEL, connectors) and **Play** (interactive execution on a real Zeebe engine, using the development cluster you select).',
      },
      {
        label: 'B',
        text: 'Use **Tasklist** to start the modified diagram before deploying it.',
        rationale:
          'Wrong. Tasklist can only start processes that have ALREADY been deployed to a cluster.',
      },
      {
        label: 'C',
        text: 'Use **Optimize** to replay past production instances against your unsaved Web Modeler draft.',
        rationale:
          'Wrong. Optimize is an analytics/BI tool and never executes or replays BPMN models.',
      },
      {
        label: 'D',
        text: 'Use **Operate** — Operate includes an interactive Token Simulation sandbox for undeployed drafts.',
        rationale:
          'Wrong. Operate only displays already-deployed definitions and real cluster instances; Token Simulation is part of the Design mode in Web Modeler.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing Token Simulation (visual canvas walkthrough in Modeler) with Play (real FEEL/data execution) or Tasklist/Optimize.',
      reality: 'Web Modeler modes: Design (diagramming, incl. Token Simulation), Implement (Zeebe config) and Play (real interactive execution before the production deploy). Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/collaboration/play-your-process/',
    },
  },
  {
    id: 'bp-ops-04',
    domain: 'ops',
    topic: 'Web Modeler Collaboration & Blueprint Role Boundaries (Optimize)',
    difficulty: 'hard',
    prompt:
      'Which combination accurately reflects (1) how **Web Modeler** organizes and governs team workflows and (2) what is **in scope** for a Camunda 8 Developer regarding **Optimize**?',
    options: [
      {
        label: 'A',
        text: '(1) Web Modeler organizes files into **Projects, Process Applications, and Folders**, supporting **GitHub sync**, versions, comments, and **version review requests**; (2) Developers integrate programmatically with the **Optimize API** (whereas building Optimize web UI collections/dashboards/reports is the Business/Process Analyst role).',
        rationale:
          'Correct! Directly mirrors `exam_blueprint.pdf` (Out of Scope p. 10 + Developing Extensions p. 20 + Web Modeler takeaways): Developers build against the **Optimize API** (and Web Modeler / Orchestration Cluster / Admin / gRPC APIs), while clicking together Optimize dashboards/reports in the Web UI is out-of-scope BA territory.',
      },
      {
        label: 'B',
        text: '(1) Web Modeler only stores flat single files without folders or Git sync; (2) Optimize has no REST API.',
        rationale:
          'Wrong on both counts: Web Modeler supports Projects, Process Applications, Folders, GitHub sync, and review requests; and Optimize exposes a documented API.',
      },
      {
        label: 'C',
        text: '(1) To create a new project on the Web Modeler Home page, right-click the empty canvas; (2) Optimize deploys BPMN models.',
        rationale:
          'Wrong. On the Web Modeler Home page there is no canvas—you click **New Project**; and Optimize never deploys BPMN models.',
      },
      {
        label: 'D',
        text: '(1) Web Modeler cannot deploy Process Applications; (2) Optimize replaces Operate for resolving incidents.',
        rationale:
          'Wrong. Web Modeler deploys Process Applications directly, and Optimize never resolves incidents.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Optimize is 100% irrelevant to Developers (ignoring Optimize API) or forgetting Web Modeler Process Applications & GitHub sync.',
      reality: 'Web Modeler manages Projects, Process Applications, Folders, GitHub sync & review requests. For Optimize: Web UI dashboards = Analyst role, Optimize API = Developer scope.',
    },
  },

  // === DMN (+1) ===
  {
    id: 'bp-dmn-01',
    domain: 'dmn',
    topic: 'DMN Scope & DRD Design Best Practices',
    difficulty: 'hard',
    prompt:
      'Your team is introducing DMN into a Camunda 8.8 project. Which set of modeling practices follows Camunda’s official DMN guidelines?',
    options: [
      {
        label: 'A',
        text: 'Use DMN for **repeatable daily operational decisions** (NOT one-off strategic board decisions), **name each decision after its result/output** (e.g., `Approval Status`, `Shipping Fee`), and decompose complex DRDs **top-down** (starting from the final decision and breaking out required sub-decisions).',
        rationale:
          'Correct! All three official Camunda DMN rules straight from the blueprint: (1) operational daily decisions, not one-off strategic decisions; (2) name decisions after their output/result (so downstream DRD references read naturally); (3) decompose DRDs top-down.',
      },
      {
        label: 'B',
        text: 'Use DMN primarily for one-off strategic M&A decisions, name decisions with action verbs (`Calculate Step 1`), and always build DRDs strictly bottom-up from raw database columns.',
        rationale:
          'Wrong on all three points: DMN is for repeatable operational rules, decisions are named after their result/output (not process task verbs), and top-down decomposition prevents bloated tables.',
      },
      {
        label: 'C',
        text: 'Put all 40 input columns into a single giant Decision Table rather than decomposing into a DRD, because Zeebe cannot chain decisions.',
        rationale:
          'Wrong! Decomposing into a DRD keeps tables readable/maintainable, and Zeebe natively resolves the entire DRD dependency graph automatically.',
      },
      {
        label: 'D',
        text: 'Connect Input Data boxes directly to BPMN Service Tasks so Zeebe skips evaluating intermediate Decision boxes.',
        rationale:
          'Wrong. Input Data nodes in a DRD are purely documentation/visual annotations and cannot be invoked by BPMN.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Naming DMN decisions like BPMN action tasks or using DMN for one-off strategic decisions.',
      reality: 'DMN = repeatable operational decisions; name decisions after their output/result; decompose complex DRDs top-down.',
    },
  },

  // === FORMS (+1) ===
  {
    id: 'bp-form-01',
    domain: 'forms',
    topic: 'AI-Assisted Form Builder & Table Data Binding',
    difficulty: 'hard',
    codeSnippet: {
      language: 'json',
      label: 'Camunda Form Table Component',
      code: `{
  "type": "table",
  "label": "Order Line Items",
  "dataSource": "=order.items",
  "rowCount": 5,
  "columns": [
    { "key": "sku", "label": "SKU" },
    { "key": "qty", "label": "Qty" }
  ]
}`,
    },
    prompt:
      'In Camunda 8.8 Web Modeler, how do you accelerate initial form creation with the **AI-Assisted Form Builder**, and how does the **Table** component above bind its rows and columns?',
    options: [
      {
        label: 'A',
        text: 'The **AI-Assisted Form Builder** in Web Modeler generates an editable Camunda Form schema from a natural-language prompt/description (which you then refine/bind); the **Table** component binds `dataSource` (`=order.items`) to an array of JSON objects and maps each column’s `key` (`sku`, `qty`) to the corresponding object property for paginated, sortable read-only display.',
        rationale:
          'Correct! Covers two explicit Camunda 8.8 `Configuring Forms` blueprint items: AI-Assisted Form Builder (generates standard editable `.form` JSON in Web Modeler) and Table Data Binding (`dataSource` FEEL expression / variable key + column `key` mapping + `rowCount` pagination).',
      },
      {
        label: 'B',
        text: 'The AI-Assisted Form Builder dynamically regenerates a brand-new random form layout at runtime every time a user opens Tasklist.',
        rationale:
          'Wrong. It is a **design-time** Web Modeler assistant that outputs a static, versioned `.form` JSON schema—forms are completely deterministic at runtime.',
      },
      {
        label: 'C',
        text: 'In the Table component, `dataSource` must be an SQL `SELECT` query executed directly against PostgreSQL.',
        rationale:
          'Wrong. Camunda Forms bind exclusively to process variables / FEEL expressions—never raw SQL.',
      },
      {
        label: 'D',
        text: 'The Table component writes modified cell values back into `order.items` when the user submits the form.',
        rationale:
          'Wrong. Table is read-only display; use **Dynamic List** for editable repeating rows.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking the AI-Assisted Form Builder runs at runtime or that Table `dataSource` supports inline edits/SQL.',
      reality: 'AI-Assisted Form Builder generates editable `.form` JSON at design time in Web Modeler; Table binds `dataSource` to an array of objects for read-only sortable/paginated display.',
    },
  },
];
