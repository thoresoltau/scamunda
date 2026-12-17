import type { Question } from '../../types';

export const FORMS_QUESTIONS: Question[] = [
  {
    id: 'form-01',
    domain: 'forms',
    topic: 'Camunda Forms Data Binding (Group Path + Key)',
    difficulty: 'hard',
    codeSnippet: {
      language: 'json',
      label: 'Camunda Form: text field inside a group',
      code: `{
  "type": "group",
  "path": "order.shipping",
  "components": [
    { "type": "textfield", "label": "Shipping City", "key": "city" }
  ]
}`,
    },
    prompt:
      'A form contains the group above. The user enters `"Munich"` in `"Shipping City"` and submits the form. What output data does this field produce?',
    options: [
      {
        label: 'A',
        text: '`{ "order.shipping.city": "Munich" }`: one flat variable with dots in its name.',
        rationale:
          'Wrong. Dots in a path or key describe a nested structure. They do not become part of a variable name.',
      },
      {
        label: 'B',
        text: '`{ "order": { "shipping": { "city": "Munich" } } }`: the group path is a prefix to the key of the child field.',
        rationale:
          'Correct! The path of a group extends the key of each child field. The complete key is `order.shipping.city`, and a path key produces nested output data.',
      },
      {
        label: 'C',
        text: '`{ "city": "Munich" }`: a group only arranges fields visually and never changes the data.',
        rationale:
          'Wrong. That is true only for a group without a path. Here the path `order.shipping` is put in front of the key.',
      },
      {
        label: 'D',
        text: '`{ "order": { "shipping": ["Munich"] } }`: a group always produces an array.',
        rationale:
          'Wrong. Dynamic lists produce arrays. A group produces nested objects.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking a group path is only layout, or that dots end up in the variable name.',
      reality: 'Group path + field key = complete key. `order.shipping` + `city` gives `order.shipping.city`, and the output data is nested. Source: https://docs.camunda.io/docs/8.8/components/modeler/forms/configuration/forms-config-data-binding/',
    },
  },
  {
    id: 'form-02',
    domain: 'forms',
    topic: 'Dynamic Options Binding in Camunda Forms',
    difficulty: 'hard',
    codeSnippet: {
      language: 'json',
      label: 'Process variable `warehouses`',
      code: `[
  { "label": "Hamburg Hub", "value": "DE-HAM" },
  { "label": "Rotterdam Port", "value": "NL-RTM" }
]`,
    },
    prompt:
      'You want a Camunda Form Select dropdown (`key = "selectedWarehouse"`) to dynamically render options from the `warehouses` process variable above. Which configuration works in Camunda Forms?',
    options: [
      {
        label: 'A',
        text: 'Set **Options source** to **Input data** with **Options key** = `warehouses` (or **Options source = Expression** with `=warehouses`), where items have `{ label, value }` objects (or strings).',
        rationale:
          'Correct! Camunda Forms Select/Radio/Checklist components support 3 option sources: Static list, Input data (`valuesKey` pointing to a process variable array of `{ label, value }` or strings), and FEEL Expression (`valuesExpression`, e.g., `=for w in rawWarehouses return { label: w.name, value: w.code }`).',
      },
      {
        label: 'B',
        text: 'Dynamic dropdown options require a custom React Tasklist plugin because Camunda Forms only supports static JSON lists.',
        rationale:
          'Wrong. Dynamic options via Input Data (`valuesKey`) and FEEL Expressions (`valuesExpression`) are built directly into Camunda Forms.',
      },
      {
        label: 'C',
        text: 'Use `valuesExpression = warehouses` (without leading `=`), and return a comma-separated string `"DE-HAM,NL-RTM"`.',
        rationale:
          'Wrong. Expressions require FEEL syntax (`=...`) and must evaluate to a list of strings or `{ label, value }` objects—not a CSV string.',
      },
      {
        label: 'D',
        text: 'Dynamic options can only be populated from a DMN Decision Table, never a process variable.',
        rationale:
          'Wrong. Any process variable visible in the User Task’s scope works.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting the expected `{ label, value }` shape or the 3 Camunda Form option sources (Static, Input Data, Expression).',
      reality: 'Use Input Data (`valuesKey`) when a variable is already a list of strings or `{ label, value }` objects, or Expression (`valuesExpression`) to project arbitrary objects with FEEL.',
    },
  },
  {
    id: 'form-03',
    domain: 'forms',
    topic: 'Camunda Forms: Text Field vs Number Field Data Types',
    difficulty: 'hard',
    prompt:
      'The process variable `amount` holds the number `1200`. In a Camunda Form it is bound to a **Text field** with the key `amount`. The user submits the form without changing the value. The next XOR gateway has the condition `=amount > 1000`. What happens?',
    options: [
      {
        label: 'A',
        text: '`amount` is still the number `1200`, so the condition is `true`.',
        rationale:
          'Wrong. A Text field can be bound to a number, but it writes the value back as a string.',
      },
      {
        label: 'B',
        text: '`amount` is now the string `"1200"`. Comparing it with a number returns `null`, and the gateway raises an incident.',
        rationale:
          'Correct! A Text field converts its data to a string, also on submission. FEEL returns `null` if the compared values have different types, and a condition that returns neither `true` nor `false` is an incident.',
      },
      {
        label: 'C',
        text: 'The form cannot be displayed, because a Text field accepts string variables only.',
        rationale:
          'Wrong. Text fields can be bound to boolean, string and number data.',
      },
      {
        label: 'D',
        text: 'Zeebe converts the value back to a number, because `amount` was a number before.',
        rationale:
          'Wrong. Zeebe variables have no fixed type. The submitted string replaces the number.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Thinking a Text field keeps the data type of the variable it is bound to.',
      reality: 'A Text field always writes a string back to the process. Use a Number field for numeric data. Source: https://docs.camunda.io/docs/8.8/components/modeler/forms/form-element-library/forms-element-library-textfield/',
    },
  },
  {
    id: 'form-04',
    domain: 'forms',
    topic: 'Dynamic Text in a Text View',
    difficulty: 'hard',
    prompt:
      'You want a **Text View** component in a Camunda Form to display `"Order #42, Total: $120.00"` dynamically using the process variables `orderId` and `total`. Which text do you enter?',
    options: [
      {
        label: 'A',
        text: '`Order #{{orderId}}, Total: ${{total}}`',
        rationale:
          'Correct! Text View supports templating syntax. `{{...}}` inserts a variable or the result of a FEEL expression. A FEEL expression for the whole text, starting with `=`, would work too.',
      },
      {
        label: 'B',
        text: '`Order #orderId, Total: $total`',
        rationale:
          'Wrong. This is plain text. Without `{{...}}` or a leading `=`, the variable names are shown as they are.',
      },
      {
        label: 'C',
        text: '`Order #${orderId}, Total: $${total}`',
        rationale:
          'Wrong. `${...}` is the expression syntax of Camunda 7. Camunda 8 Forms use `{{...}}`.',
      },
      {
        label: 'D',
        text: 'Text View components are static Markdown only and cannot interpolate variables.',
        rationale:
          'Wrong. The text can be an expression, plain text or templating syntax, including `{{#if ...}}` and `{{#loop ...}}`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Using the Camunda 7 syntax `${var}`, or forgetting the curly braces.',
      reality: 'Text View accepts an expression, plain text or templating syntax (`{{...}}`, `{{#if}}`, `{{#loop}}`). The result is rendered as Markdown. Sources: https://docs.camunda.io/docs/8.8/components/modeler/forms/form-element-library/forms-element-library-text/ and https://docs.camunda.io/docs/8.8/components/modeler/forms/configuration/forms-config-templating-syntax/',
    },
  },
  {
    id: 'form-05',
    domain: 'forms',
    topic: 'Form Linking & Binding Types',
    difficulty: 'hard',
    prompt:
      'You model a User Task linked to an external Camunda Form (`formId = "approve-invoice"`) with **Binding = `deployment`**. You deploy `invoice-process.bpmn` and `approve-invoice.form` together in Deployment #1. Later, you deploy ONLY an updated `approve-invoice.form` (Version 2) in Deployment #2. Which form version does a newly started instance of `invoice-process` show?',
    options: [
      {
        label: 'A',
        text: 'Form Version 2, because it is the latest deployed version of `approve-invoice`.',
        rationale:
          'Wrong—that would happen only if Binding were set to **`latest`**.',
      },
      {
        label: 'B',
        text: 'Form Version 1, because `deployment` binding pins the User Task strictly to the form version deployed in the exact same deployment bundle as the BPMN.',
        rationale:
          'Correct! `deployment` binding guarantees atomic coupling between process and form schemas—deploying a standalone Form V2 does not alter a process pinned to Deployment #1. To pick up Form V2, either redeploy both together, use `latest` binding, or use `versionTag` binding.',
      },
      {
        label: 'C',
        text: 'An incident is thrown because Form Version 1 was overwritten by Deployment #2.',
        rationale:
          'Wrong. Deployed forms are immutable and versioned just like BPMN and DMN.',
      },
      {
        label: 'D',
        text: 'Tasklist shows a blank form because external linked forms are only supported in SaaS.',
        rationale:
          'Wrong. Linked forms work identically in both SaaS and Self-Managed.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Expecting a standalone form redeploy to update a User Task configured with `binding = deployment`.',
      reality: '`deployment` binding pins the task to the form version in the exact same deployment bundle. Use `latest` or `versionTag` if you want independent form rollouts.',
    },
  },
  {
    id: 'form-06',
    domain: 'forms',
    topic: 'Tasklist Lifecycle: Candidate Groups, Claim & Unclaim',
    difficulty: 'hard',
    prompt:
      'A Zeebe User Task has `candidateGroups = ["underwriters"]` and NO static `assignee`. Alice (member of `underwriters`) opens Tasklist and wants to complete the task. What is the Tasklist / Zeebe User Task lifecycle?',
    options: [
      {
        label: 'A',
        text: 'Alice can complete an unassigned task directly in Tasklist UI without assigning it, and Tasklist broadcasts a lock to other browsers.',
        rationale:
          'Wrong for Tasklist UI: in Tasklist, an unassigned task must first be **assigned/claimed** ("Assign to me") before its form fields become editable and completable (preventing two underwriters from racing on the same task).',
      },
      {
        label: 'B',
        text: 'The task starts `CREATED` (unassigned); Alice assigns/claims it (`assignee = "alice"`), edits and completes it (or unassigns it again); note that via the Orchestration Cluster REST API, a backend CAN complete an unassigned task or reassign with `allowOverride = true`.',
        rationale:
          'Correct! Clean distinction between Tasklist UI ergonomics (must claim/assign to edit & complete, can unassign again) and Zeebe User Task API semantics (`assign`, `unassign`, `complete`, with `allowOverride` guarding against accidental stealing when already assigned).',
      },
      {
        label: 'C',
        text: 'Zeebe automatically round-robins and assigns the task to one user in `underwriters` as soon as the token enters the User Task.',
        rationale:
          'Wrong. Zeebe does NOT auto-assign from `candidateGroups` unless you explicitly build custom assignment logic (e.g., via a `creating` Task Listener).',
      },
      {
        label: 'D',
        text: 'Once assigned to Alice, nobody (not even an admin via API) can reassign it to Bob.',
        rationale:
          'Wrong. Reassignment is explicitly supported via the API (`allowOverride = true`) or Tasklist permissions.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming Zeebe auto-assigns candidateGroups or that claimed tasks can never be reassigned.',
      reality: 'Tasks with candidateGroups start unassigned; Tasklist requires claiming before editing/completing, and the API supports unassign and override reassignment (`allowOverride`). Tasklist V2 (the default in 8.8) does not restrict task visibility to candidate groups. That exists only in V1 mode. Source: https://docs.camunda.io/docs/8.8/components/tasklist/user-task-access-restrictions/',
    },
  },
  {
    id: 'form-07',
    domain: 'forms',
    topic: 'Zeebe User Task Listeners (Camunda 8.7–8.8)',
    difficulty: 'brutal',
    prompt:
      'You want to enforce a rule that whenever someone tries to **assign** a Zeebe User Task (`task_approve`), an external compliance service validates whether that assignee is allowed to approve that customer—and **rejects** the assignment if there is a conflict of interest. How do you model this cleanly in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: 'Attach a Zeebe **User Task Listener** on the `assigning` lifecycle event; the listener job inspects the proposed assignee and can **deny** the transition (`completeJob` with `denied = true`), keeping the assignment unchanged!',
        rationale:
          'Correct! Camunda 8.8 **User Task Listeners** (`creating`, `assigning`, `updating`, `completing`, `canceling`) are blocking Zeebe jobs that can apply **corrections** (e.g., overriding assignee, dueDate, candidateGroups, priority) before the state change commits. Only `assigning`, `updating` and `completing` can also **deny** the transition (`denied = true`). Creation and cancelation cannot be denied.',
      },
      {
        label: 'B',
        text: 'Use an Execution Listener (`start`) on the User Task—it fires every time someone clicks "Assign to me" in Tasklist.',
        rationale:
          'Wrong! An Execution Listener `start` only fires ONCE when the token enters the User Task—it never fires on subsequent claim/assign/update events.',
      },
      {
        label: 'C',
        text: 'You cannot intercept User Task assignments in Camunda 8; you must let the user complete the task and then loop back with a Service Task + XOR gateway.',
        rationale:
          'Wrong—that was the ugly workaround before User Task Listeners shipped. In 8.8, `assigning` and `completing` Task Listeners can deny transitions directly!',
      },
      {
        label: 'D',
        text: 'Configure a FEEL expression in the `assignee` field that calls an external REST endpoint.',
        rationale:
          'Wrong. FEEL expressions in Zeebe are strictly pure/deterministic and NEVER make outbound network calls.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing Execution Listeners (`start`/`end`) with User Task Listeners (`creating`/`assigning`/`updating`/`completing`/`canceling`).',
      reality: 'User Task Listeners hook the lifecycle transitions of Zeebe User Tasks and can apply attribute corrections. `assigning`, `updating` and `completing` can also be denied (`denied = true`), `creating` and `canceling` cannot. Source: https://docs.camunda.io/docs/8.8/components/concepts/user-task-listeners/',
    },
  },
  {
    id: 'form-08',
    domain: 'forms',
    topic: 'User Task Priority, Due Date & Follow-up Date',
    difficulty: 'hard',
    prompt:
      'In a Zeebe User Task, what happens at runtime when a User Task’s **Due Date** (`dueDate`) passes?',
    options: [
      {
        label: 'A',
        text: 'Zeebe automatically cancels the User Task and raises an `OVERDUE_TASK` incident.',
        rationale:
          'Wrong! `dueDate` and `followUpDate` are pure metadata for Tasklist sorting, filtering, and SLA UI badges—they NEVER alter process execution flow!',
      },
      {
        label: 'B',
        text: 'Nothing happens to the BPMN token—`dueDate` is metadata for Tasklist display/sorting/filtering. To actually escalate or timeout the task in BPMN, you MUST attach a **Timer Boundary Event**.',
        rationale:
          'Correct! Classic exam distinction: `dueDate` & `followUpDate` (ISO-8601 date-time strings or FEEL expressions like `=now() + duration("P2D")`) are purely informational Tasklist attributes. Control-flow escalation always requires a Timer Boundary Event.',
      },
      {
        label: 'C',
        text: 'Zeebe automatically reassigns the task to the `escalationGroup` defined on the process.',
        rationale:
          'Wrong. There is no auto-reassignment on `dueDate` expiry.',
      },
      {
        label: 'D',
        text: 'The task becomes read-only in Tasklist so users can no longer submit it.',
        rationale:
          'Wrong. Overdue tasks remain fully actionable in Tasklist (just highlighted as overdue).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming a User Task `dueDate` triggers a timeout, escalation, or incident when it expires.',
      reality: '`dueDate`, `followUpDate`, and `priority` (0–100, default 50) are pure Tasklist metadata. Use a Timer Boundary Event for actual runtime escalation or cancellation.',
    },
  },
  {
    id: 'form-09',
    domain: 'forms',
    topic: 'Start Form on a BPMN Start Event',
    difficulty: 'hard',
    prompt:
      'You link a Camunda Form to a **None Start Event** of a process deployed to Camunda 8.8. Where can users fill out this form to start a new process instance, and what if you want to make it publicly accessible without a Tasklist login?',
    options: [
      {
        label: 'A',
        text: 'Users can launch it from the **Processes** tab in Tasklist, OR you can expose it via a **public form link** (Camunda 8 **SaaS only**, enabled in Web Modeler in the Publication section) so unauthenticated users can submit it.',
        rationale:
          'Correct! Linking a Camunda Form to a None Start Event surfaces the process in Tasklist’s Processes tab and in Camunda 8 SaaS you can also publish the form with a public link for external users.',
      },
      {
        label: 'B',
        text: 'Start Forms are only rendered when a process is started via gRPC `CreateProcessInstance`.',
        rationale:
          'Wrong. Programmatic API starts bypass the form UI completely (they pass raw JSON variables directly to Zeebe).',
      },
      {
        label: 'C',
        text: 'Zeebe validates all incoming `CreateProcessInstance` API variables against the linked Start Form’s validation rules.',
        rationale:
          'Wrong! Form validation runs client-side in the form renderer (Tasklist / form-js), NOT inside the Zeebe broker! API calls can pass arbitrary JSON even if a Start Form is linked.',
      },
      {
        label: 'D',
        text: 'Start Forms can only be attached to Message Start Events, not None Start Events.',
        rationale:
          'Wrong. Start Forms are attached to None Start Events (Message Start Events are triggered by messages, not human Tasklist submissions).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Zeebe enforces Camunda Form validation rules on API calls, or forgetting Start Forms on None Start Events.',
      reality: 'Start Forms attach to None Start Events for Tasklist, and in SaaS also for public form links. Form validation happens in the UI renderer—Zeebe does not validate raw API calls against form JSON. Source: https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/advanced-modeling/publish-public-processes/',
    },
  },
  {
    id: 'form-10',
    domain: 'forms',
    topic: 'Camunda Forms: Dynamic List Path & Number of Items',
    difficulty: 'brutal',
    prompt:
      'A form contains a **Dynamic list** with the path `contacts` and **Default number of items** = `1`. It holds two Text fields with the keys `name` and `phone`. The user task starts with the variable `contacts`, an array with 3 objects. What does the user see, and what does the form submit?',
    options: [
      {
        label: 'A',
        text: '3 items. The form submits `contacts` as an array of objects, each with `name` and `phone`.',
        rationale:
          'Correct! The number of rendered items follows the array at the path. The dynamic list outputs an array of objects under its own path, and the child keys become the properties of each object.',
      },
      {
        label: 'B',
        text: '1 item, because the default number of items limits the list. Only the first contact is submitted.',
        rationale:
          'Wrong. The default number of items is used only when no input data is provided.',
      },
      {
        label: 'C',
        text: '3 items. The form submits two separate arrays, `name` and `phone`.',
        rationale:
          'Wrong. The child keys are used inside the objects. There is one array under `contacts`.',
      },
      {
        label: 'D',
        text: '3 items. The form submits flat variables such as `contacts_1_name` and `contacts_1_phone`.',
        rationale:
          'Wrong. A dynamic list is bound to an array of objects, for input and for output.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking the default number of items limits the list, or that child keys become separate variables.',
      reality: 'Dynamic list: path = array of objects, child key = property of each object. The default number of items applies only without input data. Source: https://docs.camunda.io/docs/8.8/components/modeler/forms/configuration/forms-config-data-binding/',
    },
  },
  {
    id: 'form-11',
    domain: 'forms',
    topic: 'Camunda Forms: Table vs Dynamic List Components',
    difficulty: 'hard',
    prompt:
      'A process variable `invoiceLines` holds an array of objects (`[{ sku, qty, unitPrice }]`). On Step 1, a clerk needs to **add, edit, and remove** rows. On Step 2, an auditor only needs to **page through and inspect** the rows read-only. Which Camunda Form components match Step 1 and Step 2?',
    options: [
      {
        label: 'A',
        text: 'Step 1: **Dynamic List** (editable repeating container supporting add/remove/edit per item); Step 2: **Table** (read-only tabular display with pagination, bound to `dataSource = "=invoiceLines"`).',
        rationale:
          'Correct! Camunda Forms cleanly separates editable repeating structures (**Dynamic List**, bound via `path` to an array of objects) from read-only analytical grids (**Table**, with pagination).',
      },
      {
        label: 'B',
        text: 'Use the **Table** component for both—Camunda Forms Table supports inline cell editing and row insertion.',
        rationale:
          'Wrong! The Camunda Forms Table component is strictly **read-only** display (with pagination). Use **Dynamic List** for editable rows.',
      },
      {
        label: 'C',
        text: 'Use a **Checklist** component for Step 1 and a **Text View** for Step 2.',
        rationale:
          'Wrong. Checklists pick from options (`string[]`); they cannot edit multi-field row objects.',
      },
      {
        label: 'D',
        text: 'Camunda Forms cannot bind to arrays of objects; you must flatten `invoiceLines` into `sku1`, `sku2`, `sku3`.',
        rationale:
          'Wrong. Both Dynamic List and Table natively bind to arrays of JSON objects.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Trying to use the read-only Table component for inline row editing in Camunda Forms.',
      reality: 'Dynamic List = editable repeating array of objects (add/remove/edit rows). Table = read-only data grid with pagination. Source: https://docs.camunda.io/docs/8.8/components/modeler/forms/form-element-library/forms-element-library-table/',
    },
  },
  {
    id: 'form-12',
    domain: 'forms',
    topic: 'Camunda Forms Expression Component (`type: "expression"`)',
    difficulty: 'hard',
    codeSnippet: {
      language: 'json',
      label: 'Hidden computed field in Camunda Form JSON',
      code: `{
  "type": "expression",
  "key": "grandTotal",
  "computeOn": "change",
  "expression": "=sum(for i in items return i.qty * i.price)"
}`,
    },
    prompt:
      'What does the `type: "expression"` component above do in a Camunda Form?',
    options: [
      {
        label: 'A',
        text: 'Renders nothing to the user, reactively computes `grandTotal` via FEEL on every form change (so Text Views or conditional rules can display `{{grandTotal}}` live!), and submits `grandTotal` with the form payload.',
        rationale:
          'Correct! The **Expression** component is a hidden reactive FEEL calculation (`computeOn: "change"` | `"presubmit"`) that populates a form key for live display, validation/hide rules, AND final variable submission.',
      },
      {
        label: 'B',
        text: 'Renders a raw FEEL code editor textbox for the end user to type expressions into.',
        rationale:
          'Wrong. Expression components are completely invisible to end users in Tasklist.',
      },
      {
        label: 'C',
        text: 'Executes server-side inside Zeebe after the form is submitted.',
        rationale:
          'Wrong. Camunda Form Expression components evaluate client-side inside `form-js` (using `feelin`!) as the user interacts with or submits the form.',
      },
      {
        label: 'D',
        text: 'Computes `grandTotal` for display only, but never submits it to Zeebe.',
        rationale:
          'Wrong. Its computed value IS included in the submitted form data under `key` (`grandTotal`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting the hidden `expression` component exists for live reactive form math (or thinking it runs server-side).',
      reality: 'Camunda Forms `type: "expression"` evaluates FEEL client-side (`change` / `presubmit`), updates dependent UI templates live, and submits its computed value under `key`. Source: https://docs.camunda.io/docs/8.8/components/modeler/forms/form-element-library/forms-element-library-expression/',
    },
  },
  {
    id: 'form-13',
    domain: 'forms',
    topic: 'Embedding Camunda Forms in a Custom UI (@bpmn-io/form-js)',
    difficulty: 'hard',
    prompt:
      'Your company refuses to send users to Camunda Tasklist UI and wants User Tasks embedded inside an existing React internal portal—while STILL designing forms visually in Camunda Modeler. What is the official Camunda 8.8 integration stack?',
    options: [
      {
        label: 'A',
        text: 'Fetch tasks & form JSON schemas via the **Orchestration Cluster REST API** (`/v2/user-tasks/search`, `/v2/user-tasks/:key/form`, `/v2/user-tasks/:key/variables/search`), render the form in React using **`@bpmn-io/form-js`**, and submit via `POST /v2/user-tasks/:key/completion`.',
        rationale:
          'Correct! `@bpmn-io/form-js` is the exact open-source renderer powering Camunda Tasklist itself. Pairing it with the unified Orchestration Cluster User Task REST API gives you 100% Modeler form compatibility inside your own custom frontend.',
      },
      {
        label: 'B',
        text: 'Embed Tasklist inside an `<iframe>`—`@bpmn-io/form-js` is proprietary and unavailable on npm.',
        rationale:
          'Wrong. `@bpmn-io/form-js` (`@bpmn-io/form-js-viewer`) is open-source on npm and explicitly intended for custom task UIs.',
      },
      {
        label: 'C',
        text: 'Poll Zeebe gRPC for `io.camunda.zeebe:userTask` jobs directly from the React browser app.',
        rationale:
          'Wrong on three levels: native Zeebe User Tasks don’t emit `io.camunda.zeebe:userTask` jobs, browsers don’t speak raw Zeebe gRPC, and exposing Zeebe credentials in frontend JS is a security disaster.',
      },
      {
        label: 'D',
        text: 'Export Camunda Forms as JSP files from Desktop Modeler.',
        rationale:
          'Wrong. Camunda Forms are JSON schemas (`.form`), not JSPs.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking custom task portals require rebuilding every form by hand or polling job-worker user tasks.',
      reality: 'Fetch deployed `.form` JSON + task variables via the Orchestration Cluster REST API, render with `@bpmn-io/form-js`, and complete via `/v2/user-tasks/:key/completion`. Source: https://github.com/bpmn-io/form-js/blob/develop/packages/form-js-viewer/README.md',
    },
  },
  {
    id: 'form-14',
    domain: 'forms',
    topic: 'User Task Assignment Precedence (assignee + candidateGroups)',
    difficulty: 'hard',
    prompt:
      'A Zeebe User Task configures BOTH `assignee = "alice"` AND `candidateGroups = ["finance"]`. When a token enters the User Task, what is its initial assignment state?',
    options: [
      {
        label: 'A',
        text: 'It starts **immediately assigned to `"alice"`** (already claimed)—members of `"finance"` cannot edit/complete it in Tasklist unless `"alice"` unassigns it or someone with permission reassigns it.',
        rationale:
          'Correct! Setting `assignee` immediately assigns the task upon creation (skipping the unassigned pool). `candidateGroups` / `candidateUsers` remain attached as metadata (e.g., if `"alice"` later unassigns it, the task is open again and can be assigned to someone else).',
      },
      {
        label: 'B',
        text: 'Deployment fails because `assignee` and `candidateGroups` are mutually exclusive.',
        rationale:
          'Wrong. They can coexist cleanly—for example, pre-assigning to a primary owner while keeping `candidateGroups` to show which team is responsible.',
      },
      {
        label: 'C',
        text: '`candidateGroups` overrides `assignee`, leaving the task unassigned until someone claims it.',
        rationale:
          'Wrong. `assignee` is always honored immediately at task creation.',
      },
      {
        label: 'D',
        text: 'Zeebe creates one copy of the task for `"alice"` and a second copy for `"finance"`.',
        rationale:
          'Wrong. A single User Task token always creates exactly ONE task instance.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking `assignee` and `candidateGroups` are mutually exclusive or that `candidateGroups` overrides `assignee`.',
      reality: 'When both are configured, the task starts immediately assigned to `assignee`; `candidateGroups` stays on the task as additional information. Tasklist V2 (the default in 8.8) does not use it to restrict who sees the task. Source: https://docs.camunda.io/docs/8.8/components/tasklist/user-task-access-restrictions/',
    },
  },
  {
    id: 'form-15',
    domain: 'forms',
    topic: 'User Task Listener Corrections (Camunda 8.8)',
    difficulty: 'brutal',
    prompt:
      'You attach a **`creating`** Zeebe User Task Listener (`type = "smart-routing"`) to a Zeebe User Task. Inside the listener worker, you query an HR availability API and determine that `"bob"` should own the task with `priority = 90` and `dueDate = "2026-12-20T17:00:00Z"`. How does the listener apply those updates before the task even appears in Tasklist?',
    options: [
      {
        label: 'A',
        text: 'Complete the listener job with a **`corrections`** payload (`assignee`, `priority`, `dueDate`, `candidateGroups`, `candidateUsers`, `followUpDate`)—Zeebe atomically applies those corrections before committing the `CREATED` User Task state!',
        rationale:
          'Correct! Camunda 8.8 User Task Listeners support **corrections** right in the `CompleteJob` response (`result: { corrections: { assignee: "bob", priority: 90, dueDate: "..." } }`), letting you dynamically route/enrich tasks atomically BEFORE they ever surface in Tasklist!',
      },
      {
        label: 'B',
        text: 'The listener must call `POST /v2/user-tasks/:key/assignment` and `PATCH /v2/user-tasks/:key` recursively while the `creating` listener is still blocked.',
        rationale:
          'Wrong! The task hasn’t finished transitioning to `CREATED` yet while the `creating` listener is running—calling assignment/update APIs before creation completes gets rejected! Use `corrections` in `CompleteJob` instead.',
      },
      {
        label: 'C',
        text: 'Return `{ "assignee": "bob", "priority": 90 }` as regular process variables—Zeebe automatically maps process variables named `assignee` and `priority` onto the User Task.',
        rationale:
          'Wrong. Regular variables do NOT overwrite User Task metadata attributes unless explicitly referenced by FEEL expressions on the task (which already ran BEFORE the listener!)—use the `corrections` object.',
      },
      {
        label: 'D',
        text: 'User Task Listeners can only deny transitions; they cannot modify task attributes.',
        rationale:
          'Wrong. User Task Listeners support BOTH `denied = true` (rejecting transitions like `assigning`/`updating`/`completing`) AND `corrections` (mutating task attributes atomically).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Trying to call the User Task Update/Assign REST API from inside a `creating` Task Listener, or returning plain process variables.',
      reality: 'Use the `corrections` payload inside `CompleteJob` from a User Task Listener to atomically override `assignee`, `priority`, `dueDate`, `followUpDate`, `candidateGroups`, or `candidateUsers`.',
    },
  },
];
