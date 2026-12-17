import { allQuestions, inDomain } from '../content/bank';
import { DOMAINS, PASS_RATIO } from '../lib/blueprint';
import { dueIds, estimate, mastery, streak, useProgress, type Progress } from '../lib/progress';
import { go, useNow } from '../lib/route';
import { useKeys } from '../lib/useKeys';

const READY = 0.75;
const percent = (x: number) => `${Math.round(x * 100)}%`;

function verdict(score: number, p: Progress): [string, string] {
  const last = p.exams.at(-1);
  if (score >= READY && last?.passed) return ['Ready', 'Book the slot before you forget it all again.'];
  if (score >= READY) return ['Almost ready', last ? 'The numbers are fine, your last mock was not. Pass one.' : 'The numbers are fine. Now prove it in a mock.'];
  if (score >= PASS_RATIO) return ['Borderline', 'A pass on a good day. Do not plan on good days.'];
  return ['Not ready', 'Unseen questions count as a blind guess, so just keep answering.'];
}

function nextStep(p: Progress, due: number, score: number): [string, string] {
  if (p.exam) return ['Resume the mock exam', 'exam'];
  if (due) return [`Review ${due} due in the graveyard`, 'graveyard/review'];
  if (score >= READY) return ['Take a mock exam', 'exam'];
  return Object.keys(p.answers).length ? ['Drill your weakest areas', 'drill/weakest'] : ['Start drilling', 'drill'];
}

export function Dashboard() {
  const p = useProgress();
  const now = useNow();
  const score = estimate(p);
  const due = dueIds(p, now).length;
  const days = streak(p, now);
  const last = p.exams.at(-1);
  const [status, comment] = verdict(score, p);
  const [label, path] = nextStep(p, due, score);
  const questions = allQuestions(p.custom);
  useKeys({ enter: () => go(path) });

  return (
    <>
      <section className="readiness" aria-labelledby="readiness">
        <h1 id="readiness">Exam readiness: {status}</h1>
        <p className="score">{percent(score)}</p>
        <p className="lead">Estimated exam score. {comment}</p>
        <div className="track" aria-hidden="true">
          <div style={{ width: percent(score) }} />
          <span style={{ left: percent(PASS_RATIO) }}>65% to pass</span>
        </div>
        <button type="button" className="primary" onClick={() => go(path)}>{label} <kbd>Enter</kbd></button>
      </section>
      <dl className="stats">
        <div><dt>Streak</dt><dd>{days} {days === 1 ? 'day' : 'days'}</dd></div>
        <div><dt>Seen</dt><dd>{questions.filter((q) => p.answers[q.id]).length} of {questions.length}</dd></div>
        <div><dt>Graveyard</dt><dd>{Object.keys(p.graveyard).length}, {due} due</dd></div>
        <div><dt>Last mock</dt><dd>{last ? `${percent(last.score / last.ids.length)}, ${last.passed ? 'passed' : 'failed'}` : 'none yet'}</dd></div>
      </dl>
      <section aria-labelledby="domains">
        <h2 id="domains">Domains</h2>
        <p className="hint legend"><i className="cell right">✓</i> last answer right <i className="cell wrong">✗</i> last answer wrong <i className="cell" /> not seen</p>
        <ul className="domains">
          {DOMAINS.map((d) => {
            const own = inDomain(questions, d.id);
            const right = own.filter((q) => p.answers[q.id]?.last).length;
            const wrong = own.filter((q) => p.answers[q.id]?.last === false).length;
            return (
              <li key={d.id}>
                <a href={`#/drill/${d.id}`}>{d.name}</a>
                <span className="weight">{d.weight}% of the exam</span>
                <strong>{percent(mastery(p, d.id))}</strong>
                <div className="cells" role="img" aria-label={`${right} right, ${wrong} wrong, ${own.length - right - wrong} not seen`}>
                  {own.map((q) => {
                    const a = p.answers[q.id];
                    return <i key={q.id} title={q.topic} className={`cell ${a ? (a.last ? 'right' : 'wrong') : ''}`}>{a && (a.last ? '✓' : '✗')}</i>;
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
