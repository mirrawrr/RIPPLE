/**
 * Task 9.5: Scenario Lab tests (Req 7.6, 7.10, 8.1 to 8.8, 14.9, 22.2, 22.6, 22.7, 22.12). Node
 * environment: static markup of the real components over the real view-model selector, with
 * synthetic Historical fixtures and the real Demo_Dataset file. Complements ScenarioLabView.test.tsx
 * (task 9.4); the browser behaviour is in tests/e2e/scenario-lab.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CommodityResultPanel } from '../components/CommodityResultPanel';
import { ScenarioControlsView } from '../components/ScenarioControls';
import {
  CLASS_LABELS,
  COMMODITY_DISPLAY_LABELS,
  DEMO_ANNOUNCEMENT_PREFIX,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_MARKER,
  DEMO_NO_SOURCE_TEXT,
  DEMO_TITLE_PREFIX,
  NO_VERIFIED_COUNTRY_DATA_TEXT,
  SCENARIO_EXPOSURE_DISCLAIMER,
  SOURCE_UNAVAILABLE_TEXT,
} from '../config/constants';
import { DEMO_FILE, type DemoState } from '../data/demoLoader';
import type { LoadedDataset } from '../data/loader';
import { DemoDatasetSchema } from '../data/schema';
import { formatQuantity } from '../domain/formatters';
import { rankExposureByCommodity } from '../domain/ranking';
import { mapDemoFlow, mapDemoShare, selectViewModel, type ViewModel } from '../domain/viewModel';
import { calculate } from '../engine/calculate';
import { FORMULAS } from '../engine/formulas';
import type { ActiveScenario, CalculatedValue } from '../engine/types';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import { createInitialScenarioState } from '../state/scenarioReducer';
import { ScenarioLabBody } from './ScenarioLabView';

const demoData = DemoDatasetSchema.parse(
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/demo/demo-dataset.json'), 'utf8')),
);
const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
const FAILED: DemoState = { status: 'error', file: DEMO_FILE, error: 'x', unavailableText: DEMO_DATA_UNAVAILABLE_TEXT };
const LOADING: DemoState = { status: 'loading', file: DEMO_FILE };
const IDLE: DemoState = { status: 'idle', file: DEMO_FILE };
const BOTH: ActiveScenario = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' };
const DATE = '2026-11-27';
const sc = (magnitudePercent: number, durationDays: number, commodityScope: ActiveScenario['commodityScope']): ActiveScenario => ({
  magnitudePercent, durationDays, commodityScope,
});

const src = (id: string) => ({
  id, publisher: 'P', title: `Title ${id}`, url: 'https://example.org/x', publicationDate: '2023-01-01',
  referencePeriodStart: '2022-01-01', referencePeriodEnd: '2022-12-31', unit: 'u', retrievalDate: '2023-02-01',
  licence: 'L', attributionRequirement: 'A', verificationStatus: 'verified', verificationDate: '2023-02-02',
});
const EMPTY = {
  datasets: [], chokepoints: [], commodities: [], economies: [], sourceRecords: [], historicalObservations: [],
  dependencyShares: [], qualitativeDependencies: [], graphNodes: [], graphEdges: [],
} as unknown as LoadedDataset;
/** Synthetic "Curated-looking" data, with values that never occur in the demo dataset. */
const CURATED = {
  ...EMPTY,
  commodities: [{ id: 'oil', name: 'Test crude oil' }, { id: 'lng', name: 'Test LNG' }],
  economies: [{ id: 'eco-0', name: 'Test Economy' }],
  sourceRecords: [src('s-oil'), src('s-lng')],
  historicalObservations: [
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
  ],
  dependencyShares: [
    {
      id: 'share-0', datasetId: 'ds', chokepointId: 'cp', commodityId: 'oil', economyId: 'eco-0',
      chokepointTransitImportSharePercent: 40, unit: 'percent',
      referencePeriod: { start: '2024-01-01', end: '2024-12-31' }, verificationStatus: 'verified',
      sourceRecordIds: ['s-oil'],
    },
  ],
} as unknown as LoadedDataset;

const model = (mode: 'historical' | 'demo', dataset: LoadedDataset, demo: DemoState, scenario: ActiveScenario): ViewModel =>
  selectViewModel({ mode, dataset, demo, scenario, analysisDate: DATE });
const hist = (scenario = BOTH, dataset = CURATED) => model('historical', dataset, IDLE, scenario);
const demo = (scenario = BOTH, state: DemoState = READY) => model('demo', CURATED, state, scenario);

