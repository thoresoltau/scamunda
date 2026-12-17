import Ajv from 'ajv';
import { useSyncExternalStore } from 'react';
import { allQuestions, customErrors, itemMap } from '../content/bank';
import { DOMAINS, type DomainId } from './blueprint';
import { isRight, scoreExam, type ActiveExam, type ExamResult } from './exam';
import { review, type Grave } from './srs';
import type { Question } from './types';

export interface Answer {
  right: number;
  wrong: number;
  last: boolean;
  at: number;
}

export interface Progress {
  version: 1;
  answers: Record<string, Answer>;
  graveyard: Record<string, Grave>;
  /** Local calendar days (YYYY-MM-DD) with at least one answer, ascending. */
  days: string[];
  exams: ExamResult[];
  exam: ActiveExam | null;
  custom: Question[];
}

const KEY = 'c8-trainer';
const GUESS = 0.25;

export const empty = (): Progress => ({
  version: 1, answers: {}, graveyard: {}, days: [], exams: [], exam: null, custom: [],
});

/* ---------- pure updates ---------- */

export const localDay = (at: number): string => new Date(at).toLocaleDateString('sv-SE');

export function record(p: Progress, id: string, right: boolean, now: number): Progress {
  const old = p.answers[id] ?? { right: 0, wrong: 0 };
  const { [id]: grave, ...graveyard } = p.graveyard;
  const next = review(grave, right, now);
  const day = localDay(now);
  return {
    ...p,
    answers: {
      ...p.answers,
      [id]: { right: old.right + Number(right), wrong: old.wrong + Number(!right), last: right, at: now },
    },
    graveyard: next ? { ...graveyard, [id]: next } : graveyard,
    days: p.days.includes(day) ? p.days : [...p.days, day].sort(),
  };
}

export function finishExam(p: Progress, now: number): Progress {
  if (!p.exam) return p;
  const byId = new Map(allQuestions(p.custom).map((q) => [q.id, q]));
  const result = scoreExam(p.exam, byId, now);
  const answered = result.ids.reduce(
    (state, id, i) => record(state, id, isRight(byId.get(id), result.picks[i] ?? null), result.finishedAt),
    p,
  );
  return { ...answered, exam: null, exams: [...p.exams, result] };
}

/* ---------- derived numbers ---------- */

/** Expected score in a domain: latest answer per question, unseen ones count as a blind guess. */
export function mastery(p: Progress, domain: DomainId): number {
  const questions = allQuestions(p.custom).filter((q) => q.domain === domain);
  const sum = questions.reduce((acc, q) => {
    const answer = p.answers[q.id];
    return acc + (answer ? Number(answer.last) : GUESS);
  }, 0);
  return questions.length ? sum / questions.length : 0;
}

export const estimate = (p: Progress): number =>
  DOMAINS.reduce((sum, d) => sum + (mastery(p, d.id) * d.weight) / 100, 0);

export const weakest = (p: Progress): DomainId[] =>
  DOMAINS.map((d) => ({ id: d.id, m: mastery(p, d.id) }))
    .sort((a, b) => a.m - b.m)
    .slice(0, 2)
    .map((d) => d.id);

/** Consecutive days up to today. Yesterday still counts, today is not over yet. */
export function streak(p: Progress, now: number): number {
  const days = new Set(p.days);
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(localDay(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (days.has(localDay(cursor.getTime()))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

export function dueIds(p: Progress, now: number): string[] {
  const known = itemMap(p.custom);
  return Object.entries(p.graveyard)
    .filter(([id, g]) => g.due <= now && known.has(id))
    .sort(([, a], [, b]) => a.due - b.due)
    .map(([id]) => id);
}

/* ---------- import / export ---------- */

const num = { type: 'number' };
const obj = (properties: Record<string, object>) => ({
  type: 'object', properties, required: Object.keys(properties),
});
const list = (items: object) => ({ type: 'array', items });
const pick = { type: ['integer', 'null'], minimum: 0, maximum: 3 };
const sheet = {
  ids: list({ type: 'string' }),
  orders: list({ ...list({ type: 'integer', minimum: 0, maximum: 3 }), minItems: 4, maxItems: 4, uniqueItems: true }),
  picks: list(pick),
  startedAt: num,
};
const tallies = obj(Object.fromEntries(DOMAINS.map((d) => [d.id, obj({ right: num, total: num })])));

const validate = new Ajv({ allErrors: true, allowUnionTypes: true }).compile<Progress>(
  obj({
    version: { const: 1 },
    answers: { type: 'object', additionalProperties: obj({ right: num, wrong: num, last: { type: 'boolean' }, at: num }) },
    graveyard: { type: 'object', additionalProperties: obj({ streak: num, due: num, misses: num }) },
    days: list({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
    exams: list(obj({ ...sheet, finishedAt: num, score: num, passed: { type: 'boolean' }, domains: tallies })),
    exam: { ...obj({ ...sheet, flags: list(num), position: num, deadline: num }), type: ['object', 'null'] },
    custom: list({ type: 'object' }),
  }),
);

/** Parses exported or stored JSON. Throws with a readable message and never returns half-valid data. */
export function parseProgress(text: string): Progress {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error('Not valid JSON.', { cause: error });
  }
  if (!validate(data)) {
    const first = validate.errors?.[0];
    throw new Error(`Not a progress file: ${first?.instancePath || '/'} ${first?.message}`);
  }
  const broken = customErrors(data.custom);
  if (broken.length) throw new Error(`Custom questions are invalid: ${broken[0]}`);
  const { exam } = data;
  const known = new Set(allQuestions(data.custom).map((q) => q.id));
  // A running exam is only resumable if every question still exists and the sheet is consistent.
  const resumable =
    exam !== null &&
    exam.ids.length > 0 &&
    exam.ids.every((id) => known.has(id)) &&
    exam.orders.length === exam.ids.length &&
    exam.picks.length === exam.ids.length &&
    Number.isInteger(exam.position) && exam.position >= 0 && exam.position < exam.ids.length;
  return { ...data, exam: resumable ? exam : null };
}

/* ---------- store ---------- */

let state: Progress = empty();
let notice: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): void {
  const raw = localStorage.getItem(KEY);
  if (raw === null) return;
  try {
    state = parseProgress(raw);
  } catch (error) {
    const backup = `${KEY}-corrupt-${Date.now()}`;
    localStorage.setItem(backup, raw);
    notice = `Stored progress was unreadable (${(error as Error).message}) It is kept in localStorage under "${backup}".`;
  }
}

export function update(change: (p: Progress) => Progress): void {
  state = change(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    notice = 'The browser refused to save your progress (storage full or blocked). Export it before you close this tab.';
  }
  emit();
}

export function dismissNotice(): void {
  notice = null;
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getProgress = (): Progress => state;
export const useProgress = (): Progress => useSyncExternalStore(subscribe, getProgress);
export const useNotice = (): string | null => useSyncExternalStore(subscribe, () => notice);

if (typeof localStorage !== 'undefined' && typeof window !== 'undefined') {
  load();
  // Another tab wrote: take its state instead of overwriting it with ours on the next answer.
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) return;
    if (event.newValue === null) state = empty();
    else load();
    emit();
  });
}
