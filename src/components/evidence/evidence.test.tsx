/**
 * Task 10.1: Evidence_Panel and focus context (Req 10.1 to 10.9, 22.14, 22.16). Node environment:
 * static markup of the real components, with synthetic Source_Record fixtures and items derived from
 * the real view-model selector. Effects and real focus are covered by tests/e2e/evidence-panel.spec.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  DEMO_DATA_NOTICE,
  DEMO_NO_SOURCE_TEXT,
  EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
  EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
  EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
  EVIDENCE_LIMITATION_NO_PREDICTION,
  EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
  EVIDENCE_LIMITATION_NO_REROUTING,
  EVIDENCE_LIMITATION_STATIC_DATA,
  EVIDENCE_LIMITATION_SYNTHETIC_DATA,
  EVIDENCE_NONE_RECORDED,
  EVIDENCE_NOT_AVAILABLE_TEXT,
  EVIDENCE_NO_SOURCES_IN_DATASET_TEXT,
  EVIDENCE_PANEL_ID,
  EVIDENCE_PANEL_LABELS,
  OLDER_PERIOD_NOTICE,
  SCENARIO_EXPOSURE_DISCLAIMER,
  SOURCE_UNAVAILABLE_TEXT,
  type AppMode,
} from '../../config/constants';
import { DEMO_FILE, type DemoState } from '../../data/demoLoader';
import type { LoadedDataset } from '../../data/loader';
import { DemoDatasetSchema, SourceRecordSchema } from '../../data/schema';
import { formatObservationAge, formatReferencePeriod } from '../../domain/formatters';
import { computeObservationAge } from '../../domain/observationAge';
import { selectViewModel } from '../../domain/viewModel';
import { ENGINE_ASSUMPTIONS } from '../../engine';
import { ModeProvider } from '../../state/ModeProvider';
import { EvidenceProvider, visibleFocusedItem } from './EvidenceContext';
import { EvidenceOpenButton } from './EvidenceOpenButton';
import { EvidencePanel, EvidencePanelView, type EvidencePanelViewProps } from './EvidencePanel';
import { evidenceItemFromDemoCommodity, evidenceItemFromHistoricalCommodity } from './evidenceItems';
import {
  evidenceDisplayMode,
  resolveSourceRecords,
  toSourceRecordView,
  type CuratedEvidenceItem,
  type DemoEvidenceItem,
  type EvidenceItem,
  type SourceRecordView,
} from './evidenceTypes';
import { findMainHeading, resolveFocusReturnTarget, returnFocus } from './focusReturn';
import { DEMO_LIMITATIONS, GENERAL_LIMITATIONS, NO_REROUTING_LIMITATION } from './limitations';

const root = resolve(__dirname, '..', '..', '..');
const DATE = '2026-11-27';
const count = (s: string, sub: string) => s.split(sub).length - 1;
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- Fixtures ---------- */

const FULL_SOURCE: SourceRecordView = {
  id: 'src-full',
  publisher: 'Test Publisher',
  title: 'Test Source Title',
  url: 'https://example.org/report',
  publicationDate: '2024-03-01',
  referencePeriod: { start: '2022-01-01', end: '2022-12-31' },
  unit: 'test barrels',
  licence: 'Test Licence',
  attributionRequirement: 'Test attribution requirement',
  verificationStatus: 'verified',
};
const NO_DATES_SOURCE: SourceRecordView = {
  id: 'src-no-dates',
  publisher: 'Other Publisher',
  title: 'Undated Source',
  url: 'https://example.org/undated',
  unit: 'test units',
  licence: 'Other Licence',
  attributionRequirement: 'Other attribution',
  verificationStatus: 'unverified',
};

const curatedItem = (over: Partial<CuratedEvidenceItem> = {}): CuratedEvidenceItem => ({
  source: 'curated',
  kind: 'commodity-figure',
  id: 'item-1',
  label: 'Test figure',
  sourceRecordIds: ['src-full'],
  assumptions: ['Test assumption'],
  referencePeriods: [{ label: 'Test period', start: '2020-01-01', end: '2020-12-31' }],
  limitations: ['Test item limitation'],
  ...over,
});

const demoData = DemoDatasetSchema.parse(
  JSON.parse(readFileSync(resolve(root, 'public/data/demo/demo-dataset.json'), 'utf8')),
);
const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
const SCENARIO = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' } as const;

