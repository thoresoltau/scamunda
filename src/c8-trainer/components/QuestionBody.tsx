import { useEffect, useRef } from 'react';
import { DOMAINS } from '../lib/blueprint';
import type { Item, Question } from '../lib/types';
import { BpmnDiagram, type Hotspot } from './BpmnDiagram';

const LETTERS = 'abcd';

/** "1".."4" and "a".."d" mapped to an index into question.options. */
export const answerKeys = (order: number[], pick: (option: number) => void) =>
  Object.fromEntries(order.flatMap((option, i) => [
    [String(i + 1), () => pick(option)],
    [LETTERS[i]!, () => pick(option)],
  ]));

export function Meta({ item }: { item: Item }) {
  return (
    <p className="meta">
      <span>{DOMAINS.find((d) => d.id === item.domain)!.short}</span> {item.topic}
    </p>
  );
}

export function Verdict({ item, right }: { item: Item; right: boolean | null }) {
  return (
    <div className="verdict">
      {right !== null && <p className={right ? 'result good' : 'result bad'}>{right ? '✓ Right' : '✗ Wrong'}</p>}
      <dl>
        <dt>The trap</dt>
        <dd>{item.trap}</dd>
        <dt>The Zeebe reality</dt>
        <dd>{item.reality}</dd>
      </dl>
      <a href={item.ref} target="_blank" rel="noreferrer">Read it in the 8.8 docs (new tab)</a>
    </div>
  );
}

/** Focusing the heading makes a screen reader start with the new question and keeps the single keys free. */
export function useHeadingFocus(key: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [key]);
  return ref;
}

interface Props {
  question: Question;
  order: number[];
  pick: number | null;
  revealed: boolean;
  onPick?: (option: number) => void;
}

export function QuestionBody({ question, order, pick, revealed, onPick }: Props) {
  const heading = useHeadingFocus(question.id);
  const stateOf = (index: number): Hotspot['state'] => {
    if (!revealed) return pick === index ? 'picked' : 'open';
    if (question.options[index]!.correct) return 'right';
    return pick === index ? 'wrong' : 'idle';
  };
  const hotspots: Hotspot[] = order.flatMap((index, i) => {
    const { target, text } = question.options[index]!;
    if (!target) return [];
    return [{
      target, badge: String(i + 1), label: `Answer ${i + 1}: ${text}`, state: stateOf(index),
      ...(onPick && !revealed && { onSelect: () => onPick(index) }),
    }];
  });

  return (
    <article className="question">
      <Meta item={question} />
      <p className="scenario">{question.scenario}</p>
      {question.diagram && <BpmnDiagram diagram={question.diagram} hotspots={hotspots} />}
      {question.code && <Code code={question.code} hotspots={hotspots} />}
      <h1 ref={heading} tabIndex={-1}>{question.question}</h1>
      <ol className="options">
        {order.map((index, i) => {
          const option = question.options[index]!;
          const state = stateOf(index);
          return (
            <li key={index} className={state}>
              <button type="button" disabled={revealed || !onPick} aria-pressed={pick === index} onClick={() => onPick?.(index)}>
                <kbd>{i + 1}</kbd>
                <span>{option.text}</span>
                {state === 'right' && <em>✓ correct</em>}
                {state === 'wrong' && <em>✗ your pick</em>}
              </button>
              {revealed && <p>{option.why}</p>}
            </li>
          );
        })}
      </ol>
    </article>
  );
}

function Code({ code, hotspots }: { code: string; hotspots: Hotspot[] }) {
  if (!hotspots.length) return <pre className="code" tabIndex={0}>{code}</pre>;
  return (
    <div className="code lines" role="group" aria-label="Source code">
      {code.split('\n').map((line, i) => {
        const spot = hotspots.find((h) => h.target === String(i + 1));
        const content = <><i>{i + 1}</i><code>{line || ' '}</code>{spot && <b aria-hidden="true">{spot.badge}</b>}</>;
        return spot?.onSelect
          ? <button key={i} type="button" className={`spot ${spot.state}`} aria-label={spot.label} onClick={spot.onSelect}>{content}</button>
          : <div key={i} className={spot ? `spot ${spot.state}` : undefined}>{content}</div>;
      })}
    </div>
  );
}
