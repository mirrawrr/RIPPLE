import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_MARKER,
  DEMO_TITLE_PREFIX,
  NO_VERIFIED_COUNTRY_DATA_TEXT,
  SCENARIO_EXPOSURE_DISCLAIMER,
  SOURCE_UNAVAILABLE_TEXT,
  TOP_N_EXPOSURE,
} from '../../config/constants';
import { DEMO_FILE, type DemoState } from '../../data/demoLoader';
import type { LoadedDataset } from '../../data/loader';
import { DemoDatasetSchema } from '../../data/schema';
import type { ActiveScenario } from '../../engine/types';
import {
  selectViewModel,
  type DemoCommodityViewModel,
  type DemoViewModel,
  type HistoricalCommodityViewModel,
  type HistoricalViewModel,
} from '../../domain/viewModel';
import { barLength } from './chartParts';
import { ExposureDisclaimer, ExposureIndexValue } from '../display';
import { ExposureChart, FlowChart, sharedExposureScaleMax } from './index';

/* ---------- Fixtures ---------- */

const demoData = DemoDatasetSchema.parse(
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/demo/demo-dataset.json'), 'utf8')),
);
const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
const ERROR: DemoState = { status: 'error', file: DEMO_FILE, error: 'x', unavailableText: DEMO_DATA_UNAVAILABLE_TEXT };
const IDLE: DemoState = { status: 'idle', file: DEMO_FILE };
const SCENARIO: ActiveScenario = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' };
const DATE = '2026-11-27';

const src = (id: string) => ({
  id,
  publisher: 'Test Publisher',
  title: `Title ${id}`,
  url: 'https://example.org/x',
  publicationDate: '2023-01-01',
  referencePeriodStart: '2022-01-01',
  referencePeriodEnd: '2022-12-31',
  unit: 'u',
  retrievalDate: '2023-02-01',
  licence: 'L',
  attributionRequirement: 'A',
  verificationStatus: 'verified',
  verificationDate: '2023-02-02',
});

/** Synthetic Historical fixture: oil has 7 economies (with a tie), LNG has none. */
const SHARES: [string, number][] = [
  ['Economy A', 10], ['Economy B', 70], ['Economy C', 40], ['Economy D', 70],
  ['Economy E', 20], ['Economy F', 55], ['Economy G', 5],
];

function curated(withObservations = true): LoadedDataset {
  return {
    datasets: [], chokepoints: [],
    commodities: [{ id: 'oil', name: 'Test crude oil' }, { id: 'lng', name: 'Test LNG' }],
    economies: SHARES.map(([name], i) => ({ id: `eco-${i}`, name })),
    sourceRecords: [src('s-oil'), src('s-lng')],
    historicalObservations: withObservations
      ? [
          {
            id: 'obs-oil', datasetId: 'ds', chokepointId: 'cp', commodityId: 'oil', verificationStatus: 'verified',
            value: 2000, unit: 'test oil unit', timeBasis: 'per-day',
            referencePeriodStart: '2025-01-01', referencePeriodEnd: '2025-12-31', sourceRecordIds: ['s-oil'],
          },
          {
            id: 'obs-lng', datasetId: 'ds', chokepointId: 'cp', commodityId: 'lng', verificationStatus: 'verified',
            value: 36500, unit: 'test lng unit', timeBasis: 'per-year',
            referencePeriodStart: '2020-01-01', referencePeriodEnd: '2020-12-31',
            periodDayCount: { days: 366, referenceYear: 2020, isLeapYear: true }, sourceRecordIds: ['s-lng'],
          },
        ]
      : [],
    dependencyShares: SHARES.map(([, pct], i) => ({
      id: `share-${i}`, datasetId: 'ds', chokepointId: 'cp', commodityId: 'oil', economyId: `eco-${i}`,
      chokepointTransitImportSharePercent: pct, unit: 'percent',
      referencePeriod: { start: '2024-01-01', end: '2024-12-31' }, verificationStatus: 'verified',
      sourceRecordIds: ['s-oil'],
    })),
    qualitativeDependencies: [], graphNodes: [], graphEdges: [],
  } as unknown as LoadedDataset;
}

