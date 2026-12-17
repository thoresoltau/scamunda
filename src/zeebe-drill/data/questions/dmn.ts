import type { Question } from '../../types';

export const DMN_QUESTIONS: Question[] = [
  {
    id: 'dmn-01',
    domain: 'dmn',
    topic: 'Single Hit Policies: UNIQUE vs ANY',
    difficulty: 'hard',
    prompt:
      'A DMN Decision Table has Hit Policy `UNIQUE`. At runtime, two different rules BOTH match the input (`customerTier = "VIP"`, `orderTotal = 5000`), and both rules produce the exact same output `"FREE_SHIPPING"`. What happens in Zeebe’s DMN engine?',
    options: [
      {
        label: 'A',
        text: 'Evaluation succeeds and returns `"FREE_SHIPPING"` because both matching rules agree on the output.',
        rationale:
          'Wrong! That is the **`ANY`** hit policy, NOT `UNIQUE`. `UNIQUE` strictly forbids ANY overlapping rules—even if their outputs are identical.',
      },
      {
        label: 'B',
        text: 'Evaluation fails and raises an incident because `UNIQUE` allows at most one rule to match.',
        rationale:
          'Correct! `UNIQUE` demands mutually exclusive rules: if 2+ rules match (even with identical outputs!), Zeebe throws an incident. Switching to `ANY` permits multiple matches ONLY if all matched rules produce identical outputs.',
      },
      {
        label: 'C',
        text: 'Zeebe returns the first matching rule and logs a warning in Operate.',
        rationale:
          'Wrong. That would be `FIRST`, not `UNIQUE`.',
      },
      {
        label: 'D',
        text: 'Zeebe returns a list `["FREE_SHIPPING", "FREE_SHIPPING"]`.',
        rationale:
          'Wrong. `UNIQUE` is a Single Hit policy and never returns a list of rule hits.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Assuming UNIQUE allows multiple matching rules if they return the same output.',
      reality: 'UNIQUE fails if >1 rule matches regardless of output. ANY allows >1 matching rules ONLY when all matched outputs are equal.',
    },
  },
  {
    id: 'dmn-02',
    domain: 'dmn',
    topic: 'Hit Policy: Choosing One Winner With FIRST',
    difficulty: 'hard',
    prompt:
      'You have a fraud-risk Decision Table with a single output column `riskLevel` (`"HIGH"`, `"MEDIUM"` or `"LOW"`). Multiple rules with **different** outputs can match the same transaction, and the result must be exactly ONE value: the highest severity that matched. Which design works with the hit policies supported in Camunda 8.8?',
    options: [
      {
        label: 'A',
        text: '`UNIQUE`, because it returns at most one satisfied rule.',
        rationale:
          'Wrong. `UNIQUE` does not pick a winner. If more than one rule is satisfied, the hit policy is violated, the evaluation fails and the process instance gets an incident.',
      },
      {
        label: 'B',
        text: '`FIRST`, with the rules sorted from `"HIGH"` down to `"LOW"`.',
        rationale:
          'Correct! `FIRST` allows multiple satisfied rules and returns only the output of the first one in table order. With the `"HIGH"` rules on top, the highest matching severity wins. The row order is now part of the logic, so keep it when you edit the table.',
      },
      {
        label: 'C',
        text: '`RULE ORDER`, with the rules sorted from `"HIGH"` down to `"LOW"`.',
        rationale:
          'Wrong. `RULE ORDER` returns the outputs of ALL satisfied rules in table order, not a single value.',
      },
      {
        label: 'D',
        text: '`PRIORITY`, with the output values declared in the order `"HIGH", "MEDIUM", "LOW"`.',
        rationale:
          'Wrong. `PRIORITY` is part of the DMN standard, but Camunda 8.8 does not list it as supported. The supported hit policies are `UNIQUE`, `ANY`, `FIRST`, `RULE ORDER` and `COLLECT`.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Reaching for PRIORITY because the DMN standard has it, or expecting UNIQUE to pick a winner.',
      reality: 'Camunda 8.8 supports UNIQUE, ANY, FIRST, RULE ORDER and COLLECT. For one winner by severity, sort the rules and use FIRST. Source: https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-table-hit-policy/',
    },
  },
  {
    id: 'dmn-03',
    domain: 'dmn',
    topic: 'Hit Policy: COLLECT & Aggregators',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'json',
      label: 'Decision Table: Hit Policy = COLLECT (no aggregator), 2 output columns (code, fee)',
      code: `Matched Rules:
  Rule 1 -> code: "EXPRESS", fee: 15
  Rule 3 -> code: "INSURED", fee: 25`,
    },
    prompt:
      'A Business Rule Task evaluates the `COLLECT` Decision Table above (with NO aggregator and 2 output columns: `code` and `fee`) and stores the result in `resultVariable = "surcharges"`. What exact JSON structure is stored in `surcharges`?',
    options: [
      {
        label: 'A',
        text: '`{ "code": ["EXPRESS", "INSURED"], "fee": [15, 25] }`',
        rationale:
          'Wrong. DMN does not transpose multi-column outputs into a column-oriented object.',
      },
      {
        label: 'B',
        text: '`[ { "code": "EXPRESS", "fee": 15 }, { "code": "INSURED", "fee": 25 } ]`',
        rationale:
          'Correct! Multiple-hit table + multiple output columns = **List of Contexts** (one object per matched rule). Single output column + multiple-hit = flat List of values (`[15, 25]`). Single-hit + multiple columns = single Context (`{ "code": "EXPRESS", "fee": 15 }`).',
      },
      {
        label: 'C',
        text: '`[ ["EXPRESS", 15], ["INSURED", 25] ]`',
        rationale:
          'Wrong. DMN preserves output column names as context keys, never positional tuples.',
      },
      {
        label: 'D',
        text: 'Deployment fails because `COLLECT` tables are only allowed to have 1 output column.',
        rationale:
          'Wrong. `COLLECT` WITHOUT an aggregator supports multiple output columns. Only `COLLECT` WITH numeric aggregators (`+`, `<`, `>`, `#`) requires a single output column!',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Guessing the shape of DMN resultVariable across 1 vs N columns and Single vs Multiple Hit.',
      reality: 'Single+1col = scalar. Single+Ncols = object. Multi+1col = array of scalars. Multi+Ncols = array of objects. Aggregators (C+, C<, C>, C#) require 1 output column.',
    },
  },
  {
    id: 'dmn-04',
    domain: 'dmn',
    topic: 'Guaranteeing a Default Result With a Catch-All Rule',
    difficulty: 'hard',
    prompt:
      'A `FIRST` Decision Table maps `country` and `weight` to a `shippingFee`. For some combinations no rule is satisfied, but the process always needs a fee. How do you model a default of `25` without changing the result of the other rules?',
    options: [
      {
        label: 'A',
        text: 'Nothing to do: if no rule is satisfied, the last rule of the table is used as the default.',
        rationale:
          'Wrong. A rule only counts if all of its input entries are satisfied. The last rule has no special meaning.',
      },
      {
        label: 'B',
        text: 'Add a LAST rule with `-` in every input column and the output `25`.',
        rationale:
          'Correct! An empty input entry (`-`) is always satisfied, so this rule always matches. `FIRST` returns the first satisfied rule, so the default only wins if no rule above it matched.',
      },
      {
        label: 'C',
        text: 'Add a FIRST rule with `-` in every input column and the output `25`.',
        rationale:
          'Wrong. The rule always matches, and with `FIRST` the top one wins. Every order would cost `25`.',
      },
      {
        label: 'D',
        text: 'Add a rule with `-` in every input column and switch the hit policy to `UNIQUE`.',
        rationale:
          'Wrong. As soon as a specific rule matches too, two rules are satisfied. That violates `UNIQUE`, the evaluation fails and an incident is raised.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Expecting an implicit default row, or putting the catch-all rule in the wrong place.',
      reality: '`-` is always satisfied. With `FIRST`, a catch-all rule belongs at the very end of the table. Sources: https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-table-rule/ and https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-table-hit-policy/',
    },
  },
  {
    id: 'dmn-05',
    domain: 'dmn',
    topic: 'DRD (Decision Requirements Diagram) Data Flow',
    difficulty: 'hard',
    prompt:
      'In a DRD, Decision B (`Calculate Discount`, decisionId = `calc_discount`) has an Information Requirement arrow coming FROM Decision A (`Determine Tier`, decisionId = `determine_tier`). Your BPMN Business Rule Task calls `decisionId = "calc_discount"`. How does Decision B access Decision A’s output?',
    options: [
      {
        label: 'A',
        text: 'You must add a second Business Rule Task before it to evaluate `determine_tier` first and store its result as a process variable.',
        rationale:
          'Wrong. The entire point of a DRD is automatic dependency resolution—evaluating the root decision (`calc_discount`) automatically evaluates all required upstream decisions first.',
      },
      {
        label: 'B',
        text: 'Zeebe automatically evaluates `determine_tier` first and exposes its output to `calc_discount` under the **decision ID** of Decision A (`determine_tier`); it does NOT write Decision A’s output as a process variable unless mapped.',
        rationale:
          'Correct! Zeebe traverses the DRD DAG automatically, injects Decision A’s output into Decision B’s evaluation context under Decision A’s decision ID, and only writes the target Decision B’s output into the Business Rule Task’s `resultVariable`.',
      },
      {
        label: 'C',
        text: 'Decision B references Decision A’s result using `decision.determine_tier.output`.',
        rationale:
          'Wrong. There is no `decision.*` namespace—you reference the required decision directly by its decision ID (`determine_tier`).',
      },
      {
        label: 'D',
        text: 'Zeebe automatically writes EVERY intermediate decision in the DRD as top-level process variables.',
        rationale:
          'Wrong. Intermediate required decisions are scoped to the DRD evaluation (visible in Operate’s DMN audit trail, not dumped into BPMN process variables).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Manually chaining Business Rule Tasks for a DRD or assuming intermediate DRD decisions become BPMN process variables.',
      reality: 'Calling the target decision in a DRD automatically evaluates all required decisions in topological order; only the called decision’s output goes to resultVariable. Source: https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-requirements-graph/',
    },
  },
  {
    id: 'dmn-06',
    domain: 'dmn',
    topic: 'DMN FEEL Unary Tests: Ranges & Negation',
    difficulty: 'brutal',
    codeSnippet: {
      language: 'feel',
      label: 'DMN Input Entry cells on numeric input `score`',
      code: `Row 1: [0..50)
Row 2: [50..80]
Row 3: (80..100]
Row 4: not(0, 50, 100)`,
    },
    prompt:
      'In a `COLLECT` Decision Table using the input entries above, which rows match when `score = 50`?',
    options: [
      {
        label: 'A',
        text: 'Row 1 and Row 2',
        rationale:
          'Wrong. `[0..50)` uses a closing parenthesis `)` which means **exclusive** upper bound (`score < 50`). So `50` does NOT match Row 1.',
      },
      {
        label: 'B',
        text: 'Row 2 only',
        rationale:
          'Correct! `[0..50)` excludes 50; `[50..80]` includes both 50 and 80; `(80..100]` excludes 80; and `not(0, 50, 100)` explicitly excludes 50. Only Row 2 matches.',
      },
      {
        label: 'C',
        text: 'Row 2 and Row 4',
        rationale:
          'Wrong. `not(0, 50, 100)` matches anything EXCEPT 0, 50, or 100—so 50 fails Row 4.',
      },
      {
        label: 'D',
        text: 'None—parentheses are syntax errors in DMN interval notation.',
        rationale:
          'Wrong. FEEL/DMN supports standard mathematical interval notation `[a..b]` (inclusive), `(a..b)` or `]a..b[` (exclusive).',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Misreading inclusive `[` / `]` vs exclusive `(` / `)` (or `]` / `[`) interval bounds in DMN unary tests.',
      reality: 'Square brackets `[a..b]` are inclusive; parentheses `(a..b)` or inverted brackets `]a..b[` are exclusive.',
    },
  },
  {
    id: 'dmn-07',
    domain: 'dmn',
    topic: 'DMN Unary Test `not(...)` with `null` Input',
    difficulty: 'brutal',
    prompt:
      'A DMN Decision Table has an input column `country` with a rule whose input entry is `not("US", "CA")`. At runtime, `country` is `null` (not provided). Does this rule match in Zeebe’s DMN engine?',
    options: [
      {
        label: 'A',
        text: 'Yes—because `null` is neither `"US"` nor `"CA"`, so `not("US", "CA")` evaluates to `true`.',
        rationale:
          'Correct! Subtle Camunda FEEL/DMN nuance: in a DMN unary test, `not("US", "CA")` tests `not(? = "US" or ? = "CA")`. Since `null = "US"` is `false` (equality with null is boolean `false`, not `null`!), `not(false or false)` evaluates to **`true`**! If you DON’T want `null` to match, write `not("US", "CA", null)`.',
      },
      {
        label: 'B',
        text: 'No—`null` never matches `not(...)` because `null = "US"` evaluates to `null`.',
        rationale:
          'Wrong! Ordering operators (`null < 5`) return `null`, but equality (`null = "US"`) returns boolean **`false`**! Therefore `not(false)` is `true`, and `null` DOES match `not("US", "CA")`!',
      },
      {
        label: 'C',
        text: 'Zeebe raises an incident because DMN inputs cannot be `null`.',
        rationale:
          'Wrong. `null` is a totally legal input value in DMN tables.',
      },
      {
        label: 'D',
        text: 'Only `-` (empty cell) can ever match `null`.',
        rationale:
          'Wrong. Both `-`, `null`, and `not("US")` match `null`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming `not("US")` ignores `null` inputs in DMN.',
      reality: 'In FEEL, `null = "US"` is boolean `false` (not null), so `not("US")` MATCHES `null`! Guard with `not("US", null)` if null should be excluded.',
    },
  },
  {
    id: 'dmn-08',
    domain: 'dmn',
    topic: 'DMN Literal Expressions & Input Variable `?`',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'DMN Input Entry for column `tags` (a list of strings)',
      code: 'list contains(?, "URGENT")',
    },
    prompt:
      'Why does the DMN input entry above use `?` inside `list contains(?, "URGENT")`, and what happens if you omit `?` and write `list contains(tags, "URGENT")`?',
    options: [
      {
        label: 'A',
        text: '`?` represents the evaluated input expression of that column; omitting `?` and writing `list contains(tags, "URGENT")` also works ONLY if `tags` is a variable in scope, whereas `?` works even when the column header is a complex computed expression like `order.items.tag`.',
        rationale:
          'Correct! In DMN unary tests, `?` is the placeholder for the column’s evaluated input value. Using `?` decouples the cell from the raw variable name and handles computed input expressions cleanly.',
      },
      {
        label: 'B',
        text: '`?` is a wildcard matching any single character in a regex.',
        rationale:
          'Wrong. `?` is the DMN FEEL input-value placeholder, not a regex/glob wildcard.',
      },
      {
        label: 'C',
        text: 'Writing `list contains(?, "URGENT")` is illegal—DMN input cells only allow literal values and numeric ranges.',
        rationale:
          'Wrong. DMN unary tests in Camunda FEEL support arbitrary boolean expressions referencing `?`.',
      },
      {
        label: 'D',
        text: '`?` forces the table to skip the rule if the input is `null`.',
        rationale:
          'Wrong. `?` simply binds to the input value (which can be `null`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking DMN cells only accept literals/ranges or misunderstanding `?`.',
      reality: '`?` binds to the evaluated input column value inside any boolean FEEL expression in a DMN cell (e.g., `list contains(?, "URGENT")` or `string length(?) > 5`).',
    },
  },
  {
    id: 'dmn-09',
    domain: 'dmn',
    topic: 'Business Rule Task: DMN vs Job Worker',
    difficulty: 'hard',
    prompt:
      'When configuring a **Business Rule Task** in Camunda 8.8, which two implementation modes are supported, and what happens if a DMN decision referenced by `decisionId` has not been deployed?',
    options: [
      {
        label: 'A',
        text: 'DMN Decision (evaluated natively by Zeebe) or Job Worker (delegated to an external rule engine like Drools). If the `decisionId` isn’t deployed, Zeebe raises an incident at runtime.',
        rationale:
          'Correct! Just like Script Tasks, Business Rule Tasks can run natively via Zeebe’s DMN engine (`<zeebe:calledDecision decisionId="..." resultVariable="..." />`) OR delegate to an external Job Worker (`<zeebe:taskDefinition type="..." />`). Missing decision IDs fail at runtime with an incident (not at BPMN deploy time, since DMN can be deployed separately!).',
      },
      {
        label: 'B',
        text: 'DMN Decision only; deploying a BPMN that references an undeployed `decisionId` is rejected immediately at BPMN deployment time.',
        rationale:
          'Wrong on both counts: Job Worker implementation is supported, and BPMN + DMN are deployed independently so missing `decisionId` only fails at runtime.',
      },
      {
        label: 'C',
        text: 'DMN Decision or Java Expression; a missing `decisionId` silently sets `resultVariable = null`.',
        rationale:
          'Wrong. There are no Java Expressions in Zeebe, and a missing decision definitely raises an incident rather than returning `null`.',
      },
      {
        label: 'D',
        text: 'DMN Decision only; DMN files must be embedded inline inside the `.bpmn` XML.',
        rationale:
          'Wrong. DMN files are separate `.dmn` resources deployed via `DeployResource` and resolved by `decisionId` + binding type (`latest`, `deployment`, or `versionTag`).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming BPMN deployment validates that the referenced DMN decisionId already exists, or that Business Rule Tasks only run DMN.',
      reality: 'Business Rule Tasks support native DMN or external Job Workers. Missing DMN decisions fail at runtime with an incident.',
    },
  },
  {
    id: 'dmn-10',
    domain: 'dmn',
    topic: 'DMN Literal Expression Decision',
    difficulty: 'hard',
    prompt:
      'In a DRD, you need a reusable calculation (`monthlyPayment = principal * rate / (1 - (1 + rate) ** -months)`) with no conditional branching rows. What DMN element should you model instead of a 1-row Decision Table?',
    options: [
      {
        label: 'A',
        text: 'A **Decision Literal Expression** (FEEL expression directly as the decision logic in the DRD).',
        rationale:
          'Correct! DMN 1.3+ in Camunda 8 supports **Decision Literal Expressions** right inside a DRD—no need for a dummy 1-row table with `-` inputs when a pure FEEL expression or context does the job.',
      },
      {
        label: 'B',
        text: 'A Business Knowledge Model (BKM) called directly by a BPMN Business Rule Task.',
        rationale:
          'Wrong. A BPMN Business Rule Task invokes a **Decision** (by `decisionId`), not a BKM directly.',
      },
      {
        label: 'C',
        text: 'An Input Data node containing the formula.',
        rationale:
          'Wrong. Input Data nodes in a DRD are purely documentation/schema annotations; they execute zero logic.',
      },
      {
        label: 'D',
        text: 'A Knowledge Source node.',
        rationale:
          'Wrong. Knowledge Sources are purely non-executable documentation (e.g., citing a policy PDF or regulation).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Forgetting that DMN Decisions can be Literal Expressions (not just Decision Tables), or thinking Input Data / Knowledge Source nodes execute logic.',
      reality: 'Use a Decision Literal Expression for pure FEEL calculations in a DRD. Input Data and Knowledge Source nodes are non-executable documentation.',
    },
  },
  {
    id: 'dmn-11',
    domain: 'dmn',
    topic: 'COLLECT Aggregators: SUM vs COUNT',
    difficulty: 'brutal',
    prompt:
      'Two Decision Tables have the same rules and one numeric output column. Table 1 uses `COLLECT SUM (C+)`, Table 2 uses `COLLECT COUNT (C#)`. For a given input, three rules are satisfied, with the outputs `10`, `15` and `25`. What do the tables return?',
    options: [
      {
        label: 'A',
        text: 'Table 1 returns `[10, 15, 25]`; Table 2 returns `3`.',
        rationale:
          'Wrong for Table 1. That is `COLLECT` without an aggregator. With an aggregator the result is a single value.',
      },
      {
        label: 'B',
        text: 'Table 1 returns `50`; Table 2 returns `3`.',
        rationale:
          'Correct! `SUM` adds up the outputs of all satisfied rules. `COUNT` returns the number of output values and ignores what the values are.',
      },
      {
        label: 'C',
        text: 'Table 1 returns `50`; Table 2 returns `25`.',
        rationale:
          'Wrong for Table 2. `25` is the largest value, which is what `COLLECT MAX (C>)` returns.',
      },
      {
        label: 'D',
        text: 'Both return `50`, because `COUNT` adds up the values of numeric columns.',
        rationale:
          'Wrong for Table 2. `COUNT` never adds values. It returns how many there are.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Mixing up SUM and COUNT, or expecting a list although an aggregator is set.',
      reality: 'SUM = sum of all outputs, MIN = smallest, MAX = largest, COUNT = number of outputs. With an aggregator the table can only have one output column. Source: https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-table-hit-policy/',
    },
  },
  {
    id: 'dmn-12',
    domain: 'dmn',
    topic: 'ANY Hit Policy With Conflicting Outputs',
    difficulty: 'hard',
    prompt:
      'A DMN Decision Table uses Hit Policy `ANY`. For an input, Rule 2 matches with output `"STANDARD"` and Rule 5 ALSO matches with output `"EXPRESS"`. What happens in Zeebe?',
    options: [
      {
        label: 'A',
        text: 'Zeebe picks `"STANDARD"` (whichever matched first).',
        rationale:
          'Wrong—that’s `FIRST`, NOT `ANY`!',
      },
      {
        label: 'B',
        text: 'Evaluation fails and Zeebe raises an incident because `ANY` requires all matching rules to produce **equal** outputs.',
        rationale:
          'Correct! `ANY` permits overlapping rules ONLY when they agree on the exact same output value(s). Conflicting outputs violate the `ANY` hit policy and raise an incident.',
      },
      {
        label: 'C',
        text: 'Zeebe returns `["STANDARD", "EXPRESS"]`.',
        rationale:
          'Wrong. `ANY` is a Single Hit policy and never returns a list.',
      },
      {
        label: 'D',
        text: 'Zeebe picks randomly between `"STANDARD"` and `"EXPRESS"`.',
        rationale:
          'Wrong! Deterministic engines never flip a coin on conflicting rules.',
      },
    ],
    correctIndex: 1,
    trapSummary: {
      trap: 'Taking the name `ANY` literally to mean "pick any matching rule randomly or first".',
      reality: '`ANY` means multiple rules may match ONLY IF every matched rule produces the exact same output; conflicting outputs raise an incident.',
    },
  },
  {
    id: 'dmn-13',
    domain: 'dmn',
    topic: 'RULE ORDER vs COLLECT Hit Policy',
    difficulty: 'hard',
    prompt:
      'You need a Multiple Hit Decision Table that returns a list of ALL matching discount codes in the **strict top-to-bottom order** the rules appear in the table (because downstream logic applies discounts sequentially). Which Hit Policy guarantees rule order per DMN 1.3?',
    options: [
      {
        label: 'A',
        text: '`RULE ORDER` (`R`)',
        rationale:
          'Correct! Both `COLLECT` (without aggregator) and `RULE ORDER` return lists of all matching outputs, but per the DMN specification `COLLECT` represents an **unordered** collection (arbitrary order), whereas `RULE ORDER` explicitly guarantees the output list preserves top-to-bottom table row order.',
      },
      {
        label: 'B',
        text: '`PRIORITY` (`P`)',
        rationale:
          'Wrong. `PRIORITY` is a Single Hit policy—it returns only ONE winning rule, not a list.',
      },
      {
        label: 'C',
        text: '`FIRST` (`F`)',
        rationale:
          'Wrong. `FIRST` is also a Single Hit policy returning only the first matching rule.',
      },
      {
        label: 'D',
        text: '`COLLECT COUNT` (`C#`)',
        rationale:
          'Wrong. `C#` returns an integer count of matches, not the discount codes.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming COLLECT guarantees list ordering per the DMN spec, or forgetting RULE ORDER exists.',
      reality: 'Use `RULE ORDER` when output list order must strictly match top-to-bottom rule order; `COLLECT` (no aggregator) is semantically unordered.',
    },
  },
  {
    id: 'dmn-14',
    domain: 'dmn',
    topic: 'DMN Input Cell Comma-OR vs Multi-Column AND',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'Single DMN Rule Row',
      code: `Column 1 (country):  "DE", "AT", "CH"
Column 2 (amount):   >= 500
Column 3 (vip):      -`,
    },
    prompt:
      'How does the DMN engine evaluate the single rule row above?',
    options: [
      {
        label: 'A',
        text: '`(country = "DE" OR country = "AT" OR country = "CH") AND (amount >= 500) AND (vip is anything, including null)`',
        rationale:
          'Correct! Fundamental DMN table boolean algebra: comma-separated entries **within one cell** are **OR**; separate **input columns across a row** are **AND**; `-` (or empty cell) means "don’t care" (always true, even for `null`).',
      },
      {
        label: 'B',
        text: '`country` must be a list equal to `["DE", "AT", "CH"]` AND `amount >= 500`.',
        rationale:
          'Wrong. Commas in a DMN unary test cell mean logical OR disjunction, NOT a list literal (a list literal would require brackets `["DE", "AT", "CH"]`).',
      },
      {
        label: 'C',
        text: '`country` in DACH **OR** `amount >= 500` (columns are ORed together).',
        rationale:
          'Wrong. Input columns in a row are always ANDed together—every column cell must match for the rule to fire.',
      },
      {
        label: 'D',
        text: '`-` matches only when `vip` is explicitly `null`.',
        rationale:
          'Wrong. `-` is a wildcard matching ANY value (true, false, string, number, or null). To match ONLY `null`, write `null`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Mixing up intra-cell comma OR vs cross-column AND, or thinking `-` only matches null.',
      reality: 'Within one cell: commas = OR. Across columns in a row: AND. `-` = wildcard matching anything (including null).',
    },
  },
  {
    id: 'dmn-15',
    domain: 'dmn',
    topic: 'Standalone Decision Evaluation via API (No BPMN)',
    difficulty: 'hard',
    prompt:
      'Your pricing microservice wants to evaluate a deployed Camunda 8.8 DMN Decision Table synchronously on every checkout page load (500 req/sec) WITHOUT the overhead of creating and tracking a BPMN process instance. Is this possible?',
    options: [
      {
        label: 'A',
        text: 'Yes—call the Orchestration Cluster **Evaluate Decision** API (`POST /v2/decision-definitions/evaluation` or gRPC `EvaluateDecision`) passing `decisionDefinitionId` and input `variables`.',
        rationale:
          'Correct! Zeebe exposes a direct **EvaluateDecision** command in both REST v2 and gRPC, returning the evaluated output (plus full matched rule audit details for Operate) with zero BPMN process instance overhead.',
      },
      {
        label: 'B',
        text: 'No—DMN decisions in Camunda 8 can ONLY be executed by wrapping them in a BPMN process with a Business Rule Task and calling `CreateProcessInstanceWithResult`.',
        rationale:
          'Wrong! That was only necessary before Camunda 8.2, where `EvaluateDecision` was introduced. Direct standalone evaluation is a first-class API.',
      },
      {
        label: 'C',
        text: 'Only via the Optimize API.',
        rationale:
          'Wrong. Optimize is read-only analytics and never evaluates DMN decisions.',
      },
      {
        label: 'D',
        text: 'Only in Camunda 8 SaaS; Self-Managed requires a BPMN wrapper.',
        rationale:
          'Wrong. `EvaluateDecision` works identically on SaaS and Self-Managed.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Wrapping a DMN table in a dummy 1-task BPMN process just to call it over REST/gRPC.',
      reality: 'Call `POST /v2/decision-definitions/evaluation` (or gRPC `EvaluateDecision`) directly for fast standalone decision execution with full Operate decision audit trail. Source: https://docs.camunda.io/docs/8.8/apis-tools/orchestration-cluster-api-rest/specifications/evaluate-decision/',
    },
  },
  {
    id: 'dmn-16',
    domain: 'dmn',
    topic: 'DMN Output Cell FEEL Expressions',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'DMN Decision Table Output Entry cell',
      code: `Input (tier): "GOLD"   |   Output (finalPrice): orderTotal * 0.85`,
    },
    prompt:
      'Can a DMN Decision Table Output cell contain a dynamic FEEL calculation referencing process variables like `orderTotal * 0.85` (even though `orderTotal` is NOT one of the Input columns)?',
    options: [
      {
        label: 'A',
        text: 'Yes—Output entries are full FEEL expressions with access to ALL variables in the evaluation context (including inputs not listed as Input columns and upstream DRD decisions).',
        rationale:
          'Correct! DMN Output cells aren’t limited to static strings/numbers—they evaluate arbitrary FEEL expressions against the entire evaluation variable context (and upstream required decisions in the DRD).',
      },
      {
        label: 'B',
        text: 'No—Output cells can only contain static literal values (strings, numbers, booleans).',
        rationale:
          'Wrong. Full FEEL expressions work inside Output cells (arithmetic, string concatenation, contexts `{ rate: 0.15, capped: true }`, date math).',
      },
      {
        label: 'C',
        text: 'Yes, ONLY if `orderTotal` is also declared as a dummy Input column with `-`.',
        rationale:
          'Wrong. Any variable in scope is directly readable inside Output cell FEEL expressions without needing a dummy Input column.',
      },
      {
        label: 'D',
        text: 'Yes, ONLY if prefixed with `=` (`=orderTotal * 0.85`).',
        rationale:
          'Wrong! In DMN tables (unlike BPMN properties panel fields!), cells are ALWAYS FEEL—do NOT prefix DMN cells with `=` (a leading `=` is a syntax error in DMN cells!).',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Prefixing DMN cells with `=` (BPMN habit!) OR thinking DMN output cells only take static literals.',
      reality: 'DMN input/output cells are native FEEL (NO leading `=`), and Output cells can compute full FEEL expressions using any variable in context.',
    },
  },
  {
    id: 'dmn-17',
    domain: 'dmn',
    topic: 'DMN Input Expression With Missing Nested Parent',
    difficulty: 'hard',
    codeSnippet: {
      language: 'feel',
      label: 'DMN Input Column Header Expression',
      code: `customer.address.country`,
    },
    prompt:
      'A Decision Table’s Input Column Expression is `customer.address.country`. At runtime, `customer` is `{ "id": "c-1" }` (`address` is missing). What happens when Zeebe evaluates the table?',
    options: [
      {
        label: 'A',
        text: 'The input expression evaluates null-safely to `null` (no crash!), and rules whose cell is `-`, `null`, or `not("US")` will match normally.',
        rationale:
          'Correct! FEEL path navigation is null-safe: `customer.address` -> `null`, `null.country` -> `null`. No NullPointerException, no incident—just a `null` input value tested against each row’s unary test.',
      },
      {
        label: 'B',
        text: 'Zeebe immediately raises an incident before testing any row.',
        rationale:
          'Wrong. FEEL never throws NPEs on missing nested properties.',
      },
      {
        label: 'C',
        text: 'Zeebe skips the entire Decision Table and leaves `resultVariable` unchanged.',
        rationale:
          'Wrong. The table evaluates normally with `null` as that column’s input value.',
      },
      {
        label: 'D',
        text: 'The input expression evaluates to the empty string `""`.',
        rationale:
          'Wrong. Missing properties in FEEL are strictly `null`, never `""`.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Expecting a NullPointerException incident when navigating nested paths like `customer.address.country` in DMN.',
      reality: 'FEEL path expressions are null-safe and evaluate to `null`, which is then tested normally against your DMN input cells.',
    },
  },
];
