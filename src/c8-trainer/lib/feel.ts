import {
  evaluate, FeelDate, FeelDateTime, FeelDuration, FeelFunction, FeelTime, isFunction, isRange, toFeel,
} from 'feelin';
import type { FeelFix } from './types';

export type FeelOutcome = { ok: true; value: unknown; text: string; warnings: string[] } | { ok: false; error: string };

const isNull = (value: unknown) => value === null || value === undefined;

/** Camunda built-ins that plain feelin does not ship. Names from the 8.8 built-in function docs. */
const CAMUNDA_BUILT_INS = {
  'get or else': new FeelFunction((value: unknown, fallback: unknown) => (isNull(value) ? fallback : value), ['value', 'default']),
  'is defined': new FeelFunction((value: unknown) => !isNull(value), ['value']),
  'is empty': new FeelFunction((list: unknown) => (Array.isArray(list) ? list.length === 0 : null), ['list']),
};

export function runFeel(expression: string, context: Record<string, unknown>): FeelOutcome {
  try {
    const { value, warnings } = evaluate(expression.replace(/^\s*=/, ''), { ...CAMUNDA_BUILT_INS, ...context });
    return { ok: true, value, text: show(value), warnings: warnings.map((w) => w.message) };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/** Prints a result as a FEEL literal. */
export function show(value: unknown): string {
  if (isNull(value)) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (value instanceof FeelDate) return `date("${toFeel(value)}")`;
  if (value instanceof FeelDateTime) return `date and time("${toFeel(value)}")`;
  if (value instanceof FeelTime) return `time("${toFeel(value)}")`;
  if (value instanceof FeelDuration) return `duration("${toFeel(value)}")`;
  if (isFunction(value)) return 'function';
  if (isRange(value)) return 'range';
  if (typeof value === 'object') {
    return `{${Object.entries(value as object).map(([k, v]) => `${k}: ${show(v)}`).join(', ')}}`;
  }
  return String(value);
}

/** Expected values are written as plain JSON, so compare the printed form. */
export const checkFix = (fix: FeelFix, expression: string) =>
  fix.cases.map(({ context, expected }) => {
    const outcome = runFeel(expression, context);
    return { context, expected: show(expected), outcome, pass: outcome.ok && outcome.text === show(expected) };
  });
