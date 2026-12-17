import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { answerKeys, QuestionBody, Verdict } from '../components/QuestionBody';
import { allQuestions } from '../content/bank';
import { DOMAINS, EXAM_MINUTES, EXAM_QUESTIONS, quotas } from '../lib/blueprint';
import { drawExam, isRight, passMark, type ActiveExam, type ExamResult } from '../lib/exam';
import { finishExam, getProgress, update, useProgress } from '../lib/progress';
import { clock, useNow } from '../lib/route';
import { useKeys } from '../lib/useKeys';

const start = () => update((p) => {
  if (p.exam) return p;
  const recent = new Set(p.exams.at(-1)?.ids);
  return { ...p, exam: drawExam(allQuestions(p.custom), recent, Date.now()) };
});

const patch = (change: (exam: ActiveExam) => Partial<ActiveExam>) =>
  update((p) => (p.exam ? { ...p, exam: { ...p.exam, ...change(p.exam) } } : p));

export function Exam() {
  const p = useProgress();
  const [open, setOpen] = useState<number | null>(null);
  const wasRunning = useRef(p.exam !== null);
  useEffect(() => {
    // Also covers the timer running out while this view is open.
    if (wasRunning.current && !p.exam) setOpen(getProgress().exams.length - 1);
    wasRunning.current = p.exam !== null;
  }, [p.exam]);

  if (p.exam) return <Running exam={p.exam} />;
  const result = open === null ? undefined : p.exams[open];
  if (result) return <Result result={result} onClose={() => setOpen(null)} />;
  return <Lobby exams={p.exams} onOpen={setOpen} />;
}

