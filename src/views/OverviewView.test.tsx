/**
 * Task 23.2: Overview content (Req 2.1 to 2.6, 12.8, 12.9, 22.2, 22.6, 22.8). Node environment, static
 * markup over the real view-model selector, with a synthetic Historical fixture and the real Demo_Dataset.
 * Task 8.2 (the full Overview test task) is separate and not claimed here.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  CLASS_DEFINITIONS,
  CLASS_LABELS,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_NO_SOURCE_TEXT,
  DEMO_REFERENCE_STATEMENT,
  ILLUSTRATIVE_DEFINITION,
  ILLUSTRATIVE_LABEL,
  MVP_SCOPE_STATEMENT,
  OLDER_PERIOD_NOTICE,
  PRODUCT_EXPLANATION,
  PRODUCT_VISION,
  REFERENCE_STATEMENT,
  SOURCE_UNAVAILABLE_TEXT,
  STATIC_DATA_STATEMENT,
  TAGLINE,
} from '../config/constants';
import { DEMO_FILE, type DemoState } from '../data/demoLoader';
import type { LoadedDataset } from '../data/loader';
import { DemoDatasetSchema } from '../data/schema';
import { selectViewModel, type ViewModel } from '../domain/viewModel';
import type { ActiveScenario } from '../engine/types';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import { HORMUZ_FEATURED, HORMUZ_INVESTIGATION_PATH } from '../investigations/hormuz';
import { EMPTY_DATASET } from '../data/useViewModelInputs';
import { OverviewBody, classDefinitionsFor } from './OverviewView';

const demoData = DemoDatasetSchema.parse(
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/demo/demo-dataset.json'), 'utf8')),
);
const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
const LOADING: DemoState = { status: 'loading', file: DEMO_FILE };
const IDLE: DemoState = { status: 'idle', file: DEMO_FILE };
const BOTH: ActiveScenario = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' };
const DATE = '2026-11-27';

const src = (id: string) => ({
  id, publisher: 'P', title: `Title ${id}`, url: 'https://example.org/x', publicationDate: '2021-01-01',
  referencePeriodStart: '2020-01-01', referencePeriodEnd: '2020-12-31', unit: 'u', retrievalDate: '2021-02-01',
  licence: 'L', attributionRequirement: 'A', verificationStatus: 'verified', verificationDate: '2021-02-02',
});
/** Synthetic Historical data: oil has a baseline from 2020 (older than the stale threshold), LNG has none. */
const CURATED = {
  ...EMPTY_DATASET,
  commodities: [{ id: 'oil', name: 'Test crude oil' }, { id: 'lng', name: 'Test LNG' }],
  sourceRecords: [src('s-oil')],
  historicalObservations: [
    {
      id: 'obs-oil', datasetId: 'ds', chokepointId: 'cp', commodityId: 'oil', verificationStatus: 'verified',
      value: 2000, unit: 'test oil unit', timeBasis: 'per-day',
      referencePeriodStart: '2020-01-01', referencePeriodEnd: '2020-12-31', sourceRecordIds: ['s-oil'],
    },
  ],
} as unknown as LoadedDataset;

const model = (mode: 'historical' | 'demo', dataset: LoadedDataset, demo: DemoState): ViewModel =>
  selectViewModel({ mode, dataset, demo, scenario: BOTH, analysisDate: DATE });

