import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLASS_LABELS,
  COMMODITY_SCOPES,
  APP_MODES,
  COMMODITY_SCOPE_ERROR_MESSAGE,
  CONTROL_LABELS,
  HYPOTHETICAL_REDUCTION_STATEMENT,
  DEFAULT_APP_MODE,
  DEMO_ANNOUNCEMENT_PREFIX,
  DEMO_BANNER_RETURN_LABEL,
  DEMO_BANNER_TEXT,
  DEMO_BRIEF_FOOTER,
  DEMO_BRIEF_HEADER,
  DEMO_DATASET_KIND,
  DEMO_DATA_NOTICE,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_DOCUMENT_TITLE_PREFIX,
  DEMO_FICTIONAL_MARKER,
  DEMO_FORBIDDEN_SOURCE_NAMES,
  DEMO_ID_PREFIX,
  DEMO_MARKER,
  DEMO_NO_QUALITATIVE_TEXT,
  DEMO_NO_SOURCE_TEXT,
  DEMO_REFERENCE_STATEMENT,
  DEMO_TITLE_PREFIX,
  DEMO_UNIT_MARKER,
  DEMO_VALUE_MULTIPLE,
  ILLUSTRATIVE_LABEL,
  MODE_ANNOUNCEMENTS,
  MODE_TOGGLE_LABELS,
  DURATION_RANGE,
  MAGNITUDE_RANGE,
  OLDER_PERIOD_NOTICE,
  QUALITATIVE_LABEL,
  REFERENCE_STATEMENT,
  SCENARIO_DEFAULTS,
  SCENARIO_EXPOSURE_DISCLAIMER,
  STALE_THRESHOLD_MONTHS,
  TAGLINE,
  TOP_N_EXPOSURE,
  COMMODITY_DISPLAY_LABELS,
  SOURCE_UNAVAILABLE_TEXT,
  DATASET_VERSION_UNAVAILABLE_TEXT,
  NO_VERIFIED_BASELINE_EXPLANATION,
  DEMO_DATA_LOADING_EXPLANATION,
  DEMO_DATA_ERROR_EXPLANATION,
  NO_VERIFIED_COUNTRY_DATA_TEXT,
  EVIDENCE_DEMO_GENERAL_INTRO,
  EVIDENCE_FOCUSED_ITEM_PREFIX,
  EVIDENCE_GENERAL_INTRO,
  EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
  EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
  EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
  EVIDENCE_LIMITATION_NO_PREDICTION,
  EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
  EVIDENCE_LIMITATION_NO_REROUTING,
  EVIDENCE_LIMITATION_STATIC_DATA,
  EVIDENCE_LIMITATION_SYNTHETIC_DATA,
  EVIDENCE_NEW_TAB_HINT,
  EVIDENCE_NONE_RECORDED,
  EVIDENCE_NOT_AVAILABLE_TEXT,
  EVIDENCE_NO_SOURCES_IN_DATASET_TEXT,
  EVIDENCE_PANEL_ID,
  EVIDENCE_PANEL_LABELS,
  EVIDENCE_SECTION_HEADINGS,
  EVIDENCE_SOURCES_LOADING_TEXT,
  EVIDENCE_SOURCE_FIELD_LABELS,
} from './constants';

const root = resolve(__dirname, '..', '..');
const requirements = readFileSync(
  join(root, '.kiro/specs/ripple-hormuz-intelligence-terminal/requirements.md'),
  'utf8',
);

const exactStrings: Record<string, [string, string]> = {
  TAGLINE: [TAGLINE, 'One event. A thousand consequences.'],
  REFERENCE_STATEMENT: [
    REFERENCE_STATEMENT,
    'Figures describe the stated reference period. They are not a claim about current conditions or current flows.',
  ],
  SCENARIO_EXPOSURE_DISCLAIMER: [
    SCENARIO_EXPOSURE_DISCLAIMER,
    'Simplified, illustrative dependency indicator. Not a prediction of supply loss, economic damage, or commodity price changes.',
  ],
  OLDER_PERIOD_NOTICE: [
    OLDER_PERIOD_NOTICE,
    'Older reference period - check it is still appropriate for your purpose.',
  ],
  QUALITATIVE_LABEL: [
    QUALITATIVE_LABEL,
    'Qualitative documented dependency - not quantified',
  ],
};

