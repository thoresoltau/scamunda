import { useEffect, useRef, useState } from 'react';
import { HUB_FROM_TRAINER_HREF } from '../shared/routes';
import { Dialog } from './components/Dialog';
import { dismissNotice, dueIds, finishExam, update, useNotice, useProgress } from './lib/progress';
import { clock, go, useNow, useRoute } from './lib/route';
import { useKeys } from './lib/useKeys';
import { Bank } from './views/Bank';
import { Challenges } from './views/Challenges';
import { Dashboard } from './views/Dashboard';
import { Drill } from './views/Drill';
import { Exam } from './views/Exam';
import { Graveyard } from './views/Graveyard';

const VIEWS = [
  { id: '', label: 'Dashboard', key: 'h' },
  { id: 'drill', label: 'Drill', key: 'd' },
  { id: 'exam', label: 'Mock exam', key: 'm' },
  { id: 'challenges', label: 'Challenges', key: 'c' },
  { id: 'graveyard', label: 'Graveyard', key: 'g' },
  { id: 'bank', label: 'Bank and data', key: 'b' },
];

/** "g" then a letter. Runs in the capture phase so that "g d" does not also answer D. */
function useGoKeys(): void {
  const armedAt = useRef(0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]')) return;
      if (document.activeElement?.matches('input, textarea, select')) return;
      const key = event.key.toLowerCase();
      const armed = Date.now() - armedAt.current < 1500;
      armedAt.current = 0;
      if (armed) {
        const view = VIEWS.find((v) => v.key === key);
        if (!view) return;
        event.preventDefault();
        go(view.id);
      } else if (key === 'g') {
        event.preventDefault();
        armedAt.current = Date.now();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

const KEYS: [string, string][] = [
  ['1 to 4, A to D', 'Answer'],
  ['Enter', 'Next question, or the main button of a page'],
  ['Space', 'Reveal the answer, flip a graveyard card'],
  ['F, W', 'Drill: next domain, weakest areas'],
  ['← →, F, S', 'Mock: move, flag, submit'],
  ['T, Q, X', 'Challenges: traps, FEEL quiz, sandbox'],
  ['E, Esc', 'FEEL: edit the expression, leave the field'],
  ['J, K, R', 'Graveyard: move, start the review'],
  ...VIEWS.map((v): [string, string] => [`G ${v.key.toUpperCase()}`, v.label]),
];

export function App() {
  const [view = '', arg] = useRoute();
  const p = useProgress();
  const notice = useNotice();
  const now = useNow();
  const [help, setHelp] = useState(false);
  const deadline = p.exam?.deadline;
  useGoKeys();
  useKeys({ '?': () => setHelp(true) });

  useEffect(() => {
    if (deadline !== undefined && now >= deadline) update((old) => finishExam(old, Date.now()));
  }, [now, deadline]);

  const badge: Record<string, string> = {
    graveyard: String(dueIds(p, now).length || ''),
    exam: deadline === undefined ? '' : clock(deadline - now),
  };
  return (
    <div className="app">
      <header>
        <a className="hub-back" href={HUB_FROM_TRAINER_HREF}>← Trainer-Auswahl</a>
        <a className="brand" href="#/"><i aria-hidden="true" /> c8 trainer</a>
        <nav aria-label="Main">
          {VIEWS.map((v) => (
            <a key={v.id} href={`#/${v.id}`} aria-current={v.id === view ? 'page' : undefined}>
              {v.label} {badge[v.id] && <b>{badge[v.id]}</b>} <kbd>G {v.key.toUpperCase()}</kbd>
            </a>
          ))}
        </nav>
        <button type="button" className="quiet" onClick={() => setHelp(true)}>All keys <kbd>?</kbd></button>
      </header>
      <main>
        {notice && <p role="alert" className="notice">{notice} <button type="button" onClick={dismissNotice}>Dismiss</button></p>}
        {view === 'drill' ? <Drill arg={arg} />
          : view === 'exam' ? <Exam />
          : view === 'challenges' ? <Challenges arg={arg} />
          : view === 'graveyard' ? <Graveyard key={arg} arg={arg} />
          : view === 'bank' ? <Bank />
          : <Dashboard />}
      </main>
      {help && (
        <Dialog title="Keys" onClose={() => setHelp(false)}>
          <dl className="keys">{KEYS.map(([key, what]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{what}</dd></div>)}</dl>
          <button type="button" className="primary" autoFocus onClick={() => setHelp(false)}>Close <kbd>Esc</kbd></button>
        </Dialog>
      )}
    </div>
  );
}
