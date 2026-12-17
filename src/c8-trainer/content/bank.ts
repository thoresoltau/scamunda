import Ajv from 'ajv';
import type { DomainId } from '../lib/blueprint';
import type { FeelFix, Item, Question } from '../lib/types';
import fixes from './feel-fixes.json';
import schema from './question.schema.json';
import challenges from './challenges.json';

const files = import.meta.glob<Question[]>('./questions/*.json', { eager: true, import: 'default' });

export const SEED: Question[] = Object.values(files).flat();
export const TRAPS = challenges as Question[];
export const FIXES = fixes as unknown as FeelFix[];

const BUILT_IN_IDS = new Set([...SEED, ...TRAPS, ...FIXES].map((i) => i.id));
const validate = new Ajv({ allErrors: true }).compile<Question[]>(schema);

/** Schema plus the rules JSON Schema cannot express. Returns readable errors, empty when valid. */
export function questionErrors(data: unknown, takenIds: ReadonlySet<string> = new Set()): string[] {
  if (!validate(data)) {
    return (validate.errors ?? []).map((e) => {
      const extra = 'additionalProperty' in e.params ? ` (${e.params.additionalProperty})` : '';
      return `${e.instancePath || '/'} ${e.message}${extra}`;
    });
  }
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const q of data) {
    const right = q.options.filter((o) => o.correct).length;
    if (right !== 1) errors.push(`${q.id}: needs exactly 1 correct option, has ${right}`);
    if (new Set(q.options.map((o) => o.text)).size !== 4) errors.push(`${q.id}: duplicate option text`);
    if (seen.has(q.id) || takenIds.has(q.id)) errors.push(`${q.id}: id already exists`);
    seen.add(q.id);
  }
  return errors;
}

export const customErrors = (data: unknown): string[] => questionErrors(data, BUILT_IN_IDS);

export const allQuestions = (custom: Question[]): Question[] => [...SEED, ...custom];

export function itemMap(custom: Question[]): Map<string, Item> {
  return new Map([...SEED, ...custom, ...TRAPS, ...FIXES].map((i) => [i.id, i]));
}

export const inDomain = (questions: Question[], domain: DomainId): Question[] =>
  questions.filter((q) => q.domain === domain);