/** Demo strings long and distinctive enough to scan for hard-coded copies. */
const demoScanned: Record<string, [string, string]> = {
  DEMO_BANNER_TEXT: [
    DEMO_BANNER_TEXT,
    'ILLUSTRATIVE DEMO MODE - synthetic data and fictional assumptions. Not historical, not current, not a prediction.',
  ],
  DEMO_DATA_NOTICE: [
    DEMO_DATA_NOTICE,
    'Synthetic illustrative data for demonstration only. No Source_Record exists for these values. They are not Historical Observations and make no claim about any real flow, economy, or dependency.',
  ],
  DEMO_NO_SOURCE_TEXT: [DEMO_NO_SOURCE_TEXT, 'No Source_Record - synthetic illustrative value'],
  DEMO_REFERENCE_STATEMENT: [
    DEMO_REFERENCE_STATEMENT,
    'Demo figures have no reference period. They describe no real conditions, flows, or economies.',
  ],
  DEMO_BRIEF_HEADER: [
    DEMO_BRIEF_HEADER,
    'ILLUSTRATIVE DEMO BRIEF - synthetic data, not historical or predictive',
  ],
  DEMO_BRIEF_FOOTER: [
    DEMO_BRIEF_FOOTER,
    'End of illustrative demo brief. Every figure above is synthetic and fictional.',
  ],
  DEMO_NO_QUALITATIVE_TEXT: [
    DEMO_NO_QUALITATIVE_TEXT,
    'No qualitative dependencies are defined in the demo data.',
  ],
  DEMO_DOCUMENT_TITLE_PREFIX: [DEMO_DOCUMENT_TITLE_PREFIX, '[Illustrative demo] '],
  MODE_TOGGLE_TO_DEMO: [MODE_TOGGLE_LABELS.toDemo, 'Switch to Illustrative demo mode'],
  MODE_TOGGLE_TO_HISTORICAL: [MODE_TOGGLE_LABELS.toHistorical, 'Return to Historical mode'],
  MODE_ANNOUNCEMENT_DEMO: [
    MODE_ANNOUNCEMENTS.demo,
    'Illustrative demo mode on. Figures are synthetic and not historical.',
  ],
  MODE_ANNOUNCEMENT_HISTORICAL: [MODE_ANNOUNCEMENTS.historical, 'Historical mode on.'],
  DEMO_DATA_UNAVAILABLE_TEXT: [DEMO_DATA_UNAVAILABLE_TEXT, 'Demo data unavailable'],
};

/**
 * Demo strings checked for equality and presence in requirements.md but NOT scanned for
 * hard-coded copies: each is a short generic word or a prefix of a scanned string, so a
 * scan would give false positives (comments, other prefixes).
 */
const demoNotScanned: Record<string, [string, string]> = {
  ILLUSTRATIVE_LABEL: [ILLUSTRATIVE_LABEL, 'Illustrative'],
  DEMO_MARKER: [DEMO_MARKER, 'Illustrative demo'],
  DEMO_TITLE_PREFIX: [DEMO_TITLE_PREFIX, 'Illustrative demo - '],
  DEMO_ANNOUNCEMENT_PREFIX: [DEMO_ANNOUNCEMENT_PREFIX, 'Illustrative demo.'],
};

const design = readFileSync(
  join(root, '.kiro/specs/ripple-hormuz-intelligence-terminal/design.md'),
  'utf8',
);

describe('dataset availability texts', () => {
  it('SOURCE_UNAVAILABLE_TEXT is verbatim in requirements.md (Req 4.10)', () => {
    expect(SOURCE_UNAVAILABLE_TEXT).toBe('Source unavailable');
    expect(requirements).toContain(`"${SOURCE_UNAVAILABLE_TEXT}"`);
  });

  it('DATASET_VERSION_UNAVAILABLE_TEXT is verbatim in design.md (Error Handling; Req 12.11 states it without exact wording)', () => {
    expect(DATASET_VERSION_UNAVAILABLE_TEXT).toBe('Dataset version unavailable');
    expect(design).toContain(`"${DATASET_VERSION_UNAVAILABLE_TEXT}"`);
  });

  it('NO_VERIFIED_COUNTRY_DATA_TEXT is verbatim in design.md (Error Handling; Req 8.4 states it without exact wording)', () => {
    expect(NO_VERIFIED_COUNTRY_DATA_TEXT).toBe('No verified country-level data available for this commodity');
    expect(design).toContain(`"${NO_VERIFIED_COUNTRY_DATA_TEXT}"`);
  });
});

