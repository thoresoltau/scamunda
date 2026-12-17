import { describe, expect, it } from 'vitest';
import { DOMAINS, quotas } from '../lib/blueprint';
import { checkFix, runFeel } from '../lib/feel';
import { customErrors, FIXES, inDomain, questionErrors, SEED, TRAPS } from './bank';

const items = [...SEED, ...TRAPS];

/** feelin deviates from Camunda's FEEL here. The quiz follows the 8.8 docs. */
const FEELIN_DIFFERS = new Set(['feel-duration-div', 'feel-mixed-tz']);

describe('question bank', () => {
  it('matches the schema with unique ids across all files', () => {
    expect(questionErrors(items)).toEqual([]);
    const ids = [...items, ...FIXES].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('can fill every mock quota with room to spare', () => {
    const want = quotas();
    for (const { id } of DOMAINS) expect(inDomain(SEED, id).length, id).toBeGreaterThanOrEqual(want[id] * 1.5);
  });

  it('does not give answers away by length', () => {
    const longest = SEED.filter((q) => {
      const right = q.options.find((o) => o.correct)!.text.length;
      return q.options.every((o) => o.correct || o.text.length < right);
    });
    expect(longest.length / SEED.length).toBeLessThan(0.45);
  });

  it('keeps prose free of option letters, em dashes and semicolons', () => {
    const bad = [...items, ...FIXES].flatMap((i) => {
      const options = 'options' in i ? i.options.flatMap((o) => [o.text, o.why]) : [];
      const question = 'question' in i ? i.question : '';
      return [i.scenario, question, i.trap, i.reality, ...options]
        .filter((t) => /—|;|\b[Oo]ption [A-D1-4]\b/.test(t))
        .map((t) => `${i.id}: ${t}`);
    });
    expect(bad).toEqual([]);
  });

  it('points every target at an existing diagram node or code line', () => {
    for (const q of items) {
      for (const { target } of q.options) {
        if (!target) continue;
        if (q.diagram) expect(q.diagram.nodes.map((n) => n.id), q.id).toContain(target);
        else expect(Number(target), q.id).toBeLessThanOrEqual(q.code?.split('\n').length ?? 0);
      }
      for (const e of q.diagram?.edges ?? []) {
        expect(q.diagram!.nodes.map((n) => n.id), q.id).toEqual(expect.arrayContaining([e.from, e.to]));
      }
    }
  });

  it('rejects custom questions with a taken id or two correct options', () => {
    // Arrange
    const taken = SEED[0]!;
    const twoRight = { ...taken, id: 'my-question', options: taken.options.map((o) => ({ ...o, correct: true })) };

    // Act
    const errors = [customErrors([taken]), customErrors([twoRight]), customErrors([{ id: 'x' }])];

    // Assert
    expect(errors[0]).toEqual([`${taken.id}: id already exists`]);
    expect(errors[1]).toEqual(['my-question: needs exactly 1 correct option, has 4']);
    expect(errors[2]!.length).toBeGreaterThan(0);
  });
});

describe('FEEL content', () => {
  it.each(FIXES.map((f) => [f.id, f] as const))('%s: solution passes, broken version does not', (_, fix) => {
    expect(checkFix(fix, fix.solution).map((c) => c.outcome)).toEqual(
      fix.cases.map((c) => expect.objectContaining({ ok: true, value: c.expected })),
    );
    expect(checkFix(fix, fix.broken).every((c) => c.pass)).toBe(false);
  });

  const evaluable = TRAPS.filter((q) => q.question.startsWith('What is the result in Camunda'));
  it.each(evaluable.map((q) => [q.id, q] as const))('%s: engine agrees with the marked answer', (id, q) => {
    const outcome = runFeel(q.code!, {});
    const right = q.options.find((o) => o.correct)!.text;
    const agrees = outcome.ok && outcome.text === right;
    expect(agrees, outcome.ok ? outcome.text : outcome.error).toBe(!FEELIN_DIFFERS.has(id));
  });

  it.each([
    ['get or else(null, 3)', '3'],
    ['get or else(missing.name, "x")', '"x"'],
    ['is defined(missing)', 'false'],
    ['is empty([])', 'true'],
  ])('supplies the Camunda built-in %s', (expression, text) => {
    expect(runFeel(expression, {})).toMatchObject({ ok: true, text });
  });
});