const panel = (vm: ViewModel, id: 'oil' | 'lng') => renderToStaticMarkup(<CommodityResultPanel viewModel={vm} commodityId={id} />);
const body = (vm: ViewModel) =>
  renderToStaticMarkup(
    <ModeProvider initialMode={vm.mode}>
      <ScenarioProvider initialScenario={{ ...BOTH, commodityScope: vm.scenario.commodityScope }}>
        <ScenarioLabBody viewModel={vm} />
      </ScenarioProvider>
    </ModeProvider>,
  );
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;');
const count = (s: string, sub: string) => s.split(sub).length - 1;
const panelsOf = (html: string) => html.split('<section class="commodity-panel"').slice(1);
const exposureValues = (html: string, tag: 'span' | 'tspan') =>
  [...html.matchAll(new RegExp(`<${tag} data-exposure-index=""[^>]*>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
const tables = (html: string) => [...html.matchAll(/<table[^]*?<\/table>/g)].map((m) => m[0]);
const tableCells = (table: string) => [...table.matchAll(/<(?:td|th scope="row")[^>]*>([^<]*)</g)].map((m) => m[1]);

describe('demo defaults (25 percent, 7 days, both): exact visible values per commodity panel', () => {
  const vm = demo();
  const oil = panel(vm, 'oil');
  const lng = panel(vm, 'lng');

  it('oil panel', () => {
    expect(oil).toContain('Baseline transit flow: <strong>1,000 demo oil units per day</strong>');
    expect(oil).toContain('Baseline daily flow: <strong>1,000 demo oil units per day</strong>');
    expect(oil).toContain('Hypothetical daily flow reduction: <strong>250 demo oil units per day</strong>');
    expect(oil).toContain('Hypothetical cumulative flow reduction: <strong>1,750 demo oil units</strong>');
    expect(oil).not.toContain('Period day count');
    expect(oil).not.toContain('demo LNG units');
  });

  it('LNG panel, including Period_Day_Count 365 as Hypothetical', () => {
    expect(lng).toContain('Baseline transit flow: <strong>73,000 demo LNG units per year</strong>');
    expect(lng).toContain('Baseline daily flow: <strong>200 demo LNG units per day</strong>');
    expect(lng).toContain('Hypothetical daily flow reduction: <strong>50 demo LNG units per day</strong>');
    expect(lng).toContain('Hypothetical cumulative flow reduction: <strong>350 demo LNG units</strong>');
    expect(lng).toMatch(/Period day count: <strong>365 days<\/strong> <span class="class-label" data-class="Hypothetical">Hypothetical<\/span>/);
    expect(lng).not.toContain('demo oil units');
  });
});

describe('Scenario_Exposure_Index from the approved formula and the real demo shares', () => {
  const idx = (commodity: string, economy: string, magnitude: number) => {
    const s = demoData.dependencyShares.find(
      (d) => (d.commodityId as string) === `demo-${commodity}` && (d.economyId as string) === `demo-economy-${economy}`,
    );
    if (!s) throw new Error('missing demo share');
    return (s.chokepointTransitImportSharePercent * magnitude) / 100;
  };
  const text = (n: number) => formatQuantity(n, 'percent');

  it('uses the confirmed shares and formatter output at 25 percent', () => {
    expect(text(idx('oil', 'a', 25))).toBe('20 percent');
    expect(text(idx('oil', 'b', 25))).toBe('12.5 percent');
    expect(text(idx('oil', 'c', 25))).toBe('5 percent');
    expect(text(idx('lng', 'a', 25))).toBe('15 percent');
    expect(text(idx('lng', 'd', 25))).toBe('7.5 percent');
  });

  it('shows ranked values in both the chart bars and the data table, one disclaimer per chart', () => {
    for (const magnitude of [25, 50, 0, 100]) {
      const vm = demo(sc(magnitude, 7, 'both'));
      const expected = {
        oil: ['a', 'b', 'c'].map((e) => text(idx('oil', e, magnitude))),
        lng: ['a', 'd'].map((e) => text(idx('lng', e, magnitude))),
      };
      for (const id of ['oil', 'lng'] as const) {
        const html = panel(vm, id);
        expect(exposureValues(html, 'tspan')).toEqual(expected[id]);
        expect(exposureValues(html, 'span')).toEqual(expected[id]);
        expect(count(html, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
        expect(expected[id].length).toBeLessThanOrEqual(5);
      }
    }
  });

  it('ranks the oil economies A, B, C and LNG A, D, in descending order', () => {
    const html = panel(demo(), 'oil');
    const order = ['Demo Economy A', 'Demo Economy B', 'Demo Economy C'].map((n) => html.indexOf(`<th scope="row">${n}`));
    expect(order).toEqual([...order].sort((x, y) => x - y));
    expect(order.every((i) => i > 0)).toBe(true);
    const lng = panel(demo(), 'lng');
    expect(lng.indexOf('<th scope="row">Demo Economy A')).toBeLessThan(lng.indexOf('<th scope="row">Demo Economy D'));
  });
});

describe('chart data tables equal the engine output', () => {
  const flowTexts = (v: CalculatedValue, rate: string | null) =>
    v.status === 'calculated' ? formatQuantity(v.value, rate ? `${v.unit} ${rate}` : v.unit) : 'not calculable';

  it.each([sc(25, 7, 'both'), sc(50, 10, 'both'), sc(0, 1, 'both'), sc(100, 365, 'both'), sc(33, 90, 'both')])(
    'demo scenario %j',
    (scenario) => {
      const flows = demoData.flows.map(mapDemoFlow).filter((f): f is NonNullable<typeof f> => f !== null);
      const names = new Map(demoData.economies.map((e) => [e.id as string, e.name]));
      const shares = demoData.dependencyShares
        .map((s) => mapDemoShare(s, names.get(s.economyId as string) ?? ''))
        .filter((s): s is NonNullable<typeof s> => s !== null);
      const engine = calculate({ scenario, flows, dependencyShares: shares });
      const ranked = rankExposureByCommodity(engine.exposureByCommodity);
      const vm = demo(scenario);
      for (const id of ['oil', 'lng'] as const) {
        const [flowTable, exposureTable] = tables(panel(vm, id));
        const r = engine.perCommodity[id];
        const cells = tableCells(flowTable);
        expect(cells[0]).toBe('Baseline daily flow');
        expect(cells[1]).toBe(flowTexts(r.baselineDailyFlow, 'per day'));
        expect(cells[3]).toBe('Hypothetical daily flow reduction');
        expect(cells[4]).toBe(flowTexts(r.dailyReducedFlow, 'per day'));
        const rows = ranked[id] ?? [];
        expect(exposureValues(exposureTable, 'span')).toEqual(rows.map((e) => flowTexts(e.scenarioExposureIndex, null)));
        for (const e of rows) expect(exposureTable).toContain(`<th scope="row">${esc(e.economyName)}</th>`);
      }
    },
  );
});

describe('scenario changes update results; commodities are never merged', () => {
  const OIL_UNIT = 'demo oil units';
  const LNG_UNIT = 'demo LNG units';

  it('magnitude 50', () => {
    const vm = demo(sc(50, 7, 'both'));
    const oil = panel(vm, 'oil');
    const lng = panel(vm, 'lng');
    expect(oil).toContain('Hypothetical daily flow reduction: <strong>500 demo oil units per day</strong>');
    expect(lng).toContain('Hypothetical daily flow reduction: <strong>100 demo LNG units per day</strong>');
    expect(exposureValues(oil, 'span')[0]).toBe('40 percent');
    expect(oil).toContain('Disruption magnitude: <strong>50 percent</strong>');
  });

  it('duration 10', () => {
    const vm = demo(sc(25, 10, 'both'));
    expect(panel(vm, 'oil')).toContain('Hypothetical cumulative flow reduction: <strong>2,500 demo oil units</strong>');
    expect(panel(vm, 'lng')).toContain('Hypothetical cumulative flow reduction: <strong>500 demo LNG units</strong>');
    expect(panel(vm, 'oil')).toContain('Disruption duration: <strong>10 days</strong>');
  });

  it('scope oil: no LNG panel or LNG text anywhere', () => {
    const html = body(demo(sc(25, 7, 'oil')));
    expect(panelsOf(html)).toHaveLength(1);
    expect(html).toContain('data-commodity="oil"');
    expect(html).not.toMatch(/LNG units|data-commodity="lng"|<h2[^>]*>LNG</);
  });

  it('scope lng: no oil panel or oil text anywhere', () => {
    const html = body(demo(sc(25, 7, 'lng')));
    expect(panelsOf(html)).toHaveLength(1);
    expect(html).toContain('data-commodity="lng"');
    expect(html).not.toMatch(/oil units|data-commodity="oil"|Crude oil<\/h2>/);
  });

  it('magnitude 0 shows labelled zero values; magnitude 100 shows the full baseline', () => {
    const zero = demo(sc(0, 7, 'both'));
    const oil0 = panel(zero, 'oil');
    expect(oil0).toMatch(/Hypothetical daily flow reduction: <strong>0 demo oil units per day<\/strong> <span class="class-label" data-class="Calculated">/);
    expect(oil0).toContain('Hypothetical cumulative flow reduction: <strong>0 demo oil units</strong>');
    expect(exposureValues(oil0, 'span')).toEqual(['0 percent', '0 percent', '0 percent']);
    const full = demo(sc(100, 7, 'both'));
    expect(panel(full, 'oil')).toContain('Hypothetical daily flow reduction: <strong>1,000 demo oil units per day</strong>');
    expect(panel(full, 'lng')).toContain('Hypothetical cumulative flow reduction: <strong>1,400 demo LNG units</strong>');
    expect(exposureValues(panel(full, 'oil'), 'span')).toEqual(['80 percent', '50 percent', '20 percent']);
  });

  it('never merges: no panel has the other unit, no element or table row combines both, no combined series', () => {
    for (const s of [sc(25, 7, 'both'), sc(50, 10, 'both'), sc(0, 1, 'both'), sc(100, 365, 'both')]) {
      const vm = demo(s);
      const oil = panel(vm, 'oil');
      const lng = panel(vm, 'lng');
      expect(oil).not.toContain(LNG_UNIT);
      expect(lng).not.toContain(OIL_UNIT);
      const all = body(vm);
      for (const el of all.split(/<\/(?:li|td|p|text|tspan|strong|figcaption|caption)>/)) {
        expect(el.includes(OIL_UNIT) && el.includes(LNG_UNIT)).toBe(false);
      }
      expect(all).not.toMatch(/combined|total (oil|LNG)|oil and LNG|oil \+ LNG/i);
      expect(count(all, '<figure class="chart chart-flow"')).toBe(2);
      for (const p of [oil, lng]) expect(count(p, '<figure class="chart chart-flow"')).toBe(1);
    }
  });
});

describe('Historical mode (synthetic fixture and empty dataset)', () => {
  const FORBIDDEN = ['demo oil units', 'demo LNG units', 'Demo Economy', 'Illustrative', DEMO_MARKER, DEMO_NO_SOURCE_TEXT, 'demo-'];

  it('shows no synthetic content and keeps the "Crude oil" and "LNG" headings', () => {
    for (const dataset of [CURATED, EMPTY]) {
      const html = body(hist(BOTH, dataset));
      for (const f of FORBIDDEN) expect(html).not.toContain(f);
      expect(html).toMatch(/<h2 id="[^"]*">Crude oil<\/h2>/);
      expect(html).toMatch(/<h2 id="[^"]*">LNG<\/h2>/);
      expect(html).not.toMatch(/<h2[^>]*>(oil|lng|Test crude oil|Test LNG)<\/h2>/);
    }
  });

  it('empty dataset: Source unavailable and a not-calculable message naming the missing input', () => {
    const html = body(hist(BOTH, EMPTY));
    expect(count(html, SOURCE_UNAVAILABLE_TEXT)).toBeGreaterThanOrEqual(2);
    expect(html).toContain('Not calculable: missing baselineTransitFlow');
    expect(html).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
  });

  it('no-economy message for the commodity without a Quantified_Economy', () => {
    const [, lng] = panelsOf(body(hist()));
    expect(lng).toContain(NO_VERIFIED_COUNTRY_DATA_TEXT);
  });

  it('shows the engine formulas verbatim with Historical labels', () => {
    const html = body(hist());
    for (const key of ['dailyReducedFlow', 'cumulativeReducedFlow', 'scenarioExposureIndex'] as const) {
      expect(count(html, esc(FORMULAS[key].text))).toBe(2);
    }
    expect(html).toContain(esc(FORMULAS.annualToDailyStep.text));
    expect(html).toContain(esc(FORMULAS.baselineDailyPassthrough.text));
    expect(html).toMatch(/Baseline_Transit_Flow <span class="class-label" data-class="Historical">/);
  });
});

describe('demo loading and error states never show Curated values', () => {
  it.each([['loading', LOADING], ['error', FAILED]] as const)('%s', (_n, state) => {
    for (const scope of ['both', 'oil', 'lng'] as const) {
      const html = body(demo(sc(25, 7, scope), state));
      for (const leaked of ['2,000', '36,500', '5,000', 'test oil unit', 'test lng unit', 'Test crude', 'Test LNG', 'Test Economy', 'Title s-', '40 percent', 'Reference period', SOURCE_UNAVAILABLE_TEXT]) {
        expect(html).not.toContain(leaked);
      }
      expect(html).not.toContain('Historical');
      for (const p of panelsOf(html)) {
        expect(count(p, DEMO_DATA_UNAVAILABLE_TEXT)).toBeGreaterThanOrEqual(5);
        expect(p).toContain(`Hypothetical daily flow reduction: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
        // The formula list names classifications; no result or chart figure carries a Calculated label.
        // Results and Charts now precede the Formulas; the slice covers both.
        expect(p.slice(p.indexOf('<h3>Results</h3>'), p.indexOf('<h3>Formulas</h3>'))).not.toContain('data-class="Calculated"');
      }
      expect(html).toMatch(/<h2 id="[^"]*">(Crude oil|LNG)<\/h2>/);
    }
  });

  it('keeps demo chart titles and captions prefixed in the unavailable state', () => {
    const html = body(demo(BOTH, FAILED));
    for (const t of html.matchAll(/<figcaption class="chart-title">([^<]*)</g)) expect(t[1].startsWith(DEMO_TITLE_PREFIX)).toBe(true);
    for (const t of html.matchAll(/<caption>([^<]*)</g)) expect(t[1].startsWith(DEMO_TITLE_PREFIX)).toBe(true);
  });
});