describe('unavailable-state explanations (Scenario Lab presentation)', () => {
  it('have the exact approved wording', () => {
    expect(NO_VERIFIED_BASELINE_EXPLANATION).toBe(
      'No verified baseline is loaded for this commodity, so this figure cannot be calculated.',
    );
    expect(DEMO_DATA_LOADING_EXPLANATION).toBe('The illustrative demo data is loading.');
    expect(DEMO_DATA_ERROR_EXPLANATION).toBe('The illustrative demo data could not be loaded.');
  });

  it('use no forbidden predictive or loss wording', () => {
    for (const s of [NO_VERIFIED_BASELINE_EXPLANATION, DEMO_DATA_LOADING_EXPLANATION, DEMO_DATA_ERROR_EXPLANATION]) {
      expect(s).not.toMatch(/loss|shortfall|at risk|predict|price/i);
    }
  });
});

describe('evidence panel texts (Req 10, 22.14)', () => {
  it('limitations have the exact approved wording', () => {
    expect(EVIDENCE_LIMITATION_STATIC_DATA).toBe(
      'Static historical data. Figures describe the stated reference periods, not current conditions.',
    );
    expect(EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION).toBe(
      'The disruption is a hypothetical percentage reduction in baseline transit flow, not measured capacity.',
    );
    expect(EVIDENCE_LIMITATION_NO_REROUTING).toBe('No rerouting, pipeline bypass or stock drawdown is modelled');
    expect(EVIDENCE_LIMITATION_NO_PRICE_MODELLING).toBe('No price or economic modelling.');
    expect(EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA).toBe('No live vessel data.');
    expect(EVIDENCE_LIMITATION_NO_PREDICTION).toBe('No prediction of events.');
    expect(EVIDENCE_LIMITATION_SYNTHETIC_DATA).toBe('Synthetic data: every demo value is invented for illustration.');
    expect(EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES).toBe(
      'Fictional economies: the demo economies do not exist and stand for no real country.',
    );
  });

  it('limitations cover each phrase of Req 10.8 and 22.14', () => {
    const all = [
      EVIDENCE_LIMITATION_STATIC_DATA,
      EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
      EVIDENCE_LIMITATION_NO_REROUTING,
      EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
      EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
      EVIDENCE_LIMITATION_NO_PREDICTION,
    ].join(' ');
    for (const phrase of [
      /static historical data/i,
      /hypothetical percentage reduction/i,
      /not measured capacity/i,
      /no rerouting/i,
      /stock drawdown/i,
      /pipeline bypass/i,
      /no price or economic modelling/i,
      /no live vessel data/i,
      /no prediction of events/i,
    ]) {
      expect(all).toMatch(phrase);
    }
    expect(EVIDENCE_LIMITATION_SYNTHETIC_DATA).toMatch(/synthetic data/i);
    expect(EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES).toMatch(/fictional economies/i);
    expect(requirements).toContain('"synthetic data" and "fictional economies"');
  });

  it('none-recorded, not-available and intro statements have the exact approved wording', () => {
    expect(EVIDENCE_NONE_RECORDED).toEqual({
      sources: 'No sources are recorded for this item.',
      assumptions: 'No assumptions are recorded for this item.',
      referencePeriods: 'No data reference periods are recorded for this item.',
    });
    expect(EVIDENCE_NO_SOURCES_IN_DATASET_TEXT).toBe('No sources are recorded in the loaded dataset.');
    expect(EVIDENCE_NOT_AVAILABLE_TEXT).toBe('not available');
    expect(EVIDENCE_NEW_TAB_HINT).toBe('opens in a new tab');
    expect(EVIDENCE_SOURCES_LOADING_TEXT).toBe('Loading sources');
    expect(EVIDENCE_GENERAL_INTRO).toBe('No item is focused. Showing the general modelling limitations and all sources.');
    expect(EVIDENCE_DEMO_GENERAL_INTRO).toBe('No item is focused. Showing the general modelling limitations.');
    expect(EVIDENCE_FOCUSED_ITEM_PREFIX).toBe('Evidence for:');
  });

  it('labels, headings and ids have the exact approved text', () => {
    expect(EVIDENCE_PANEL_LABELS).toEqual({
      panel: 'Evidence panel',
      open: 'Open evidence panel',
      close: 'Close evidence panel',
    });
    expect(EVIDENCE_PANEL_ID).toBe('evidence-panel');
    expect(EVIDENCE_SECTION_HEADINGS).toEqual({
      sources: 'Sources',
      assumptions: 'Assumptions',
      referencePeriods: 'Data reference periods',
      limitations: 'Modelling limitations',
    });
    expect(Object.values(EVIDENCE_SOURCE_FIELD_LABELS)).toEqual([
      'Publisher',
      'Title',
      'Publication date',
      'Data reference period',
      'Units',
      'Licence and attribution',
      'Verification status',
      'Source link',
    ]);
  });

  it('use no forbidden predictive wording and no "guaranteed" or "confirmed accurate"', () => {
    for (const s of [EVIDENCE_LIMITATION_STATIC_DATA, EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION, EVIDENCE_GENERAL_INTRO]) {
      expect(s).not.toMatch(/guaranteed|confirmed accurate|will |forecast/i);
    }
  });
});

