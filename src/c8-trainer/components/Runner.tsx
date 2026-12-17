import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { checkFix, show } from '../lib/feel';
import { getProgress, record, update } from '../lib/progress';
import { shuffle } from '../lib/shuffle';
import { isFix, type FeelFix, type Item, type Question } from '../lib/types';
import { useKeys } from '../lib/useKeys';
import { answerKeys, Meta, QuestionBody, useHeadingFocus, Verdict } from './QuestionBody';

/** Random pick from the quarter of the pool that was seen longest ago. Unseen items come first. */
function pickNext(pool: Item[], currentId?: string): Item | null {
  const { answers } = getProgress();
  const others = pool.filter((i) => i.id !== currentId);
  if (!others.length) return pool[0] ?? null;
  const unseen = others.filter((i) => !answers[i.id]);
  if (unseen.length) return shuffle(unseen)[0]!;
  const byAge = others.sort((a, b) => answers[a.id]!.at - answers[b.id]!.at);
  return shuffle(byAge.slice(0, Math.ceil(byAge.length / 4)))[0]!;
}

/** Endless practice. `getPool` is asked again before each item, so it may depend on progress. */
export function Runner({ getPool, done }: { getPool: () => Item[]; done: ReactNode }) {
  const [turn, setTurn] = useState(() => ({ item: pickNext(getPool()), n: 1 }));
  const { item, n } = turn;
  if (!item) return <>{done}</>;
  const next = () => setTurn({ item: pickNext(getPool(), item.id), n: n + 1 });
  const answer = (right: boolean) => update((p) => record(p, item.id, right, Date.now()));
  return isFix(item)
    ? <FixCard key={n} fix={item} onAnswer={answer} onNext={next} />
    : <PracticeCard key={n} question={item} onAnswer={answer} onNext={next} />;
}

interface CardProps {
  onAnswer: (right: boolean) => void;
  onNext: () => void;
}

/** Moves focus to the explanation, so it is read out and Enter means "next" even after a click. */
function Feedback({ item, right, onNext }: { item: Item; right: boolean; onNext: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current!.focus({ preventScroll: true });
    ref.current!.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="feedback">
      <Verdict item={item} right={right} />
      <button type="button" className="primary" onClick={onNext}>Next <kbd>Enter</kbd></button>
    </div>
  );
}

function PracticeCard({ question, onAnswer, onNext }: CardProps & { question: Question }) {
  const [order] = useState(() => shuffle([0, 1, 2, 3]));
  const [pick, setPick] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const settle = (option: number | null) => {
    if (revealed) return;
    setPick(option);
    setRevealed(true);
    onAnswer(option !== null && question.options[option]!.correct);
  };
  useKeys(revealed ? { enter: onNext } : { ...answerKeys(order, settle), space: () => settle(null) });
  return (
    <>
      <QuestionBody question={question} order={order} pick={pick} revealed={revealed} onPick={settle} />
      {revealed ? (
        <Feedback item={question} right={pick !== null && question.options[pick]!.correct} onNext={onNext} />
      ) : (
        <button type="button" className="quiet" onClick={() => settle(null)}>Reveal, counts as wrong <kbd>Space</kbd></button>
      )}
    </>
  );
}

function FixCard({ fix, onAnswer, onNext }: CardProps & { fix: FeelFix }) {
  const heading = useHeadingFocus(fix.id);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(fix.broken);
  const [results, setResults] = useState(() => checkFix(fix, fix.broken));
  const [counted, setCounted] = useState(false);
  const [end, setEnd] = useState<'solved' | 'revealed' | null>(null);

  // Only the first attempt counts. After that you may tinker until it works.
  const count = (right: boolean) => {
    if (!counted) onAnswer(right);
    setCounted(true);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (end || text.trim() === fix.broken) return;
    const checked = checkFix(fix, text);
    const pass = checked.every((c) => c.pass);
    setResults(checked);
    count(pass);
    if (pass) setEnd('solved');
  };
  const reveal = () => {
    count(false);
    setText(fix.solution);
    setResults(checkFix(fix, fix.solution));
    setEnd('revealed');
  };
  useKeys(end ? { enter: onNext } : { e: () => input.current?.focus(), space: reveal });

  return (
    <article className="question">
      <Meta item={fix} />
      <h1 ref={heading} tabIndex={-1}>Fix the expression</h1>
      <p className="scenario">{fix.scenario}</p>
      <form className="feel-input" onSubmit={submit}>
        <label htmlFor="fix">FEEL expression {!end && <kbd>E</kbd>}</label>
        <input
          id="fix" ref={input} value={text} readOnly={end !== null} spellCheck={false} autoComplete="off" autoCapitalize="off"
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
        />
        {!end && <button type="submit" className="primary">Check <kbd>Enter</kbd></button>}
      </form>
      <div className="scroll" tabIndex={0} role="group" aria-label="Test cases">
        <table>
          <thead><tr><th>Context</th><th>Expected</th><th>Got</th><th>Result</th></tr></thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i}>
                <td><code>{show(r.context)}</code></td>
                <td><code>{r.expected}</code></td>
                <td><code>{r.outcome.ok ? r.outcome.text : r.outcome.error}</code></td>
                <td className={r.pass ? 'good' : 'bad'}>{r.pass ? '✓ pass' : '✗ fail'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {counted && !end && <p role="status" className="bad">Not yet. This one is in the graveyard, keep trying anyway.</p>}
      {end ? (
        <Feedback item={fix} right={end === 'solved'} onNext={onNext} />
      ) : (
        <button type="button" className="quiet" onClick={reveal}>Show the solution, counts as wrong <kbd>Space</kbd></button>
      )}
    </article>
  );
}
