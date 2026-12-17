import { evaluate, unaryTest } from 'feelin';

export interface FeelEvalResult {
  ok: boolean;
  value: unknown;
  formatted: string;
  warnings: string[];
  error?: string;
}

function normalizeFeelValue(val: unknown, sortObjectKeys = false): unknown {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => normalizeFeelValue(item, sortObjectKeys));

  if (val instanceof Date) {
    return val.toISOString();
  }

  const obj = val as Record<string, unknown>;
  if (typeof obj.iso === 'string') {
    return obj.iso;
  }
  if (
    typeof obj.toString === 'function' &&
    obj.constructor &&
    obj.constructor.name !== 'Object'
  ) {
    const str = obj.toString();
    if (str !== '[object Object]') return str;
  }

  const keys = sortObjectKeys ? Object.keys(obj).sort() : Object.keys(obj);
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    out[k] = normalizeFeelValue(obj[k], sortObjectKeys);
  }
  return out;
}

export function formatFeelValue(val: unknown): string {
  const normalized = normalizeFeelValue(val, false);
  if (normalized === null || normalized === undefined) return 'null';
  if (typeof normalized === 'string') return JSON.stringify(normalized);
  if (typeof normalized === 'number' || typeof normalized === 'boolean') {
    return String(normalized);
  }
  return JSON.stringify(normalized, null, 2);
}

export function deepEqualFeel(actual: unknown, expected: unknown): boolean {
  const a = normalizeFeelValue(actual, true);
  const b = normalizeFeelValue(expected, true);
  return JSON.stringify(a) === JSON.stringify(b);
}

export function evalFeelExpression(
  expression: string,
  context: Record<string, unknown>,
  mode: 'expression' | 'unary' = 'expression'
): FeelEvalResult {
  const trimmed = expression.trim().replace(/^=\s*/, '');
  if (!trimmed) {
    return {
      ok: false,
      value: null,
      formatted: 'null',
      warnings: [],
      error: 'Empty FEEL expression.',
    };
  }

  try {
    const res =
      mode === 'unary'
        ? unaryTest(trimmed, context)
        : evaluate(trimmed, context);

    const warnings = (res.warnings ?? []).map((w) => w.message);
    const normalized = normalizeFeelValue(res.value, false);
    return {
      ok: true,
      value: normalized,
      formatted: formatFeelValue(normalized),
      warnings,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      value: null,
      formatted: 'ERROR',
      warnings: [],
      error: msg,
    };
  }
}