const scanStrings: Record<string, string> = {
  EVIDENCE_LIMITATION_STATIC_DATA,
  EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
  EVIDENCE_LIMITATION_NO_REROUTING,
  EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
  EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
  EVIDENCE_LIMITATION_NO_PREDICTION,
  EVIDENCE_LIMITATION_SYNTHETIC_DATA,
  EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
  EVIDENCE_NO_SOURCES_IN_DATASET_TEXT,
  EVIDENCE_GENERAL_INTRO,
  EVIDENCE_DEMO_GENERAL_INTRO,
  EVIDENCE_NONE_RECORDED_SOURCES: EVIDENCE_NONE_RECORDED.sources,
  EVIDENCE_NONE_RECORDED_ASSUMPTIONS: EVIDENCE_NONE_RECORDED.assumptions,
  EVIDENCE_NONE_RECORDED_PERIODS: EVIDENCE_NONE_RECORDED.referencePeriods,
  NO_VERIFIED_BASELINE_EXPLANATION,
  DEMO_DATA_LOADING_EXPLANATION,
  DEMO_DATA_ERROR_EXPLANATION,
  SOURCE_UNAVAILABLE_TEXT,
  DATASET_VERSION_UNAVAILABLE_TEXT,
  ...Object.fromEntries(Object.entries(exactStrings).map(([k, [a]]) => [k, a])),
  ...Object.fromEntries(Object.entries(demoScanned).map(([k, [a]]) => [k, a])),
  CONTROL_LABEL_MAGNITUDE: CONTROL_LABELS.magnitudePercent,
  CONTROL_LABEL_DURATION: CONTROL_LABELS.durationDays,
  COMMODITY_SCOPE_ERROR_MESSAGE,
  HYPOTHETICAL_REDUCTION_STATEMENT,
};

describe('scenario control constants', () => {
  it('COMMODITY_SCOPES is exactly oil, lng, both', () => {
    expect([...COMMODITY_SCOPES]).toEqual(['oil', 'lng', 'both']);
  });

  it('numeric control labels equal their literals and appear verbatim in requirements.md', () => {
    expect(CONTROL_LABELS.magnitudePercent).toBe(
      'Hypothetical percentage reduction in baseline transit flow',
    );
    expect(CONTROL_LABELS.durationDays).toBe('Hypothetical duration (days)');
    expect(requirements).toContain(CONTROL_LABELS.magnitudePercent);
    expect(requirements).toContain(CONTROL_LABELS.durationDays);
  });

  it('COMMODITY_DISPLAY_LABELS has the exact approved display text', () => {
    expect(COMMODITY_DISPLAY_LABELS).toEqual({ oil: 'Crude oil', lng: 'LNG' });
  });

  it('commodity scope label and error message equal their literals', () => {
    expect(CONTROL_LABELS.commodityScope).toBe('Commodity scope');
    expect(COMMODITY_SCOPE_ERROR_MESSAGE).toBe(
      'Commodity scope must be one of oil, lng or both.',
    );
  });
});

describe('hypothetical-reduction statement (Req 5.8)', () => {
  it('equals the exact approved text', () => {
    expect(HYPOTHETICAL_REDUCTION_STATEMENT).toBe(
      'Disruption magnitude is a hypothetical percentage reduction in baseline transit flow, not a measured reduction in physical capacity. This scenario does not predict any event.',
    );
  });
});

