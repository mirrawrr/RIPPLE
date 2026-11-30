import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLASS_LABELS,
  DEMO_ANNOUNCEMENT_PREFIX,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_MARKER,
  DEMO_NO_SOURCE_TEXT,
  DEMO_TITLE_PREFIX,
  ILLUSTRATIVE_LABEL,
  OLDER_PERIOD_NOTICE,
  SCENARIO_EXPOSURE_DISCLAIMER,
  SOURCE_UNAVAILABLE_TEXT,
} from '../config/constants';
import type { LoadedDataset } from '../data/loader';
import { DEMO_FILE, type DemoState } from '../data/demoLoader';
import { DemoDatasetSchema } from '../data/schema';
import { calculate, ENGINE_ASSUMPTIONS, FORMULAS } from '../engine';
import type { ActiveScenario } from '../engine/types';
import { mapDemoFlow, selectViewModel, type DemoReadyViewModel, type HistoricalViewModel } from './viewModel';

/* ---------- Fixtures ---------- */

const DEMO_JSON = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/demo/demo-dataset.json'), 'utf8'));
const demoData = DemoDatasetSchema.parse(DEMO_JSON);
const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
const IDLE: DemoState = { status: 'idle', file: DEMO_FILE };
const SCENARIO: ActiveScenario = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' };
const ANALYSIS_DATE = '2026-11-27';

const src = (id: string, title: string, status = 'verified') => ({
  id,
  publisher: 'Test Publisher',
  title,
  url: 'https://example.org/x',
  publicationDate: '2023-01-01',
  referencePeriodStart: '2022-01-01',
  referencePeriodEnd: '2022-12-31',
  unit: 'test-unit',
  retrievalDate: '2023-02-01',
  licence: 'Test licence',
  attributionRequirement: 'Test attribution',
  verificationStatus: status,
  verificationDate: '2023-02-02',
});

function curated(overrides: Partial<Record<keyof LoadedDataset, unknown[]>> = {}): LoadedDataset {
  return {
    datasets: [],
    chokepoints: [],
    commodities: [
      { id: 'oil', name: 'Test crude oil' },
      { id: 'lng', name: 'Test LNG' },
    ],
    economies: [
      { id: 'eco-1', name: 'Test Economy One' },
      { id: 'eco-2', name: 'Test Economy Two' },
    ],
    sourceRecords: [src('s-oil', 'Test Oil Source Title'), src('s-lng', 'Test LNG Source Title')],
    historicalObservations: [
      {
        id: 'obs-oil',
        datasetId: 'ds',
        chokepointId: 'cp',
        commodityId: 'oil',
        verificationStatus: 'verified',
        value: 2000,
        unit: 'test oil unit',
        timeBasis: 'per-day',
        referencePeriodStart: '2025-01-01',
        referencePeriodEnd: '2025-12-31',
        sourceRecordIds: ['s-oil'],
      },
      {
        id: 'obs-lng',
        datasetId: 'ds',
        chokepointId: 'cp',
        commodityId: 'lng',
        verificationStatus: 'verified',
        value: 36500,
        unit: 'test lng unit',
        timeBasis: 'per-year',
        referencePeriodStart: '2020-01-01',
        referencePeriodEnd: '2020-12-31',
        periodDayCount: { days: 366, referenceYear: 2020, isLeapYear: true },
        sourceRecordIds: ['s-lng'],
      },
    ],
    dependencyShares: [
      {
        id: 'share-oil-1',
        datasetId: 'ds',
        chokepointId: 'cp',
        commodityId: 'oil',
        economyId: 'eco-1',
        chokepointTransitImportSharePercent: 40,
        unit: 'percent',
        referencePeriod: { start: '2024-01-01', end: '2024-12-31' },
        verificationStatus: 'verified',
        sourceRecordIds: ['s-oil'],
      },
      {
        id: 'share-oil-2',
        datasetId: 'ds',
        chokepointId: 'cp',
        commodityId: 'oil',
        economyId: 'eco-2',
        chokepointTransitImportSharePercent: 60,
        unit: 'percent',
        referencePeriod: { start: '2024-01-01', end: '2024-12-31' },
        verificationStatus: 'verified',
        sourceRecordIds: ['s-oil'],
      },
    ],
    qualitativeDependencies: [],
    graphNodes: [],
    graphEdges: [],
    ...overrides,
  } as unknown as LoadedDataset;
}

