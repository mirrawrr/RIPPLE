/**
 * Task 9.4: ScenarioLabView and CommodityResultPanel. Node environment: static markup of the real
 * components over the real view-model selector, with synthetic Historical fixtures and the real
 * Demo_Dataset file. Effects are covered by tests/e2e/scenario-lab.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CommodityResultPanel } from '../components/CommodityResultPanel';
import {
  DEMO_ANNOUNCEMENT_PREFIX,
  DEMO_DATA_ERROR_EXPLANATION,
  DEMO_DATA_LOADING_EXPLANATION,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_MARKER,
  DEMO_NO_SOURCE_TEXT,
  DEMO_TITLE_PREFIX,
  NO_VERIFIED_BASELINE_EXPLANATION,
  SCENARIO_EXPOSURE_DISCLAIMER,
  SOURCE_UNAVAILABLE_TEXT,
} from '../config/constants';
import { DEMO_FILE, type DemoState } from '../data/demoLoader';
import type { LoadedDataset } from '../data/loader';
import { DemoDatasetSchema } from '../data/schema';
import { selectViewModel, type ViewModel } from '../domain/viewModel';
import type { ActiveScenario } from '../engine/types';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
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

const src = (id: string) => ({
  id, publisher: 'P', title: `Title ${id}`, url: 'https://example.org/x', publicationDate: '2023-01-01',
  referencePeriodStart: '2022-01-01', referencePeriodEnd: '2022-12-31', unit: 'u', retrievalDate: '2023-02-01',
  licence: 'L', attributionRequirement: 'A', verificationStatus: 'verified', verificationDate: '2023-02-02',
});

const EMPTY = {
  datasets: [], chokepoints: [], commodities: [], economies: [], sourceRecords: [], historicalObservations: [],
  dependencyShares: [], qualitativeDependencies: [], graphNodes: [], graphEdges: [],
} as unknown as LoadedDataset;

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

const model = (mode: 'historical' | 'demo', dataset: LoadedDataset, demo: DemoState, scenario = BOTH): ViewModel =>
  selectViewModel({ mode, dataset, demo, scenario, analysisDate: DATE });
const hist = (dataset = CURATED, scenario = BOTH) => model('historical', dataset, IDLE, scenario);
const demo = (state: DemoState = READY, scenario = BOTH) => model('demo', CURATED, state, scenario);

const panel = (vm: ViewModel, id: 'oil' | 'lng') => renderToStaticMarkup(<CommodityResultPanel viewModel={vm} commodityId={id} />);
const body = (vm: ViewModel) =>
  renderToStaticMarkup(
    <ModeProvider initialMode={vm.mode}>
      <ScenarioProvider initialScenario={vm.scenario.commodityScope === 'both' ? BOTH : { ...BOTH, commodityScope: vm.scenario.commodityScope }}>
        <ScenarioLabBody viewModel={vm} />
      </ScenarioProvider>
    </ModeProvider>,
  );
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;');
const count = (s: string, sub: string) => s.split(sub).length - 1;
const panelsOf = (html: string) => html.split('<section class="commodity-panel"').slice(1);

describe('panels per commodity in scope', () => {
  it.each([
    ['oil', ['oil']],
    ['lng', ['lng']],
    ['both', ['oil', 'lng']],
  ] as const)('scope %s renders exactly its panels', (scope, ids) => {
    const html = body(hist(CURATED, { ...BOTH, commodityScope: scope }));
    expect(panelsOf(html)).toHaveLength(ids.length);
    for (const id of ids) expect(html).toContain(`data-commodity="${id}"`);
  });

  it('keeps oil and LNG separate: each panel has only its own unit and no combined figure', () => {
    const [oil, lng] = panelsOf(body(hist()));
    expect(oil).toContain('test oil unit');
    expect(oil).not.toContain('test lng unit');
    expect(lng).toContain('test lng unit');
    expect(lng).not.toContain('test oil unit');
    expect(body(hist())).not.toMatch(/combined|total (oil|LNG)/i);
  });
});

describe('Historical panel content', () => {
  const vm = hist();
  const oil = panel(vm, 'oil');
  const lng = panel(vm, 'lng');

  it('shows every formula text from the view-model and the term classifications', () => {
    // Annual step only for the per-year commodity; the per-day passthrough only for the per-day one.
    expect(lng).toContain(esc(vm.formulas.annualToDailyStep.text));
    expect(oil).toContain(esc(vm.formulas.baselineDailyPassthrough.text));
    expect(oil).not.toContain(esc(vm.formulas.annualToDailyStep.text));
    for (const html of [oil, lng]) {
      expect(html).toContain(esc(vm.formulas.dailyReducedFlow.text));
      expect(html).toContain(esc(vm.formulas.cumulativeReducedFlow.text));
      expect(html).toContain(esc(vm.formulas.scenarioExposureIndex.text));
      expect(html).toContain('data-class="Historical"');
    }
  });

  it('shows inputs with label, unit, source, period and Observation_Age', () => {
    expect(oil).toContain('Baseline transit flow');
    expect(oil).toContain('test oil unit');
    expect(oil).toContain('Title s-oil');
    expect(oil).toContain('Reference period');
    expect(oil).toContain('reference period ended');
    expect(oil).toContain('data-class="Historical"');
  });

  it('states Period_Day_Count as Hypothetical with its 366 days and reference year', () => {
    expect(lng).toMatch(/Period day count: <strong>366 days \(reference year 2020\)<\/strong> <span class="class-label" data-class="Hypothetical">/);
    expect(oil).not.toContain('Period day count');
  });

  it('labels outputs Calculated with the flow-reduction wording, never "remaining"', () => {
    expect(oil).toContain('Baseline daily flow: <strong>2,000 test oil unit per day</strong>');
    expect(oil).toContain('Hypothetical daily flow reduction: <strong>500 test oil unit per day</strong>');
    expect(oil).toContain('Hypothetical cumulative flow reduction: <strong>3,500 test oil unit</strong>');
    expect(count(oil, 'data-class="Calculated"')).toBeGreaterThanOrEqual(3);
    expect(oil + lng).not.toMatch(/remaining/i);
    expect(oil).not.toContain(DEMO_MARKER);
  });

  it('lists the modelling assumptions from the view-model', () => {
    for (const a of vm.assumptions) expect(oil).toContain(`<li>${a}</li>`);
    expect(oil).toContain('<h3>Modelling assumptions</h3>');
  });

  it('shows Source unavailable and not-calculable text naming the missing input, with no demo content', () => {
    const empty = body(hist(EMPTY));
    expect(count(empty, SOURCE_UNAVAILABLE_TEXT)).toBeGreaterThanOrEqual(2);
    expect(empty).toContain('Not calculable: missing baselineTransitFlow');
    expect(empty).not.toMatch(/demo|Illustrative|Demo Economy|synthetic/i);
  });

  it('shows the no-economy message for a commodity without a Quantified_Economy', () => {
    expect(lng).toContain('No verified country-level data available for this commodity');
  });

  it('puts exactly one exposure disclaimer in each exposure chart that has rows', () => {
    expect(count(oil, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
    expect(count(lng, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(0);
  });
});

describe('demo panel content', () => {
  const vm = demo();
  const oil = panel(vm, 'oil');
  const lng = panel(vm, 'lng');

  it('shows the defaults results with Calculated and the Demo_Marker', () => {
    expect(oil).toContain('Baseline daily flow: <strong>1,000 demo oil units per day</strong>');
    expect(oil).toContain('Hypothetical daily flow reduction: <strong>250 demo oil units per day</strong>');
    expect(oil).toContain('Hypothetical cumulative flow reduction: <strong>1,750 demo oil units</strong>');
    expect(lng).toContain('Baseline daily flow: <strong>200 demo LNG units per day</strong>');
    expect(lng).toContain('Hypothetical daily flow reduction: <strong>50 demo LNG units per day</strong>');
    expect(oil).toContain(`data-class="Calculated"`);
    expect(oil).toContain(`<span class="demo-marker">${DEMO_MARKER}</span>`);
  });

  it('shows inputs as Illustrative with Demo_No_Source_Text, and Period_Day_Count 365 as Hypothetical with the marker', () => {
    expect(oil).toContain('data-class="Illustrative"');
    expect(count(oil, DEMO_NO_SOURCE_TEXT)).toBeGreaterThanOrEqual(2);
    expect(lng).toMatch(/Period day count: <strong>365 days<\/strong> <span class="class-label" data-class="Hypothetical">Hypothetical<\/span> <span class="demo-marker">/);
    expect(oil).toMatch(/Disruption magnitude: <strong>25 percent<\/strong> <span class="class-label" data-class="Hypothetical">Hypothetical<\/span> <span class="demo-marker">/);
  });

  it('uses fictional economies and never Historical, source titles or Observation_Age', () => {
    expect(oil).toContain('Demo Economy A (fictional)');
    const all = oil + lng;
    expect(all).not.toContain('Historical');
    expect(all).not.toMatch(/reference period ended|Older reference period|Reference period|Source:/);
    expect(all).not.toContain('Title s-');
    expect(all).not.toContain('Test crude');
    expect(all).not.toContain('Test Economy');
  });

  it('keeps one disclaimer per exposure chart and the demo chart titles', () => {
    expect(count(oil, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
    expect(count(lng, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
    expect(oil).toContain('Demo oil (fictional units): baseline daily flow');
    expect(oil).toContain(DEMO_TITLE_PREFIX);
  });

  it.each([['loading', LOADING], ['error', FAILED]] as const)(
    'shows "Demo data unavailable" for every figure when the demo is %s, never Curated values',
    (_n, state) => {
      const html = body(demo(state));
      expect(html).not.toMatch(/Test crude|Test LNG|Test Economy|test oil unit|2000|Title s-/);
      for (const p of panelsOf(html)) {
        expect(p).toContain(`Baseline transit flow: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
        expect(p).toContain(`Baseline daily flow: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
        expect(p).toContain(`Hypothetical daily flow reduction: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
        expect(p).toContain(`Hypothetical cumulative flow reduction: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
      }
      expect(html).not.toContain('Historical');
    },
  );
});

describe('results first', () => {
  const FIGURES = ['Baseline daily flow', 'Hypothetical daily flow reduction', 'Hypothetical cumulative flow reduction'];
  const ORDER = ['<h3>Results</h3>', '<h3>Charts</h3>', '<h3>Formulas</h3>', '<h3>Inputs</h3>', '<h3>Modelling assumptions</h3>'];

  it.each([['historical', hist()], ['demo', demo()]] as const)('%s: Results directly follows the h2, then Charts, Formulas, Inputs, assumptions', (_n, vm) => {
    for (const html of panelsOf(body(vm))) {
      const at = ORDER.map((h) => html.indexOf(h));
      expect(at.every((i) => i > 0)).toBe(true);
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(html.indexOf('<h3>')).toBe(at[0]); // Results is the first h3
      expect(html).toMatch(/<\/h2><div class="results-section"><h3>Results<\/h3>/);
      const results = html.slice(at[0], at[1]);
      const pos = FIGURES.map((f) => results.indexOf(`${f}: <strong>`));
      expect(pos.every((i) => i >= 0)).toBe(true);
      expect(pos).toEqual([...pos].sort((a, b) => a - b));
      expect(count(html, 'class="panel-result"')).toBe(3);
      expect(html.indexOf('<figure')).toBeGreaterThan(at[1]);
    }
  });

  it('demo defaults keep exact text, Calculated label and marker in the Results section', () => {
    const [oil, lng] = panelsOf(body(demo())).map((h) => h.slice(h.indexOf('<h3>Results</h3>'), h.indexOf('<h3>Charts</h3>')));
    const m = `<span class="class-label" data-class="Calculated">Calculated</span> <span class="demo-marker">${DEMO_MARKER}</span>`;
    expect(oil).toContain(`Baseline daily flow: <strong>1,000 demo oil units per day</strong> ${m}`);
    expect(oil).toContain(`Hypothetical daily flow reduction: <strong>250 demo oil units per day</strong> ${m}`);
    expect(oil).toContain(`Hypothetical cumulative flow reduction: <strong>1,750 demo oil units</strong> ${m}`);
    expect(lng).toContain(`Baseline daily flow: <strong>200 demo LNG units per day</strong> ${m}`);
    expect(lng).toContain(`Hypothetical daily flow reduction: <strong>50 demo LNG units per day</strong> ${m}`);
    expect(lng).toContain(`Hypothetical cumulative flow reduction: <strong>350 demo LNG units</strong> ${m}`);
  });
});

describe('shared exposure scale', () => {
  const note = /Shared scale for the exposure charts shown: 0 to <span data-exposure-index="" class="exposure-value">20 percent<\/span>/;

  it('both scope in demo: both exposure charts use the same maximum (20 percent at 25) and show the note', () => {
    const html = body(demo());
    expect(count(html, 'chart-scale-note')).toBe(2);
    for (const p of panelsOf(html)) {
      expect(p).toMatch(note);
      expect(p).toContain('<tspan data-exposure-index="">0 percent</tspan>');
      expect(p).toContain('<tspan data-exposure-index="">20 percent</tspan>');
    }
  });

  it.each(['oil', 'lng'] as const)('single scope %s: no shared-scale note', (scope) => {
    const html = body(demo(READY, { ...BOTH, commodityScope: scope }));
    expect(count(html, 'chart-scale-note')).toBe(0);
    expect(html).not.toContain('Shared scale');
  });

  it('is not applied when one commodity has no exposure rows (Historical fixture)', () => {
    expect(body(hist())).not.toContain('Shared scale');
  });

  it('leaves rankings and values unchanged', () => {
    const [oil] = panelsOf(body(demo()));
    expect(oil.indexOf('Demo Economy A')).toBeLessThan(oil.indexOf('Demo Economy B'));
    expect(oil).toContain('12.5 percent');
  });
});

describe('unavailable-state explanations', () => {
  it('Historical without a verified baseline: explanation beside the original text, no demo text', () => {
    const html = body(hist(EMPTY));
    expect(count(html, NO_VERIFIED_BASELINE_EXPLANATION)).toBe(6); // 3 figures x 2 panels
    expect(count(html, SOURCE_UNAVAILABLE_TEXT)).toBeGreaterThanOrEqual(2);
    expect(html).toContain('Not calculable: missing baselineTransitFlow');
    expect(html).not.toMatch(/demo|Illustrative|synthetic/i);
    expect(body(hist())).not.toContain(NO_VERIFIED_BASELINE_EXPLANATION.slice(0, 20));
  });

  it.each([
    ['loading', LOADING, DEMO_DATA_LOADING_EXPLANATION, DEMO_DATA_ERROR_EXPLANATION],
    ['error', FAILED, DEMO_DATA_ERROR_EXPLANATION, DEMO_DATA_LOADING_EXPLANATION],
  ] as const)('demo %s keeps "Demo data unavailable" and adds its own explanation', (_n, state, shown, other) => {
    const html = body(demo(state));
    expect(count(html, shown)).toBe(6);
    expect(html).not.toContain(other);
    expect(html).not.toContain(NO_VERIFIED_BASELINE_EXPLANATION);
    for (const p of panelsOf(html)) {
      expect(p).toContain(`Hypothetical daily flow reduction: <strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong><span class="figure-explanation">${shown}</span>`);
    }
  });

  it('no explanation appears on calculated figures', () => {
    for (const vm of [demo(), hist()]) expect(body(vm)).not.toContain('figure-explanation');
  });
});

describe('announcements', () => {
  const scenarios: ActiveScenario[] = [
    BOTH,
    { magnitudePercent: 100, durationDays: 365, commodityScope: 'both' },
    { magnitudePercent: 0, durationDays: 1, commodityScope: 'oil' },
    { magnitudePercent: 50, durationDays: 30, commodityScope: 'lng' },
  ];

  it('stays within 150 characters in every mode and state, with the demo prefix in demo mode', () => {
    for (const s of scenarios) {
      for (const vm of [hist(CURATED, s), hist(EMPTY, s), demo(READY, s), demo(LOADING, s), demo(FAILED, s)]) {
        expect(vm.announcement.length).toBeLessThanOrEqual(150);
        if (vm.mode === 'demo') expect(vm.announcement.startsWith(DEMO_ANNOUNCEMENT_PREFIX)).toBe(true);
      }
    }
  });

  it('names each commodity separately in its own unit', () => {
    const a = demo(READY, { ...BOTH, magnitudePercent: 50 }).announcement;
    expect(a).toContain('demo oil units per day');
    expect(a).toContain('demo LNG units per day');
  });

  it('is sent through the shared announcer once per scenario change, never on mount, with no second live region', () => {
    const source = readFileSync('src/views/ScenarioLabView.tsx', 'utf8');
    expect(source).toMatch(/useAnnounce\(\)/);
    expect(source).toMatch(/previous\.current !== null && previous\.current !== key/);
    expect(source).not.toMatch(/aria-live|role="status"|LiveRegion/);
  });
});

describe('structure', () => {
  const html = body(demo());

  it('has a single h1, then the controls h2, then one h2 per panel with h3 sub-sections', () => {
    expect(count(html, '<h1')).toBe(1);
    const headings = [...html.matchAll(/<h([1-4])[ >][^]*?<\/h\1>/g)].map((m) => Number(m[1]));
    expect(headings[0]).toBe(1);
    expect(headings.filter((h) => h === 2)).toHaveLength(3); // controls + oil + LNG
    expect(headings.includes(4)).toBe(false);
    headings.forEach((h, i) => {
      if (i > 0) expect(h - headings[i - 1]).toBeLessThanOrEqual(1); // no skipped level
    });
    expect(html.indexOf('Scenario controls')).toBeLessThan(html.indexOf('class="commodity-panel"'));
  });

  it('adds no landmark or live region of its own', () => {
    expect(html).not.toMatch(/<(main|nav|header|footer|aside)\b|aria-live|role="(alert|status|banner)"/);
  });
});
