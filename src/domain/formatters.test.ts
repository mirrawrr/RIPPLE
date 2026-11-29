import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STALE_THRESHOLD_MONTHS } from '../config/constants';
import {
  computeObservationAge,
  formatClassLabel,
  formatObservationAge,
  formatQuantity,
  formatReferencePeriod,
} from './formatters';

describe('computeObservationAge', () => {
  it('same day is zero', () => {
    expect(computeObservationAge('2024-06-30', '2024-06-30')).toEqual({
      years: 0, months: 0, totalMonths: 0, stale: false,
    });
  });
  it('whole years and months', () => {
    const a = computeObservationAge('2022-12-31', '2025-03-31');
    expect([a.years, a.months, a.totalMonths]).toEqual([2, 3, 27]);
  });
  it('day before the day-of-month is an incomplete month', () => {
    expect(computeObservationAge('2024-01-15', '2024-02-14').totalMonths).toBe(0);
    expect(computeObservationAge('2024-01-15', '2024-02-15').totalMonths).toBe(1);
  });
  it('month-end clamps to the analysis month length', () => {
    expect(computeObservationAge('2023-01-31', '2023-02-28').totalMonths).toBe(1);
    expect(computeObservationAge('2023-01-31', '2023-02-27').totalMonths).toBe(0);
  });
  it('leap day end', () => {
    expect(computeObservationAge('2024-02-29', '2025-02-28').totalMonths).toBe(12);
    expect(computeObservationAge('2024-02-29', '2024-03-28').totalMonths).toBe(0);
    expect(computeObservationAge('2024-02-29', '2024-03-29').totalMonths).toBe(1);
  });
  it('stale only strictly above the threshold', () => {
    expect(STALE_THRESHOLD_MONTHS).toBe(12);
    const at12 = computeObservationAge('2024-01-10', '2025-01-10');
    expect(at12.totalMonths).toBe(12);
    expect(at12.stale).toBe(false);
    const at13 = computeObservationAge('2024-01-10', '2025-02-10');
    expect(at13.totalMonths).toBe(13);
    expect(at13.stale).toBe(true);
  });
  it('future end date gives zero, not stale', () => {
    expect(computeObservationAge('2026-01-01', '2025-01-01')).toEqual({
      years: 0, months: 0, totalMonths: 0, stale: false,
    });
  });
  it('rejects invalid dates', () => {
    for (const bad of ['2023-02-29', '2024-13-01', '2024-1-01', 'abc', '', '2024-00-10']) {
      expect(() => computeObservationAge(bad, '2025-01-01')).toThrow(RangeError);
      expect(() => computeObservationAge('2025-01-01', bad)).toThrow(RangeError);
    }
  });
});

describe('formatObservationAge', () => {
  it('uses the literal template', () => {
    expect(formatObservationAge({ years: 2, months: 3 })).toBe(
      'reference period ended 2 years and 3 months before the analysis date',
    );
    expect(formatObservationAge({ years: 1, months: 1 })).toBe(
      'reference period ended 1 years and 1 months before the analysis date',
    );
    expect(formatObservationAge({ years: 0, months: 0 })).toBe(
      'reference period ended 0 years and 0 months before the analysis date',
    );
  });
  it('requirements.md contains the template', () => {
    const req = readFileSync(
      '.kiro/specs/ripple-hormuz-intelligence-terminal/requirements.md',
      'utf8',
    );
    expect(req).toContain('reference period ended N years and M months before the analysis date');
  });
});

describe('formatReferencePeriod', () => {
  it('formats start to end', () => {
    expect(formatReferencePeriod({ start: '2025-01-01', end: '2025-06-30' })).toBe('2025-01-01 to 2025-06-30');
  });
});

describe('formatQuantity', () => {
  it('passes the unit through and groups thousands', () => {
    expect(formatQuantity(20000000, 'barrels per day')).toBe('20,000,000 barrels per day');
    expect(formatQuantity(1234.5678, 'Mt per year (x)')).toBe('1,234.5678 Mt per year (x)');
  });
  it('does not round', () => {
    expect(formatQuantity(0.1, 'u')).toBe('0.1 u');
    expect(formatQuantity(17.123456, 'u')).toBe('17.123456 u');
  });
  it('normalises negative zero and rejects non-finite', () => {
    expect(formatQuantity(-0, 'u')).toBe('0 u');
    for (const v of [NaN, Infinity, -Infinity]) expect(() => formatQuantity(v, 'u')).toThrow(RangeError);
  });
});

describe('formatClassLabel', () => {
  it('accepts the four labels', () => {
    for (const l of ['Historical', 'Hypothetical', 'Calculated', 'Illustrative'] as const) {
      expect(formatClassLabel(l)).toBe(l);
    }
  });
  it('rejects others at runtime and type level', () => {
    // @ts-expect-error not a Class_Label
    expect(() => formatClassLabel('Forecast')).toThrow(RangeError);
    // @ts-expect-error case matters
    expect(() => formatClassLabel('historical')).toThrow(RangeError);
  });
});

describe('purity', () => {
  it('sources use no Date.now, new Date() or Math.random', () => {
    for (const f of ['formatters.ts', 'observationAge.ts']) {
      const src = readFileSync(`src/domain/${f}`, 'utf8');
      expect(src).not.toMatch(/Date\.now|Math\.random|new Date\(\s*\)/);
    }
  });
});