const hist = (dataset: LoadedDataset, scenario = SCENARIO, demo: DemoState = IDLE): HistoricalViewModel =>
  selectViewModel({ mode: 'historical', dataset, demo, scenario, analysisDate: ANALYSIS_DATE });

const demoVm = (demo: DemoState = READY, scenario = SCENARIO, dataset = curated()) =>
  selectViewModel({ mode: 'demo', dataset, demo, scenario, analysisDate: ANALYSIS_DATE });

/** Every object that carries a `label` property is a displayed figure. */
function collectFigures(node: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) node.forEach((n) => collectFigures(n, out));
  else if (node && typeof node === 'object') {
    const rec = node as Record<string, unknown>;
    if ('label' in rec) out.push(rec);
    Object.values(rec).forEach((v) => collectFigures(v, out));
  }
  return out;
}

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => collectStrings(n, out));
  else if (node && typeof node === 'object') Object.values(node).forEach((v) => collectStrings(v, out));
  return out;
}

/* ---------- Historical branch ---------- */

describe('selectViewModel: historical branch', () => {
  it('derives titles, periods, ages, units, day counts, labels and evidence per commodity', () => {
    const vm = hist(curated());
    expect(vm.mode).toBe('historical');
    expect(Object.keys(vm.commodities)).toEqual(['oil', 'lng']);

    const oil = vm.commodities.oil;
    expect(oil.baseline.status).toBe('available');
    if (oil.baseline.status !== 'available') throw new Error('unreachable');
    expect(oil.baseline.label).toBe('Historical');
    expect(oil.baseline.sourceTitles).toEqual(['Test Oil Source Title']);
    expect(oil.baseline.referencePeriodText).toBe('2025-01-01 to 2025-12-31');
    expect(oil.baseline.observationAgeText).toBe(
      'reference period ended 0 years and 10 months before the analysis date',
    );
    expect(oil.baseline.olderPeriodNotice).toBeNull();
    expect(oil.baseline.unit).toBe('test oil unit');
    expect(oil.baseline.periodDayCount).toBeNull();
    expect(oil.baseline.evidence).toEqual({
      kind: 'historical-observation',
      recordId: 'obs-oil',
      sourceRecordIds: ['s-oil'],
    });
    expect(oil.baselineDailyFlow.label).toBe('Calculated');
    expect(oil.dailyReducedFlow.text).toBe('500 test oil unit per day');

    const lng = vm.commodities.lng;
    if (lng.baseline.status !== 'available') throw new Error('unreachable');
    expect(lng.baseline.periodDayCount).toMatchObject({ label: 'Hypothetical', days: 366, referenceYear: 2020 });
    expect(lng.baseline.olderPeriodNotice).toBe(OLDER_PERIOD_NOTICE);
    expect(lng.baselineDailyFlow.result).toEqual({ status: 'calculated', value: 36500 / 366, unit: 'test lng unit' });
    expect(vm.scenario.magnitude).toMatchObject({ label: 'Hypothetical', value: 25 });
    expect(vm.scenario.duration).toMatchObject({ label: 'Hypothetical', value: 7 });
  });

  it('passes the engine result through unchanged and never combines commodities', () => {
    const ds = curated();
    const vm = hist(ds);
    expect(Object.keys(vm.engine.perCommodity).sort()).toEqual(['lng', 'oil']);
    expect(vm.engine).toEqual(
      calculate({
        scenario: SCENARIO,
        flows: [
          { chokepointId: 'cp', commodityId: 'oil', baselineTransitFlow: 2000, unit: 'test oil unit', timeBasis: 'per-day' },
          {
            chokepointId: 'cp',
            commodityId: 'lng',
            baselineTransitFlow: 36500,
            unit: 'test lng unit',
            timeBasis: 'per-year',
            periodDayCount: 366,
          },
        ],
        dependencyShares: [
          { chokepointId: 'cp', commodityId: 'oil', economyId: 'eco-1', economyName: 'Test Economy One', chokepointTransitImportSharePercent: 40 },
          { chokepointId: 'cp', commodityId: 'oil', economyId: 'eco-2', economyName: 'Test Economy Two', chokepointTransitImportSharePercent: 60 },
        ],
      }),
    );
    expect(Object.keys(vm.commodities)).toEqual(['oil', 'lng']);
  });

  it('ranks exposure per commodity with share inputs labelled Historical', () => {
    const vm = hist(curated());
    expect(vm.commodities.oil.exposure.map((e) => e.economyId)).toEqual(['eco-2', 'eco-1']);
    expect(vm.commodities.oil.exposure[0].text).toBe('15 percent');
    expect(vm.commodities.oil.exposure[0].input.label).toBe('Historical');
    expect(vm.commodities.oil.exposure[0].input.sourceTitles).toEqual(['Test Oil Source Title']);
    expect(vm.commodities.lng.exposure).toEqual([]);
    expect(vm.commodities.oil.exposureDisclaimer).toBe(SCENARIO_EXPOSURE_DISCLAIMER);
  });

  it('honours the commodity scope', () => {
    const vm = hist(curated(), { ...SCENARIO, commodityScope: 'lng' });
    expect(Object.keys(vm.commodities)).toEqual(['lng']);
    expect(Object.keys(vm.engine.perCommodity)).toEqual(['lng']);
  });

  it('shows Source unavailable and not-calculable, never a demo value, when baselines are absent', () => {
    const vm = hist(curated({ historicalObservations: [], dependencyShares: [] }), SCENARIO, READY);
    for (const id of ['oil', 'lng']) {
      const c = vm.commodities[id];
      expect(c.baseline).toEqual({ status: 'unavailable', text: SOURCE_UNAVAILABLE_TEXT });
      expect(c.baselineDailyFlow.result).toEqual({ status: 'not-calculable', missingInputs: ['baselineTransitFlow'] });
      expect(c.dailyReducedFlow.result.status).toBe('not-calculable');
      expect(c.cumulativeReducedFlow.result.status).toBe('not-calculable');
      expect(c.exposure).toEqual([]);
    }
    expect(vm.engine.perCommodity).toEqual({});
  });

  it('excludes an observation whose Source_Record is missing or unverified', () => {
    const missing = hist(curated({ sourceRecords: [src('s-lng', 'x')] }));
    expect(missing.commodities.oil.baseline.status).toBe('unavailable');
    expect(missing.commodities.oil.exposure).toEqual([]);
    const unverified = hist(curated({ sourceRecords: [src('s-oil', 'x', 'unverified'), src('s-lng', 'y')] }));
    expect(unverified.commodities.oil.baseline.status).toBe('unavailable');
    expect(unverified.commodities.lng.baseline.status).toBe('available');
  });

  it('blocks only the cumulative figure for an invalid duration', () => {
    const vm = hist(curated(), { ...SCENARIO, durationDays: 0 });
    const oil = vm.commodities.oil;
    expect(oil.dailyReducedFlow.result.status).toBe('calculated');
    expect(oil.cumulativeReducedFlow.result).toEqual({ status: 'not-calculable', missingInputs: ['durationDays'] });
  });

  it('contains no demo label, marker, id or demo text, and has an announcement of at most 150 characters', () => {
    const vm = hist(curated(), SCENARIO, READY);
    const text = JSON.stringify(vm);
    expect(text).not.toContain(ILLUSTRATIVE_LABEL);
    expect(text).not.toContain(DEMO_MARKER);
    expect(text).not.toContain('demo-');
    expect(vm.announcement.length).toBeLessThanOrEqual(150);
    expect(vm.announcement).not.toContain(DEMO_ANNOUNCEMENT_PREFIX);
    expect(vm.commodities.oil.flowChart.title.startsWith(DEMO_TITLE_PREFIX)).toBe(false);
  });
});

