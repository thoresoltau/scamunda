import { describe, expect, it } from 'vitest';
import { SEED } from '../content/bank';
import { EXAM_QUESTIONS, quotas } from './blueprint';
import { drawExam, passMark } from './exam';
import { dueIds, empty, estimate, finishExam, parseProgress, record, streak } from './progress';
import { DAY, review } from './srs';

const NOW = new Date('2026-06-10T12:00:00').getTime();
const byId = new Map(SEED.map((q) => [q.id, q]));
const id = SEED[0]!.id;

describe('blueprint', () => {
  it('distributes 60 questions and needs 39 to pass', () => {
    expect(quotas()).toEqual({ bpmn: 22, dmn: 7, forms: 3, connectors: 3, workers: 15, lifecycle: 10 });
    expect(passMark(EXAM_QUESTIONS)).toBe(39);
  });
});

describe('graveyard', () => {
  it('releases a card after two due correct answers in a row', () => {
    const missed = review(undefined, false, NOW)!;
    const once = review(missed, true, NOW)!;
    expect(once).toMatchObject({ streak: 1, due: NOW + DAY });
    expect(review(once, true, NOW + DAY)).toBeNull();
  });

  it('ignores a correct answer before the card is due', () => {
    const once = review(review(undefined, false, NOW)!, true, NOW)!;
    expect(review(once, true, NOW + 1000)).toBe(once);
  });

  it('starts over after another miss', () => {
    const once = review(review(undefined, false, NOW)!, true, NOW)!;
    expect(review(once, false, NOW + DAY)).toEqual({ streak: 0, due: NOW + DAY, misses: 2 });
  });
});

describe('mock exam', () => {
  it('draws by quota and prefers questions not seen recently', () => {
    // Arrange
    const recent = new Set(drawExam(SEED, new Set(), NOW).ids);

    // Act
    const { ids } = drawExam(SEED, recent, NOW);

    // Assert
    expect(new Set(ids).size).toBe(60);
    expect(ids.filter((i) => byId.get(i)!.domain === 'dmn')).toHaveLength(7);
    expect(ids.filter((i) => byId.get(i)!.domain === 'dmn' && !recent.has(i))).toHaveLength(7);
  });

  it('scores once, sends misses to the graveyard and caps the finish time at the deadline', () => {
    // Arrange
    const exam = drawExam(SEED, new Set(), NOW);
    exam.picks = exam.ids.map((i, n) => (n < 39 ? byId.get(i)!.options.findIndex((o) => o.correct) : null));

    // Act
    const done = finishExam({ ...empty(), exam }, exam.deadline + DAY);

    // Assert
    expect(done.exams[0]).toMatchObject({ score: 39, passed: true, finishedAt: exam.deadline });
    expect(dueIds(done, exam.deadline)).toHaveLength(21);
    expect(finishExam(done, NOW)).toBe(done);
  });
});

describe('progress', () => {
  it('counts unseen questions as a blind guess', () => {
    expect(estimate(empty())).toBeCloseTo(0.25);
  });

  it('keeps the streak alive until the day is over', () => {
    const p = record(record(empty(), id, true, NOW - 2 * DAY), id, true, NOW - DAY);
    expect(streak(p, NOW)).toBe(2);
    expect(streak(p, NOW + DAY)).toBe(0);
  });

  it('survives an export and import round trip with a running exam', () => {
    const p = { ...record(empty(), id, false, NOW), exam: drawExam(SEED, new Set(), NOW) };
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
  });

  it.each([
    ['not json', 'Not valid JSON'],
    ['{"version":2}', 'Not a progress file'],
    [JSON.stringify({ ...empty(), answers: { x: { right: 'many' } } }), 'Not a progress file'],
    [JSON.stringify({ ...empty(), custom: [{ id: 'x' }] }), 'Custom questions are invalid'],
  ])('refuses %s', (text, message) => {
    expect(() => parseProgress(text)).toThrow(message);
  });

  it('drops a running exam whose questions no longer exist', () => {
    const exam = drawExam(SEED, new Set(), NOW);
    exam.ids[0] = 'deleted-question';
    expect(parseProgress(JSON.stringify({ ...empty(), exam })).exam).toBeNull();
  });
});
