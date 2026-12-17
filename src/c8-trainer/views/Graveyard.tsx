import { useRef, useState } from 'react';
import { Runner } from '../components/Runner';
import { itemMap } from '../content/bank';
import { dueIds, getProgress, useProgress } from '../lib/progress';
import { go, useNow } from '../lib/route';
import type { Item } from '../lib/types';
import { useKeys } from '../lib/useKeys';

function dueItems(): Item[] {
  const p = getProgress();
  const items = itemMap(p.custom);
  return dueIds(p, Date.now()).map((id) => items.get(id)!);
}

const inHours = (ms: number) => (ms <= 0 ? 'due now' : `due in ${Math.ceil(ms / 3_600_000)} h`);

export function Graveyard({ arg }: { arg?: string }) {
  return arg === 'review' ? <Review /> : <List />;
}

function Review() {
  const p = useProgress();
  const due = dueIds(p, useNow()).length;
  useKeys({ escape: () => go('graveyard') });
  return (
    <>
      <div className="exam-bar">
        <strong>Graveyard review</strong>
        <span>{due} due</span>
        <a href="#/graveyard">Back to the list <kbd>Esc</kbd></a>
      </div>
      <Runner
        getPool={dueItems}
        done={<><h1>Nothing due</h1><p className="lead">Cards you got right once come back a day later. <a href="#/graveyard">See the list</a></p></>}
      />
    </>
  );
}

function List() {
  const p = useProgress();
  const now = useNow();
  const list = useRef<HTMLUListElement>(null);
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const items = itemMap(p.custom);
  const graves = Object.entries(p.graveyard)
    .flatMap(([id, grave]) => (items.has(id) ? [{ item: items.get(id)!, grave }] : []))
    .sort((a, b) => a.grave.due - b.grave.due);
  const due = graves.filter((g) => g.grave.due <= now).length;

  const move = (by: number) => {
    const cards = [...(list.current?.querySelectorAll('button') ?? [])];
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    cards[at < 0 ? 0 : Math.min(cards.length - 1, Math.max(0, at + by))]?.focus();
  };
  const flip = (id: string) => setFlipped((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const review = () => due > 0 && go('graveyard/review');
  useKeys({ j: () => move(1), k: () => move(-1), arrowdown: () => move(1), arrowup: () => move(-1), r: review, enter: review });

  if (!graves.length) {
    return <><h1>Graveyard</h1><p className="lead">Empty. Every question you miss lands here and stays until you get it right twice in a row. <a href="#/drill">Go and miss some</a></p></>;
  }
  return (
    <>
      <h1>Graveyard</h1>
      <p className="lead">{graves.length} buried, {due} due. Right twice in a row, a day apart, and a card is gone.</p>
      <button type="button" className="primary" disabled={!due} onClick={review}>Review {due} due <kbd>R</kbd></button>
      <p className="hint"><kbd>J</kbd> <kbd>K</kbd> move, <kbd>Space</kbd> flip</p>
      <ul className="graves" ref={list}>
        {graves.map(({ item, grave }) => {
          const open = flipped.has(item.id);
          return (
            <li key={item.id}>
              <button type="button" aria-expanded={open} onClick={() => flip(item.id)}>
                <small>{item.topic}, missed {grave.misses}x, {grave.streak} of 2 right, {inHours(grave.due - now)}</small>
                <span><b>The trap</b> {item.trap}</span>
                {open && <span className="reality"><b>The Zeebe reality</b> {item.reality}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
