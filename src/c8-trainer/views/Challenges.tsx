import { useState } from 'react';
import { Runner } from '../components/Runner';
import { FIXES, TRAPS } from '../content/bank';
import { runFeel } from '../lib/feel';
import { go } from '../lib/route';
import { useKeys } from '../lib/useKeys';

const isFeel = (id: string) => id.startsWith('feel-');
const DECKS = {
  traps: TRAPS.filter((q) => !isFeel(q.id)),
  feel: [...TRAPS.filter((q) => isFeel(q.id)), ...FIXES],
};
const TABS = [
  { id: 'traps', label: 'Spot the trap', key: 't' },
  { id: 'feel', label: 'FEEL quiz', key: 'q' },
  { id: 'sandbox', label: 'FEEL sandbox', key: 'x' },
] as const;

export function Challenges({ arg }: { arg?: string }) {
  const tab = TABS.find((t) => t.id === arg)?.id ?? 'traps';
  useKeys(Object.fromEntries(TABS.map((t) => [t.key, () => go(`challenges/${t.id}`)])));
  return (
    <>
      <nav className="filters" aria-label="Challenge type">
        {TABS.map((t) => (
          <a key={t.id} href={`#/challenges/${t.id}`} aria-current={t.id === tab ? 'true' : undefined}>
            {t.label} <kbd>{t.key.toUpperCase()}</kbd>
          </a>
        ))}
      </nav>
      {tab === 'sandbox' ? <Sandbox /> : <Runner key={tab} getPool={() => DECKS[tab]} done={null} />}
    </>
  );
}

const EXAMPLES = [
  'orders[amount > 100].id',
  'missing > 5',
  'orders[status = "open"][1].amount',
  'date("2024-01-31") + duration("P1M")',
  'for o in orders return o.amount * 1.19',
  'get or else(customer.name, "unknown")',
];
const CONTEXT = `{
  "orders": [
    { "id": "a", "amount": 120, "status": "open" },
    { "id": "b", "amount": 40, "status": "done" }
  ],
  "customer": {}
}`;

function parseContext(text: string): { context: Record<string, unknown> } | { error: string } {
  try {
    const value: unknown = JSON.parse(text || '{}');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return { error: 'The context must be a JSON object.' };
    return { context: value as Record<string, unknown> };
  } catch (error) {
    return { error: `Context is not valid JSON: ${(error as Error).message}` };
  }
}

function Sandbox() {
  const [expression, setExpression] = useState(EXAMPLES[0]!);
  const [json, setJson] = useState(CONTEXT);
  const parsed = parseContext(json);
  const outcome = 'error' in parsed ? { ok: false as const, error: parsed.error } : runFeel(expression, parsed.context);
  return (
    <section className="sandbox">
      <h1>FEEL sandbox</h1>
      <p className="hint">
        Runs feelin in your browser, Camunda runs FEEL-Scala. They differ in corners: feelin treats strings as truthy, calculates across
        missing time zones, and fails on duration("P1Y") / duration("P1M"). For the exam, the docs win.
      </p>
      <label htmlFor="expression">Expression</label>
      <textarea id="expression" rows={3} value={expression} spellCheck={false} onChange={(e) => setExpression(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()} />
      <label htmlFor="context">Context (JSON)</label>
      <textarea id="context" rows={8} value={json} spellCheck={false} onChange={(e) => setJson(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()} />
      <h2>Result</h2>
      <output htmlFor="expression context" className={outcome.ok ? 'code' : 'code bad'}>{outcome.ok ? outcome.text : outcome.error}</output>
      {outcome.ok && outcome.warnings.length > 0 && <ul className="hint">{outcome.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <h2>Try these</h2>
      <ul className="examples">
        {EXAMPLES.map((x) => <li key={x}><button type="button" onClick={() => setExpression(x)}><code>{x}</code></button></li>)}
      </ul>
    </section>
  );
}
