import type { Question } from '../../types';

export const CONNECTORS_QUESTIONS: Question[] = [
  {
    id: 'conn-01',
    domain: 'connectors',
    topic: 'Connector Secrets Syntax & FEEL Trap',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'REST Outbound Connector Header configuration',
      code: '={ "Authorization": "Bearer " + "{{secrets.STRIPE_API_KEY}}" }',
    },
    prompt:
      'A developer configures an Outbound REST Connector with the FEEL expression above to inject a secret into the `Authorization` header. What happens at runtime inside the Connector Runtime?',
    options: [
      {
        label: 'A',
        text: 'Zeebe resolves `{{secrets.STRIPE_API_KEY}}` before evaluating FEEL, so the secret is stored in plaintext in Zeebe’s event log and Operate.',
        rationale:
          'Wrong! Zeebe NEVER resolves `{{secrets.*}}`—the **Connector Runtime** resolves secrets right before executing the connector so secrets NEVER touch Zeebe’s event log or Operate.',
      },
      {
        label: 'B',
        text: 'It works! Because the secret placeholder `{{secrets.STRIPE_API_KEY}}` is wrapped in a string literal inside the FEEL expression, Zeebe passes the literal `"Bearer {{secrets.STRIPE_API_KEY}}"` to the Connector Runtime, which substitutes the secret right before sending the HTTP request.',
        rationale:
          'Correct! Classic Camunda 8 secret syntax rule: (1) Secrets are resolved ONLY by the Connector Runtime (never Zeebe), keeping secrets out of Operate/event logs; (2) inside a FEEL expression (`=...`), `{{secrets.NAME}}` MUST be quoted as a string literal (`"{{secrets.NAME}}"`), whereas in plain text fields you write `{{secrets.NAME}}` directly. Bonus: using `secrets.STRIPE_API_KEY` unquoted inside FEEL fails because Zeebe has no `secrets` variable!',
      },
      {
        label: 'C',
        text: 'It fails because secrets cannot be combined with string concatenation inside FEEL—you can only put `{{secrets.STRIPE_API_KEY}}` in a plain text field.',
        rationale:
          'Wrong. Putting `"{{secrets.NAME}}"` as a string literal inside FEEL (e.g. `="Bearer " + "{{secrets.API_KEY}}"`) is the exact documented pattern for mixing FEEL and secrets.',
      },
      {
        label: 'D',
        text: 'It works only on Camunda 8 SaaS; Self-Managed connectors use `${env.STRIPE_API_KEY}` instead.',
        rationale:
          'Wrong. Both SaaS (Console Secrets) and Self-Managed (environment variables / K8s secrets via `SecretProvider`) use the exact same `{{secrets.NAME}}` syntax in BPMN.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Writing unquoted `secrets.KEY` in FEEL or thinking Zeebe resolves secrets (leaking them into Operate).',
      reality: 'The Connector Runtime (never Zeebe) resolves `{{secrets.KEY}}` right before execution. Inside FEEL (`=...`), wrap it in quotes (`"{{secrets.KEY}}"`) so Zeebe forwards the placeholder intact.',
    },
  },
  {
    id: 'conn-02',
    domain: 'connectors',
    topic: 'Inbound vs Outbound Connectors Architecture',
    difficulty: 'hard',
    prompt:
      'How do **Outbound Connectors** and **Inbound Connectors** differ under the hood in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Outbound Connectors are specialized Zeebe **Job Workers** (activated by Service/Send Task jobs); Inbound Connectors are **event listeners** (webhooks, Kafka/SQS consumers) that inspect deployed BPMN metadata and trigger Zeebe via `CreateProcessInstance` or `PublishMessage`.',
        rationale:
          'Correct! Outbound = pull/stream Zeebe jobs (`@OutboundConnector`, `OutboundConnectorFunction`) and call external APIs. Inbound = listen to external systems (HTTP Webhook, Kafka, RabbitMQ) based on deployed process start/intermediate/boundary event configs and push into Zeebe.',
      },
      {
        label: 'B',
        text: 'Outbound Connectors run inside the Zeebe broker JVM; Inbound Connectors run in the Zeebe Gateway.',
        rationale:
          'Wrong. Neither runs inside Zeebe brokers or gateways—both execute in the separate **Connector Runtime** (or your own custom worker/runtime).',
      },
      {
        label: 'C',
        text: 'Inbound Connectors can ONLY be attached to Start Events, never Intermediate Catch Events or Boundary Events.',
        rationale:
          'Wrong. Inbound Connectors (like HTTP Webhook or Kafka Consumer) work on Start Events, Intermediate Catch Events, AND Boundary Events (via message correlation).',
      },
      {
        label: 'D',
        text: 'Outbound Connectors do not use Zeebe retries or incidents; errors are always dropped.',
        rationale:
          'Wrong. Because Outbound Connectors are Zeebe Job Workers under the hood, they natively support retries, `retryBackoff`, incidents, and Connector Error Expressions (`bpmnError(...)`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Connectors run inside Zeebe brokers or that Inbound Connectors only work on Start Events.',
      reality: 'Both run in the Connector Runtime: Outbound = Job Workers calling out; Inbound = external listeners (Webhook/Kafka/etc.) correlating messages or starting instances on Start, Intermediate, or Boundary events.',
    },
  },
  {
    id: 'conn-03',
    domain: 'connectors',
    topic: 'Outbound Connector Error Expression',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'REST Connector Error Expression',
      code: `=if error.code = "404" then
  bpmnError("CUSTOMER_NOT_FOUND", "Customer record missing", { status: 404 })
else
  null`,
    },
    prompt:
      'An Outbound REST Connector has the Error Expression above configured. First, the external API returns HTTP `404`. On another instance, it returns HTTP `500`. What happens in each case?',
    options: [
      {
        label: 'A',
        text: '`404` throws a BPMN Error (`CUSTOMER_NOT_FOUND`) with variables `{ status: 404 }` (catchable by an Error Boundary Event); `500` evaluates to `null`, so the connector falls back to standard technical failure (`failJob` with retries -> incident if exhausted).',
        rationale:
          'Correct! Returning `bpmnError(code, message, variables)` triggers Zeebe `throwError`. Returning `null` tells the Connector Runtime "not a handled business error—treat as a technical job failure with normal retries/backoff/incident."',
      },
      {
        label: 'B',
        text: '`404` throws a BPMN Error; `500` evaluates to `null` which silently ignores the HTTP 500 and completes the task normally!',
        rationale:
          'Wrong! Returning `null` from an Error Expression does NOT swallow the error—it delegates back to default technical failure (`failJob`).',
      },
      {
        label: 'C',
        text: 'Both `404` and `500` throw BPMN Errors because any Error Expression disables `failJob`.',
        rationale:
          'Wrong. Only branches returning `bpmnError(...)` throw BPMN Errors; returning `null` preserves standard technical failure/retry semantics.',
      },
      {
        label: 'D',
        text: 'The expression throws a FEEL incident because `bpmnError()` is not a built-in DMN FEEL function.',
        rationale:
          'Wrong. The Connector Runtime injects `bpmnError(...)` and `jobError(...)` helper functions specifically for Connector Error Expressions.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking returning `null` in a Connector Error Expression swallows the failure and completes the task.',
      reality: 'In Connector Error Expressions, `bpmnError(...)` throws a BPMN Error, `jobError(...)` customizes failJob retries/backoff, and `null` falls through to default technical job failure.',
    },
  },
  {
    id: 'conn-04',
    domain: 'config',
    topic: 'Element Templates & OpenAPI Generation',
    difficulty: 'hard',
    prompt:
      'What does a **Camunda Element Template** (`.json`) actually do when applied to a Service Task in Modeler, and how does it affect runtime execution in Zeebe?',
    options: [
      {
        label: 'A',
        text: 'It deploys executable JavaScript/Java plugin code into the Zeebe broker alongside the BPMN file.',
        rationale:
          'Wrong. Element Templates are strictly **design-time JSON schemas** for Modeler’s properties panel—Zeebe itself has no idea Element Templates exist.',
      },
      {
        label: 'B',
        text: 'It customizes Modeler’s properties panel into a typed domain UI that reads/writes standard BPMN XML attributes (`zeebe:taskDefinition`, `zeebe:input`, `zeebe:taskHeaders`, `zeebe:output`)—including templates auto-generated from OpenAPI specs for the REST Connector.',
        rationale:
          'Correct! Element Templates are pure design-time UX contracts that serialize down to standard Zeebe XML extensions (and Camunda can auto-generate REST Connector Element Templates directly from an OpenAPI/Swagger spec).',
      },
      {
        label: 'C',
        text: 'It validates runtime API responses against JSON Schema inside Zeebe brokers.',
        rationale:
          'Wrong. Element Template constraints validate modeler input fields at design time, not runtime payloads inside Zeebe.',
      },
      {
        label: 'D',
        text: 'Element Templates can only be used with official Camunda-built Connectors, never custom Job Workers.',
        rationale:
          'Wrong. Wrapping your own internal Job Workers in custom Element Templates is a core best practice for developer/business collaboration.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking Element Templates are deployed to Zeebe or only work for built-in Connectors.',
      reality: 'Element Templates are design-time JSON schemas (hand-written or generated from OpenAPI) that map clean UI fields onto standard Zeebe XML bindings for Connectors OR custom Job Workers.',
    },
  },
  {
    id: 'conn-05',
    domain: 'connectors',
    topic: 'Inbound Webhook Connector: Activation Condition vs Correlation',
    difficulty: 'brutal',
    prompt:
      'You attach an **HTTP Webhook Inbound Connector** to an Intermediate Message Catch Event (`order_shipped`). External partner webhooks hit that URL for BOTH `status = "SHIPPED"` and `status = "LABEL_CREATED"` events. How do you ensure ONLY `"SHIPPED"` events advance the token for the right order?',
    options: [
      {
        label: 'A',
        text: 'Configure **Activation Condition** (`=request.body.status = "SHIPPED"`) so non-matching requests are ignored, AND configure **Correlation Key (Process)** + **Correlation Key (Payload)** (`=request.body.orderId`) to match the waiting instance.',
        rationale:
          'Correct! Inbound Connectors use **Activation Condition** to filter whether an incoming event should even trigger Zeebe, and **Correlation Key** expressions to match the right waiting process instance (plus optional `Message ID` expression for deduplication).',
      },
      {
        label: 'B',
        text: 'You cannot filter payloads in an Inbound Webhook Connector; you must start a separate process for every webhook and discard unwanted ones at an XOR gateway.',
        rationale:
          'Wrong. Filtering before touching Zeebe via Activation Condition is literally why Activation Condition exists (saves broker load and prevents spurious correlations).',
      },
      {
        label: 'C',
        text: 'Put the filter in **Result Expression**, because returning `null` from Result Expression cancels correlation.',
        rationale:
          'Wrong. Result Expression maps variables AFTER activation already succeeded; it does not prevent correlation.',
      },
      {
        label: 'D',
        text: 'Use an Outbound REST Connector in a timer loop instead, because Inbound Webhooks cannot be attached to Intermediate Catch Events.',
        rationale:
          'Wrong. Inbound Webhooks natively support Start, Intermediate Catch, and Boundary events.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing Inbound Connector Activation Condition, Correlation Key, and Result Expression.',
      reality: 'Activation Condition = boolean gate deciding whether to trigger Zeebe; Correlation Key = matches the waiting instance; Result Expression = maps webhook payload into process variables.',
    },
  },
  {
    id: 'conn-06',
    domain: 'config',
    topic: 'Document Handling in Camunda 8.8',
    difficulty: 'hard',
    prompt:
      'A workflow receives a 3.5 MB scanned PDF invoice (about 4.7 MB as Base64) via a Camunda Form or API and needs to pass it to an IDP / Document Extraction Connector and then to a human reviewer. Why should you NEVER store the Base64 PDF directly as a Zeebe process variable, and how does Camunda 8.8 Document Handling solve this?',
    options: [
      {
        label: 'A',
        text: 'Zeebe has strict broker record size limits (typically 4 MB max message/batch size) and replicates every variable through Raft + Exporters; Camunda 8.8 **Document Handling** stores binaries in an external Document Store (S3/GCS/in-memory) and passes a lightweight JSON **Document Reference** (`documentId`, `storeId`, `contentHash`, metadata) as the process variable.',
        rationale:
          'Correct! Passing large binaries through Raft logs destroys cluster memory/disk and hits `maxMessageSize`. Document Handling uploads the binary via the Orchestration Cluster Documents API (`/v2/documents`) and stores only a tiny Document Reference object inside Zeebe variables.',
      },
      {
        label: 'B',
        text: 'Zeebe automatically detects Base64 strings larger than 1 MB and transparently offloads them to S3.',
        rationale:
          'Wrong. Zeebe does NOT magically inspect Base64 strings—a variable that exceeds the maximum message size (4 MB by default) is rejected.',
      },
      {
        label: 'C',
        text: 'You must compress the PDF with gzip inside a FEEL Script Task before storing it in Zeebe.',
        rationale:
          'Wrong. FEEL cannot gzip binaries, and blobs still do not belong in Zeebe process state.',
      },
      {
        label: 'D',
        text: 'Camunda 8.8 stores documents inside Elasticsearch alongside Operate indices.',
        rationale:
          'Wrong. Documents live in the configured **Document Store** (e.g., AWS S3, GCP Cloud Storage, local/in-memory for dev), NOT in Elasticsearch or RocksDB.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Shoving binary/Base64 files into Zeebe variables or thinking Zeebe auto-offloads big variables.',
      reality: 'Use Camunda 8.8 Document Handling: upload binaries to the Document Store (/v2/documents) and pass only lightweight Document Reference metadata in Zeebe variables. Source: https://docs.camunda.io/docs/8.8/components/document-handling/getting-started/',
    },
  },
  {
    id: 'conn-07',
    domain: 'config',
    topic: 'Agentic Orchestration: Ad-Hoc Subprocesses (Camunda 8.8)',
    difficulty: 'brutal',
    prompt:
      'In Camunda 8.8 **Agentic Orchestration**, how do **Ad-Hoc Subprocesses** and **AI Agent Connectors** work together to let an LLM dynamically pick which BPMN tools/tasks to run?',
    options: [
      {
        label: 'A',
        text: 'An **Ad-Hoc Subprocess** contains the tasks and connectors that the agent may use as tools. The AI Agent Connector is applied to this subprocess (AI Agent Sub-process) or runs as a separate task next to it (AI Agent Task). The LLM decides which of the activities to activate and with what inputs, until it needs no more tools.',
        rationale:
          'Correct! Camunda 8.8 pairs BPMN **Ad-Hoc Subprocesses** (flexible, non-sequential activity containers with dynamic activation & completion conditions) with the **AI Agent Connector**, giving you deterministic BPMN guardrails, full Operate auditability, and human-in-the-loop User Tasks alongside dynamic LLM tool-calling.',
      },
      {
        label: 'B',
        text: 'The AI Agent Connector rewrites and redeploys a new BPMN XML file on every LLM turn.',
        rationale:
          'Wrong. Models stay static and versioned; runtime dynamism comes from the Ad-Hoc Subprocess activating contained activities dynamically.',
      },
      {
        label: 'C',
        text: 'Ad-Hoc Subprocesses execute all contained activities in parallel once and then ask the LLM to pick the best result.',
        rationale:
          'Wrong. Activities inside an Ad-Hoc Subprocess do NOT all run unconditionally—only the elements explicitly activated (via `activeElementsCollection` or the AI Agent tool-call loop) execute.',
      },
      {
        label: 'D',
        text: 'AI Agent Connectors can only invoke REST endpoints and cannot invoke User Tasks or DMN Business Rule Tasks as tools.',
        rationale:
          'Wrong! A huge advantage of Camunda 8.8’s BPMN Ad-Hoc Subprocess agent pattern is that ANY BPMN activity inside the ad-hoc subprocess—Service Tasks, Outbound Connectors, DMN Business Rule Tasks, or even human-in-the-loop User Tasks—can be exposed as an agent tool!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming AI agents rewrite BPMN XML or can only call external REST tools.',
      reality: 'Camunda 8.8 uses Ad-Hoc Subprocesses + AI Agent Connectors: the LLM dynamically activates contained BPMN elements (Connectors, DMN, Workers, User Tasks) inside deterministic BPMN guardrails until completion. Source: https://docs.camunda.io/docs/8.8/components/connectors/out-of-the-box-connectors/agentic-ai-aiagent/',
    },
  },
  {
    id: 'conn-08',
    domain: 'config',
    topic: 'Ad-Hoc Subprocess Execution Semantics (Non-AI)',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'xml',
      label: 'Zeebe Ad-Hoc Subprocess config',
      code: `<bpmn:adHocSubProcess id="AdHoc_Triage" cancelRemainingInstances="true">
  <bpmn:extensionElements>
    <zeebe:adHoc
      activeElementsCollection="=selectedSteps"
      outputCollection="stepResults"
      outputElement="=result" />
  </bpmn:extensionElements>
  <bpmn:completionCondition>=isResolved = true</bpmn:completionCondition>
</bpmn:adHocSubProcess>`,
    },
    prompt:
      'A process enters `AdHoc_Triage` with `selectedSteps = ["Task_CheckLogs", "Task_NotifyOps"]` (matching the BPMN element IDs inside the ad-hoc subprocess). What happens when `Task_CheckLogs` finishes and sets `isResolved = true` while `Task_NotifyOps` is still active?',
    options: [
      {
        label: 'A',
        text: 'Because `completionCondition` (`isResolved = true`) is met AND `cancelRemainingInstances="true"`, Zeebe immediately cancels `Task_NotifyOps` and moves the token out of `AdHoc_Triage`.',
        rationale:
          'Correct! Just like multi-instance completion conditions, when an ad-hoc subprocess’s `completionCondition` evaluates to `true`, `cancelRemainingInstances="true"` cancels all remaining active inner elements and completes the ad-hoc subprocess immediately. (If `false`, Zeebe waits for currently running elements to finish before exiting.)',
      },
      {
        label: 'B',
        text: 'Zeebe waits for `Task_NotifyOps` to finish regardless of `cancelRemainingInstances`.',
        rationale:
          'Wrong. That only happens when `cancelRemainingInstances="false"`.',
      },
      {
        label: 'C',
        text: '`activeElementsCollection` must contain task names, not BPMN element IDs.',
        rationale:
          'Wrong. `activeElementsCollection` expects a list of BPMN **element IDs** defined inside the ad-hoc subprocess.',
      },
      {
        label: 'D',
        text: 'If `selectedSteps` contains an element ID that does not exist inside `AdHoc_Triage`, Zeebe silently ignores it.',
        rationale:
          'Wrong. Passing an unknown element ID raises an incident.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing cancelRemainingInstances behavior or passing element names instead of IDs to activeElementsCollection.',
      reality: 'activeElementsCollection takes BPMN element IDs. When completionCondition becomes true, cancelRemainingInstances=true aborts active inner tasks immediately; false lets active ones drain.',
    },
  },
  {
    id: 'conn-09',
    domain: 'config',
    topic: 'IDP (Intelligent Document Processing) & Human-in-the-Loop',
    difficulty: 'hard',
    prompt:
      'In a Camunda 8.8 IDP workflow using Document Extraction (e.g., AWS Textract / Azure Document Intelligence / LLM Extraction Connector), what is the idiomatic BPMN pattern for handling low-confidence extracted fields?',
    options: [
      {
        label: 'A',
        text: 'Configure the Connector to throw an unhandled technical incident whenever confidence is below 0.90 so SREs fix it in Operate.',
        rationale:
          'Wrong. Low OCR/extraction confidence is an expected business outcome, not an SRE infrastructure outage!',
      },
      {
        label: 'B',
        text: 'Map extracted fields AND confidence scores into process variables, evaluate a threshold via an XOR gateway or DMN Decision Table, and route low-confidence documents to a Zeebe User Task with a Camunda Form (embedding the Document Preview component) for human verification.',
        rationale:
          'Correct! Classic Camunda 8.8 IDP pattern: Document Reference -> Extraction Connector -> DMN/XOR confidence check -> straight-through processing (high confidence) OR Zeebe User Task with Form Document Preview for human review/correction.',
      },
      {
        label: 'C',
        text: 'Retry the extraction connector 10 times with exponential backoff until the model produces confidence >= 0.95.',
        rationale:
          'Wrong. Retrying OCR on the same blurry scan 10 times is just burning API money to get the same low-confidence score.',
      },
      {
        label: 'D',
        text: 'Use a Timer Boundary Event to pause the document until confidence improves.',
        rationale:
          'Wrong. Waiting does not magically sharpen a scanned receipt.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Treating low IDP extraction confidence as a technical incident or retryable error.',
      reality: 'Route low-confidence IDP results via DMN/XOR to a Human-in-the-Loop Zeebe User Task displaying the Document Preview alongside editable extracted fields.',
    },
  },
  {
    id: 'conn-10',
    domain: 'connectors',
    topic: 'Connector Result Variable vs Result Expression',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Outbound REST Connector Response Mapping',
      code: `Result Variable:    rawResponse
Result Expression:  ={ httpStatus: response.status, userId: response.body.id }`,
    },
    prompt:
      'Both **Result Variable** and **Result Expression** are filled in on an Outbound REST Connector. What variables are written to the process instance after the HTTP call returns `200 OK` with `{ "id": "u-9", "secretDebug": "huge-payload" }`?',
    options: [
      {
        label: 'A',
        text: 'Only `httpStatus` and `userId`—Result Expression overrides and suppresses Result Variable.',
        rationale:
          'Wrong! BOTH are applied! Setting `Result Variable` dumps the ENTIRE raw response object into `rawResponse` (including `"huge-payload"`), AND `Result Expression` also creates `httpStatus` and `userId`!',
      },
      {
        label: 'B',
        text: 'THREE variables are created: `rawResponse` (the full response object), `httpStatus` (`200`), and `userId` (`"u-9"`). To avoid bloating process state, leave Result Variable blank when using Result Expression.',
        rationale:
          'Correct! Very common production and exam trap: Result Variable and Result Expression are **additive**, not mutually exclusive. Leaving Result Variable set alongside Result Expression quietly dumps the entire raw HTTP response into Zeebe state.',
      },
      {
        label: 'C',
        text: 'Deployment fails because Result Variable and Result Expression are mutually exclusive.',
        rationale:
          'Wrong. Both deploy and execute together without error.',
      },
      {
        label: 'D',
        text: 'Only `rawResponse` is created, containing `{ httpStatus: 200, userId: "u-9" }`.',
        rationale:
          'Wrong. Result Expression merges its top-level context keys directly as process variables, independent of Result Variable.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Result Expression replaces Result Variable (or wraps into Result Variable).',
      reality: 'Both execute additively: Result Variable saves the entire raw connector response; Result Expression unpacks its returned context keys as separate variables. Leave Result Variable empty if you only want projected fields.',
    },
  },
  {
    id: 'conn-11',
    domain: 'extensions',
    topic: 'Custom Outbound Connector SDK: Secret Resolution',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'java',
      label: 'Custom Java OutboundConnectorFunction',
      code: `@OutboundConnector(
  name = "ACME_ERP",
  inputVariables = { "endpoint", "apiKey" },
  type = "io.acme:erp:1"
)
public class AcmeErpConnector implements OutboundConnectorFunction {
  @Override
  public Object execute(OutboundConnectorContext context) {
    var req = context.bindVariables(ErpRequest.class);
    // ...
  }
}`,
    },
    prompt:
      'In the custom Outbound Connector above, the user puts `{{secrets.ERP_TOKEN}}` into `apiKey`. When does the Connector SDK actually replace `{{secrets.ERP_TOKEN}}` with the real secret value?',
    options: [
      {
        label: 'A',
        text: 'Inside `context.bindVariables(ErpRequest.class)` — the SDK automatically resolves `{{secrets.*}}` placeholders AND runs Bean Validation (`@NotEmpty`, `@Valid`) during `bindVariables(...)` (unlike reading raw unparsed JSON directly).',
        rationale:
          'Correct! Calling `context.bindVariables(MyDto.class)` handles deserialization, secret substitution (via the configured `SecretProvider`), AND validation in one shot. (Note: in modern Connector SDK versions, `@Secret` annotations are no longer even required because `bindVariables` replaces secrets automatically on bound strings!)',
      },
      {
        label: 'B',
        text: 'Zeebe replaces `{{secrets.ERP_TOKEN}}` before activating the job, so `job.getVariables()` already contains the plaintext secret.',
        rationale:
          'Wrong! Never! Secrets are strictly substituted inside the Connector Runtime, never inside Zeebe.',
      },
      {
        label: 'C',
        text: 'The Connector Runtime intercepts outbound TCP sockets and rewrites `{{secrets.*}}` on the wire.',
        rationale:
          'Wrong. Substitution happens in-process inside the Connector SDK via `bindVariables` / `SecretProvider`.',
      },
      {
        label: 'D',
        text: 'Custom connectors built with the Connector SDK cannot use `{{secrets.*}}`—only Camunda-provided out-of-the-box connectors can.',
        rationale:
          'Wrong. The Connector SDK’s entire value proposition over a raw `@JobWorker` is built-in secret replacement, validation, error expressions, and Element Template integration.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Zeebe substitutes secrets before sending jobs, or forgetting what `context.bindVariables()` does in the Connector SDK.',
      reality: 'In the Outbound Connector SDK, `context.bindVariables(Class)` deserializes inputs, substitutes `{{secrets.*}}` via SecretProvider, and runs Bean Validation inside the Connector Runtime.',
    },
  },
  {
    id: 'conn-12',
    domain: 'connectors',
    topic: 'Connector jobError() vs bpmnError() in Error Expressions',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'Outbound Connector Error Expression',
      code: `=if error.code = "429" then
  jobError("Rate limited by partner", {}, 5, @"PT2M")
else if error.code = "400" then
  bpmnError("INVALID_PAYLOAD", error.message)
else
  null`,
    },
    prompt:
      'What does the `jobError("Rate limited by partner", {}, 5, @"PT2M")` branch do when the partner API returns HTTP `429`?',
    options: [
      {
        label: 'A',
        text: 'Executes a Zeebe `failJob` command setting explicit `retries = 5` and `retryBackoff = PT2M` (2 minutes) with the custom error message, overriding the task’s default retry/backoff settings.',
        rationale:
          'Correct! Alongside `bpmnError(code, message, variables)`, Camunda 8 Connector Error Expressions provide `jobError(message, variables, retries, retryBackoff)` so you can dynamically control retry counts (including `retries = 0` for instant incident on non-retryable 500s!) and backoff durations per HTTP status code.',
      },
      {
        label: 'B',
        text: 'Throws a BPMN Error with `errorCode = "429"` after waiting 2 minutes.',
        rationale:
          'Wrong. `jobError(...)` fails the Zeebe job (technical retry/incident path); only `bpmnError(...)` throws a BPMN Error.',
      },
      {
        label: 'C',
        text: 'Immediately creates an incident regardless of the `5` parameter.',
        rationale:
          'Wrong. `5` sets remaining retries to 5 (so Zeebe waits `PT2M` and retries); pass `0` if you want an immediate incident.',
      },
      {
        label: 'D',
        text: 'Cancels the entire process instance after 5 retries.',
        rationale:
          'Wrong. Exhausting retries raises an incident in Operate, never cancels the instance.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Knowing `bpmnError()` but forgetting `jobError()` in Connector Error Expressions.',
      reality: '`bpmnError(...)` routes to BPMN Error Catch Events; `jobError(msg, vars, retries, backoff)` customizes technical `failJob` retries/backoff (e.g., `retries=0` for immediate incident or longer backoff on HTTP 429). The backoff is a FEEL duration: `@"PT2M"`, not the string `"PT2M"`. Source: https://docs.camunda.io/docs/8.8/components/connectors/use-connectors/',
    },
  },
  {
    id: 'conn-13',
    domain: 'connectors',
    topic: 'Inbound Connector Deduplication (Kafka / Webhook)',
    difficulty: 'hard',
    prompt:
      'Your Kafka Consumer Inbound Connector starts a process through a **Message Start Event** for every event on topic `orders`. Because Kafka delivers **at-least-once**, a consumer rebalance replays 200 messages already processed 3 minutes ago. How do you prevent duplicate process instances in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Configure **Message ID Expression** (e.g. `=value.eventId`) and a **Message TTL** that covers the replay window on the Inbound Connector.',
        rationale:
          'Correct! Providing a deterministic `Message ID` expression + positive `TTL` delegates idempotency directly to Zeebe’s `(name, correlationKey, messageId)` deduplication guard, cleanly rejecting replayed Kafka/webhook deliveries.',
      },
      {
        label: 'B',
        text: 'Switch Kafka to `enable.auto.commit = true`—that guarantees exactly-once process creation.',
        rationale:
          'Wrong. Kafka `auto.commit` actually *increases* duplicate/lost-message risk on crashes and never guarantees end-to-end exactly-once into Zeebe.',
      },
      {
        label: 'C',
        text: 'Set **Activation Condition** to `=true`—Zeebe automatically hashes the entire JSON payload of every Inbound Connector event forever.',
        rationale:
          'Wrong. Zeebe does NOT deduplicate full JSON payloads forever; deduplication requires an explicit `messageId` (plus TTL). The connector’s own Deduplication ID is something else: it controls how many Kafka subscriptions are created.',
      },
      {
        label: 'D',
        text: 'Set `timeToLive = PT0S` so duplicate messages expire immediately.',
        rationale:
          'Wrong! `TTL = 0` disables the deduplication window completely—replays 1ms later will NOT be deduplicated!',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Inbound Connectors deduplicate automatically forever or setting TTL=0 thinking it prevents duplicates.',
      reality: 'Set a deterministic Message ID expression + sufficient Message TTL (covering your replay window) so Zeebe deduplicates at-least-once Kafka/Webhook deliveries. Source: https://docs.camunda.io/docs/8.8/components/connectors/out-of-the-box-connectors/kafka/',
    },
  },
  {
    id: 'conn-14',
    domain: 'connectors',
    topic: 'Hybrid Connector Runtime (SaaS + On-Prem Private APIs)',
    difficulty: 'hard',
    prompt:
      'Your company runs **Camunda 8 SaaS**, but your workflow must call an internal mainframe REST API sitting inside a private corporate VPC with **zero inbound internet access** allowed by InfoSec. What is the official Camunda 8 architecture for this?',
    options: [
      {
        label: 'A',
        text: 'Run a **Self-Managed Connector Runtime** (or custom Job Worker) inside your private VPC connecting **outbound** over TLS (gRPC/REST) to Camunda 8 SaaS—no inbound firewall holes needed!',
        rationale:
          'Correct! Because Zeebe Job Workers and Outbound Connector Runtimes initiate **outbound** connections to Camunda SaaS (polling/streaming jobs), running a Hybrid Connector Runtime inside your private VPC reaches internal APIs while keeping InfoSec happy with zero exposed inbound ports.',
      },
      {
        label: 'B',
        text: 'You must open an inbound HTTPS port on your corporate firewall and allowlist Camunda SaaS IPs—Hybrid Connector Runtimes are not supported.',
        rationale:
          'Wrong. Hybrid deployment (Camunda 8 SaaS Orchestration Cluster + self-hosted Connector Runtime / workers inside your VPC) is a flagship Camunda 8 architecture pattern.',
      },
      {
        label: 'C',
        text: 'Use an Inbound Webhook Connector hosted on SaaS to pull data from the mainframe.',
        rationale:
          'Wrong. Inbound Webhooks receive pushes; they don’t solve making outbound calls into a private VPC from SaaS.',
      },
      {
        label: 'D',
        text: 'Migrate the entire Camunda 8 cluster off SaaS to Self-Managed—SaaS clusters cannot connect to external self-hosted workers.',
        rationale:
          'Wrong. Connecting self-hosted workers and custom/hybrid Connector Runtimes to Camunda 8 SaaS via OAuth2 API clients is completely standard.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Camunda SaaS forces you to expose private internal APIs to the public internet.',
      reality: 'Run a Hybrid (self-hosted) Connector Runtime or Job Worker inside your private VPC; it connects strictly outbound to SaaS to activate jobs and call private internal APIs locally.',
    },
  },
  {
    id: 'conn-15',
    domain: 'config',
    topic: 'REST Outbound Connector OAuth 2.0 & OpenAPI Templates',
    difficulty: 'hard',
    prompt:
      'You import a partner’s **OpenAPI (Swagger) specification** into Camunda 8.8 to call 12 endpoints authenticated via OAuth 2.0 Client Credentials. What does Camunda generate, and how does the REST Connector handle OAuth tokens?',
    options: [
      {
        label: 'A',
        text: 'It generates **Element Templates** backed by the built-in Outbound REST Connector (pre-filling URL, HTTP method, headers, and typed input fields), and the REST Connector natively handles the OAuth 2.0 Client Credentials token exchange using `{{secrets.*}}` for client secret.',
        rationale:
          'Correct! OpenAPI -> Element Template generation produces zero-code, typed BPMN tasks targeting the standard Outbound REST Connector, which supports No Auth, Basic, Bearer, API Key, and OAuth 2.0 Client Credentials out of the box.',
      },
      {
        label: 'B',
        text: 'It generates and compiles a custom Java Spring Boot microservice JAR for each of the 12 endpoints.',
        rationale:
          'Wrong. It generates JSON Element Templates for the existing REST Connector—zero Java codegen needed.',
      },
      {
        label: 'C',
        text: 'You must model a separate REST Connector task before EVERY call to manually fetch an OAuth token and store it in a process variable.',
        rationale:
          'Wrong! Not only is that unnecessary (the REST Connector natively handles OAuth 2.0 Client Credentials), storing bearer tokens in process variables would leak credentials into Operate!',
      },
      {
        label: 'D',
        text: 'OpenAPI import only supports unauthenticated `GET` requests.',
        rationale:
          'Wrong. It supports full REST methods (`GET`/`POST`/`PUT`/`PATCH`/`DELETE`), path/query params, bodies, and standard auth schemes.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Fetching OAuth2 tokens manually in a separate task and storing them in Zeebe variables (leaking tokens in Operate!).',
      reality: 'Use the REST Connector’s native OAuth 2.0 authentication with `{{secrets.*}}`—and generate typed Element Templates directly from OpenAPI specs.',
    },
  },
  {
    id: 'conn-16',
    domain: 'config',
    topic: 'Agentic Orchestration: Guardrails & Deterministic Boundaries',
    difficulty: 'hard',
    prompt:
      'An AI Agent inside a Camunda 8.8 **Ad-Hoc Subprocess** triages customer refund requests and has access to 3 tools: `Lookup Order`, `Check Return Policy (DMN)`, and `Issue Refund`. Legal requires that **any refund over $500 MUST be approved by a human manager**—the LLM must NEVER bypass this rule even if prompt-injected. How do you enforce this in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Write "NEVER refund over $500 without manager approval" in ALL CAPS in the AI Agent’s System Prompt.',
        rationale:
          'Wrong! Prompt instructions are probabilistic suggestions, NOT deterministic security guardrails—prompt injection can bypass them.',
      },
      {
        label: 'B',
        text: 'Model the `Issue Refund` tool inside the Ad-Hoc Subprocess (or downstream after it) with a deterministic **BPMN XOR Gateway / DMN Decision Table** (`=refundAmount > 500`) routing directly to a **Zeebe User Task** for manager approval before `Execute Refund` can ever run.',
        rationale:
          'Correct! That is the exact architectural thesis of Camunda 8.8 Agentic Orchestration: let the LLM handle unstructured reasoning inside the Ad-Hoc Subprocess, while enforcing compliance/financial boundaries with deterministic BPMN gateways, DMN rules, and Human-in-the-Loop User Tasks that the LLM physically cannot bypass.',
      },
      {
        label: 'C',
        text: 'Disable the `Issue Refund` tool completely and require a developer to run refunds manually from Operate.',
        rationale:
          'Wrong. Deterministic BPMN guardrails let low-value refunds run straight-through while gating >$500 with human approval.',
      },
      {
        label: 'D',
        text: 'Use an Execution Listener that asks a second LLM whether the first LLM obeyed the $500 rule.',
        rationale:
          'Wrong. Putting a probabilistic check in front of a numeric threshold (`> 500`) when BPMN/DMN enforces it deterministically is textbook over-engineering.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Relying on LLM system prompts for hard business/compliance rules instead of BPMN/DMN guardrails.',
      reality: 'Combine probabilistic AI Agent Ad-Hoc Subprocesses with deterministic BPMN gateways, DMN tables, and Zeebe User Tasks for enforceable human-in-the-loop guardrails.',
    },
  },
  {
    id: 'conn-17',
    domain: 'config',
    topic: 'Document Handling: Document Store TTL & Forms Integration',
    difficulty: 'hard',
    prompt:
      'A customer uploads a passport scan via a **Filepicker** component in a Camunda Start Form. Later, a human KYC reviewer needs to inspect the scan in Tasklist, and an Outbound Connector needs to send the file bytes to a verification API. How does Camunda 8.8 pass this file through the workflow?',
    options: [
      {
        label: 'A',
        text: 'The Filepicker uploads the file to the **Orchestration Cluster Document Store** and binds an array of **Document Reference** JSON objects to the process variable; the reviewer’s Form uses a **Document Preview** component bound to that variable, and Connectors resolve the Document Reference to stream the binary directly from the Document Store.',
        rationale:
          'Correct! End-to-end Camunda 8.8 Document Handling flow: Filepicker -> `/v2/documents` Document Store -> lightweight Document Reference variable in Zeebe -> Document Preview in Forms & automatic binary resolution in Connectors (respecting configured document TTL).',
      },
      {
        label: 'B',
        text: 'The Filepicker encodes the PDF as a Base64 string inside the Zeebe variable, and the Document Preview component decodes Base64 in the browser.',
        rationale:
          'Wrong! Base64-in-Zeebe is the anti-pattern Document Handling specifically replaced.',
      },
      {
        label: 'C',
        text: 'Uploaded files are stored permanently in Zeebe RocksDB with no expiration.',
        rationale:
          'Wrong. Files live in the external Document Store (S3/GCS/in-memory) with optional TTL—never in RocksDB.',
      },
      {
        label: 'D',
        text: 'Document References can only be read by Camunda Forms, not by Outbound Connectors or Job Workers.',
        rationale:
          'Wrong. Both Outbound Connectors and custom Job Workers (via the Documents API `/v2/documents/:documentId`) can fetch and upload documents.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Filepicker puts Base64 into Zeebe or that custom workers/connectors cannot read Document References.',
      reality: 'Filepicker uploads to the Document Store and stores only lightweight Document Reference JSON in Zeebe; Forms (Document Preview), Connectors, and Workers all consume those references.',
    },
  },
];