const body = (vm: ViewModel, loading = false, scenario: ActiveScenario = BOTH, search = '') =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/${search}`]}>
      <ModeProvider initialMode={vm.mode}>
        <ScenarioProvider initialScenario={scenario}>
          <OverviewBody viewModel={vm} loading={loading} />
        </ScenarioProvider>
      </ModeProvider>
    </MemoryRouter>,
  );
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;');
const words = (s: string) => s.trim().split(/\s+/).length;
const baselineItem = (html: string, id: 'oil' | 'lng') =>
  html.match(new RegExp(`<li class="baseline-item" data-commodity="${id}">[^]*?</li>`))?.[0] ?? '';

describe('Overview content (Historical)', () => {
  const html = body(model('historical', EMPTY_DATASET, IDLE));

  it('shows the vision, tagline, explanation, scope statement and Reference_Statement', () => {
    for (const s of [PRODUCT_VISION, TAGLINE, PRODUCT_EXPLANATION, MVP_SCOPE_STATEMENT, REFERENCE_STATEMENT, STATIC_DATA_STATEMENT]) {
      expect(html).toContain(esc(s));
    }
    expect(html).not.toContain(DEMO_REFERENCE_STATEMENT);
  });

  it('has one h1 reading Overview, and no Evidence_Panel open control (unchanged Overview contract)', () => {
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('>Overview</h1>');
    expect(html).not.toContain('evidence panel');
  });

  it('defines Historical, Hypothetical and Calculated in constants, each in 25 words or fewer, with no Illustrative', () => {
    for (const key of ['historical', 'hypothetical', 'calculated'] as const) {
      expect(words(CLASS_DEFINITIONS[key])).toBeLessThanOrEqual(25);
      expect(html).toContain(`<dt>${CLASS_LABELS[key]}</dt><dd>${esc(CLASS_DEFINITIONS[key])}</dd>`);
    }
    expect(words(ILLUSTRATIVE_DEFINITION)).toBeLessThanOrEqual(25);
    expect(html).not.toContain(ILLUSTRATIVE_LABEL);
    expect(html).not.toContain(ILLUSTRATIVE_DEFINITION);
  });

  it('shows "Source unavailable" for both commodities and never a number while no baseline is packaged', () => {
    for (const id of ['oil', 'lng'] as const) {
      const item = baselineItem(html, id);
      expect(item).toContain(SOURCE_UNAVAILABLE_TEXT);
      expect(item.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
    }
    expect(html).not.toContain(DEMO_NO_SOURCE_TEXT);
  });

  it('shows value, Historical label, source title, reference period and the Older_Period_Notice for a stale baseline', () => {
    const vm = body(model('historical', CURATED, IDLE));
    const oil = baselineItem(vm, 'oil');
    expect(oil).toContain('data-class="Historical"');
    expect(oil).toContain('2,000 test oil unit');
    expect(oil).toContain('Title s-oil');
    expect(oil).toContain('2020-01-01');
    expect(oil).toContain(OLDER_PERIOD_NOTICE);
    expect(baselineItem(vm, 'lng')).toContain(SOURCE_UNAVAILABLE_TEXT);
  });

  it('shows a loading line, not an unavailable claim, while the Curated_Dataset loads', () => {
    const loading = body(model('historical', EMPTY_DATASET, IDLE), true);
    expect(loading).toContain('Loading data');
    expect(loading).not.toContain(SOURCE_UNAVAILABLE_TEXT);
  });

  it('links the featured investigation and both call-to-actions, keeping the scenario', () => {
    const custom = body(model('historical', EMPTY_DATASET, IDLE), false, { magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' }, '?x=1');
    expect(custom).toContain(HORMUZ_FEATURED.kicker);
    expect(custom).toContain(esc(HORMUZ_FEATURED.title));
    expect(custom).toContain(`href="${HORMUZ_INVESTIGATION_PATH}?m=40&amp;d=10&amp;c=oil&amp;x=1"`);
    expect(custom).toContain('href="/explore?m=40&amp;d=10&amp;c=oil&amp;x=1"');
    expect(custom).toContain('href="/scenario-lab?m=40&amp;d=10&amp;c=oil&amp;x=1"');
  });
});

describe('Overview content (demo mode)', () => {
  const html = body(model('demo', EMPTY_DATASET, READY));

  it('shows Illustrative baselines with the no-source text, the demo reference statement and no Historical label', () => {
    for (const id of ['oil', 'lng'] as const) {
      const item = baselineItem(html, id);
      expect(item).toContain(`data-class="${ILLUSTRATIVE_LABEL}"`);
      expect(item).toContain(DEMO_NO_SOURCE_TEXT);
      expect(item).not.toContain('observation-age');
      expect(item).not.toContain('older-period-notice');
      expect(item).not.toContain(SOURCE_UNAVAILABLE_TEXT);
    }
    expect(html).toContain(esc(DEMO_REFERENCE_STATEMENT));
    expect(html).not.toContain(esc(REFERENCE_STATEMENT));
    expect(html).not.toContain('data-class="Historical"');
  });

  it('defines Illustrative, Hypothetical and Calculated, and drops the Historical definition', () => {
    expect(classDefinitionsFor('demo').map((d) => d.label)).toEqual([ILLUSTRATIVE_LABEL, 'Hypothetical', 'Calculated']);
    expect(html).toContain(esc(ILLUSTRATIVE_DEFINITION));
    expect(html).not.toContain(esc(CLASS_DEFINITIONS.historical));
    expect(html).not.toContain('<dt>Historical</dt>');
    expect(html).not.toContain('Verified historical data');
  });

  it('keeps one h1 and no skipped heading level in both modes', () => {
    for (const vm of [model('historical', EMPTY_DATASET, IDLE), model('demo', EMPTY_DATASET, READY)]) {
      const levels = [...body(vm).matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      expect(levels[0]).toBe(1);
      levels.forEach((l, i) => {
        if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
      });
    }
  });

  it('shows "Demo data unavailable" while the Demo_Dataset is loading, never a number', () => {
    const loading = body(model('demo', EMPTY_DATASET, LOADING));
    for (const id of ['oil', 'lng'] as const) {
      const item = baselineItem(loading, id);
      expect(item).toContain(DEMO_DATA_UNAVAILABLE_TEXT);
      expect(item.replace(/<[^>]*>/g, '')).not.toMatch(/\d/);
    }
  });

  it('keeps the mode on every link', () => {
    expect(html).toContain(`href="${HORMUZ_INVESTIGATION_PATH}?m=25&amp;d=7&amp;c=both&amp;mode=demo"`);
    expect(html).toContain('href="/scenario-lab?m=25&amp;d=7&amp;c=both&amp;mode=demo"');
  });
});