const demoModel = selectViewModel({
  mode: 'demo',
  dataset: {} as LoadedDataset,
  demo: READY,
  scenario: SCENARIO,
  analysisDate: DATE,
});
const demoOil = (() => {
  if (demoModel.demoStatus !== 'ready') throw new Error('demo fixture is not ready');
  return demoModel.commodities.oil;
})();
const demoItem: DemoEvidenceItem = evidenceItemFromDemoCommodity(demoOil);

const view = (over: Partial<EvidencePanelViewProps> = {}) =>
  renderToStaticMarkup(
    <EvidencePanelView
      isOpen
      mode="historical"
      item={null}
      records={[]}
      sourcesState="ready"
      analysisDate={DATE}
      onClose={() => {}}
      {...over}
    />,
  );

/* ---------- General mode ---------- */

describe('EvidencePanelView: closed', () => {
  it('is hidden (not visible, not in the tab order) and renders no content', () => {
    const html = view({ isOpen: false, item: curatedItem(), records: [FULL_SOURCE] });
    expect(html).toContain('hidden=""');
    expect(html).toContain(`id="${EVIDENCE_PANEL_ID}"`);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('<h2');
    expect(html).not.toContain(SCENARIO_EXPOSURE_DISCLAIMER);
  });
});

describe('EvidencePanelView: general mode (Historical, no item focused)', () => {
  const html = view({ records: [FULL_SOURCE, NO_DATES_SOURCE] });

  it('is a complementary region named "Evidence panel", open, with an h2 and a close button', () => {
    expect(html).toMatch(/^<aside /);
    expect(html).toContain(`aria-label="${EVIDENCE_PANEL_LABELS.panel}"`);
    expect(html).not.toContain('hidden');
    expect(html).toContain('<h2 tabindex="-1"');
    expect(html).toContain(`>${EVIDENCE_PANEL_LABELS.panel}</h2>`);
    expect(html).toContain(`>${EVIDENCE_PANEL_LABELS.close}</button>`);
    expect(count(html, '<h1')).toBe(0);
  });

  it('lists every Req 10.8 limitation exactly once, including the disclaimer', () => {
    const required = [
      EVIDENCE_LIMITATION_STATIC_DATA,
      EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
      NO_REROUTING_LIMITATION,
      EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
      EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
      EVIDENCE_LIMITATION_NO_PREDICTION,
      SCENARIO_EXPOSURE_DISCLAIMER,
    ];
    for (const text of required) expect(count(html, `<li>${escapeHtml(text)}</li>`), text).toBe(1);
    expect(GENERAL_LIMITATIONS).toEqual(required);
  });

  it('states no rerouting, pipeline bypass or stock drawdown using the engine assumptions', () => {
    expect(NO_REROUTING_LIMITATION).toBe(
      'No rerouting, pipeline bypass or stock drawdown is modelled (zero rerouting, zero pipeline bypass, zero stock drawdown).',
    );
    expect(NO_REROUTING_LIMITATION.startsWith(EVIDENCE_LIMITATION_NO_REROUTING)).toBe(true);
    for (const a of ENGINE_ASSUMPTIONS) expect(NO_REROUTING_LIMITATION).toContain(a);
  });

  it('lists all Source_Records with every Req 10.4 field', () => {
    expect(count(html, 'class="evidence-source"')).toBe(2);
    for (const text of [
      'Test Publisher',
      'Test Source Title',
      '2024-03-01',
      formatReferencePeriod({ start: '2022-01-01', end: '2022-12-31' }),
      'test barrels',
      'Test Licence',
      'Test attribution requirement',
      'verified',
    ]) {
      expect(html).toContain(text);
    }
  });

  it('shows "not available" for a missing publication date and a missing data reference period', () => {
    const only = view({ records: [NO_DATES_SOURCE] });
    expect(count(only, `<dd>${EVIDENCE_NOT_AVAILABLE_TEXT}</dd>`)).toBe(2);
    expect(EVIDENCE_NOT_AVAILABLE_TEXT).toBe('not available');
    expect(only).toContain('unverified');
  });

  it('opens every source link in a new tab with noopener noreferrer, as a plain link', () => {
    const only = view({ records: [FULL_SOURCE] });
    const anchors = only.match(/<a [^>]*>/g) ?? [];
    expect(anchors).toHaveLength(1);
    expect(anchors[0]).toContain('href="https://example.org/report"');
    expect(anchors[0]).toContain('target="_blank"');
    expect(anchors[0]).toContain('rel="noopener noreferrer"');
    expect(only).toContain('Test Source Title (opens in a new tab)</a>');
  });

  it('says honestly that no source is recorded when the dataset holds none (never an invented source)', () => {
    const empty = view({ records: [] });
    expect(empty).toContain(EVIDENCE_NO_SOURCES_IN_DATASET_TEXT);
    expect(empty).not.toContain('<a ');
    expect(EVIDENCE_NO_SOURCES_IN_DATASET_TEXT).toBe('No sources are recorded in the loaded dataset.');
  });

  it('shows "Source unavailable" when the source file failed and a loading line while loading', () => {
    expect(view({ sourcesState: 'unavailable' })).toContain(SOURCE_UNAVAILABLE_TEXT);
    expect(view({ sourcesState: 'loading' })).toContain('Loading sources');
  });

  it('shows no demo content and no Class_Label', () => {
    expect(html).not.toContain(DEMO_DATA_NOTICE);
    expect(html).not.toContain(DEMO_NO_SOURCE_TEXT);
    expect(html).not.toContain('class-label');
  });
});