describe('numeric constants', () => {
  it('has the specified defaults', () => {
    expect(SCENARIO_DEFAULTS).toEqual({
      magnitudePercent: 25,
      durationDays: 7,
      commodityScope: 'both',
    });
  });

  it('has the specified ranges as integers containing the defaults', () => {
    expect(MAGNITUDE_RANGE).toEqual({ min: 0, max: 100 });
    expect(DURATION_RANGE).toEqual({ min: 1, max: 365 });
    for (const v of [...Object.values(MAGNITUDE_RANGE), ...Object.values(DURATION_RANGE)]) {
      expect(Number.isInteger(v)).toBe(true);
    }
    expect(SCENARIO_DEFAULTS.magnitudePercent).toBeGreaterThanOrEqual(MAGNITUDE_RANGE.min);
    expect(SCENARIO_DEFAULTS.magnitudePercent).toBeLessThanOrEqual(MAGNITUDE_RANGE.max);
    expect(SCENARIO_DEFAULTS.durationDays).toBeGreaterThanOrEqual(DURATION_RANGE.min);
    expect(SCENARIO_DEFAULTS.durationDays).toBeLessThanOrEqual(DURATION_RANGE.max);
  });

  it('has the stale threshold and top-N', () => {
    expect(STALE_THRESHOLD_MONTHS).toBe(12);
    expect(TOP_N_EXPOSURE).toBe(5);
  });

  it('has the Class_Label names', () => {
    expect(CLASS_LABELS).toEqual({
      historical: 'Historical',
      hypothetical: 'Hypothetical',
      calculated: 'Calculated',
    });
  });
});

describe('exact strings', () => {
  for (const [name, [actual, expected]] of Object.entries(exactStrings)) {
    it(`${name} equals the expected literal and appears verbatim in requirements.md`, () => {
      expect(actual).toBe(expected);
      expect(requirements).toContain(actual);
    });
  }
});

describe('demo constants', () => {
  for (const [name, [actual, expected]] of [
    ...Object.entries(demoScanned),
    ...Object.entries(demoNotScanned),
  ]) {
    it(`${name} equals the expected literal and appears verbatim in requirements.md`, () => {
      expect(actual).toBe(expected);
      expect(requirements).toContain(actual);
    });
  }

  it('Return-to label is shared by the banner control and the Mode_Toggle', () => {
    expect(DEMO_BANNER_RETURN_LABEL).toBe(MODE_TOGGLE_LABELS.toHistorical);
  });

  it('has the App_Modes, default and demo content rule constants', () => {
    expect([...APP_MODES]).toEqual(['historical', 'demo']);
    expect(DEFAULT_APP_MODE).toBe('historical');
    expect(DEMO_ID_PREFIX).toBe('demo-');
    expect(DEMO_DATASET_KIND).toBe('illustrative-demo');
    expect(DEMO_FICTIONAL_MARKER).toBe('(fictional)');
    expect(DEMO_UNIT_MARKER).toBe('demo');
    expect(DEMO_VALUE_MULTIPLE).toBe(10);
    expect([...DEMO_FORBIDDEN_SOURCE_NAMES]).toEqual(['EIA', 'IEA', 'UNCTAD', 'Vortexa', 'Kpler', 'OPEC']);
    for (const name of DEMO_FORBIDDEN_SOURCE_NAMES) expect(requirements).toContain(name);
    expect(requirements).toContain(`\`${DEMO_ID_PREFIX}\``);
    expect(requirements).toContain(`"${DEMO_FICTIONAL_MARKER}"`);
  });

  it('keeps "Illustrative" out of the historical Class_Label set', () => {
    expect(Object.values(CLASS_LABELS)).not.toContain(ILLUSTRATIVE_LABEL);
  });
});

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full));
    else out.push(full);
  }
  return out;
}

describe('no hard-coded copies', () => {
  it('no other src file contains the exact strings', () => {
    const files = listSourceFiles(join(root, 'src')).filter(
      (f) =>
        !/[\\/]config[\\/]constants\.ts$/.test(f) &&
        !/\.test\.(ts|tsx)$/.test(f),
    );
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const [name, actual] of Object.entries(scanStrings)) {
        if (text.includes(actual)) offenders.push(`${f}: ${name}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
