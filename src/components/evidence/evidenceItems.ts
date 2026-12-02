/**
 * Builds EvidenceItems from view-model slices, so a View never assembles evidence from raw data
 * (design: Cross-view consistency). Task 10.3 and Task 11.5 call these. Pure.
 */
import type {
  DemoCommodityViewModel,
  DemoUnavailableCommodityViewModel,
  HistoricalCommodityViewModel,
} from '../../domain/viewModel';
import type { CuratedEvidenceItem, DemoEvidenceItem } from './evidenceTypes';

/** Label of the baseline figure's data reference period. */
const BASELINE_PERIOD_LABEL = 'Baseline transit flow';

/**
 * The evidence of a commodity's baseline transit flow (Historical branch). An unavailable baseline
 * gives an item with no sources and no periods, so the panel states that none are recorded.
 */
export function evidenceItemFromHistoricalCommodity(slice: HistoricalCommodityViewModel): CuratedEvidenceItem {
  const { baseline } = slice;
  const base = { id: `commodity-${slice.commodityId}`, label: `${slice.name} baseline transit flow`, limitations: [] };
  if (baseline.status !== 'available') {
    return { ...base, source: 'curated', kind: 'commodity-figure', sourceRecordIds: [], referencePeriods: [], assumptions: [] };
  }
  return {
    ...base,
    source: 'curated',
    kind: 'commodity-figure',
    sourceRecordIds: baseline.evidence.sourceRecordIds,
    referencePeriods: [{ label: BASELINE_PERIOD_LABEL, ...baseline.referencePeriod }],
    assumptions: baseline.periodDayCount ? [`Period day count: ${baseline.periodDayCount.text}`] : [],
  };
}

/**
 * The evidence of a commodity's demo baseline: only the item's fictional assumption. No source,
 * period or age exists for it, by type (Req 22.14).
 */
export function evidenceItemFromDemoCommodity(
  slice: DemoCommodityViewModel | DemoUnavailableCommodityViewModel,
): DemoEvidenceItem {
  const { baseline } = slice;
  return {
    id: `commodity-${slice.commodityId}`,
    label: `${slice.name} baseline transit flow`,
    source: 'demo',
    kind: 'commodity-figure',
    assumptions: baseline.status === 'available' ? [baseline.fictionalAssumption] : [],
    limitations: [],
  };
}