/* ---------- Focused Curated item ---------- */

describe('EvidencePanelView: focused Curated item (Req 10.2 to 10.5)', () => {
  it('shows the source, assumptions, reference period with Observation_Age, and limitations', () => {
    const html = view({ item: curatedItem(), records: [FULL_SOURCE] });
    expect(html).toContain('Evidence for: Test figure');
    expect(html).toContain('Test Publisher');
    expect(html).toContain('Test assumption');
    expect(html).toContain('Test period: 2020-01-01 to 2020-12-31.');
    expect(html).toContain(formatObservationAge(computeObservationAge('2020-12-31', DATE)));
    expect(html).toContain('Test item limitation');
    for (const text of GENERAL_LIMITATIONS) expect(html).toContain(escapeHtml(text));
  });

  it('shows the Older_Period_Notice only for a stale period', () => {
    expect(view({ item: curatedItem() })).toContain(OLDER_PERIOD_NOTICE);
    const recent = curatedItem({ referencePeriods: [{ label: 'Recent', start: '2026-01-01', end: '2026-06-30' }] });
    const html = view({ item: recent });
    expect(html).toContain(formatObservationAge(computeObservationAge('2026-06-30', DATE)));
    expect(html).not.toContain(OLDER_PERIOD_NOTICE);
  });

  it('states each empty category explicitly and still shows limitations', () => {
    const empty = curatedItem({ sourceRecordIds: [], assumptions: [], referencePeriods: [], limitations: [] });
    const html = view({ item: empty, records: [FULL_SOURCE] });
    expect(html).toContain(`<p>${EVIDENCE_NONE_RECORDED.sources}</p>`);
    expect(html).toContain(`<p>${EVIDENCE_NONE_RECORDED.assumptions}</p>`);
    expect(html).toContain(`<p>${EVIDENCE_NONE_RECORDED.referencePeriods}</p>`);
    expect(html).toContain(escapeHtml(SCENARIO_EXPOSURE_DISCLAIMER));
    expect(html).not.toContain('class="evidence-source"');
    expect(EVIDENCE_NONE_RECORDED).toEqual({
      sources: 'No sources are recorded for this item.',
      assumptions: 'No assumptions are recorded for this item.',
      referencePeriods: 'No data reference periods are recorded for this item.',
    });
  });

  it('shows only the sources the item cites and "Source unavailable" for an id the dataset lacks', () => {
    const item = curatedItem({ sourceRecordIds: ['src-full', 'src-missing'] });
    const html = view({ item, records: [FULL_SOURCE, NO_DATES_SOURCE] });
    expect(count(html, 'class="evidence-source"')).toBe(2);
    expect(html).toContain('data-source-id="src-missing"');
    expect(html).toContain(SOURCE_UNAVAILABLE_TEXT);
    expect(html).not.toContain('Undated Source');
  });

  it('never shows a source while the dataset is loading or its source file failed', () => {
    const item = curatedItem();
    expect(view({ item, sourcesState: 'loading', records: [] })).toContain('Loading sources');
    const failed = view({ item, sourcesState: 'unavailable', records: [] });
    expect(failed).toContain(SOURCE_UNAVAILABLE_TEXT);
    expect(failed).not.toContain('<a ');
  });

  it('keeps the Curated behaviour for a map feature in demo mode (Req 22.16)', () => {
    const feature = curatedItem({ kind: 'map-feature', label: 'Test feature' });
    const html = view({ mode: 'demo', item: feature, records: [FULL_SOURCE] });
    expect(html).toContain('Test Publisher');
    expect(html).toContain('verified');
    expect(html).toContain('Test Licence');
    expect(html).toContain(formatObservationAge(computeObservationAge('2020-12-31', DATE)));
    expect(html).not.toContain(DEMO_DATA_NOTICE);
    expect(html).not.toContain(DEMO_NO_SOURCE_TEXT);
  });
});

