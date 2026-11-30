/**
 * Exposure ranking (Req 8.2, 8.3, 11.3, 11.4; design Properties 14 and 15). Pure.
 *
 * Inputs are typed as `ExposureResult` only. A Qualitative_Dependency has no numeric value and
 * is a different type, so it cannot enter a ranked or chart model (Req 8.3, 11.4).
 */
import { TOP_N_EXPOSURE } from '../config/constants';
import type { ExposureResult } from '../engine/types';

// Fixed locale so ordering never depends on the runtime's default locale.
const NAME_COLLATOR = new Intl.Collator('en');

function codeUnitCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function numericIndex(result: ExposureResult): number | undefined {
  const v = result.scenarioExposureIndex;
  return v.status === 'calculated' && Number.isFinite(v.value) ? v.value : undefined;
}

function compareExposure(a: ExposureResult, b: ExposureResult): number {
  const av = numericIndex(a) as number;
  const bv = numericIndex(b) as number;
  if (av !== bv) return bv - av > 0 ? 1 : -1; // descending index
  return (
    NAME_COLLATOR.compare(a.economyName, b.economyName) || // ascending name
    codeUnitCompare(a.economyName, b.economyName) ||
    codeUnitCompare(a.economyId, b.economyId) // final deterministic tiebreak
  );
}

/**
 * Rank one commodity's exposure results: descending index, ties by ascending economyName
 * (then economyId), at most `limit` entries. Not-calculable or non-finite entries are
 * excluded. Never adds, copies or modifies entries; the input is not mutated.
 */
export function rankExposure(
  results: readonly ExposureResult[],
  limit: number = TOP_N_EXPOSURE,
): ExposureResult[] {
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError(`limit must be a non-negative integer, received ${String(limit)}`);
  }
  return results
    .filter((r) => numericIndex(r) !== undefined)
    .sort(compareExposure)
    .slice(0, limit);
}

/**
 * Rank each commodity independently. Keys are preserved; commodities are never combined.
 * An entry whose commodityId differs from its key is dropped, never moved to another commodity.
 */
export function rankExposureByCommodity(
  exposureByCommodity: Readonly<Record<string, readonly ExposureResult[]>>,
  limit: number = TOP_N_EXPOSURE,
): Record<string, ExposureResult[]> {
  const out: Record<string, ExposureResult[]> = {};
  for (const [commodityId, results] of Object.entries(exposureByCommodity)) {
    out[commodityId] = rankExposure(
      results.filter((r) => r.commodityId === commodityId),
      limit,
    );
  }
  return out;
}