function Lobby({ exams, onOpen }: { exams: ExamResult[]; onOpen: (i: number) => void }) {
  useKeys({ enter: start });
  const want = quotas();
  return (
    <>
      <h1>Mock exam</h1>
      <p className="lead">
        {EXAM_QUESTIONS} questions, {EXAM_MINUTES} minutes, {passMark(EXAM_QUESTIONS)} right to pass. No feedback until you submit.
        Closing the tab does not stop the clock.
      </p>
      <p className="hint">{DOMAINS.map((d) => `${d.short} ${want[d.id]}`).join(' / ')}</p>
      <button type="button" className="primary" onClick={start}>Start the clock <kbd>Enter</kbd></button>
      {exams.length > 0 && (
        <>
          <h2>Past mocks</h2>
          <ul className="rows">
            {exams.map((e, i) => (
              <li key={e.startedAt}>
                <button type="button" onClick={() => onOpen(i)}>
                  <span>{new Date(e.startedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  <span>{e.score} of {e.ids.length}</span>
                  <span className={e.passed ? 'good' : 'bad'}>{e.passed ? '✓ pass' : '✗ fail'}</span>
                </button>
              </li>
            )).reverse()}
          </ul>
        </>
      )}
    </>
  );
}

function Running({ exam }: { exam: ActiveExam }) {
  const now = useNow();
  const [confirm, setConfirm] = useState(false);
  const { position, picks, flags, ids } = exam;
  const question = allQuestions(getProgress().custom).find((q) => q.id === ids[position])!;
  const open = picks.filter((x) => x === null).length;
  const left = exam.deadline - now;

  const move = (to: number) => patch(() => ({ position: Math.min(ids.length - 1, Math.max(0, to)) }));
  const pick = (option: number) => patch((e) => ({ picks: e.picks.map((x, i) => (i === position ? option : x)) }));
  const flag = () => patch((e) => ({
    flags: e.flags.includes(position) ? e.flags.filter((x) => x !== position) : [...e.flags, position],
  }));
  useKeys({
    ...answerKeys(exam.orders[position]!, pick),
    enter: () => (position === ids.length - 1 ? setConfirm(true) : move(position + 1)),
    arrowright: () => move(position + 1),
    arrowleft: () => move(position - 1),
    f: flag,
    s: () => setConfirm(true),
  });

  return (
    <>
      <div className="exam-bar">
        <strong>Question {position + 1} of {ids.length}</strong>
        <span className={left < 5 * 60_000 ? 'clock bad' : 'clock'} role="timer">{clock(left)}</span>
        <span>{open} open</span>
        <button type="button" aria-pressed={flags.includes(position)} onClick={flag}>
          {flags.includes(position) ? '⚑ Flagged' : 'Flag'} <kbd>F</kbd>
        </button>
        <button type="button" onClick={() => setConfirm(true)}>Submit <kbd>S</kbd></button>
      </div>
      <QuestionBody question={question} order={exam.orders[position]!} pick={picks[position] ?? null} revealed={false} onPick={pick} />
      <div className="pager">
        <button type="button" disabled={position === 0} onClick={() => move(position - 1)}><kbd>←</kbd> Back</button>
        <button type="button" disabled={position === ids.length - 1} onClick={() => move(position + 1)}>Next <kbd>→</kbd></button>
      </div>
      <nav className="sheet" aria-label="All questions">
        {ids.map((id, i) => {
          const flagged = flags.includes(i);
          const done = picks[i] !== null;
          return (
            <button
              key={id} type="button" className={`${done ? 'done' : ''} ${flagged ? 'flagged' : ''}`}
              aria-current={i === position ? 'true' : undefined}
              aria-label={`Question ${i + 1}, ${done ? 'answered' : 'open'}${flagged ? ', flagged' : ''}`}
              onClick={() => move(i)}
            >{i + 1}{flagged && '⚑'}</button>
          );
        })}
      </nav>
      {confirm && (
        <Dialog title="Submit the exam?" onClose={() => setConfirm(false)}>
          <p>
            {open ? `${open} without an answer, they count as wrong. ` : 'Everything is answered. '}
            {flags.length > 0 && `${flags.length} flagged. `}
            {clock(left)} left.
          </p>
          <div className="actions">
            <button type="button" className="primary" autoFocus onClick={() => update((p) => finishExam(p, Date.now()))}>Submit <kbd>Enter</kbd></button>
            <button type="button" onClick={() => setConfirm(false)}>Keep going <kbd>Esc</kbd></button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Result({ result, onClose }: { result: ExamResult; onClose: () => void }) {
  const p = useProgress();
  const [at, setAt] = useState<number | null>(null);
  const byId = new Map(allQuestions(p.custom).map((q) => [q.id, q]));
  const misses = result.ids.flatMap((id, i) => {
    const question = byId.get(id);
    const pick = result.picks[i] ?? null;
    return question && !isRight(question, pick) ? [{ question, pick, order: result.orders[i]! }] : [];
  });
  const step = (by: number) => setAt((x) => Math.min(misses.length - 1, Math.max(0, x === null ? 0 : x + by)));
  useKeys({
    ...(misses.length && { enter: () => step(1), arrowright: () => step(1), arrowleft: () => step(-1) }),
    escape: () => (at === null ? onClose() : setAt(null)),
  });

  const miss = at === null ? undefined : misses[at];
  if (miss) {
    return (
      <>
        <div className="exam-bar">
          <strong>Miss {at! + 1} of {misses.length}</strong>
          {miss.pick === null && <span>not answered</span>}
          <button type="button" onClick={() => setAt(null)}>Back to the result <kbd>Esc</kbd></button>
        </div>
        <QuestionBody question={miss.question} order={miss.order} pick={miss.pick} revealed />
        <Verdict item={miss.question} right={null} />
        <div className="pager">
          <button type="button" disabled={at === 0} onClick={() => step(-1)}><kbd>←</kbd> Back</button>
          <button type="button" disabled={at === misses.length - 1} onClick={() => step(1)}>Next <kbd>→</kbd></button>
        </div>
      </>
    );
  }
  const total = result.ids.length;
  const minutes = Math.round((result.finishedAt - result.startedAt) / 60_000);
  return (
    <>
      <h1 className={result.passed ? 'good' : 'bad'}>{result.passed ? '✓ Passed' : '✗ Failed'}</h1>
      <p className="score">{Math.round((result.score / total) * 100)}%</p>
      <p className="lead">{result.score} of {total} right, {passMark(total)} needed. {minutes} of {EXAM_MINUTES} minutes used.</p>
      <table>
        <thead><tr><th>Domain</th><th>Right</th><th>Share</th></tr></thead>
        <tbody>
          {DOMAINS.map((d) => {
            const { right, total: n } = result.domains[d.id];
            return (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td>{right} of {n}</td>
                <td>{n ? <><meter min={0} max={n} value={right} aria-hidden="true" /> {Math.round((right / n) * 100)}%</> : 'none drawn'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="actions">
        {misses.length > 0 && (
          <button type="button" className="primary" onClick={() => step(1)}>Review {misses.length} misses <kbd>Enter</kbd></button>
        )}
        <button type="button" onClick={onClose}>All mocks <kbd>Esc</kbd></button>
      </div>
    </>
  );
}