const hist = (dataset = curated(), scenario = SCENARIO) =>
  selectViewModel({ mode: 'historical', dataset, demo: IDLE, scenario, analysisDate: DATE }) as HistoricalViewModel;
const demo = (state: DemoState = READY, scenario = SCENARIO) =>
  selectViewModel({ mode: 'demo', dataset: curated(), demo: state, scenario, analysisDate: DATE }) as DemoViewModel;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const count = (s: string, sub: string) => s.split(sub).length - 1;
const flow = (mode: 'historical' | 'demo', c: Parameters<typeof FlowChart>[0]['commodity']) =>
  renderToStaticMarkup(<FlowChart mode={mode} commodity={c} />);
const expo = (mode: 'historical' | 'demo', c: Parameters<typeof ExposureChart>[0]['commodity']) =>
  renderToStaticMarkup(<ExposureChart mode={mode} commodity={c} />);
const bodyRows = (html: string) => count(html.slice(html.indexOf('<tbody>')), '<tr>');

/* ---------- Tests ---------- */

describe('barLength', () => {
  it('scales on the maximum and never divides by zero', () => {
    expect(barLength(50, 100, 200)).toBe(100);
    expect(barLength(0, 100, 200)).toBe(0);
    expect(barLength(0, 0, 200)).toBe(0);
    expect(barLength(5, 0, 200)).toBe(0);
    expect(barLength(Number.NaN, 10, 200)).toBe(0);
  });
});