describe('demo notices, labels, markers, titles and announcements', () => {
  const vm = demo();
  const html = body(vm);

  it('Demo_No_Source_Text on every synthetic input (flows and shares)', () => {
    // 2 baselines + 5 shares, each once.
    expect(count(html, DEMO_NO_SOURCE_TEXT)).toBe(7);
    expect(count(html, 'class="no-source"')).toBe(7);
    expect(count(html, 'class="fictional-assumption"')).toBe(7);
  });

  it('the Demo_Marker follows every Hypothetical and Calculated Class_Label, controls included', () => {
    const labelled = [...html.matchAll(/data-class="(Hypothetical|Calculated)">\1<\/span>( <span class="demo-marker">Illustrative demo<\/span>)?/g)];
    expect(labelled.length).toBeGreaterThan(20);
    expect(labelled.filter((m) => m[2] === undefined)).toHaveLength(0);
    const controls = html.slice(0, html.indexOf('commodity-panels'));
    expect(count(controls, 'data-class="Hypothetical"')).toBe(3);
    expect(count(controls, `<span class="demo-marker">${DEMO_MARKER}</span>`)).toBe(3);
  });

  it('never shows "Historical" in demo mode and uses Illustrative for inputs', () => {
    expect(html).not.toContain('Historical');
    expect(html).toContain('data-class="Illustrative"');
  });

  it('prefixes every chart title, SVG title and table caption with the demo title prefix', () => {
    const titles = [
      ...[...html.matchAll(/<figcaption class="chart-title">([^<]*)</g)],
      ...[...html.matchAll(/<caption>([^<]*)</g)],
      ...[...html.matchAll(/<title id="[^"]*">([^<]*)</g)],
    ];
    expect(titles).toHaveLength(2 * (2 + 2 + 2)); // per commodity: 2 figcaptions, 2 captions, 2 SVG titles
    for (const t of titles) expect(t[1].startsWith(DEMO_TITLE_PREFIX)).toBe(true);
  });

  it('puts the exact exposure disclaimer once per exposure chart', () => {
    expect(count(html, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(2);
    expect(count(html, '<figure class="chart chart-exposure"')).toBe(2);
  });

  it('demo formulas have the same text as the engine, with Illustrative instead of Historical', () => {
    const formulas = Object.values(vm.formulas) as { inputs: { classLabel: string }[] }[];
    for (const f of formulas) {
      expect(f.inputs.some((i) => i.classLabel === CLASS_LABELS.historical)).toBe(false);
    }
    expect(vm.formulas.dailyReducedFlow.text).toBe(FORMULAS.dailyReducedFlow.text);
    const oil = panel(vm, 'oil');
    const lng = panel(vm, 'lng');
    expect(oil).toContain(esc(FORMULAS.baselineDailyPassthrough.text));
    expect(lng).toContain(esc(FORMULAS.annualToDailyStep.text));
    expect(oil).toMatch(/Baseline_Transit_Flow <span class="class-label" data-class="Illustrative">/);
    expect(oil).toContain(esc(FORMULAS.scenarioExposureIndex.text));
  });

  it('announcement starts with "Illustrative demo." and stays within 150 characters for any scenario', () => {
    // Exhaustive over every magnitude, with duration extremes, every scope and every data state.
    for (let m = 0; m <= 100; m++) {
      for (const d of [1, 7, 99, 365]) {
        for (const scope of ['oil', 'lng', 'both'] as const) {
          const s = sc(m, d, scope);
          for (const v of [demo(s), demo(s, LOADING), demo(s, FAILED)]) {
            expect(v.announcement.startsWith(DEMO_ANNOUNCEMENT_PREFIX)).toBe(true);
            expect(v.announcement.length).toBeLessThanOrEqual(150);
          }
          for (const v of [hist(s), hist(s, EMPTY)]) {
            expect(v.announcement.length).toBeLessThanOrEqual(150);
            expect(v.announcement).not.toContain(DEMO_ANNOUNCEMENT_PREFIX);
          }
        }
      }
    }
  });
});

describe('structure and semantics', () => {
  it.each([['historical', hist()], ['demo', demo()]] as const)('%s: heading hierarchy and semantic tables', (_n, vm) => {
    const html = body(vm);
    const headings = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    expect(headings[0]).toBe(1);
    expect(headings.filter((h) => h === 1)).toHaveLength(1);
    expect(headings.filter((h) => h === 2)).toHaveLength(3);
    headings.forEach((h, i) => {
      if (i > 0) expect(h - headings[i - 1]).toBeLessThanOrEqual(1);
    });
    for (const p of panelsOf(html)) expect(p).toMatch(/^[^]*?<h2[^]*?<h3>Results<\/h3>[^]*<h3>Charts<\/h3>[^]*<h3>Formulas<\/h3>[^]*<h3>Inputs<\/h3>[^]*<h3>Modelling assumptions<\/h3>/);
    const all = tables(html);
    expect(all.length).toBeGreaterThanOrEqual(3);
    for (const t of all) {
      expect(t).toMatch(/<caption>[^<]+<\/caption>/);
      expect(t).toContain('<th scope="col">');
      expect(t).toContain('<th scope="row">');
    }
    expect(html).not.toMatch(/<h4/);
  });

  it('panel headings use the approved display labels in every state', () => {
    for (const vm of [hist(), hist(BOTH, EMPTY), demo(), demo(BOTH, FAILED), demo(BOTH, LOADING)]) {
      const html = body(vm);
      expect(html).toContain(`>${COMMODITY_DISPLAY_LABELS.oil}</h2>`);
      expect(html).toContain(`>${COMMODITY_DISPLAY_LABELS.lng}</h2>`);
    }
  });
});

describe('approved presentation fixes', () => {
  it('COMMODITY_DISPLAY_LABELS has the exact approved text', () => {
    expect(COMMODITY_DISPLAY_LABELS).toEqual({ oil: 'Crude oil', lng: 'LNG' });
  });

  it('scope radios use the shared labels', () => {
    const html = body(hist());
    expect(html).toContain(`/> ${COMMODITY_DISPLAY_LABELS.oil}</label>`);
    expect(html).toContain(`/> ${COMMODITY_DISPLAY_LABELS.lng}</label>`);
  });

  const view = (demoMarker?: boolean) => {
    const state = createInitialScenarioState();
    const noop = () => {};
    return renderToStaticMarkup(
      <ScenarioControlsView
        scenario={state.scenario} drafts={state.drafts} errors={state.errors}
        onMagnitude={noop} onDuration={noop} onScope={noop} onReset={noop}
        {...(demoMarker === undefined ? {} : { demoMarker })}
      />,
    );
  };

  it('shows the Demo_Marker beside each of the three Hypothetical labels only when demoMarker is set', () => {
    const on = view(true);
    expect(count(on, 'data-class="Hypothetical">Hypothetical</span> <span class="demo-marker">Illustrative demo</span>')).toBe(3);
    expect(on).not.toContain('data-class="Illustrative"');
    for (const off of [view(false), view()]) {
      expect(off).not.toContain('demo-marker');
      expect(count(off, 'data-class="Hypothetical"')).toBe(3);
    }
  });

  it('the connected controls show markers in demo mode and none in Historical mode', () => {
    const controls = (h: string) => h.slice(0, h.indexOf('commodity-panels'));
    expect(count(controls(body(demo())), 'demo-marker')).toBe(3);
    expect(controls(body(hist()))).not.toContain('demo-marker');
  });
});
