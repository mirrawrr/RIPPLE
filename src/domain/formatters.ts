import { CLASS_LABELS, ILLUSTRATIVE_LABEL, type ClassLabel, type DemoClassLabel } from '../config/constants';
import type { ObservationAge } from './observationAge';

export { computeObservationAge, type ObservationAge } from './observationAge';

const GROUPED_NUMBER = new Intl.NumberFormat('en-US', {
  useGrouping: true,
  minimumFractionDigits: 0,
  maximumFractionDigits: 20,
});

/**
 * Number then unit, separated by one space. Locale is pinned to en-US
 * (comma thousands, point decimal). No rounding beyond double precision.
 * The unit passes through unchanged. Non-finite values throw RangeError.
 */
export function formatQuantity(value: number, unit: string): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError('formatQuantity requires a finite number');
  }
  const text = GROUPED_NUMBER.format(value === 0 ? 0 : value);
  return `${text} ${unit}`;
}

/** "YYYY-MM-DD to YYYY-MM-DD" (Analysis_Date/Build_Date use YYYY-MM-DD). */
export function formatReferencePeriod(period: { start: string; end: string }): string {
  return `${period.start} to ${period.end}`;
}

/** Req 12.8 template, literal for all values (no pluralisation). */
export function formatObservationAge(age: Pick<ObservationAge, 'years' | 'months'>): string {
  return `reference period ended ${age.years} years and ${age.months} months before the analysis date`;
}

const ALLOWED_LABELS: readonly string[] = [...Object.values(CLASS_LABELS), ILLUSTRATIVE_LABEL];

/** Returns the Class_Label text. Rejects any other value at runtime. */
export function formatClassLabel(label: ClassLabel | DemoClassLabel): string {
  if (!ALLOWED_LABELS.includes(label as string)) {
    throw new RangeError(`Invalid Class_Label: ${String(label)}`);
  }
  return label;
}