describe('charts: Historical mode', () => {
  const vm = hist();
  const oil = vm.commodities.oil as HistoricalCommodityViewModel;
  const lng = vm.commodities.lng as HistoricalCommodityViewModel;

  it('FlowChart: table and bars carry exactly the view-model text, per commodity, never combined', () => {
    for (const [c, other] of [[oil, 'test lng unit'], [lng, 'test oil unit']] as const) {
      const html = flow('historical', c);
      expect(html).toContain(`<caption>${esc(c.flowChart.tableCaption)}</caption>`);
      expect(html).toContain(esc(c.baselineDailyFlow.text));
      expect(html).toContain(esc(c.dailyReducedFlow.text));
      expect(count(html, esc(c.baselineDailyFlow.text))).toBe(2); // bar text + table cell
      expect(html).not.toContain(other);
      expect(count(html, '<svg')).toBe(1);
    }
    expect(oil.baselineDailyFlow.text).toBe('2,000 test oil unit per day');
    expect(lng.baselineDailyFlow.text).toContain('test lng unit per day');
  });

  it('FlowChart: SVG labelling, table semantics, axis label with quantity, unit and one "per day"', () => {
    const html = flow('historical', oil);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-labelledby="flow-chart-oil-title flow-chart-oil-desc"');
    expect(html).toContain('<title id="flow-chart-oil-title">');
    expect(html).toContain('<desc id="flow-chart-oil-desc">');
    expect(html).toContain('viewBox="0 0 360');
    expect(html).toContain('width="100%"');
    expect(html).toContain('<figure');
    expect(html).toContain('<figcaption');
    expect(count(html, '<th scope="col">')).toBe(3);
    expect(count(html, '<th scope="row">')).toBe(2);
    const axis = /Daily flow \(([^)]*)\)/.exec(html);
    expect(axis?.[1]).toBe('test oil unit per day');
    expect(count(axis![0], 'per day')).toBe(1);
    expect(html).toContain('patternTransform'); // hatch pattern as the non-colour cue
    expect(html).toContain('url(#flow-chart-oil-hatch)');
  });

  it('every figure has a Class_Label; no Illustrative, no demo marker', () => {
    const html = flow('historical', oil) + expo('historical', oil);
    expect(html).toContain('data-class="Calculated"');
    expect(html).not.toContain('Illustrative');
    expect(html).not.toContain(DEMO_MARKER);
  });

  it('ExposureChart: ranked order kept, at most five rows, disclaimer, caption and axis unit', () => {
    expect(oil.exposure.length).toBe(TOP_N_EXPOSURE);
    const html = expo('historical', oil);
    const names = oil.exposure.map((e) => e.economyName);
    const positions = names.map((n) => html.indexOf(`<th scope="row">${n}</th>`));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(names.slice(0, 2)).toEqual(['Economy B', 'Economy D']); // tie broken by name
    expect(bodyRows(html)).toBe(5);
    expect(html).not.toContain('Economy G');
    for (const e of oil.exposure) expect(html).toContain(esc(e.text));
    expect(html).toContain(SCENARIO_EXPOSURE_DISCLAIMER);
    expect(html).toContain(`<caption>${esc(oil.exposureChart.tableCaption)}</caption>`);
    expect(html).toContain('Scenario Exposure Index (percent)');
    expect(html).toContain('aria-labelledby="exposure-chart-oil-title exposure-chart-oil-desc"');
  });

  it('ExposureChart: fewer than five rows are not padded', () => {
    const three = { ...oil, exposure: oil.exposure.slice(0, 3) };
    const html = expo('historical', three);
    expect(bodyRows(html)).toBe(3);
    expect(count(html, '<rect class="chart-bar"')).toBe(3);
  });

  it('ExposureChart: no Quantified_Economy shows the message and no axes, table or disclaimer', () => {
    expect(lng.exposure).toEqual([]);
    const html = expo('historical', lng);
    expect(html).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('<line');
    expect(html).not.toContain('<table');
  });

  it('unavailable baseline: Source unavailable, no bars or axes, table still present', () => {
    const v = hist(curated(false));
    const c = v.commodities.oil as HistoricalCommodityViewModel;
    const html = flow('historical', c);
    expect(html).toContain(SOURCE_UNAVAILABLE_TEXT);
    expect(html).not.toContain('<svg');
    expect(html).toContain('<table');
    expect(html).toContain(esc(c.baselineDailyFlow.text));
    expect(c.baselineDailyFlow.text).toContain('Not calculable: missing');
    expect(expo('historical', c)).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
  });

  it('zero values: zero-length bars stay labelled, no NaN', () => {
    const v = hist(curated(), { magnitudePercent: 0, durationDays: 7, commodityScope: 'oil' });
    const c = v.commodities.oil as HistoricalCommodityViewModel;
    const html = flow('historical', c);
    expect(c.dailyReducedFlow.text).toBe('0 test oil unit per day');
    expect(html).toContain('width="0"');
    expect(count(html, '>0 test oil unit per day<')).toBe(2);
    expect(html).not.toContain('NaN');
    const z = hist(curated(), { magnitudePercent: 0, durationDays: 7, commodityScope: 'oil' }).commodities
      .oil as HistoricalCommodityViewModel;
    const zh = expo('historical', z);
    expect(zh).toContain('0 percent');
    expect(zh).not.toContain('NaN');
    expect(count(zh, '<rect class="chart-bar" x="12" y="50" width="0"')).toBe(1);
  });
});