/* ---------- Demo branch: one test per rule of Requirements 22.6 and 22.7 ---------- */

describe('selectViewModel: demo branch', () => {
  const vm = demoVm() as DemoReadyViewModel;

  it('maps demo records to engine inputs through the fixed table', () => {
    expect(vm.demoStatus).toBe('ready');
    expect(mapDemoFlow(demoData.flows[0])).toEqual({
      chokepointId: 'demo-chokepoint-hormuz',
      commodityId: 'oil',
      baselineTransitFlow: 1000,
      unit: 'demo oil units',
      timeBasis: 'per-day',
    });
    expect(Object.keys(vm.commodities)).toEqual(['oil', 'lng']);
  });

  it('(a) gives every figure exactly one label', () => {
    const figures = collectFigures(vm);
    expect(figures.length).toBeGreaterThan(10);
    for (const f of figures) {
      expect([ILLUSTRATIVE_LABEL, 'Hypothetical', 'Calculated']).toContain(f.label);
      expect(Object.keys(f).filter((k) => /label/i.test(k))).toEqual(['label']);
    }
  });

  it('(b) labels synthetic baseline flows and share inputs Illustrative', () => {
    for (const c of Object.values(vm.commodities)) {
      if (c.baseline.status !== 'available') throw new Error('baseline missing');
      expect(c.baseline.label).toBe('Illustrative');
      for (const e of c.exposure) expect(e.input.label).toBe('Illustrative');
    }
    expect(vm.commodities.oil.exposure).toHaveLength(3);
  });

  it('(c) labels scenario parameters and the Period_Day_Count Hypothetical', () => {
    expect(vm.scenario.magnitude.label).toBe('Hypothetical');
    expect(vm.scenario.duration.label).toBe('Hypothetical');
    const lng = vm.commodities.lng.baseline;
    if (lng.status !== 'available' || !lng.periodDayCount) throw new Error('period day count missing');
    expect(lng.periodDayCount.label).toBe('Hypothetical');
    expect(lng.periodDayCount.days).toBe(365);
  });

  it('(d) labels Scenario_Engine outputs Calculated', () => {
    for (const c of Object.values(vm.commodities)) {
      expect(c.baselineDailyFlow.label).toBe('Calculated');
      expect(c.dailyReducedFlow.label).toBe('Calculated');
      expect(c.cumulativeReducedFlow.label).toBe('Calculated');
      for (const e of c.exposure) expect(e.label).toBe('Calculated');
    }
    expect(vm.commodities.lng.baselineDailyFlow.result).toEqual({ status: 'calculated', value: 200, unit: 'demo LNG units' });
  });

  it('(e) never shows the label Historical', () => {
    expect(collectFigures(vm).some((f) => f.label === CLASS_LABELS.historical)).toBe(false);
    expect(collectStrings(vm).some((s) => s.includes('Historical'))).toBe(false);
  });

  it('(f) puts the Demo_Marker on every Hypothetical and Calculated figure', () => {
    const figures = collectFigures(vm).filter((f) => f.label === 'Hypothetical' || f.label === 'Calculated');
    expect(figures.length).toBeGreaterThan(8);
    for (const f of figures) expect(f.marker).toBe(DEMO_MARKER);
  });

  it('(g) accompanies each synthetic input with the Demo_No_Source_Text', () => {
    const inputs = collectFigures(vm).filter((f) => f.label === ILLUSTRATIVE_LABEL);
    expect(inputs.length).toBe(2 + 5);
    for (const f of inputs) expect(f.noSourceText).toBe(DEMO_NO_SOURCE_TEXT);
  });

  it('(h) shows no Observation_Age', () => {
    const text = JSON.stringify(vm);
    expect(text).not.toMatch(/observationAge|reference period ended|years and/i);
  });

  it('(i) shows no Older_Period_Notice', () => {
    const text = JSON.stringify(vm);
    expect(text).not.toContain(OLDER_PERIOD_NOTICE);
    expect(text).not.toContain('olderPeriodNotice');
  });

  it('(j) shows no Source_Record title, even with a Curated dataset present', () => {
    const strings = collectStrings(vm);
    expect(strings.some((s) => s.includes('Test Oil Source Title') || s.includes('Test LNG Source Title'))).toBe(false);
    expect(JSON.stringify(vm)).not.toMatch(/"sourceTitles"|"sources"|"sourceRecordIds"/);
  });

  it('(k) starts every chart title and data-table caption with the Demo_Title_Prefix', () => {
    for (const c of Object.values(vm.commodities)) {
      for (const t of [c.flowChart.title, c.flowChart.tableCaption, c.exposureChart.title, c.exposureChart.tableCaption]) {
        expect(t.startsWith(DEMO_TITLE_PREFIX)).toBe(true);
      }
    }
  });

  it('(l) starts each announcement with "Illustrative demo." and keeps it to 150 characters', () => {
    const longUnit = {
      ...demoData,
      flows: demoData.flows.map((f) => ({ ...f, unit: `${f.unit} ${'very long unit text '.repeat(10)}demo` })),
    };
    for (const state of [READY, { ...READY, demo: longUnit } as DemoState]) {
      for (const scope of ['both', 'oil', 'lng'] as const) {
        const a = (demoVm(state, { ...SCENARIO, commodityScope: scope }) as DemoReadyViewModel).announcement;
        expect(a.startsWith('Illustrative demo.')).toBe(true);
        expect(a.length).toBeLessThanOrEqual(150);
      }
    }
  });

  it('computes exactly what calculate() returns for the mapped inputs', () => {
    const direct = calculate({
      scenario: SCENARIO,
      flows: [
        { chokepointId: 'demo-chokepoint-hormuz', commodityId: 'oil', baselineTransitFlow: 1000, unit: 'demo oil units', timeBasis: 'per-day' },
        {
          chokepointId: 'demo-chokepoint-hormuz',
          commodityId: 'lng',
          baselineTransitFlow: 73000,
          unit: 'demo LNG units',
          timeBasis: 'per-year',
          periodDayCount: 365,
        },
      ],
      dependencyShares: demoData.dependencyShares.map((s) => ({
        chokepointId: s.chokepointId as string,
        commodityId: s.commodityId === 'demo-oil' ? 'oil' : 'lng',
        economyId: s.economyId as string,
        economyName: demoData.economies.find((e) => e.id === s.economyId)!.name,
        chokepointTransitImportSharePercent: s.chokepointTransitImportSharePercent,
      })),
    });
    expect(vm.engine).toEqual(direct);
    expect(vm.commodities.oil.dailyReducedFlow.result).toEqual({ status: 'calculated', value: 250, unit: 'demo oil units' });
  });

  it('never reads a Curated baseline or share', () => {
    const noCurated = demoVm(READY, SCENARIO, curated({ historicalObservations: [], dependencyShares: [] }));
    const withCurated = demoVm(READY, SCENARIO, curated());
    expect(withCurated).toEqual(noCurated);
    expect(JSON.stringify(withCurated)).not.toContain('Test Economy');
  });

  it.each([
    ['loading', { status: 'loading', file: DEMO_FILE } as DemoState],
    ['idle', IDLE],
    ['error', { status: 'error', file: DEMO_FILE, error: `${DEMO_FILE}: HTTP 500`, unavailableText: DEMO_DATA_UNAVAILABLE_TEXT } as DemoState],
  ])('yields Demo data unavailable and no Curated value while demo data is %s', (_name, state) => {
    const v = demoVm(state);
    if (v.demoStatus === 'ready') throw new Error('expected not ready');
    expect(v.demoStatus).toBe(state.status === 'error' ? 'error' : 'loading');
    expect(v.file).toBe(DEMO_FILE);
    for (const c of Object.values(v.commodities)) {
      expect(c.baseline.text).toBe(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(c.baselineDailyFlow.text).toBe(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(c.dailyReducedFlow.text).toBe(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(c.cumulativeReducedFlow.text).toBe(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(c.flowChart.title.startsWith(DEMO_TITLE_PREFIX)).toBe(true);
    }
    expect(v.announcement.startsWith('Illustrative demo.')).toBe(true);
    expect(JSON.stringify(v)).not.toMatch(/Test oil|Test Economy|2000|test oil unit/);
  });
});

/* ---------- Presentation: unit and time basis are separate (Req 4.4, 7.3, 7.4, 7.7) ---------- */

describe('selectViewModel: rate wording comes from the time basis', () => {
  it('demo: shows per-day / per-year / total wording at 25 percent for 7 days', () => {
    const v = demoVm() as DemoReadyViewModel;
    const { oil, lng } = v.commodities;
    if (oil.baseline.status !== 'available' || lng.baseline.status !== 'available') throw new Error('baseline missing');
    expect(oil.baseline.unit).toBe('demo oil units');
    expect(lng.baseline.unit).toBe('demo LNG units');
    expect(oil.baseline.text).toBe('1,000 demo oil units per day');
    expect(lng.baseline.text).toBe('73,000 demo LNG units per year');
    expect(oil.baselineDailyFlow.text).toBe('1,000 demo oil units per day');
    expect(lng.baselineDailyFlow.text).toBe('200 demo LNG units per day');
    expect(oil.dailyReducedFlow.text).toBe('250 demo oil units per day');
    expect(lng.dailyReducedFlow.text).toBe('50 demo LNG units per day');
    expect(oil.cumulativeReducedFlow.text).toBe('1,750 demo oil units');
    expect(lng.cumulativeReducedFlow.text).toBe('350 demo LNG units');
    // Structured results keep the engine's unit, unchanged.
    expect(lng.cumulativeReducedFlow.result).toEqual({ status: 'calculated', value: 350, unit: 'demo LNG units' });
  });

  it('historical: keeps the observation unit verbatim and adds the rate from its own time basis', () => {
    const v = hist(curated());
    const { oil, lng } = v.commodities;
    if (oil.baseline.status !== 'available' || lng.baseline.status !== 'available') throw new Error('baseline missing');
    expect(oil.baseline.unit).toBe('test oil unit');
    expect(oil.baseline.text).toBe('2,000 test oil unit per day');
    expect(lng.baseline.unit).toBe('test lng unit');
    expect(lng.baseline.text).toBe('36,500 test lng unit per year');
    expect(oil.baselineDailyFlow.text).toBe('2,000 test oil unit per day');
    expect(oil.dailyReducedFlow.text).toBe('500 test oil unit per day');
    expect(oil.cumulativeReducedFlow.text).toBe('3,500 test oil unit');
    expect(lng.cumulativeReducedFlow.text.endsWith(' test lng unit')).toBe(true);
    expect(lng.dailyReducedFlow.text.endsWith(' test lng unit per day')).toBe(true);
  });
});

describe('selectViewModel: formulas and assumptions come from the engine', () => {
  it('passes the engine FORMULAS object (Historical) and a demo copy (demo), with ENGINE_ASSUMPTIONS in both', () => {
    const h = hist(curated());
    const d = demoVm() as DemoReadyViewModel;
    expect(h.formulas).toBe(FORMULAS);
    expect(d.formulas).not.toBe(FORMULAS);
    expect(h.assumptions).toEqual([...ENGINE_ASSUMPTIONS]);
    expect(d.assumptions.slice(0, ENGINE_ASSUMPTIONS.length)).toEqual([...ENGINE_ASSUMPTIONS]);
    expect(d.assumptions.slice(ENGINE_ASSUMPTIONS.length)).toEqual(demoData.assumptions);
  });
});

describe('selectViewModel: demo formula presentation copies', () => {
  const engineEntries = Object.entries(FORMULAS);

  /** Every label-bearing value anywhere in a view-model. */
  function collectClassValues(node: unknown, out: unknown[] = []): unknown[] {
    if (Array.isArray(node)) node.forEach((n) => collectClassValues(n, out));
    else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === 'label' || k === 'classLabel' || k === 'resultClassLabel') out.push(v);
        collectClassValues(v, out);
      }
    }
    return out;
  }

  it('never carries Historical on demo formula inputs or results (ready and not-ready)', () => {
    const states: DemoState[] = [READY, IDLE];
    for (const state of states) {
      const d = demoVm(state);
      for (const f of Object.values(d.formulas)) {
        expect(f.resultClassLabel).not.toBe('Historical');
        for (const i of f.inputs) expect(i.classLabel).not.toBe('Historical');
      }
    }
    expect(demoVm().formulas.annualToDailyStep.inputs[0].classLabel).toBe(ILLUSTRATIVE_LABEL);
    expect(demoVm().formulas.scenarioExposureIndex.inputs[0].classLabel).toBe(ILLUSTRATIVE_LABEL);
  });

  it('keeps the engine object and Historical labels in Historical mode', () => {
    const h = hist(curated());
    expect(h.formulas).toBe(FORMULAS);
    expect(h.formulas.annualToDailyStep.inputs[0].classLabel).toBe('Historical');
    expect(h.formulas.baselineDailyPassthrough.inputs[0].classLabel).toBe('Historical');
    expect(h.formulas.scenarioExposureIndex.inputs[0].classLabel).toBe('Historical');
  });

  it('does not mutate the engine FORMULAS', () => {
    const snapshot = structuredClone(FORMULAS);
    demoVm();
    demoVm(IDLE);
    expect(FORMULAS).toEqual(snapshot);
    expect(demoVm().formulas).not.toBe(FORMULAS);
  });

  it('keeps keys, text, field and term identical to the engine', () => {
    const d = demoVm().formulas;
    expect(Object.keys(d)).toEqual(Object.keys(FORMULAS));
    for (const [key, engine] of engineEntries) {
      const copy = (d as Record<string, (typeof d)[keyof typeof d]>)[key];
      expect(copy.text).toBe(engine.text);
      expect(copy.inputs.map((i) => [i.field, i.term])).toEqual(engine.inputs.map((i) => [i.field, i.term]));
    }
  });

  it('preserves Hypothetical and Calculated labels position-for-position and maps only Historical', () => {
    const d = demoVm().formulas;
    for (const [key, engine] of engineEntries) {
      const copy = (d as Record<string, (typeof d)[keyof typeof d]>)[key];
      const expectLabel = (e: string) => (e === 'Historical' ? ILLUSTRATIVE_LABEL : e);
      expect(copy.inputs.map((i) => i.classLabel)).toEqual(engine.inputs.map((i) => expectLabel(i.classLabel)));
      expect(copy.resultClassLabel).toBe(expectLabel(engine.resultClassLabel));
    }
  });

  it('uses only Illustrative, Hypothetical and Calculated across the whole demo view-model', () => {
    for (const state of [READY, IDLE]) {
      const values = collectClassValues(demoVm(state));
      expect(values.length).toBeGreaterThan(10);
      for (const v of values) expect([ILLUSTRATIVE_LABEL, 'Hypothetical', 'Calculated']).toContain(v);
    }
  });
});