/* ---------- Demo ---------- */

describe('EvidencePanelView: Demo_Dataset item (Req 22.14)', () => {
  const html = view({ mode: 'demo', item: demoItem, records: [FULL_SOURCE] });

  it('derives the item from the demo view-model, with its fictional assumption', () => {
    expect(demoItem.source).toBe('demo');
    expect(demoOil.baseline.status).toBe('available');
    if (demoOil.baseline.status !== 'available') throw new Error('unreachable');
    expect(demoItem.assumptions).toEqual([demoOil.baseline.fictionalAssumption]);
  });

  it('shows the Demo_Data_Notice, the Demo_No_Source_Text, the fictional assumption and the demo limitations', () => {
    expect(html).toContain(escapeHtml(DEMO_DATA_NOTICE));
    expect(html).toContain(DEMO_NO_SOURCE_TEXT);
    expect(html).toContain(escapeHtml(demoItem.assumptions[0]));
    for (const text of DEMO_LIMITATIONS) expect(count(html, `<li>${escapeHtml(text)}</li>`), text).toBe(1);
    expect(DEMO_LIMITATIONS).toEqual([
      ...GENERAL_LIMITATIONS,
      EVIDENCE_LIMITATION_SYNTHETIC_DATA,
      EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
    ]);
    expect(EVIDENCE_LIMITATION_SYNTHETIC_DATA.toLowerCase()).toContain('synthetic data');
    expect(EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES.toLowerCase()).toContain('fictional economies');
  });

  it('shows no Verification_Status, licence, attribution, source link, reference period or Observation_Age', () => {
    for (const text of [
      'Verification status',
      'Licence',
      'attribution',
      'Source link',
      'Publisher',
      'Data reference period',
      'reference period ended',
      OLDER_PERIOD_NOTICE,
      'Test Publisher',
      'Test Licence',
      'verified',
    ]) {
      expect(html, text).not.toContain(text);
    }
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('href=');
    expect(html).not.toContain('class="evidence-source"');
  });

  it('never uses the Historical Class_Label (the notice names Historical Observations only)', () => {
    expect(html).not.toContain('class-label');
    expect(html.replace(escapeHtml(DEMO_DATA_NOTICE), '')).not.toContain('Historical');
  });

  it('states "none recorded" for a demo item without assumptions', () => {
    const bare = view({ mode: 'demo', item: { ...demoItem, assumptions: [] } });
    expect(bare).toContain(EVIDENCE_NONE_RECORDED.assumptions);
  });

  it('general demo content has the notice, the demo limitations and the no-source text, and no Curated source', () => {
    const general = view({ mode: 'demo', item: null, records: [FULL_SOURCE, NO_DATES_SOURCE] });
    expect(general).toContain(escapeHtml(DEMO_DATA_NOTICE));
    expect(general).toContain(DEMO_NO_SOURCE_TEXT);
    for (const text of DEMO_LIMITATIONS) expect(general).toContain(escapeHtml(text));
    expect(general).not.toContain('Test Publisher');
    expect(general).not.toContain('<a ');
    expect(general).not.toContain('class-label');
  });
});

