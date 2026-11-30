import { describe, expect, it } from 'vitest';
import type { ExposureResult } from '../engine/types';
import { rankExposure, rankExposureByCommodity } from './ranking';

const ex = (
  economyId: string,
  economyName: string,
  value: number | null,
  commodityId = 'oil',
): ExposureResult => ({
  economyId,
  economyName,
  commodityId,
  scenarioExposureIndex:
    value === null
      ? { status: 'not-calculable', missingInputs: ['x'] }
      : { status: 'calculated', value, unit: 'percent' },
});

const ids = (r: ExposureResult[]) => r.map((e) => e.economyId);

describe('rankExposure', () => {
  it('sorts by descending index', () => {
    expect(ids(rankExposure([ex('a', 'A', 1), ex('b', 'B', 3), ex('c', 'C', 2)]))).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('breaks ties by ascending economyName, then economyId', () => {
    const r = rankExposure([ex('3', 'Zed', 5), ex('2', 'Alpha', 5), ex('1', 'Alpha', 5)]);
    expect(ids(r)).toEqual(['1', '2', '3']);
  });

  it('caps at 5 and never pads', () => {
    const many = Array.from({ length: 8 }, (_, i) => ex(`e${i}`, `N${i}`, i));
    expect(rankExposure(many)).toHaveLength(5);
    expect(rankExposure(many.slice(0, 2))).toHaveLength(2);
    expect(rankExposure([])).toEqual([]);
  });

  it('excludes not-calculable and non-finite entries', () => {
    const r = rankExposure([ex('a', 'A', null), ex('b', 'B', NaN), ex('c', 'C', Infinity), ex('d', 'D', 0)]);
    expect(ids(r)).toEqual(['d']);
  });

  it('is independent of input order', () => {
    const base = [ex('a', 'A', 2), ex('b', 'B', 2), ex('c', 'C', 9), ex('d', 'D', 1)];
    const expected = ids(rankExposure(base));
    const perms = [[3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]];
    for (const p of perms) expect(ids(rankExposure(p.map((i) => base[i]!)))).toEqual(expected);
  });

  it('does not mutate input and returns the same object references', () => {
    const input = [ex('a', 'A', 1), ex('b', 'B', 2)];
    const snapshot = [...input];
    const out = rankExposure(input);
    expect(input).toEqual(snapshot);
    expect(input[0]).toBe(snapshot[0]);
    expect(out[0]).toBe(input[1]);
    expect(out[1]).toBe(input[0]);
  });

  it('passes values through unchanged (no normalisation)', () => {
    const out = rankExposure([ex('a', 'A', 80), ex('b', 'B', 70)]);
    expect(out.map((e) => e.scenarioExposureIndex)).toEqual([
      { status: 'calculated', value: 80, unit: 'percent' },
      { status: 'calculated', value: 70, unit: 'percent' },
    ]);
  });

  it('validates limit', () => {
    expect(rankExposure([ex('a', 'A', 1)], 0)).toEqual([]);
    expect(() => rankExposure([], -1)).toThrow(RangeError);
    expect(() => rankExposure([], 1.5)).toThrow(RangeError);
    expect(() => rankExposure([], NaN)).toThrow(RangeError);
  });

  it('rejects qualitative dependency records at the type level', () => {
    const qualitative = {
      economyId: 'q',
      commodityId: 'oil',
      description: 'documented dependency',
    };
    // Compile-time check only; the function is never called.
    const typeCheckOnly = () => {
      // @ts-expect-error a Qualitative_Dependency is not an ExposureResult
      rankExposure([qualitative]);
    };
    expect(typeCheckOnly).toBeTypeOf('function');
  });
});

describe('rankExposureByCommodity', () => {
  it('ranks each commodity independently and keeps keys', () => {
    const oil = [ex('a', 'A', 1), ex('b', 'B', 2)];
    const lng = [ex('c', 'C', 9, 'lng'), ex('d', 'D', 8, 'lng')];
    const out = rankExposureByCommodity({ oil, lng });
    expect(Object.keys(out)).toEqual(['oil', 'lng']);
    expect(ids(out.oil!)).toEqual(['b', 'a']);
    expect(ids(out.lng!)).toEqual(['c', 'd']);
  });

  it('drops entries whose commodityId does not match their key', () => {
    const out = rankExposureByCommodity({ oil: [ex('a', 'A', 1), ex('x', 'X', 50, 'lng')] });
    expect(ids(out.oil!)).toEqual(['a']);
  });
});
