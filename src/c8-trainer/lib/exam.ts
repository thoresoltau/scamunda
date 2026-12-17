import { DOMAINS, EXAM_MINUTES, PASS_RATIO, quotas, type DomainId } from './blueprint';
import { shuffle } from './shuffle';
import type { Question } from './types';

export interface ExamSheet {
  ids: string[];
  /** Per question: display position -> index into question.options. Stored so a reload keeps the order. */
  orders: number[][];
  /** Per question: index into question.options, or null. */
  picks: (number | null)[];
  startedAt: number;
}

export interface ActiveExam extends ExamSheet {
  flags: number[];
  position: number;
  deadline: number;
}

export interface ExamResult extends ExamSheet {
  finishedAt: number;
  score: number;
  passed: boolean;
  domains: Record<DomainId, { right: number; total: number }>;
}

export const passMark = (total: number): number => Math.ceil(total * PASS_RATIO - 1e-9);

/** Blueprint-weighted draw. Questions from `recent` are used only when a domain runs out of others. */
export function drawExam(pool: Question[], recent: ReadonlySet<string>, now: number): ActiveExam {
  const want = quotas();
  const drawn = DOMAINS.flatMap(({ id }) => {
    const candidates = shuffle(pool.filter((q) => q.domain === id));
    candidates.sort((a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)));
    return candidates.slice(0, want[id]);
  });
  const questions = shuffle(drawn);
  return {
    ids: questions.map((q) => q.id),
    orders: questions.map(() => shuffle([0, 1, 2, 3])),
    picks: questions.map(() => null),
    flags: [],
    position: 0,
    startedAt: now,
    deadline: now + EXAM_MINUTES * 60_000,
  };
}

export const isRight = (question: Question | undefined, pick: number | null): boolean =>
  pick !== null && question?.options[pick]?.correct === true;

export function scoreExam(exam: ActiveExam, byId: ReadonlyMap<string, Question>, now: number): ExamResult {
  const domains = Object.fromEntries(DOMAINS.map((d) => [d.id, { right: 0, total: 0 }])) as ExamResult['domains'];
  let score = 0;
  exam.ids.forEach((id, i) => {
    const question = byId.get(id);
    if (!question) return;
    const tally = domains[question.domain];
    tally.total++;
    if (isRight(question, exam.picks[i] ?? null)) {
      tally.right++;
      score++;
    }
  });
  const { ids, orders, picks, startedAt, deadline } = exam;
  return {
    ids, orders, picks, startedAt, domains, score,
    finishedAt: Math.min(now, deadline),
    passed: score >= passMark(ids.length),
  };
}