describe('evidenceDisplayMode: Historical and demo content never mix (Req 22.2, 22.6, 22.16)', () => {
  const featureItem = curatedItem({ kind: 'map-feature' });
  const cases: [AppMode, EvidenceItem | null, string][] = [
    ['historical', null, 'general-historical'],
    ['demo', null, 'general-demo'],
    ['historical', curatedItem(), 'curated-item'],
    ['demo', demoItem, 'demo-item'],
    ['demo', featureItem, 'curated-item'],
    ['demo', curatedItem(), 'general-demo'],
    ['historical', demoItem, 'general-historical'],
  ];
  for (const [mode, item, expected] of cases) {
    it(`${mode} + ${item ? `${item.source} ${item.kind}` : 'no item'} -> ${expected}`, () => {
      expect(evidenceDisplayMode(mode, item)).toBe(expected);
    });
  }

  it('a demo item in Historical_Mode renders general Historical content, not demo content', () => {
    const html = view({ mode: 'historical', item: demoItem });
    expect(html).not.toContain(escapeHtml(DEMO_DATA_NOTICE));
    expect(html).not.toContain(DEMO_NO_SOURCE_TEXT);
    expect(html).not.toContain(escapeHtml(demoItem.assumptions[0]));
  });

  it('a Curated non-map item in demo mode renders no Curated data', () => {
    const html = view({ mode: 'demo', item: curatedItem(), records: [FULL_SOURCE] });
    expect(html).not.toContain('Test Publisher');
    expect(html).not.toContain('Test assumption');
    expect(html).toContain(escapeHtml(DEMO_DATA_NOTICE));
  });
});

/* ---------- Helpers ---------- */

