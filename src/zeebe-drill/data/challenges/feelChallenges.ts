import type { FeelChallenge } from '../../types';

const RAW_FEEL_CHALLENGES: FeelChallenge[] = [
  {
    id: 'feel-pred-01',
    mode: 'predict',
    title: '1-Based Indexing & Index 0',
    tag: 'LISTS',
    scenario:
      'Every JVM/JS engineer gets burned by this on their first Camunda 8 workflow. What does Zeebe FEEL return?',
    contextJson: {
      tiers: ['bronze', 'silver', 'gold'],
    },
    starterExpression: '[tiers[0], tiers[1], tiers[-1]]',
    options: [
      {
        label: 'A',
        valueDisplay: '["bronze", "silver", "gold"]',
        rationale: 'Wrong. FEEL is 1-based, not 0-based.',
      },
      {
        label: 'B',
        valueDisplay: '[null, "bronze", "gold"]',
        rationale:
          'Correct! `tiers[0]` is out of bounds -> `null` (no exception). `tiers[1]` is the first item (`"bronze"`). `tiers[-1]` is the last item (`"gold"`).',
      },
      {
        label: 'C',
        valueDisplay: 'INCIDENT (INDEX_OUT_OF_BOUNDS)',
        rationale: 'Wrong. FEEL returns `null` for out-of-bounds list indices instead of throwing.',
      },
      {
        label: 'D',
        valueDisplay: '[null, "bronze", null]',
        rationale: 'Wrong. Negative indexing (`-1`) counts backward from the end of the list.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: '[tiers[0], tiers[1], tiers[-1]]',
    explanation:
      'FEEL lists are strictly 1-based (`list[1]` is first), support negative indexing (`list[-1]` is last), and return `null` on `list[0]` or out-of-range indices.',
  },
  {
    id: 'feel-pred-02',
    mode: 'predict',
    title: 'Three-Valued Logic & Null Propagation',
    tag: 'NULL SAFETY',
    scenario:
      'An optional flag `isVip` was never set in the process payload, and `discount` is missing. Predict the exact context returned by Zeebe:',
    contextJson: {
      amount: 200,
    },
    starterExpression: '{ a: not(isVip), b: amount - discount > 50, c: false and (amount / 0 > 1), d: isVip = null }',
    options: [
      {
        label: 'A',
        valueDisplay: '{ "a": true, "b": false, "c": false, "d": true }',
        rationale: 'Wrong! `not(null)` is `null` (not `true`), and `null > 50` is `null` (not `false`).',
      },
      {
        label: 'B',
        valueDisplay: '{ "a": null, "b": null, "c": false, "d": true }',
        rationale:
          'Correct! `not(null)` -> `null`; `200 - null > 50` -> `null`; `false and null` -> `false` (ternary logic); `null = null` -> `true`!',
      },
      {
        label: 'C',
        valueDisplay: '{ "a": null, "b": null, "c": null, "d": null }',
        rationale: 'Wrong on `c` and `d`: `false and null` is `false`, and `null = null` is strictly `true` in FEEL (unlike SQL!).',
      },
      {
        label: 'D',
        valueDisplay: '{ "a": false, "b": true, "c": false, "d": true }',
        rationale: 'Wrong. Missing numbers are never coerced to 0.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: '{ a: not(isVip), b: amount - discount > 50, c: false and (amount / 0 > 1), d: isVip = null }',
    explanation:
      'FEEL uses 3-valued logic: `not(null)` = `null`, ordering with `null` = `null`, `false and null` = `false`, and unlike SQL, `null = null` evaluates to `true`.',
  },
  {
    id: 'feel-pred-03',
    mode: 'predict',
    title: 'Quantifiers on Empty Lists',
    tag: 'QUANTIFIERS',
    scenario:
      'A multi-instance review collected zero `approvals = []`. What do `every` and `some` return on an empty list?',
    contextJson: {
      approvals: [],
    },
    starterExpression: '{ allApproved: every a in approvals satisfies a = "OK", anyApproved: some a in approvals satisfies a = "OK" }',
    options: [
      {
        label: 'A',
        valueDisplay: '{ "allApproved": false, "anyApproved": false }',
        rationale:
          'Wrong! Classic vacuous-truth trap: `every` over an empty list is **`true`**, not `false`!',
      },
      {
        label: 'B',
        valueDisplay: '{ "allApproved": true, "anyApproved": false }',
        rationale:
          'Correct! Vacuous truth: there is no counterexample in `[]`, so `every x in [] satisfies ...` returns `true`, while `some x in [] satisfies ...` returns `false`. Always check `count(approvals) > 0` before using `every` as an approval gate!',
      },
      {
        label: 'C',
        valueDisplay: '{ "allApproved": null, "anyApproved": null }',
        rationale: 'Wrong. Both quantifiers always return booleans on an empty list.',
      },
      {
        label: 'D',
        valueDisplay: '{ "allApproved": true, "anyApproved": true }',
        rationale: 'Wrong. `some` requires at least one matching element, so on `[]` it is `false`.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: '{ allApproved: every a in approvals satisfies a = "OK", anyApproved: some a in approvals satisfies a = "OK" }',
    explanation:
      'Watch out in approval gateways: `every x in [] satisfies x = "APPROVED"` evaluates to `true`! Combine with `count(list) > 0` if empty lists should NOT auto-approve.',
  },
  {
    id: 'feel-pred-04',
    mode: 'predict',
    title: 'List Filter & Field Projection',
    tag: 'FILTERING',
    scenario:
      'Predict the exact return value when filtering a list of contexts and chaining `.sku` + `count(...)`:',
    contextJson: {
      items: [
        { sku: 'K8S', price: 120, inStock: true },
        { sku: 'RAFT', price: 40, inStock: true },
        { sku: 'GRPC', price: 200, inStock: false },
      ],
    },
    starterExpression: '{ skus: items[inStock = true and price > 50].sku, total: sum(items[inStock = true].price) }',
    options: [
      {
        label: 'A',
        valueDisplay: '{ "skus": "K8S", "total": 160 }',
        rationale: 'Wrong! A list filter ALWAYS returns a list (`["K8S"]`), even when only 1 item matches.',
      },
      {
        label: 'B',
        valueDisplay: '{ "skus": ["K8S"], "total": 160 }',
        rationale:
          'Correct! `items[inStock = true and price > 50]` returns a 1-element list, `.sku` projects it to `["K8S"]`, and `sum([120, 40])` equals `160`.',
      },
      {
        label: 'C',
        valueDisplay: '{ "skus": ["K8S", "GRPC"], "total": 360 }',
        rationale: 'Wrong. `GRPC` has `inStock: false`, so it is filtered out of both expressions.',
      },
      {
        label: 'D',
        valueDisplay: '{ "skus": ["K8S"], "total": [120, 40] }',
        rationale: 'Wrong. `sum(...)` reduces the projected numeric list to `160`.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: '{ skus: items[inStock = true and price > 50].sku, total: sum(items[inStock = true].price) }',
    explanation:
      'List filters always preserve list structure (`["K8S"]`), and `.property` on a list of contexts projects cleanly into a flat list of property values.',
  },
  {
    id: 'feel-pred-05',
    mode: 'predict',
    title: 'Date + Duration Calendar Math',
    tag: 'DATES & TIMERS',
    scenario:
      'You compute a renewal date for a subscription starting on March 10, 2026 using an ISO-8601 `P1M` duration. What does FEEL return?',
    contextJson: {
      startDate: '2026-03-10',
    },
    starterExpression: 'date(startDate) + duration("P1M")',
    options: [
      {
        label: 'A',
        valueDisplay: '"2026-04-09"',
        rationale: 'Wrong. That is 30 days later. `P1M` is one calendar month, and March has 31 days.',
      },
      {
        label: 'B',
        valueDisplay: '"2026-04-10"',
        rationale:
          'Correct! A years-months-duration is based on the calendar: same day, next month.',
      },
      {
        label: 'C',
        valueDisplay: 'null',
        rationale: 'Wrong. Adding a valid year-month duration (`P1M`) to a `date(...)` is completely valid.',
      },
      {
        label: 'D',
        valueDisplay: '"2026-04-07"',
        rationale: 'Wrong. That is four weeks later, which would be `P28D`.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: 'date(startDate) + duration("P1M")',
    explanation:
      '`date("2026-03-10") + duration("P1M")` is `"2026-04-10"`. A duration in months follows the calendar, not a fixed number of days. Note also: you must wrap ISO strings in `date(...)` or `date and time(...)` before adding `duration(...)`.',
  },
  {
    id: 'feel-fix-01',
    mode: 'fix',
    title: 'Fix the Null-Crash XOR Condition',
    tag: 'FIX THE TRAP',
    scenario:
      'The XOR condition `order.total - order.discount > 100` returns `null` (causing an incident!) whenever `order.discount` is omitted. Rewrite it so missing `discount` defaults to `0` and ALWAYS returns a strict boolean (`true` or `false`).',
    contextJson: {
      order: { total: 120 },
    },
    starterExpression: 'order.total - order.discount > 100',
    expectedOutput: true,
    testCases: [
      { name: 'Missing discount (total=120)', context: { order: { total: 120 } }, expected: true },
      { name: 'Missing discount (total=80)', context: { order: { total: 80 } }, expected: false },
      { name: 'Discount drops below 100', context: { order: { total: 120, discount: 30 } }, expected: false },
      { name: 'Discount keeps above 100', context: { order: { total: 150, discount: 20 } }, expected: true },
    ],
    solutionExpression: 'order.total - (if order.discount != null then order.discount else 0) > 100',
    explanation:
      'Always default nullable numbers explicitly (`if x != null then x else 0`) before arithmetic in XOR gateway conditions so Zeebe never receives `null`.',
  },
  {
    id: 'feel-fix-02',
    mode: 'fix',
    title: 'Fix the Multi-Instance Output Aggregator',
    tag: 'FIX THE TRAP',
    scenario:
      'Compute the total revenue (`sum`) of all `lineItems` where `paid = true`, returning `0` if no items are paid. The starter expression does not return `0` in that case!',
    contextJson: {
      lineItems: [
        { id: '1', paid: true, amount: 45 },
        { id: '2', paid: false, amount: 90 },
        { id: '3', paid: true, amount: 55 },
      ],
    },
    starterExpression: 'sum(lineItems[paid = true].amount)',
    expectedOutput: 100,
    testCases: [
      {
        name: 'Mixed paid & unpaid',
        context: {
          lineItems: [
            { id: '1', paid: true, amount: 45 },
            { id: '2', paid: false, amount: 90 },
            { id: '3', paid: true, amount: 55 },
          ],
        },
        expected: 100,
      },
      {
        name: 'None paid (must return 0)',
        context: {
          lineItems: [{ id: '1', paid: false, amount: 50 }],
        },
        expected: 0,
      },
      {
        name: 'Empty list (must return 0)',
        context: { lineItems: [] },
        expected: 0,
      },
    ],
    solutionExpression: 'if count(lineItems[paid = true]) > 0 then sum(lineItems[paid = true].amount) else 0',
    explanation:
      'Do not rely on `sum(...)` for an empty list. The Camunda docs define no result for it, so set the default yourself. Checking `count(...) > 0` (or `sum(append(lineItems[paid = true].amount, 0))`) guarantees a clean numeric `0`.',
  },
  {
    id: 'feel-fix-03',
    mode: 'fix',
    title: 'Fix the Safe Approval Gate (No Vacuous Truth)',
    tag: 'FIX THE TRAP',
    scenario:
      'Return `true` ONLY if there is at least one review in `reviews` AND every review has `decision = "APPROVE"`. The starter expression dangerously returns `true` when `reviews` is empty!',
    contextJson: {
      reviews: [],
    },
    starterExpression: 'every r in reviews satisfies r.decision = "APPROVE"',
    expectedOutput: false,
    testCases: [
      { name: 'Empty reviews must NOT pass', context: { reviews: [] }, expected: false },
      {
        name: 'All approve',
        context: { reviews: [{ decision: 'APPROVE' }, { decision: 'APPROVE' }] },
        expected: true,
      },
      {
        name: 'One reject',
        context: { reviews: [{ decision: 'APPROVE' }, { decision: 'REJECT' }] },
        expected: false,
      },
    ],
    solutionExpression: 'count(reviews) > 0 and (every r in reviews satisfies r.decision = "APPROVE")',
    explanation:
      'In FEEL, `every` on an empty list is vacuously `true`. Always pair `every` with `count(list) > 0` for real approval gates.',
  },
  {
    id: 'feel-fix-04',
    mode: 'fix',
    title: 'Map Camunda Form Dynamic Options',
    tag: 'FORMS + FEEL',
    scenario:
      'Camunda Forms `valuesExpression` expects `[{ label: ..., value: ... }]`. Transform `users` into that exact shape, keeping ONLY users with `active = true`, where `label` is `name` and `value` is `id`.',
    contextJson: {
      users: [
        { id: 'u1', name: 'Ada', active: true },
        { id: 'u2', name: 'Grace', active: false },
        { id: 'u3', name: 'Linus', active: true },
      ],
    },
    starterExpression: 'for u in users return { label: u.name, value: u.id }',
    expectedOutput: [
      { label: 'Ada', value: 'u1' },
      { label: 'Linus', value: 'u3' },
    ],
    testCases: [
      {
        name: 'Filters inactive users',
        context: {
          users: [
            { id: 'u1', name: 'Ada', active: true },
            { id: 'u2', name: 'Grace', active: false },
            { id: 'u3', name: 'Linus', active: true },
          ],
        },
        expected: [
          { label: 'Ada', value: 'u1' },
          { label: 'Linus', value: 'u3' },
        ],
      },
      {
        name: 'All inactive -> empty list',
        context: {
          users: [{ id: 'u9', name: 'Ghost', active: false }],
        },
        expected: [],
      },
    ],
    solutionExpression: 'for u in users[active = true] return { label: u.name, value: u.id }',
    explanation:
      'Filter the collection first (`users[active = true]`) and project with `for ... in ... return { label: ..., value: ... }`—the exact pattern used in Camunda Forms `valuesExpression`.',
  },
  {
    id: 'feel-fix-05',
    mode: 'fix',
    title: 'Extract First & Last Error Code Safely',
    tag: 'LISTS',
    scenario:
      'The starter expression tries JS 0-based indexing (`codes[0]`) and fails to grab the last element properly. Return a context `{ first: ..., last: ... }` using valid 1-based and negative FEEL indexing.',
    contextJson: {
      codes: ['E_AUTH', 'E_RATE', 'E_TIMEOUT'],
    },
    starterExpression: '{ first: codes[0], last: codes[count(codes) - 1] }',
    expectedOutput: { first: 'E_AUTH', last: 'E_TIMEOUT' },
    testCases: [
      {
        name: '3 error codes',
        context: { codes: ['E_AUTH', 'E_RATE', 'E_TIMEOUT'] },
        expected: { first: 'E_AUTH', last: 'E_TIMEOUT' },
      },
      {
        name: 'Single element list',
        context: { codes: ['E_ONLY'] },
        expected: { first: 'E_ONLY', last: 'E_ONLY' },
      },
    ],
    solutionExpression: '{ first: codes[1], last: codes[-1] }',
    explanation:
      'In FEEL, `codes[1]` is the first item and `codes[-1]` (or `codes[count(codes)]`) is the last item. `codes[0]` is always `null`.',
  },
  {
    id: 'feel-pred-06',
    mode: 'predict',
    title: 'sublist(list, start, length) vs JS slice & distinct values',
    tag: 'LIST FUNCTIONS',
    scenario:
      'Watch out for the 3rd argument of `sublist(...)`! Predict the exact context returned by FEEL:',
    contextJson: {
      tags: ['alpha', 'beta', 'alpha', 'gamma', 'beta'],
    },
    starterExpression: '{ slice: sublist(tags, 2, 3), uniq: distinct values(tags) }',
    options: [
      {
        label: 'A',
        valueDisplay: '{ "slice": ["alpha"], "uniq": ["alpha", "beta", "gamma"] }',
        rationale:
          'Wrong on `slice`! You read `sublist(tags, 2, 3)` like JS `slice(2, 3)`. FEEL `sublist` is **1-based start** AND **3rd arg is `length`**, not end-index!',
      },
      {
        label: 'B',
        valueDisplay: '{ "slice": ["beta", "alpha", "gamma"], "uniq": ["alpha", "beta", "gamma"] }',
        rationale:
          'Correct! Starting at 1-based position `2` (`"beta"`) and taking `3` items yields `["beta", "alpha", "gamma"]`. `distinct values(tags)` preserves first-seen order.',
      },
      {
        label: 'C',
        valueDisplay: '{ "slice": ["beta", "alpha"], "uniq": ["gamma"] }',
        rationale: 'Wrong on both: `length` is 3, and `distinct values` deduplicates rather than filtering to singletons.',
      },
      {
        label: 'D',
        valueDisplay: '{ "slice": ["alpha", "beta", "alpha"], "uniq": ["alpha", "beta", "gamma"] }',
        rationale: 'Wrong. `start = 2` skips element 1 (`"alpha"`) and starts at `"beta"`.',
      },
    ],
    correctOptionIndex: 1,
    solutionExpression: '{ slice: sublist(tags, 2, 3), uniq: distinct values(tags) }',
    explanation:
      'FEEL `sublist(list, start, length)` is 1-based start + item count (`length`). `distinct values(list)` removes duplicates preserving first-seen order.',
  },
  {
    id: 'feel-fix-06',
    mode: 'fix',
    title: 'Fix Temporal Date + Duration Math on ISO Strings',
    tag: 'TEMPORALS',
    scenario:
      'Process variables arrive as JSON strings (`startDate = "2026-03-01"`), so `startDate + duration("P1M")` returns `null`! Convert `startDate` to a FEEL `date` and add 1 month AND 2 days (remember: in Zeebe `feel-scala`, keep `year-month duration` `P1M` and `day-time duration` `P2D` separate!).',
    contextJson: {
      startDate: '2026-03-01',
    },
    starterExpression: 'startDate + duration("P1M") + duration("P2D")',
    expectedOutput: '2026-04-03',
    testCases: [
      { name: 'March 1 + 1M + 2D', context: { startDate: '2026-03-01' }, expected: '2026-04-03' },
      { name: 'Jan 15 + 1M + 2D', context: { startDate: '2026-01-15' }, expected: '2026-02-17' },
    ],
    solutionExpression: 'date(startDate) + duration("P1M") + duration("P2D")',
    explanation:
      'JSON date strings must be wrapped in `date(...)` (or `date and time(...)`) before duration arithmetic—and in Zeebe’s `feel-scala` engine, `year-month duration` (`P1M`) and `day-time duration` (`P2D`) must be added as separate durations.',
  },
];

const FEEL_LABELS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

function hashFeelId(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const FEEL_CHALLENGES: FeelChallenge[] = RAW_FEEL_CHALLENGES.map((fc) => {
  if (fc.mode !== 'predict' || !fc.options || fc.correctOptionIndex === undefined) {
    return fc;
  }
  let seed = hashFeelId(fc.id);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const indexed = fc.options.map((opt, origIdx) => ({ opt, origIdx }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  const nextCorrect = indexed.findIndex((x) => x.origIdx === fc.correctOptionIndex) as
    | 0
    | 1
    | 2
    | 3;
  return {
    ...fc,
    options: indexed.map((x, idx) => ({ ...x.opt, label: FEEL_LABELS[idx] })),
    correctOptionIndex: nextCorrect,
  };
});
