import { describe, expect, it } from 'vitest';
import { deepEqualFeel, evalFeelExpression, formatFeelValue } from '../lib/feel';

describe('FEEL Evaluator Wrapper (feelin)', () => {
  it('evaluates 1-based and negative indexing with leading "=" stripped', () => {
    const res = evalFeelExpression('=[items[0], items[1], items[-1]]', {
      items: ['a', 'b', 'c'],
    });
    expect(res.ok).toBe(true);
    expect(res.value).toEqual([null, 'a', 'c']);
  });

  it('surfaces FEEL null-propagation warnings on arithmetic with null', () => {
    const res = evalFeelExpression('total - discount > 50', { total: 100 });
    expect(res.ok).toBe(true);
    expect(res.value).toBeNull();
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('supports DMN unary tests mode', () => {
    expect(evalFeelExpression('[10..50)', { '?': 50 }, 'unary').value).toBe(false);
    expect(evalFeelExpression('[10..50]', { '?': 50 }, 'unary').value).toBe(true);
    expect(evalFeelExpression('not("US", "CA")', { '?': null }, 'unary').value).toBe(true);
  });

  it('handles empty expressions and syntax errors cleanly', () => {
    expect(evalFeelExpression('   ', {}).ok).toBe(false);
    const bad = evalFeelExpression('if a then', { a: true });
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
  });

  it('formats and compares FEEL values accurately (including key-order invariance)', () => {
    expect(formatFeelValue(null)).toBe('null');
    expect(formatFeelValue('ok')).toBe('"ok"');
    expect(deepEqualFeel([1, 2], [1, 2])).toBe(true);
    expect(deepEqualFeel([1, 2], [1, 3])).toBe(false);
    expect(deepEqualFeel({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(
      deepEqualFeel(
        [{ value: 'u1', label: 'Ada' }],
        [{ label: 'Ada', value: 'u1' }]
      )
    ).toBe(true);
  });
});