describe('ExposureChart: index values only through ExposureDisclaimer', () => {
  const oil = hist().commodities.oil as HistoricalCommodityViewModel;
  const ATTR = 'data-exposure-index=""';

  it('every bar label and table cell is emitted by ExposureIndexValue, with exact view-model text', () => {
    const html = expo('historical', oil);
    expect(count(html, ATTR)).toBe(oil.exposure.length * 2); // bars + table
    expect(count(html, '<tspan data-exposure-index="">')).toBe(oil.exposure.length);
    for (const e of oil.exposure) {
      expect(e.text).toMatch(/^\d+(\.\d+)? percent$/);
      expect(html).toContain(`<tspan data-exposure-index="">${esc(e.text)}</tspan>`);
      expect(html).toContain(`<span data-exposure-index="" class="exposure-value">${esc(e.text)}</span>`);
    }
    expect(html).not.toMatch(/\d %/);
  });

  it('disclaimer appears exactly once, visibly, outside the SVG, for 1, 3 and 5 rows', () => {
    for (const n of [1, 3, 5]) {
      const html = expo('historical', { ...oil, exposure: oil.exposure.slice(0, n) });
      expect(count(html, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
      expect(count(html, ATTR)).toBe(n * 2);
      expect(html).toContain(`<p class="exposure-disclaimer">${SCENARIO_EXPOSURE_DISCLAIMER}</p>`);
      expect(html.indexOf(SCENARIO_EXPOSURE_DISCLAIMER)).toBeGreaterThan(html.indexOf('</svg>'));
      expect(html).not.toMatch(/visually-hidden|sr-only/);
    }
  });

  it('classification: Calculated in both modes, Historical absent in demo, marker on demo values', () => {
    const h = expo('historical', oil);
    expect(count(h, 'data-class="Calculated"')).toBe(oil.exposure.length);
    expect(h).not.toContain('Illustrative');
    const vm = demo() as Extract<DemoViewModel, { demoStatus: 'ready' }>;
    const c = vm.commodityIds.map((id) => vm.commodities[id] as DemoCommodityViewModel).find((x) => x.exposure.length > 0)!;
    const d = expo('demo', c);
    expect(count(d, 'data-class="Calculated"')).toBe(c.exposure.length);
    expect(count(d, ATTR)).toBe(c.exposure.length * 2);
    expect(c.exposure.every((x) => x.marker === DEMO_MARKER)).toBe(true);
    expect(count(d, DEMO_MARKER)).toBeGreaterThanOrEqual(c.exposure.length);
    expect(d).not.toContain('Historical');
    expect(count(d, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
  });

  it('zero values stay "0 percent"; empty state has no disclaimer, index value, axes or table', () => {
    const z = (hist(curated(), { magnitudePercent: 0, durationDays: 7, commodityScope: 'oil' }).commodities
      .oil as HistoricalCommodityViewModel);
    const zh = expo('historical', z);
    expect(zh).toContain('data-exposure-index="">0 percent<');
    const e = expo('historical', { ...oil, exposure: [] });
    expect(e).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
    for (const s of [SCENARIO_EXPOSURE_DISCLAIMER, ATTR, '<svg', '<table', '<line']) expect(e).not.toContain(s);
  });

  it('ExposureIndexValue throws outside ExposureDisclaimer and works inside it', () => {
    expect(() => renderToStaticMarkup(<ExposureIndexValue text="80 percent" />)).toThrow();
    const ok = renderToStaticMarkup(
      <ExposureDisclaimer mode="historical">
        <ExposureIndexValue text="80 percent" />
      </ExposureDisclaimer>,
    );
    expect(ok).toContain('>80 percent<');
    expect(count(ok, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
  });

  it('chart source never renders an exposure row .text directly', () => {
    for (const f of ['ExposureChart.tsx', 'FlowChart.tsx', 'chartParts.tsx']) {
      const code = readFileSync(resolve(__dirname, f), 'utf8');
      const stripped = code.replace(/<ExposureIndexValue [^>]*text=\{r\.text\} \/>/g, '');
      expect(stripped).not.toMatch(/\br\.text\b/);
      expect(stripped).not.toMatch(/\.exposure\b[^;]*\.text/);
      expect(code).not.toMatch(/SCENARIO_EXPOSURE_DISCLAIMER/);
    }
  });

  it('FlowChart uses the approved reduction series label', () => {
    const html = flow('historical', oil);
    expect(html).toContain('Hypothetical daily flow reduction');
    expect(html).not.toContain('Hypothetically reduced daily flow');
  });
});

describe('FlowChart: reduction wording means the amount removed', () => {
  const oil = hist().commodities.oil as HistoricalCommodityViewModel;
  const dvm = demo() as Extract<DemoViewModel, { demoStatus: 'ready' }>;

  it('title, caption, desc and series use "reduction", never "remaining"; demo prefix kept', () => {
    const html = flow('historical', oil);
    expect(oil.flowChart.title).toBe('Test crude oil: baseline daily flow and hypothetical daily flow reduction');
    expect(html).toContain('Hypothetical daily flow reduction');
    expect(html).toContain('Baseline daily flow');
    expect(html).toMatch(/<desc id="flow-chart-oil-desc">[^<]*amount removed from the baseline, not the flow that is left/);
    expect(html).not.toMatch(/remaining/i);
    expect(html).not.toMatch(/hypothetically reduced/i);
    expect(oil.flowChart.title).not.toMatch(/remaining|hypothetically reduced/i);
    expect(oil.flowChart.tableCaption).toContain('flow reduction');
    const c = dvm.commodities[dvm.commodityIds[0]] as DemoCommodityViewModel;
    const d = flow('demo', c);
    expect(c.flowChart.title.startsWith(DEMO_TITLE_PREFIX)).toBe(true);
    expect(c.flowChart.tableCaption.startsWith(DEMO_TITLE_PREFIX)).toBe(true);
    expect(c.flowChart.title).toContain('hypothetical daily flow reduction');
    expect(d).toContain(`<figcaption class="chart-title">${esc(DEMO_TITLE_PREFIX)}`);
  });
});

describe('ExposureChart: shared scale', () => {
  const oil = hist().commodities.oil as HistoricalCommodityViewModel;
  const entry = (id: string, name: string, v: number) => ({
    economyId: id,
    economyName: name,
    label: 'Calculated',
    result: { status: 'calculated', value: v, unit: 'percent' } as never,
    text: `${v} percent`,
  });
  const slice = (id: string, v: number) => ({
    ...oil,
    commodityId: id,
    exposure: [entry(`${id}-a`, 'Economy A', v)],
  });
  const firstWidth = (html: string) => Number(/<rect class="chart-bar"[^>]* width="([^"]+)"/.exec(html)![1]);

  it('shared scale: LNG 15 is 0.75 of oil 20 at scaleMax 20; scale labelled; note once', () => {
    const a = slice('oil', 20);
    const b = slice('lng', 15);
    const max = sharedExposureScaleMax([a, b]);
    expect(max).toBe(20);
    const ha = renderToStaticMarkup(<ExposureChart mode="historical" commodity={a} scaleMax={max} />);
    const hb = renderToStaticMarkup(<ExposureChart mode="historical" commodity={b} scaleMax={max} />);
    expect(firstWidth(hb)).toBeCloseTo(0.75 * firstWidth(ha), 6);
    // without a shared scale each chart fills the width
    expect(firstWidth(expo('historical', b))).toBe(firstWidth(ha));
    for (const h of [ha, hb]) {
      expect(h).toContain('<tspan data-exposure-index="">0 percent</tspan>');
      expect(h).toContain('<tspan data-exposure-index="">20 percent</tspan>');
      expect(h).toContain('Shared scale for the exposure charts shown: 0 to <span data-exposure-index="" class="exposure-value">20 percent</span>');
      expect(count(h, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
      expect(h).not.toContain('NaN');
    }
    expect(hb).toContain('<th scope="row">Economy A</th>');
    expect(hb).toContain('<span data-exposure-index="" class="exposure-value">15 percent</span>');
  });

  it('without scaleMax there is no scale note and rows are unchanged', () => {
    const html = expo('historical', oil);
    expect(html).not.toContain('Shared scale');
    expect(count(html, 'data-exposure-index=""')).toBe(oil.exposure.length * 2);
    expect(bodyRows(html)).toBe(5);
  });

  it('scaleMax 0 gives zero-width bars, labels shown, no NaN', () => {
    const html = renderToStaticMarkup(<ExposureChart mode="historical" commodity={slice('oil', 0)} scaleMax={0} />);
    expect(firstWidth(html)).toBe(0);
    expect(html).not.toContain('NaN');
    expect(html).toContain('<tspan data-exposure-index="">0 percent</tspan>');
    expect(html).toContain('Shared scale');
  });

  it('sharedExposureScaleMax: demo slices give 20 at 25 percent; empty gives 0', () => {
    const vm = demo() as Extract<DemoViewModel, { demoStatus: 'ready' }>;
    const slices = vm.commodityIds.map((id) => vm.commodities[id] as DemoCommodityViewModel);
    expect(sharedExposureScaleMax(slices)).toBe(20);
    expect(sharedExposureScaleMax([])).toBe(0);
    expect(sharedExposureScaleMax([{ exposure: [] }])).toBe(0);
  });
});

describe('charts: demo mode (real demo dataset)', () => {
  const vm = demo() as Extract<DemoViewModel, { demoStatus: 'ready' }>;

  it('renders view-model text exactly, with title prefix, marker, Calculated label and no "Historical"', () => {
    for (const id of vm.commodityIds) {
      const c = vm.commodities[id] as DemoCommodityViewModel;
      const f = flow('demo', c);
      expect(f).toContain(`<figcaption class="chart-title">${esc(DEMO_TITLE_PREFIX)}`);
      expect(f).toContain(`<caption>${esc(DEMO_TITLE_PREFIX)}`);
      expect(f).toContain(esc(c.flowChart.title));
      expect(f).toContain(esc(c.baselineDailyFlow.text));
      expect(f).toContain(esc(c.dailyReducedFlow.text));
      expect(f).toContain(DEMO_MARKER);
      expect(f).toContain('data-class="Calculated"');
      expect(f).not.toContain('Historical');
      expect(f).toMatch(/Daily flow \([^)]*\)/);
      const e = expo('demo', c);
      expect(e).not.toContain('Historical');
      if (c.exposure.length > 0) {
        expect(c.exposure.length).toBeLessThanOrEqual(TOP_N_EXPOSURE);
        expect(bodyRows(e)).toBe(c.exposure.length);
        expect(e).toContain(SCENARIO_EXPOSURE_DISCLAIMER);
        expect(e).toContain(DEMO_MARKER);
        const pos = c.exposure.map((x) => e.indexOf(`<th scope="row">${esc(x.economyName)}</th>`));
        expect([...pos].sort((a, b) => a - b)).toEqual(pos);
        for (const x of c.exposure) expect(e).toContain(esc(x.text));
      } else {
        expect(e).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
      }
    }
  });

  it('keeps oil and LNG apart', () => {
    const [a, b] = vm.commodityIds.map((id) => vm.commodities[id] as DemoCommodityViewModel);
    const html = flow('demo', a);
    expect(html).not.toContain(b.baselineDailyFlow.text);
    expect(count(html, '<svg')).toBe(1);
  });

  it('not ready: Demo data unavailable, no axes, no exposure rows', () => {
    for (const state of [ERROR, IDLE]) {
      const v = demo(state) as Extract<DemoViewModel, { demoStatus: 'loading' | 'error' }>;
      const c = v.commodities.oil;
      const f = flow('demo', c);
      expect(f).toContain(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(f).not.toContain('<svg');
      expect(f).not.toContain('Historical');
      expect(f).toContain(DEMO_TITLE_PREFIX);
      const e = expo('demo', c);
      expect(e).toContain(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(e).not.toContain('<svg');
      expect(e).not.toContain('<table');
    }
  });
});
