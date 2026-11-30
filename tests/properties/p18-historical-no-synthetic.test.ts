/**
 * Property 18: Historical mode never displays a synthetic value (Task 7.6).
 *
 * For all Curated datasets (including ones with missing baselines or shares), all valid Demo_Datasets
 * loaded alongside, and all Active_Scenario values, the Historical view-model contains no demo id, no
 * Demo_Dataset value, no Illustrative label, no Demo_Marker and no Demo_Banner_Text. Where a baseline
 * is missing it shows `unavailable` or `not-calculable`, never a demo value.
 */
// Feature: ripple-hormuz-intelligence-terminal, Property 18
// **Validates: Requirements 22.2**
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DEMO_BANNER_TEXT,
  DEMO_DATA_NOTICE,
  DEMO_MARKER,
  DEMO_NO_SOURCE_TEXT,
  ILLUSTRATIVE_LABEL,
  SOURCE_UNAVAILABLE_TEXT,
} from '../../src/config/constants';
import { DEMO_FILE, type DemoState } from '../../src/data/demoLoader';
import type { LoadedDataset } from '../../src/data/loader';
import { selectViewModel } from '../../src/domain/viewModel';
import { arbIsoDate, arbValidScenarioInput } from '../generators';
import { arbDemoDataset } from '../generators.demo';

const arbValue = fc.integer({ min: 1, max: 5_000 }).map((n) => n * 7 + 3); // never a multiple of 10: cannot equal a demo value

interface CuratedShape {
  oilFlow: { value: number; perYear: boolean; days: number; end: string; verified: boolean } | null;
  lngFlow: { value: number; perYear: boolean; days: number; end: string; verified: boolean } | null;
  shares: { commodity: 'oil' | 'lng'; economy: number; value: number; verified: boolean }[];
}

const arbFlowShape = fc.option(
  fc.record({
    value: arbValue,
    perYear: fc.boolean(),
    days: fc.integer({ min: 1, max: 1000 }),
    end: arbIsoDate,
    verified: fc.boolean(),
  }),
  { nil: null },
);

const arbCurated: fc.Arbitrary<CuratedShape> = fc.record({
  oilFlow: arbFlowShape,
  lngFlow: arbFlowShape,
  shares: fc.array(
    fc.record({
      commodity: fc.constantFrom('oil' as const, 'lng' as const),
      economy: fc.integer({ min: 0, max: 3 }),
      value: fc.integer({ min: 0, max: 100 }).map((n) => (n % 10 === 0 ? n + 1 : n)),
      verified: fc.boolean(),
    }),
    { maxLength: 6 },
  ),
});

function buildDataset(shape: CuratedShape): LoadedDataset {
  const observations = (['oil', 'lng'] as const).flatMap((c) => {
    const f = c === 'oil' ? shape.oilFlow : shape.lngFlow;
    if (!f) return [];
    return [
      {
        id: `test-obs-${c}`,
        datasetId: 'test-dataset',
        chokepointId: 'test-chokepoint',
        commodityId: c,
        verificationStatus: 'verified',
        value: f.value,
        unit: `test-unit-${c}`,
        timeBasis: f.perYear ? 'per-year' : 'per-day',
        referencePeriodStart: '2000-01-01',
        referencePeriodEnd: f.end,
        ...(f.perYear ? { periodDayCount: { days: f.days } } : {}),
        sourceRecordIds: [f.verified ? 'test-source-ok' : 'test-source-missing'],
      },
    ];
  });
  return {
    datasets: [],
    chokepoints: [],
    commodities: [],
    economies: [0, 1, 2, 3].map((i) => ({ id: `test-economy-${i}`, name: `Test Economy ${i}` })),
    sourceRecords: [
      {
        id: 'test-source-ok',
        publisher: 'Test Publisher',
        title: 'Test Source Title',
        url: 'https://example.org/x',
        publicationDate: '2001-01-01',
        referencePeriodStart: '2000-01-01',
        referencePeriodEnd: '2000-12-31',
        unit: 'test',
        retrievalDate: '2001-01-02',
        licence: 'Test licence',
        attributionRequirement: 'Test attribution',
        verificationStatus: 'verified',
        verificationDate: '2001-01-03',
      },
    ],
    historicalObservations: observations,
    dependencyShares: shape.shares.map((s, i) => ({
      id: `test-share-${i}`,
      datasetId: 'test-dataset',
      chokepointId: 'test-chokepoint',
      commodityId: s.commodity,
      economyId: `test-economy-${s.economy}`,
      chokepointTransitImportSharePercent: s.value,
      unit: 'percent',
      referencePeriod: { start: '2000-01-01', end: '2000-12-31' },
      verificationStatus: 'verified',
      sourceRecordIds: [s.verified ? 'test-source-ok' : 'test-source-missing'],
    })),
    qualitativeDependencies: [],
    graphNodes: [],
    graphEdges: [],
  } as unknown as LoadedDataset;
}

const arbDemoState: fc.Arbitrary<DemoState> = fc.oneof(
  arbDemoDataset.map((demo): DemoState => ({ status: 'ready', demo: demo as never, file: DEMO_FILE })),
  fc.constant<DemoState>({ status: 'idle', file: DEMO_FILE }),
  fc.constant<DemoState>({ status: 'loading', file: DEMO_FILE }),
);

describe('Property 18: Historical mode never displays a synthetic value', () => {
  it('contains no demo id, value, label, marker, banner or notice, and shows unavailable for absent baselines', () => {
    fc.assert(
      fc.property(arbCurated, arbDemoDataset, arbDemoState, arbValidScenarioInput, arbIsoDate, (shape, demoRec, demo, scenario, date) => {
        const dataset = buildDataset(shape);
        const vm = selectViewModel({ mode: 'historical', dataset, demo, scenario, analysisDate: date });
        const text = JSON.stringify(vm);

        expect(vm.mode).toBe('historical');
        expect(text).not.toContain('demo-');
        expect(text).not.toContain(ILLUSTRATIVE_LABEL);
        expect(text).not.toContain(DEMO_MARKER);
        expect(text).not.toContain(DEMO_BANNER_TEXT);
        expect(text).not.toContain(DEMO_DATA_NOTICE);
        expect(text).not.toContain(DEMO_NO_SOURCE_TEXT);
        for (const f of demoRec.flows) {
          expect(text).not.toContain(f.unit);
          expect(text).not.toContain(f.fictionalAssumption);
        }
        for (const a of demoRec.assumptions) expect(text).not.toContain(a);

        // Every figure is labelled with a Historical-mode label only.
        const labels = [...text.matchAll(/"label":"([^"]*)"/g)].map((m) => m[1]);
        for (const l of labels) expect(['Historical', 'Hypothetical', 'Calculated']).toContain(l);

        // Absent or unsourced baselines are unavailable and not calculable; present ones are Curated values.
        const flows = { oil: shape.oilFlow, lng: shape.lngFlow };
        for (const id of vm.commodityIds) {
          const c = vm.commodities[id];
          const f = flows[id];
          if (f && f.verified) {
            if (c.baseline.status !== 'available') throw new Error('expected available baseline');
            expect(c.baseline.value).toBe(f.value);
          } else {
            expect(c.baseline).toEqual({ status: 'unavailable', text: SOURCE_UNAVAILABLE_TEXT });
            expect(c.baselineDailyFlow.result.status).toBe('not-calculable');
            expect(c.dailyReducedFlow.result.status).toBe('not-calculable');
            expect(c.cumulativeReducedFlow.result.status).toBe('not-calculable');
            expect(c.exposure).toEqual([]);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
