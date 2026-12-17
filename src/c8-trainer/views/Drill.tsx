import { Runner } from '../components/Runner';
import { allQuestions, inDomain } from '../content/bank';
import { DOMAINS, type DomainId } from '../lib/blueprint';
import { getProgress, useProgress, weakest } from '../lib/progress';
import { go } from '../lib/route';
import { useKeys } from '../lib/useKeys';

const FILTERS = [
  { id: 'all', label: 'Everything' },
  ...DOMAINS.map((d) => ({ id: d.id as string, label: d.short as string })),
  { id: 'weakest', label: 'Weakest areas only' },
];

function poolFor(filter: string) {
  const p = getProgress();
  const all = allQuestions(p.custom);
  if (filter === 'all') return all;
  if (filter === 'weakest') return weakest(p).flatMap((d) => inDomain(all, d));
  return inDomain(all, filter as DomainId);
}

export function Drill({ arg }: { arg?: string }) {
  const p = useProgress();
  const at = Math.max(0, FILTERS.findIndex((f) => f.id === arg));
  const filter = FILTERS[at]!.id;
  useKeys({
    f: () => go(`drill/${FILTERS[(at + 1) % FILTERS.length]!.id}`),
    w: () => go('drill/weakest'),
  });
  return (
    <>
      <nav className="filters" aria-label="Domain filter">
        {FILTERS.map((f) => (
          <a key={f.id} href={`#/drill/${f.id}`} aria-current={f.id === filter ? 'true' : undefined}>{f.label}</a>
        ))}
        <span className="hint"><kbd>F</kbd> cycle <kbd>W</kbd> weakest</span>
      </nav>
      {filter === 'weakest' && (
        <p className="hint">Right now: {weakest(p).map((d) => DOMAINS.find((x) => x.id === d)!.short).join(' and ')}</p>
      )}
      <Runner key={filter} getPool={() => poolFor(filter)} done={<p>No questions here.</p>} />
    </>
  );
}
