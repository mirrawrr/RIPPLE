/**
 * Property 14: Exposure ranking order and truncation (Task 7.4).
 *
 * For all lists of ExposureResult values for one commodity, the ranked list is sorted by descending
 * scenarioExposureIndex with ties broken by ascending alphabetical economyName, contains at most 5
 * entries, and never contains an entry whose economyId was not present in the input (no fabrication).
 *
 * The expected ranking is computed by an independent reference comparator written in this file.
 * It mirrors the documented rule of src/domain/ranking.ts:
 *   1. calculated and finite values only;
 *   2. value descending;
 *   3. name ascending by Intl.Collator('en').compare;
 *   4. then name ascending by UTF-16 code-unit order;
 *   5. then economyId ascending by UTF-16 code-unit order (final deterministic tiebreak);
 *   then slice to TOP_N_EXPOSURE.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TOP_N_EXPOSURE } from '../../src/config/constants';
import { rankExposure, rankExposureByCommodity } from '../../src/domain/ranking';
import type { CalculatedValue, ExposureResult } from '../../src/engine/types';

const COMMODITY = 'crude-oil';
const COLLATOR = new Intl.Collator('en');

const ID_POOL = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'GGG', 'HHH', 'III', 'JJJ'];
const NAME_POOL = ['Alpha', 'alpha', 'Beta', 'Économie', 'Zeta', 'Economie', 'Zèta'];
const VALUE_POOL = [0, 12.5, 50, 100];

const arbValue: fc.Arbitrary<CalculatedValue> = fc.oneof(
  { weight: 5, arbitrary: fc.constantFrom(...VALUE_POOL).map((value): CalculatedValue => ({ status: 'calculated', value, unit: 'percent' })) },
  { weight: 3, arbitrary: fc.double({ min: 0, max: 100, noNaN: true }).map((value): CalculatedValue => ({ status: 'calculated', value, unit: 'percent' })) },
  { weight: 1, arbitrary: fc.constantFrom(Number.NaN, Infinity, -Infinity).map((value): CalculatedValue => ({ status: 'calculated', value, unit: 'percent' })) },
  { weight: 3, arbitrary: fc.constant<CalculatedValue>({ status: 'not-calculable', missingInputs: ['x'] }) },
);

const arbResult = (commodityId: string = COMMODITY): fc.Arbitrary<ExposureResult> =>
  fc.record({
    economyId: fc.constantFrom(...ID_POOL),
    economyName: fc.constantFrom(...NAME_POOL),
    commodityId: fc.constant(commodityId),
    scenarioExposureIndex: arbValue,
  });

const arbResults = fc.array(arbResult(), { maxLength: 25 });

const finiteValue = (r: ExposureResult): number | undefined =>
  r.scenarioExposureIndex.status === 'calculated' && Number.isFinite(r.scenarioExposureIndex.value)
    ? r.scenarioExposureIndex.value
    : undefined;

const codeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function referenceCompare(a: ExposureResult, b: ExposureResult): number {
  const av = finiteValue(a) as number;
  const bv = finiteValue(b) as number;
  if (av !== bv) return av > bv ? -1 : 1;
  return (
    COLLATOR.compare(a.economyName, b.economyName) ||
    codeUnit(a.economyName, b.economyName) ||
    codeUnit(a.economyId, b.economyId)
  );
}

function reference(input: readonly ExposureResult[]): ExposureResult[] {
  return input
    .filter((r) => finiteValue(r) !== undefined)
    .sort(referenceCompare)
    .slice(0, TOP_N_EXPOSURE);
}

const key = (r: ExposureResult): string => JSON.stringify([r.economyId, r.economyName, finiteValue(r)]);

describe('Property 14: exposure ranking order and truncation', () => {
  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('matches the independent reference ranking (descending value, name then id tie-breaks)', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        const out = rankExposure(input);
        const ref = reference(input);
        expect(out.length).toBe(ref.length);
        out.forEach((r, i) => expect(r).toBe(ref[i]));
      }),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('keeps consecutive entries in descending value with ascending name/id tie-breaks', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        const out = rankExposure(input);
        for (let i = 0; i + 1 < out.length; i++) {
          const a = out[i];
          const b = out[i + 1];
          const av = finiteValue(a) as number;
          const bv = finiteValue(b) as number;
          expect(av).toBeGreaterThanOrEqual(bv);
          if (av === bv) {
            const n = COLLATOR.compare(a.economyName, b.economyName);
            expect(n).toBeLessThanOrEqual(0);
            if (n === 0) {
              expect(codeUnit(a.economyName, b.economyName)).toBeLessThanOrEqual(0);
              if (a.economyName === b.economyName) {
                expect(codeUnit(a.economyId, b.economyId)).toBeLessThanOrEqual(0);
              }
            }
          }
        }
      }),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('returns min(TOP_N_EXPOSURE, calculated finite inputs) entries and never pads', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        const eligible = input.filter((r) => finiteValue(r) !== undefined).length;
        expect(rankExposure(input).length).toBe(Math.min(TOP_N_EXPOSURE, eligible));
      }),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('never fabricates: every output entry is an input object and no object repeats', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        const out = rankExposure(input);
        const inputSet = new Set<ExposureResult>(input);
        const ids = new Set(input.map((r) => r.economyId));
        for (const r of out) {
          expect(inputSet.has(r)).toBe(true);
          expect(ids.has(r.economyId)).toBe(true);
        }
        expect(new Set(out).size).toBe(out.length);
      }),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('does not mutate the input array or its elements', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        const snapshot = structuredClone(input);
        const refs = [...input];
        const out = rankExposure(input);
        expect(input).toEqual(snapshot);
        input.forEach((r, i) => expect(r).toBe(refs[i]));
        const clone = structuredClone(out);
        out.forEach((r, i) => expect(r).toEqual(clone[i]));
      }),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('excludes not-calculable and non-finite entries; all not-calculable gives empty output', () => {
    fc.assert(
      fc.property(arbResults, (input) => {
        for (const r of rankExposure(input)) {
          expect(r.scenarioExposureIndex.status).toBe('calculated');
          expect(finiteValue(r)).toBeDefined();
        }
      }),
    );
    fc.assert(
      fc.property(
        fc.array(
          arbResult().map((r): ExposureResult => ({
            ...r,
            scenarioExposureIndex: { status: 'not-calculable', missingInputs: ['x'] },
          })),
          { maxLength: 15 },
        ),
        (input) => {
          expect(rankExposure(input)).toEqual([]);
        },
      ),
    );
  });

  // Feature: ripple-hormuz-intelligence-terminal, Property 14
  // **Validates: Requirements 8.2, 11.3**
  it('is independent of input order', () => {
    fc.assert(
      fc.property(
        arbResults.chain((input) =>
          fc.tuple(fc.constant(input), fc.shuffledSubarray(input, { minLength: input.length, maxLength: input.length })),
        ),
        ([input, permuted]) => {
          expect(permuted.length).toBe(input.length);
          expect(rankExposure(permuted).map(key)).toEqual(rankExposure(input).map(key));
        },
      ),
    );
  });
});

describe('Supporting Requirement 8.2: per-commodity ranking independence', () => {
  // Supports Requirements 8.2 (not Property 14 core)
  it('rankExposureByCommodity equals rankExposure per list and never crosses commodities', () => {
    const commodities = ['crude-oil', 'lng', 'lpg'];
    fc.assert(
      fc.property(
        fc.tuple(...commodities.map((c) => fc.array(arbResult(c), { maxLength: 15 }))),
        (lists) => {
          const byCommodity: Record<string, ExposureResult[]> = {};
          commodities.forEach((c, i) => (byCommodity[c] = lists[i]));
          const out = rankExposureByCommodity(byCommodity);
          expect(Object.keys(out)).toEqual(commodities);
          commodities.forEach((c, i) => {
            const expected = rankExposure(lists[i]);
            expect(out[c].length).toBe(expected.length);
            out[c].forEach((r, j) => {
              expect(r).toBe(expected[j]);
              expect(r.commodityId).toBe(c);
            });
          });
        },
      ),
    );
  });
});
