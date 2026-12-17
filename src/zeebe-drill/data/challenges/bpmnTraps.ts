import type { BpmnTrapChallenge } from '../../types';

export const BPMN_TRAP_CHALLENGES: BpmnTrapChallenge[] = [
  {
    id: 'trap-or-and-deadlock',
    title: 'The Phantom Token Deadlock',
    tag: 'GATEWAYS',
    scenario:
      'An order enters a diverging Inclusive Gateway (OR) with two branches: `=hasDigitalItems` and `=hasPhysicalItems`. For a digital-only order (`hasDigitalItems = true`, `hasPhysicalItems = false`), `Fulfill Digital` completes cleanly—and then the process instance freezes forever in `ACTIVE` state with zero incidents.',
    question:
      'Click the exact BPMN element causing the permanent token deadlock (or press 1–4):',
    viewBox: '0 0 820 280',
    nodes: [
      { id: 'start', kind: 'start', label: 'Order Placed', x: 55, y: 140 },
      {
        id: 'gw-or-split',
        kind: 'gw-or',
        label: 'OR Split',
        x: 170,
        y: 140,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'task-digital',
        kind: 'task-service',
        label: 'Fulfill Digital',
        sublabel: 'job: fulfill-digital',
        x: 370,
        y: 72,
        w: 150,
        h: 64,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'task-physical',
        kind: 'task-service',
        label: 'Ship Physical',
        sublabel: 'job: ship-physical',
        x: 370,
        y: 208,
        w: 150,
        h: 64,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'gw-and-join',
        kind: 'gw-and',
        label: 'AND Join',
        x: 590,
        y: 140,
        clickable: true,
        hotkey: '4',
      },
      { id: 'task-invoice', kind: 'task-service', label: 'Send Invoice', x: 705, y: 140, w: 112, h: 56 },
      { id: 'end', kind: 'end', label: 'Done', x: 790, y: 140 },
    ],
    edges: [
      { from: 'start', to: 'gw-or-split' },
      { from: 'gw-or-split', to: 'task-digital', label: '=hasDigitalItems' },
      { from: 'gw-or-split', to: 'task-physical', label: '=hasPhysicalItems' },
      { from: 'task-digital', to: 'gw-and-join' },
      { from: 'task-physical', to: 'gw-and-join' },
      { from: 'gw-and-join', to: 'task-invoice' },
      { from: 'task-invoice', to: 'end' },
    ],
    correctNodeId: 'gw-and-join',
    nodeFeedback: {
      'gw-or-split':
        'Not the culprit. A diverging OR gateway legitimately activates 1 or both branches when conditions match (here, 1 branch).',
      'task-digital':
        'Not the culprit. `Fulfill Digital` executes and finishes cleanly, passing its token downstream.',
      'task-physical':
        'Not the culprit. It was intentionally skipped because `hasPhysicalItems = false`.',
      'gw-and-join':
        'Direct hit! The converging Parallel (AND) Gateway blindly demands 1 token on EVERY incoming sequence flow. Since the lower branch was never activated, `gw-and-join` waits forever with zero incidents. Replace it with a converging Inclusive (OR) Gateway.',
    },
    zeebeTrace: [
      'Token enters OR Split -> hasDigitalItems=true (taken), hasPhysicalItems=false (skipped).',
      'Token completes Fulfill Digital and arrives at AND Join (incoming edge #1 of 2).',
      'AND Join checks incoming edges: 1/2 arrived -> holds token indefinitely.',
      'Zeebe raises NO incident because a waiting AND join is syntactically valid.',
    ],
    ruleSummary:
      'Diverging OR must pair with Converging OR (never Converging AND). Zeebe does not reject this at deployment and raises no incident at runtime.',
  },
  {
    id: 'trap-xor-null-incident',
    title: 'The Silent Null Condition',
    tag: 'FEEL + XOR',
    scenario:
      'An order arrives with `{ "total": 120 }` (no `coupon` field). Even though the XOR gateway has a marked Default Flow (`Standard Checkout`), Zeebe halts the instance with an incident instead of taking the default flow.',
    question:
      'Click the exact element where the incident fires (or press 1–4):',
    viewBox: '0 0 820 260',
    nodes: [
      {
        id: 'start',
        kind: 'start',
        label: 'Checkout',
        x: 65,
        y: 130,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'task-load',
        kind: 'task-service',
        label: 'Load Cart',
        sublabel: 'sets total=120',
        x: 225,
        y: 130,
        w: 140,
        h: 62,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'gw-xor',
        kind: 'gw-xor',
        label: 'Apply Promo?',
        x: 425,
        y: 130,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'task-promo',
        kind: 'task-service',
        label: 'VIP Discount',
        sublabel: '=total - coupon > 100',
        x: 640,
        y: 68,
        w: 155,
        h: 60,
        clickable: true,
        hotkey: '4',
      },
      {
        id: 'task-std',
        kind: 'task-service',
        label: 'Standard Checkout',
        sublabel: '(default flow)',
        x: 640,
        y: 192,
        w: 155,
        h: 60,
      },
    ],
    edges: [
      { from: 'start', to: 'task-load' },
      { from: 'task-load', to: 'gw-xor' },
      { from: 'gw-xor', to: 'task-promo', label: '=total - coupon > 100' },
      { from: 'gw-xor', to: 'task-std', label: 'default', isDefault: true },
    ],
    configSnippet: {
      language: 'feel',
      label: 'Outgoing sequence flow condition on `gw-xor`',
      code: '// Variables: { "total": 120 }   (coupon is absent -> null)\n=total - coupon > 100',
    },
    correctNodeId: 'gw-xor',
    nodeFeedback: {
      start: 'Nope. Start Event accepts `{ "total": 120 }` with no schema checks.',
      'task-load':
        'Nope. `Load Cart` completes cleanly—Zeebe does not care that `coupon` wasn’t set yet.',
      'gw-xor':
        'Spot on! At `gw-xor`, FEEL evaluates `120 - null` -> `null`, then `null > 100` -> `null` (NOT `false`!). Because XOR conditions MUST return a strict boolean, Zeebe raises an incident right on the gateway—the default flow NEVER rescues a non-boolean `null` condition!',
      'task-promo':
        'Not quite—the token never even reaches `VIP Discount` because the incident freezes the token on the gateway itself.',
    },
    zeebeTrace: [
      'Load Cart completes with { total: 120 }.',
      'Token enters XOR gateway Apply Promo? and evaluates outgoing condition: total - coupon > 100.',
      'FEEL: 120 - null => null; null > 100 => null (non-boolean!).',
      'Zeebe raises an incident on gw-xor. Default flow is ONLY taken when all conditions evaluate to boolean false.',
    ],
    ruleSummary:
      'A Default Flow ONLY catches boolean `false`. If a FEEL condition evaluates to `null` (due to missing variables in arithmetic/comparisons), Zeebe raises an incident. Guard with `(if coupon != null then coupon else 0)`.',
  },
  {
    id: 'trap-variable-shadow',
    title: 'The Disappearing Variable Update',
    tag: 'VARIABLE SCOPE',
    scenario:
      'Root scope starts with `approved = false`. Inside the embedded subprocess `Approval Sub`, an Input Mapping initializes local `approved = false`. `Manager Review` completes with `{ "approved": true }`. After leaving the subprocess, the final XOR gateway STILL sees `approved = false`!',
    question:
      'Click the exact element responsible for trapping `approved = true` so it never reaches root (or press 1–4):',
    viewBox: '0 0 820 270',
    nodes: [
      { id: 'start', kind: 'start', label: 'Start', x: 50, y: 135 },
      {
        id: 'sub-approval',
        kind: 'subprocess',
        label: 'Approval Sub (Input: approved = false, NO Output Mapping)',
        x: 345,
        y: 135,
        w: 440,
        h: 195,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'task-review',
        kind: 'task-user',
        label: 'Manager Review',
        sublabel: 'submits approved=true',
        x: 345,
        y: 145,
        w: 165,
        h: 64,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'gw-final',
        kind: 'gw-xor',
        label: 'approved?',
        x: 645,
        y: 135,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'end-reject',
        kind: 'end',
        label: 'Rejected!',
        x: 765,
        y: 135,
        clickable: true,
        hotkey: '4',
      },
    ],
    edges: [
      { from: 'start', to: 'sub-approval' },
      { from: 'sub-approval', to: 'gw-final' },
      { from: 'gw-final', to: 'end-reject', label: '=not(approved)' },
    ],
    configSnippet: {
      language: 'xml',
      label: 'Approval Sub I/O Mapping',
      code: `<zeebe:ioMapping>
  <zeebe:input source="=false" target="approved" />
  <!-- No <zeebe:output> mapping defined! -->
</zeebe:ioMapping>`,
    },
    correctNodeId: 'sub-approval',
    nodeFeedback: {
      'sub-approval':
        'Nailed it! The subprocess `<zeebe:input target="approved">` created a LOCAL variable `approved` inside `Approval Sub`, shadowing root’s `approved`. When `Manager Review` completed with `{ approved: true }`, Zeebe updated the nearest enclosing scope owning `approved` (the subprocess!), which vanished upon subprocess completion because there was no `<zeebe:output>` mapping.',
      'task-review':
        'Not the task’s fault. `Manager Review` dutifully wrote `{ approved: true }`, which propagated upward to the nearest scope defining `approved`—the subprocess.',
      'gw-final':
        'The gateway is innocent—it faithfully reads root scope’s untouched `approved = false`.',
      'end-reject': 'Just the unfortunate destination of the shadowed variable bug.',
    },
    zeebeTrace: [
      'Root scope: { approved: false }.',
      'Approval Sub activates -> input mapping creates LOCAL { approved: false } in subprocess scope.',
      'Manager Review completes with { approved: true } -> updates LOCAL Approval Sub scope (shadowed!).',
      'Approval Sub completes -> local scope destroyed (no output mapping). Root still has { approved: false }!',
    ],
    ruleSummary:
      'Input mappings create LOCAL variables that shadow parent variables of the same name. Either remove the redundant input mapping or add an explicit `<zeebe:output>` mapping.',
  },
  {
    id: 'trap-ebg-service',
    title: 'The Undeployable Event-Based Gateway',
    tag: 'DEPLOYMENT VALIDATION',
    scenario:
      'A developer models a race between a customer reply (`Message Catch`), a 24h timeout (`Timer Catch`), and an immediate notification (`Send Reminder` Service Task) right after an Event-Based Gateway. `DeployResource` immediately rejects the BPMN file.',
    question:
      'Click the exact element violating Zeebe’s Event-Based Gateway deployment rules (or press 1–4):',
    viewBox: '0 0 820 290',
    nodes: [
      { id: 'start', kind: 'start', label: 'Start', x: 65, y: 145 },
      {
        id: 'gw-ebg',
        kind: 'gw-event',
        label: 'Wait for Event',
        x: 215,
        y: 145,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'ev-msg',
        kind: 'event-msg-bound',
        label: 'Reply Received',
        x: 470,
        y: 55,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'ev-timer',
        kind: 'event-timer-int',
        label: 'PT24H',
        x: 470,
        y: 145,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'task-reminder',
        kind: 'task-service',
        label: 'Send Reminder',
        sublabel: 'Service Task',
        x: 470,
        y: 235,
        w: 155,
        h: 56,
        clickable: true,
        hotkey: '4',
      },
      { id: 'end', kind: 'end', label: 'End', x: 745, y: 145 },
    ],
    edges: [
      { from: 'start', to: 'gw-ebg' },
      { from: 'gw-ebg', to: 'ev-msg' },
      { from: 'gw-ebg', to: 'ev-timer' },
      { from: 'gw-ebg', to: 'task-reminder' },
      { from: 'ev-msg', to: 'end' },
      { from: 'ev-timer', to: 'end' },
      { from: 'task-reminder', to: 'end' },
    ],
    correctNodeId: 'task-reminder',
    nodeFeedback: {
      'gw-ebg':
        'The Event-Based Gateway itself is legal—the problem is one of the elements wired directly to its outgoing sequence flow.',
      'ev-msg':
        'A Message Intermediate Catch Event is a valid target, just like a timer or signal catch event.',
      'ev-timer':
        'Timer Intermediate Catch Events are 100% valid targets of an Event-Based Gateway.',
      'task-reminder':
        'Bingo! Service Tasks CANNOT follow an Event-Based Gateway. Every outgoing flow must lead to an intermediate catch event of type timer, message or signal. Put `Send Reminder` BEFORE the gateway or on a non-interrupting timer boundary event.',
    },
    zeebeTrace: [
      'DeployResource parses BPMN XML and validates Event-Based Gateway outgoing targets.',
      'Target 1 (Message Catch Event): VALID.',
      'Target 2 (Timer Catch Event): VALID.',
      'Target 3 (Service Task): REJECTED! Deployment fails with INVALID_ARGUMENT before any instance starts.',
    ],
    ruleSummary:
      'After an Event-Based Gateway, only intermediate catch events of type timer, message or signal are allowed. Tasks are not, and that includes the Receive Task. Source: https://docs.camunda.io/docs/8.8/components/modeler/bpmn/event-based-gateways/',
  },
  {
    id: 'trap-nonint-flood',
    title: 'The Multi-Token Join Explosion',
    tag: 'BOUNDARY EVENTS',
    scenario:
      'A User Task has a **non-interrupting** repeating Timer Boundary Event (`R3/PT1H`) that sends an escalation email—and the developer wired the boundary path BACK into the main flow’s downstream `Archive Case` task via a plain sequence flow / XOR merge. After 3 hours, the user finally completes the task, and `Archive Case` runs **FOUR TIMES**!',
    question:
      'Click the exact element creating the 3 extra tokens that merge into `Archive Case` (or press 1–4):',
    viewBox: '0 0 820 270',
    nodes: [
      { id: 'start', kind: 'start', label: 'Start', x: 55, y: 110 },
      {
        id: 'task-approve',
        kind: 'task-user',
        label: 'Review Claim',
        sublabel: 'User Task',
        x: 230,
        y: 110,
        w: 150,
        h: 64,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'bound-timer',
        kind: 'event-timer-nonint',
        label: 'R3/PT1H (Non-Int)',
        x: 270,
        y: 162,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'task-email',
        kind: 'task-service',
        label: 'Send Nudge',
        sublabel: 'job: send-nudge',
        x: 430,
        y: 215,
        w: 140,
        h: 56,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'task-archive',
        kind: 'task-service',
        label: 'Archive Case',
        sublabel: 'runs 4x!',
        x: 615,
        y: 110,
        w: 145,
        h: 64,
        clickable: true,
        hotkey: '4',
      },
      { id: 'end', kind: 'end', label: 'End', x: 765, y: 110 },
    ],
    edges: [
      { from: 'start', to: 'task-approve' },
      { from: 'task-approve', to: 'task-archive' },
      { from: 'bound-timer', to: 'task-email' },
      { from: 'task-email', to: 'task-archive' },
      { from: 'task-archive', to: 'end' },
    ],
    correctNodeId: 'bound-timer',
    nodeFeedback: {
      'task-approve':
        'The User Task itself only emits 1 token when completed.',
      'bound-timer':
        'Exact hit! A non-interrupting `R3/PT1H` Timer Boundary Event spawns a brand-new parallel token EVERY time it fires (3 extra tokens!) without canceling `Review Claim`. Wiring a non-interrupting boundary flow back into the main path runs everything downstream 4 times. Non-interrupting boundary paths should terminate at their OWN End Event!',
      'task-email':
        'Send Nudge is fine as an escalation step—the modeling bug is letting the non-interrupting boundary token rejoin the main path instead of ending in its own End Event.',
      'task-archive':
        'Archive Case is just the victim—multiple incoming flows into an activity act as an implicit XOR merge (every arriving token fires the task again!).',
    },
    zeebeTrace: [
      't=1h: Non-interrupting timer fires #1 -> spawns token -> Send Nudge -> Archive Case (run #1).',
      't=2h: Timer fires #2 -> spawns token -> Send Nudge -> Archive Case (run #2).',
      't=3h: Timer fires #3 -> spawns token -> Send Nudge -> Archive Case (run #3).',
      't=3.5h: User completes Review Claim -> original token -> Archive Case (run #4)!',
    ],
    ruleSummary:
      'Non-interrupting boundary events spawn new concurrent tokens. Always end a non-interrupting boundary branch at its own End Event unless you genuinely want downstream tasks duplicated.',
  },
  {
    id: 'trap-incident-vs-error',
    title: 'The Uncaught failJob() Misconception',
    tag: 'ERRORS VS INCIDENTS',
    scenario:
      'When Stripe returns `503 Service Unavailable`, the `charge-card` worker calls `failJob` with `retries = 0`. The developer attached a **Catch-All Error Boundary Event** (empty errorCode) to `Charge Card` expecting it to catch the failure and route to `Manual Billing`. Instead, the instance freezes with an incident!',
    question:
      'Click the exact element that FAILS to trigger as the developer expected (or press 1–4):',
    viewBox: '0 0 820 265',
    nodes: [
      { id: 'start', kind: 'start', label: 'Start', x: 65, y: 105 },
      {
        id: 'task-charge',
        kind: 'task-service',
        label: 'Charge Card',
        sublabel: 'worker calls failJob(0)',
        x: 265,
        y: 105,
        w: 175,
        h: 66,
        clickable: true,
        hotkey: '1',
      },
      {
        id: 'bound-err',
        kind: 'event-error-bound',
        label: 'Catch-All Error',
        x: 310,
        y: 158,
        clickable: true,
        hotkey: '2',
      },
      {
        id: 'task-manual',
        kind: 'task-user',
        label: 'Manual Billing',
        sublabel: 'never reached!',
        x: 520,
        y: 205,
        w: 155,
        h: 58,
        clickable: true,
        hotkey: '3',
      },
      {
        id: 'end-ok',
        kind: 'end',
        label: 'Paid',
        x: 680,
        y: 105,
        clickable: true,
        hotkey: '4',
      },
    ],
    edges: [
      { from: 'start', to: 'task-charge' },
      { from: 'task-charge', to: 'end-ok' },
      { from: 'bound-err', to: 'task-manual' },
    ],
    configSnippet: {
      language: 'java',
      label: 'Worker failure handling',
      code: `client.newFailCommand(job.getKey())
  .retries(0)
  .errorMessage("HTTP 503 from Stripe")
  .send();`,
    },
    correctNodeId: 'bound-err',
    nodeFeedback: {
      'task-charge':
        'Close—`Charge Card` raises the incident as designed when `failJob(0)` is called. The misconception is thinking the Error Boundary Event catches technical incidents.',
      'bound-err':
        'Exact hit! An Error Boundary Event—even a catch-all one with no `errorCode`—ONLY catches **BPMN Errors** (`throwError` command or Error End Event). It NEVER catches technical job failures (`failJob` with `retries = 0`)! To route to `Manual Billing`, the worker must explicitly invoke `newThrowErrorCommand(...)`.',
      'task-manual':
        'Manual Billing is modeled fine—it just never receives a token because the Error Boundary Event ignores technical incidents.',
      'end-ok': 'Unrelated—the token never completes `Charge Card`.',
    },
    zeebeTrace: [
      'Worker receives 503 and executes FailJob(retries=0).',
      'Zeebe creates a technical incident on Charge Card.',
      'Catch-All Error Boundary Event checks for BPMN Error events -> sees NONE -> stays dormant.',
      'Instance halts in Operate awaiting operator intervention (Retry Incident / Modify).',
    ],
    ruleSummary:
      'Error Boundary Events ONLY catch BPMN Errors (`throwError` / Error End Event), NEVER technical `failJob` incidents. Business fallback = `throwError`; ops outage = `failJob`.',
  },
];
