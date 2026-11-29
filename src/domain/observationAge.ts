import { STALE_THRESHOLD_MONTHS } from '../config/constants';

/** Observation_Age (glossary, Req 12.8) with the Stale_Threshold flag (Req 12.9). */
export interface ObservationAge {
  years: number;
  months: number;
  totalMonths: number;
  /** True only when totalMonths strictly exceeds STALE_THRESHOLD_MONTHS. */
  stale: boolean;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Parses a real calendar date in YYYY-MM-DD form. Throws RangeError otherwise. */
export function parseIsoDate(value: string): { year: number; month: number; day: number } {
  const m = typeof value === 'string' ? ISO_DATE.exec(value) : null;
  if (!m) throw new RangeError(`Invalid ISO date: ${String(value)}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return { year, month, day };
}

/**
 * Whole calendar months from the reference period end to the Analysis_Date.
 * A month is complete when the analysis day-of-month is at least the end
 * day-of-month, with the end day clamped to the length of the analysis month
 * (so 31 Jan to 28 Feb is 1 month). If the end date is after the analysis
 * date the age is 0 months and not stale. Invalid dates throw RangeError.
 */
export function computeObservationAge(
  referencePeriodEnd: string,
  analysisDate: string,
  staleThresholdMonths: number = STALE_THRESHOLD_MONTHS,
): ObservationAge {
  const end = parseIsoDate(referencePeriodEnd);
  const now = parseIsoDate(analysisDate);
  let total = (now.year - end.year) * 12 + (now.month - end.month);
  if (now.day < Math.min(end.day, daysInMonth(now.year, now.month))) total -= 1;
  const totalMonths = Math.max(0, total);
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    totalMonths,
    stale: totalMonths > staleThresholdMonths,
  };
}