describe('resolveSourceRecords and toSourceRecordView', () => {
  it('keeps the item order and reports missing ids', () => {
    const r = resolveSourceRecords(['src-no-dates', 'nope', 'src-full'], [FULL_SOURCE, NO_DATES_SOURCE]);
    expect(r.found.map((s) => s.id)).toEqual(['src-no-dates', 'src-full']);
    expect(r.missingIds).toEqual(['nope']);
  });

  it('maps a validated Source_Record, keeping every displayed field', () => {
    const record = SourceRecordSchema.parse({
      id: 'sr-1',
      publisher: 'P',
      title: 'T',
      url: 'https://example.org/a',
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
    expect(toSourceRecordView(record)).toEqual({
      id: 'sr-1',
      publisher: 'P',
      title: 'T',
      url: 'https://example.org/a',
      publicationDate: '2023-01-01',
      referencePeriod: { start: '2022-01-01', end: '2022-12-31' },
      unit: 'u',
      licence: 'L',
      attributionRequirement: 'A',
      verificationStatus: 'verified',
    });
  });
});

describe('evidence item builders', () => {
  const src = (id: string) => ({
    id, publisher: 'P', title: `Title ${id}`, url: 'https://example.org/x', publicationDate: '2023-01-01',
    referencePeriodStart: '2022-01-01', referencePeriodEnd: '2022-12-31', unit: 'u', retrievalDate: '2023-02-01',
    licence: 'L', attributionRequirement: 'A', verificationStatus: 'verified', verificationDate: '2023-02-02',
  });
  const EMPTY = {
    datasets: [], chokepoints: [], commodities: [], economies: [], sourceRecords: [], historicalObservations: [],
    dependencyShares: [], qualitativeDependencies: [], graphNodes: [], graphEdges: [], mapFeatures: [],
  } as unknown as LoadedDataset;
  const CURATED = {
    ...EMPTY,
    commodities: [{ id: 'oil', name: 'Test crude oil' }, { id: 'lng', name: 'Test LNG' }],
    sourceRecords: [src('s-oil'), src('s-lng')],
    historicalObservations: [
      {
        id: 'obs-lng', datasetId: 'ds', chokepointId: 'cp', commodityId: 'lng', verificationStatus: 'verified',
        value: 36500, unit: 'test lng unit', timeBasis: 'per-year',
        referencePeriodStart: '2020-01-01', referencePeriodEnd: '2020-12-31',
        periodDayCount: { days: 366, referenceYear: 2020, isLeapYear: true }, sourceRecordIds: ['s-lng'],
      },
    ],
  } as unknown as LoadedDataset;
  const historical = selectViewModel({ mode: 'historical', dataset: CURATED, demo: { status: 'idle', file: DEMO_FILE }, scenario: SCENARIO, analysisDate: DATE });

  it('builds a Curated item from a sourced baseline: source ids, period, Period_Day_Count assumption', () => {
    const item = evidenceItemFromHistoricalCommodity(historical.commodities.lng);
    expect(item).toMatchObject({
      source: 'curated',
      kind: 'commodity-figure',
      id: 'commodity-lng',
      sourceRecordIds: ['s-lng'],
      referencePeriods: [{ label: 'Baseline transit flow', start: '2020-01-01', end: '2020-12-31' }],
      assumptions: ['Period day count: 366 days (reference year 2020)'],
    });
  });

  it('builds an item with no sources or periods when the baseline is unavailable', () => {
    const item = evidenceItemFromHistoricalCommodity(historical.commodities.oil);
    expect(item.sourceRecordIds).toEqual([]);
    expect(item.referencePeriods).toEqual([]);
    expect(item.assumptions).toEqual([]);
    const html = view({ item, records: [] });
    expect(html).toContain(EVIDENCE_NONE_RECORDED.sources);
    expect(html).toContain(EVIDENCE_NONE_RECORDED.referencePeriods);
  });

  it('builds a demo item with no source or period fields at all', () => {
    expect(Object.keys(demoItem).sort()).toEqual(['assumptions', 'id', 'kind', 'label', 'limitations', 'source']);
  });

  it('builds a demo item with no assumption when the demo data is unavailable', () => {
    const failed = selectViewModel({ mode: 'demo', dataset: EMPTY, demo: { status: 'loading', file: DEMO_FILE }, scenario: SCENARIO, analysisDate: DATE });
    expect(failed.demoStatus).toBe('loading');
    expect(evidenceItemFromDemoCommodity(failed.commodities.oil).assumptions).toEqual([]);
  });
});

/* ---------- Focus return ---------- */

describe('focus return target (Req 10.9)', () => {
  const el = (isConnected: boolean) => ({ isConnected, name: Math.random() });

  it('is the opener while it is still in the document', () => {
    const opener = el(true);
    const heading = el(true);
    expect(resolveFocusReturnTarget(opener, () => heading)).toBe(opener);
  });

  it('is the View h1 when the opener was removed', () => {
    const opener = el(false);
    const heading = el(true);
    expect(resolveFocusReturnTarget(opener, () => heading)).toBe(heading);
  });

  it('is the View h1 when there is no opener, and null when there is no h1 either', () => {
    const heading = el(true);
    expect(resolveFocusReturnTarget(null, () => heading)).toBe(heading);
    expect(resolveFocusReturnTarget(undefined, () => null)).toBeNull();
  });

  it('returnFocus focuses the opener, or the h1 (made focusable) when the opener is gone', () => {
    const calls: string[] = [];
    const fake = (name: string, isConnected: boolean, attrs: Record<string, string> = {}) =>
      ({
        isConnected,
        hasAttribute: (n: string) => n in attrs,
        setAttribute: (n: string, v: string) => {
          attrs[n] = v;
          calls.push(`${name}:${n}=${v}`);
        },
        focus: () => calls.push(`${name}:focus`),
      }) as unknown as HTMLElement;
    const h1 = fake('h1', true);
    const doc = { querySelector: (sel: string) => (sel === 'main h1' ? h1 : null) } as unknown as Document;

    const opener = fake('opener', true);
    expect(returnFocus(opener, doc)).toBe(opener);
    expect(calls).toEqual(['opener:focus']);

    calls.length = 0;
    expect(returnFocus(fake('gone', false), doc)).toBe(h1);
    expect(calls).toEqual(['h1:tabindex=-1', 'h1:focus']);

    expect(findMainHeading(doc)).toBe(h1);
    expect(returnFocus(null, { querySelector: () => null } as unknown as Document)).toBeNull();
  });
});

describe('visibleFocusedItem', () => {
  it('drops the item once the View changes', () => {
    const item = curatedItem();
    expect(visibleFocusedItem({ item, key: 'scenario-lab' }, 'scenario-lab')).toBe(item);
    expect(visibleFocusedItem({ item, key: 'scenario-lab' }, 'explore')).toBeNull();
    expect(visibleFocusedItem({ item: null, key: null }, null)).toBeNull();
  });
});

/* ---------- Provider, button and connected panel ---------- */

describe('EvidenceOpenButton and connected EvidencePanel', () => {
  const tree = (initialOpen: boolean, mode: AppMode = 'historical') =>
    renderToStaticMarkup(
      <ModeProvider initialMode={mode}>
        <EvidenceProvider initialOpen={initialOpen}>
          <EvidenceOpenButton />
          <EvidencePanel />
        </EvidenceProvider>
      </ModeProvider>,
    );

  it('is closed by default: "Open evidence panel", aria-expanded=false, aria-controls the hidden panel', () => {
    const html = tree(false);
    expect(html).toContain(`>${EVIDENCE_PANEL_LABELS.open}</button>`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(`aria-controls="${EVIDENCE_PANEL_ID}"`);
    expect(html).toContain(`<aside id="${EVIDENCE_PANEL_ID}"`);
    expect(html).toContain('hidden=""');
    expect(html).not.toContain('<h2');
  });

  it('is open: "Close evidence panel", aria-expanded=true, general limitations and the loading line', () => {
    const html = tree(true);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain(`<button type="button" class="evidence-open-button" aria-expanded="true" aria-controls="${EVIDENCE_PANEL_ID}">${EVIDENCE_PANEL_LABELS.close}</button>`);
    expect(html).not.toContain('hidden=""');
    for (const text of GENERAL_LIMITATIONS) expect(count(html, `<li>${escapeHtml(text)}</li>`)).toBe(1);
    expect(html).toContain('Loading sources'); // no DatasetProvider in this tree: the dataset state is "loading"
  });

  it('in demo mode the connected panel shows the demo general content', () => {
    const html = tree(true, 'demo');
    expect(html).toContain(escapeHtml(DEMO_DATA_NOTICE));
    for (const text of DEMO_LIMITATIONS) expect(html).toContain(escapeHtml(text));
  });

  it('outside an EvidenceProvider the control is inert and closed', () => {
    const html = renderToStaticMarkup(<EvidenceOpenButton />);
    expect(html).toContain(EVIDENCE_PANEL_LABELS.open);
    expect(html).toContain('aria-expanded="false"');
  });

  it('has exact control and panel labels', () => {
    expect(EVIDENCE_PANEL_LABELS).toEqual({
      panel: 'Evidence panel',
      open: 'Open evidence panel',
      close: 'Close evidence panel',
    });
    expect(EVIDENCE_PANEL_ID).toBe('evidence-panel');
  });
});

/* ---------- Structure (source checks where effects cannot run) ---------- */

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const evidenceFiles = sourceFiles(join(root, 'src/components/evidence')).filter((f) => !/\.test\.tsx?$/.test(f));

describe('structure', () => {
  it('the evidence module never touches the demo loader/provider (import boundary) or the scenario state', () => {
    for (const f of evidenceFiles) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/^\s*import[^;]*(demoLoader|DemoDatasetProvider)/m);
      expect(text, f).not.toMatch(/ScenarioProvider|useScenario|scenarioReducer/);
    }
  });

  it('the source link has no click handler and the panel has exactly one external-link anchor', () => {
    const panel = read('src/components/evidence/EvidencePanel.tsx');
    expect(count(panel, '<a ')).toBe(1);
    expect(panel).toContain('target="_blank" rel="noopener noreferrer"');
    expect(panel).not.toMatch(/<a [^>]*onClick/);
  });

  it('AppShell mounts the single panel, as a sibling of <main>, inside the provider', () => {
    const shell = read('src/components/AppShell.tsx');
    expect(count(shell, '<EvidencePanel />')).toBe(1);
    expect(count(shell, '<EvidenceProvider')).toBe(1);
    expect(shell).toMatch(/<\/main>\s*<EvidencePanel \/>/);
    expect(count(read('src/components/evidence/EvidencePanel.tsx'), '<aside')).toBe(1);
  });

  it('Explore, Scenario Lab and Intelligence Brief each render the open control; Overview does not', () => {
    expect(read('src/views/ExploreView.tsx')).toContain('<EvidenceOpenButton />');
    expect(read('src/views/IntelligenceBriefView.tsx')).toContain('<EvidenceOpenButton />');
    expect(read('src/views/ScenarioLabView.tsx')).toContain('<EvidenceOpenButton />');
    expect(read('src/views/OverviewView.tsx')).not.toContain('Evidence');
  });

  it('only the provider calls focus, and the panel focuses its heading only when it opens', () => {
    const panel = read('src/components/evidence/EvidencePanel.tsx');
    expect(panel).toMatch(/useEffect\(\(\) => \{\s*if \(isOpen\) headingRef\.current\?\.focus\(\);\s*\}, \[isOpen\]\)/);
    expect(read('src/components/evidence/EvidenceContext.tsx')).toContain('returnFocus(openerRef.current)');
  });
});
