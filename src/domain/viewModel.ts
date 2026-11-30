/**
 * View-model selector (Task 7.6; Req 7.10, 12.1, 12.12, 22.2, 22.6, 22.7, 22.9, 22.12).
 *
 * The single module every View reads. It derives each displayed source title, reference period,
 * Observation_Age, unit, Period_Day_Count, Class_Label, assumption and Evidence_Panel reference from
 * the dataset (or the Demo_Dataset), the Active_Scenario and the Analysis_Date, keyed by
 * `commodityId` with no combined entry. It runs the unchanged `calculate()` and passes its result
 * through. Pure: no I/O, no clock.
 *
 * Two branches, separated by `mode`:
 *  - Historical reads only the Curated dataset. A missing or unsourced baseline shows
 *    SOURCE_UNAVAILABLE_TEXT and "not calculable". Nothing falls back to demo values, and the `demo`
 *    argument is never read.
 *  - Demo reads only the Demo_Dataset, never a Curated baseline or share. The Historical label type
 *    is `ClassLabel`; the demo label type is `DemoClassLabel` (no "Historical").
 */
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
  type AppMode,
  type ClassLabel,
  type CommodityId,
  type DemoClassLabel,
} from '../config/constants';
import type { LoadedDataset } from '../data/loader';
import type { DemoDataset, DemoDependencyShare, DemoFlow, HistoricalObservation, SourceRecord } from '../data/schema';
import { calculate, ENGINE_ASSUMPTIONS, FORMULAS } from '../engine';
import type {
  ActiveScenario,
  CalculatedValue,
  CommodityFlowResult,
  DependencyShareInput,
  EngineResult,
  FlowInput,
} from '../engine/types';
import { formatObservationAge, formatQuantity, formatReferencePeriod, type ObservationAge } from './formatters';
import { computeObservationAge } from './observationAge';
import { rankExposureByCommodity } from './ranking';

/* ---------- Shared constants ---------- */

/** The only commodities of the MVP, in display order. */
const ALL_COMMODITIES: readonly CommodityId[] = ['oil', 'lng'];

/** Fixed demo-to-engine commodity table (design: Illustrative Demo Mode). */
export const DEMO_COMMODITY_MAP: Readonly<Record<string, CommodityId>> = {
  'demo-oil': 'oil',
  'demo-lng': 'lng',
};

/** Announcement length limit (Req 14.9, 22.7), prefix included. */
export const ANNOUNCEMENT_MAX_LENGTH = 150;
const HISTORICAL_ANNOUNCEMENT_PREFIX = 'Scenario updated.';

/* ---------- Public types ---------- */

export interface DemoNotReadyInfo {
  file: string;
  error?: string;
}

/** Scenario parameter figure: always "Hypothetical" (Req 7.10, 22.6). */
export interface ScenarioParameterFigure {
  label: ClassLabel;
  value: number;
  unit: string;
  text: string;
}

export interface CalculatedFigure {
  label: ClassLabel;
  result: CalculatedValue;
  /** Quantity with its own unit, or "Not calculable: missing ..." (never a number). */
  text: string;
}

export interface EvidenceRef {
  kind: 'historical-observation' | 'dependency-share';
  recordId: string;
  sourceRecordIds: string[];
}

export interface SourceRef {
  id: string;
  publisher: string;
  title: string;
  url: string;
  publicationDate: string;
  licence: string;
  attributionRequirement: string;
  verificationStatus: string;
}

export interface HistoricalInput {
  label: ClassLabel;
  value: number;
  unit: string;
  text: string;
  referencePeriod: { start: string; end: string };
  referencePeriodText: string;
  observationAge: ObservationAge;
  observationAgeText: string;
  /** The Older_Period_Notice when the age exceeds the Stale_Threshold, otherwise null. */
  olderPeriodNotice: string | null;
  sourceTitles: string[];
  sources: SourceRef[];
  evidence: EvidenceRef;
}

export interface HistoricalBaseline extends HistoricalInput {
  status: 'available';
  timeBasis: 'per-day' | 'per-year';
  /** Recorded Period_Day_Count (a modelling assumption, "Hypothetical"). Null on a per-day basis. */
  periodDayCount: {
    label: ClassLabel;
    days: number;
    referenceYear?: number;
    isLeapYear?: boolean;
    text: string;
  } | null;
}

export interface BaselineUnavailable {
  status: 'unavailable';
  text: string;
}

export interface HistoricalExposureEntry {
  economyId: string;
  economyName: string;
  label: ClassLabel;
  result: CalculatedValue;
  text: string;
  input: HistoricalInput;
}

export interface ChartText {
  title: string;
  tableCaption: string;
}

export interface HistoricalCommodityViewModel {
  commodityId: CommodityId;
  name: string;
  baseline: HistoricalBaseline | BaselineUnavailable;
  baselineDailyFlow: CalculatedFigure;
  dailyReducedFlow: CalculatedFigure;
  cumulativeReducedFlow: CalculatedFigure;
  /** Ranked, at most five, calculable entries only. Empty when no Quantified_Economy exists. */
  exposure: HistoricalExposureEntry[];
  exposureDisclaimer: string;
  flowChart: ChartText;
  exposureChart: ChartText;
}

export interface HistoricalViewModel {
  mode: 'historical';
  analysisDate: string;
  scenario: {
    magnitude: ScenarioParameterFigure;
    duration: ScenarioParameterFigure;
    commodityScope: ActiveScenario['commodityScope'];
  };
  commodityIds: CommodityId[];
  commodities: Record<string, HistoricalCommodityViewModel>;
  formulas: typeof FORMULAS;
  assumptions: string[];
  /** The unmodified engine result. */
  engine: EngineResult;
  /** At most 150 characters. */
  announcement: string;
}

/* Demo branch. Labels are DemoClassLabel: no "Historical". */

export interface DemoScenarioParameterFigure {
  label: DemoClassLabel;
  value: number;
  unit: string;
  text: string;
  marker: typeof DEMO_MARKER;
}

export interface DemoCalculatedFigure {
  label: DemoClassLabel;
  result: CalculatedValue;
  text: string;
  marker: typeof DEMO_MARKER;
}

export interface DemoInput {
  label: DemoClassLabel;
  value: number;
  unit: string;
  text: string;
  noSourceText: typeof DEMO_NO_SOURCE_TEXT;
  fictionalAssumption: string;
  evidence: { kind: 'demo-item'; itemId: string };
}

export interface DemoBaseline extends DemoInput {
  status: 'available';
  timeBasis: 'per-day' | 'per-year';
  periodDayCount: { label: DemoClassLabel; days: number; text: string; marker: typeof DEMO_MARKER } | null;
}

export interface DemoBaselineUnavailable {
  status: 'unavailable';
  text: typeof DEMO_DATA_UNAVAILABLE_TEXT;
}

export interface DemoExposureEntry {
  economyId: string;
  economyName: string;
  label: DemoClassLabel;
  result: CalculatedValue;
  text: string;
  marker: typeof DEMO_MARKER;
  input: DemoInput;
}

export interface DemoCommodityViewModel {
  commodityId: CommodityId;
  name: string;
  baseline: DemoBaseline | DemoBaselineUnavailable;
  baselineDailyFlow: DemoCalculatedFigure;
  dailyReducedFlow: DemoCalculatedFigure;
  cumulativeReducedFlow: DemoCalculatedFigure;
  exposure: DemoExposureEntry[];
  exposureDisclaimer: string;
  flowChart: ChartText;
  exposureChart: ChartText;
}

/** Demo presentation copy of an engine formula input: the classification never reads "Historical". */
export interface DemoFormulaInputDescriptor {
  field: string;
  term: string;
  classLabel: DemoClassLabel;
}

/** Demo presentation copy of an engine FormulaDescriptor. Text, field and term are verbatim. */
export interface DemoFormulaDescriptor {
  text: string;
  inputs: readonly DemoFormulaInputDescriptor[];
  resultClassLabel: DemoClassLabel;
}

export type DemoFormulas = { [K in keyof typeof FORMULAS]: DemoFormulaDescriptor };

interface DemoViewModelBase {
  mode: 'demo';
  analysisDate: string;
  scenario: {
    magnitude: DemoScenarioParameterFigure;
    duration: DemoScenarioParameterFigure;
    commodityScope: ActiveScenario['commodityScope'];
  };
  commodityIds: CommodityId[];
  formulas: DemoFormulas;
  titlePrefix: typeof DEMO_TITLE_PREFIX;
  noSourceText: typeof DEMO_NO_SOURCE_TEXT;
  /** Begins with DEMO_ANNOUNCEMENT_PREFIX and has at most 150 characters. */
  announcement: string;
}

export interface DemoReadyViewModel extends DemoViewModelBase {
  demoStatus: 'ready';
  commodities: Record<string, DemoCommodityViewModel>;
  assumptions: string[];
  engine: EngineResult;
}

/** The Demo_Dataset is loading or failed (Req 22.12): every demo figure shows DEMO_DATA_UNAVAILABLE_TEXT. */
export interface DemoNotReadyViewModel extends DemoViewModelBase {
  demoStatus: 'loading' | 'error';
  unavailableText: typeof DEMO_DATA_UNAVAILABLE_TEXT;
  file: string;
  error?: string;
  commodities: Record<string, DemoUnavailableCommodityViewModel>;
  assumptions: string[];
}

export interface DemoUnavailableCommodityViewModel {
  commodityId: CommodityId;
  name: string;
  baseline: DemoBaselineUnavailable;
  baselineDailyFlow: DemoBaselineUnavailable;
  dailyReducedFlow: DemoBaselineUnavailable;
  cumulativeReducedFlow: DemoBaselineUnavailable;
  exposure: [];
  flowChart: ChartText;
  exposureChart: ChartText;
}

export type DemoViewModel = DemoReadyViewModel | DemoNotReadyViewModel;
export type ViewModel = HistoricalViewModel | DemoViewModel;

/**
 * The demo loader state, as a structural type so this module does not import the demo loader
 * (`DemoState` from src/data/demoLoader.ts is assignable to it). Only `demo` (ready) and `error` are read.
 */
export interface DemoState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  demo?: DemoDataset;
  file: string;
  error?: string;
}

export interface SelectViewModelInput {
  mode: AppMode;
  dataset: LoadedDataset;
  demo: DemoState;
  scenario: ActiveScenario;
  /** YYYY-MM-DD. */
  analysisDate: string;
}

/* ---------- Helpers ---------- */

const commoditiesInScope = (scope: ActiveScenario['commodityScope']): CommodityId[] =>
  scope === 'both' ? [...ALL_COMMODITIES] : [scope];

const notCalculable = (missingInputs: string[]): CalculatedValue => ({ status: 'not-calculable', missingInputs });

/**
 * Rate wording appended to a quantity, derived from the time basis metadata, never from the unit
 * text (Req 4.4, 7.3, 7.4, 7.7). `null` means a total quantity with no rate suffix.
 */
export type RateSuffix = 'per day' | 'per year' | null;

/** The rate wording of a recorded time basis. */
export const rateOfTimeBasis = (timeBasis: 'per-day' | 'per-year'): 'per day' | 'per year' =>
  timeBasis === 'per-year' ? 'per year' : 'per day';

/** The source unit passed through verbatim, followed by the rate wording when there is one. */
function quantityText(value: number, unit: string, rate: RateSuffix): string {
  return formatQuantity(value, rate ? `${unit} ${rate}` : unit);
}

function calculatedText(v: CalculatedValue, rate: RateSuffix = null): string {
  return v.status === 'calculated'
    ? quantityText(v.value, v.unit, rate)
    : `Not calculable: missing ${v.missingInputs.join(', ')}`;
}

function fitAnnouncement(prefix: string, candidates: string[]): string {
  for (const body of candidates) {
    const text = `${prefix} ${body}`;
    if (text.length <= ANNOUNCEMENT_MAX_LENGTH) return text;
  }
  const last = `${prefix} ${candidates[candidates.length - 1]}`;
  return `${last.slice(0, ANNOUNCEMENT_MAX_LENGTH - 1)}\u2026`;
}

interface FlowFigures {
  baselineDailyFlow: CalculatedValue;
  dailyReducedFlow: CalculatedValue;
  cumulativeReducedFlow: CalculatedValue;
}

/** The engine result for a commodity, or a not-calculable set when no baseline was supplied (Req 7.15). */
function figuresOf(result: CommodityFlowResult | undefined): FlowFigures {
  if (result) {
    return {
      baselineDailyFlow: result.baselineDailyFlow,
      dailyReducedFlow: result.dailyReducedFlow,
      cumulativeReducedFlow: result.cumulativeReducedFlow,
    };
  }
  const missing = notCalculable(['baselineTransitFlow']);
  return { baselineDailyFlow: missing, dailyReducedFlow: missing, cumulativeReducedFlow: missing };
}

function announcementBodies(
  entries: { name: string; figures: FlowFigures }[],
  durationDays: number,
): string[] {
  const full = entries
    .map(({ name, figures: f }) =>
      f.dailyReducedFlow.status === 'calculated' && f.cumulativeReducedFlow.status === 'calculated'
        ? `${name}: daily ${calculatedText(f.dailyReducedFlow, 'per day')}, ${durationDays}-day ${calculatedText(f.cumulativeReducedFlow)}.`
        : f.dailyReducedFlow.status === 'calculated'
          ? `${name}: daily ${calculatedText(f.dailyReducedFlow, 'per day')}, cumulative not calculable.`
          : `${name}: not calculable.`,
    )
    .join(' ');
  const short = entries
    .map(({ name, figures: f }) =>
      f.dailyReducedFlow.status === 'calculated' ? `${name}: ${calculatedText(f.dailyReducedFlow, 'per day')}.` : `${name}: not calculable.`,
    )
    .join(' ');
  return [full, short];
}

function chartText(prefix: string, name: string): { flow: ChartText; exposure: ChartText } {
  return {
    flow: {
      title: `${prefix}${name}: baseline daily flow and hypothetically reduced daily flow`,
      tableCaption: `${prefix}${name}: baseline daily flow and hypothetically reduced daily flow (data table)`,
    },
    exposure: {
      title: `${prefix}${name}: Scenario Exposure Index by economy`,
      tableCaption: `${prefix}${name}: Scenario Exposure Index by economy (data table)`,
    },
  };
}

/* ---------- Historical branch ---------- */

function selectHistorical({ dataset, scenario, analysisDate }: SelectViewModelInput): HistoricalViewModel {
  const sourcesById = new Map<string, SourceRecord>(dataset.sourceRecords.map((s) => [s.id as string, s]));

  /** Req 4.10: only a verified record whose every Source_Record loaded and is verified is usable. */
  const sourcedBy = (ids: readonly string[], status: string): SourceRecord[] | null => {
    if (status !== 'verified' || ids.length === 0) return null;
    const found: SourceRecord[] = [];
    for (const id of ids) {
      const s = sourcesById.get(id);
      if (!s || s.verificationStatus !== 'verified') return null;
      found.push(s);
    }
    return found;
  };

  const toSourceRef = (s: SourceRecord): SourceRef => ({
    id: s.id as string,
    publisher: s.publisher,
    title: s.title,
    url: s.url,
    publicationDate: s.publicationDate,
    licence: s.licence,
    attributionRequirement: s.attributionRequirement,
    verificationStatus: s.verificationStatus,
  });

  const inputOf = (
    value: number,
    unit: string,
    period: { start: string; end: string },
    sources: SourceRecord[],
    evidence: EvidenceRef,
    rate: RateSuffix = null,
  ): HistoricalInput => {
    const age = computeObservationAge(period.end, analysisDate);
    return {
      label: CLASS_LABELS.historical,
      value,
      unit,
      text: quantityText(value, unit, rate),
      referencePeriod: period,
      referencePeriodText: formatReferencePeriod(period),
      observationAge: age,
      observationAgeText: formatObservationAge(age),
      olderPeriodNotice: age.stale ? OLDER_PERIOD_NOTICE : null,
      sourceTitles: sources.map((s) => s.title),
      sources: sources.map(toSourceRef),
      evidence,
    };
  };

  // Deterministic choice among eligible records: latest reference period end, then id.
  const latestFirst = <T extends { id: string }>(a: T, b: T, endA: string, endB: string): number =>
    endA < endB ? 1 : endA > endB ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

  const flows: FlowInput[] = [];
  const chosen = new Map<CommodityId, { obs: HistoricalObservation; sources: SourceRecord[] }>();
  const ids = commoditiesInScope(scenario.commodityScope);
  for (const commodityId of ids) {
    const eligible = dataset.historicalObservations
      .filter((o) => (o.commodityId as string) === commodityId && Number.isFinite(o.value))
      .map((obs) => ({ obs, sources: sourcedBy(obs.sourceRecordIds, obs.verificationStatus) }))
      .filter((e): e is { obs: HistoricalObservation; sources: SourceRecord[] } => e.sources !== null)
      .sort((a, b) => latestFirst(a.obs, b.obs, a.obs.referencePeriodEnd, b.obs.referencePeriodEnd));
    const pick = eligible[0];
    if (!pick) continue;
    chosen.set(commodityId, pick);
    const flow: FlowInput = {
      chokepointId: pick.obs.chokepointId as string,
      commodityId,
      baselineTransitFlow: pick.obs.value,
      unit: pick.obs.unit,
      timeBasis: pick.obs.timeBasis,
    };
    if (pick.obs.periodDayCount) flow.periodDayCount = pick.obs.periodDayCount.days;
    flows.push(flow);
  }

  // Shares: verified and sourced, for a commodity with a baseline and the same chokepoint.
  const economyName = new Map<string, string>(dataset.economies.map((e) => [e.id as string, e.name]));
  const shareRecords = new Map<string, { share: (typeof dataset.dependencyShares)[number]; sources: SourceRecord[] }>();
  for (const share of dataset.dependencyShares) {
    const commodityId = share.commodityId as string;
    const flow = flows.find((f) => f.commodityId === commodityId);
    if (!flow || flow.chokepointId !== (share.chokepointId as string)) continue;
    const sources = sourcedBy(share.sourceRecordIds, share.verificationStatus);
    if (!sources || !Number.isFinite(share.chokepointTransitImportSharePercent)) continue;
    const key = `${commodityId}\u0000${share.economyId as string}`;
    const prev = shareRecords.get(key);
    if (prev && latestFirst(prev.share, share, prev.share.referencePeriod.end, share.referencePeriod.end) <= 0) continue;
    shareRecords.set(key, { share, sources });
  }
  const dependencyShares: DependencyShareInput[] = [...shareRecords.values()].map(({ share }) => ({
    chokepointId: share.chokepointId as string,
    commodityId: share.commodityId as string,
    economyId: share.economyId as string,
    economyName: economyName.get(share.economyId as string) ?? (share.economyId as string),
    chokepointTransitImportSharePercent: share.chokepointTransitImportSharePercent,
  }));

  const engine = calculate({ scenario, flows, dependencyShares });
  const ranked = rankExposureByCommodity(engine.exposureByCommodity);

  const calcFigure = (result: CalculatedValue, rate: RateSuffix): CalculatedFigure => ({
    label: CLASS_LABELS.calculated,
    result,
    text: calculatedText(result, rate),
  });

  const commodities: Record<string, HistoricalCommodityViewModel> = {};
  const announcementEntries: { name: string; figures: FlowFigures }[] = [];
  for (const commodityId of ids) {
    const name = dataset.commodities.find((c) => (c.id as string) === commodityId)?.name ?? commodityId;
    const pick = chosen.get(commodityId);
    const figures = figuresOf(pick ? engine.perCommodity[commodityId] : undefined);

    let baseline: HistoricalBaseline | BaselineUnavailable;
    if (pick) {
      const { obs, sources } = pick;
      const days = obs.periodDayCount;
      baseline = {
        status: 'available',
        ...inputOf(
          obs.value,
          obs.unit,
          { start: obs.referencePeriodStart, end: obs.referencePeriodEnd },
          sources,
          { kind: 'historical-observation', recordId: obs.id, sourceRecordIds: sources.map((s) => s.id as string) },
          rateOfTimeBasis(obs.timeBasis),
        ),
        timeBasis: obs.timeBasis,
        periodDayCount: days
          ? {
              label: CLASS_LABELS.hypothetical,
              days: days.days,
              ...(days.referenceYear !== undefined ? { referenceYear: days.referenceYear } : {}),
              ...(days.isLeapYear !== undefined ? { isLeapYear: days.isLeapYear } : {}),
              text:
                days.referenceYear !== undefined
                  ? `${days.days} days (reference year ${days.referenceYear})`
                  : `${days.days} days`,
            }
          : null,
      };
    } else {
      baseline = { status: 'unavailable', text: SOURCE_UNAVAILABLE_TEXT };
    }

    const exposure: HistoricalExposureEntry[] = [];
    for (const r of ranked[commodityId] ?? []) {
      const rec = shareRecords.get(`${commodityId}\u0000${r.economyId}`);
      if (!rec) continue;
      const { share, sources } = rec;
      exposure.push({
        economyId: r.economyId,
        economyName: r.economyName,
        label: CLASS_LABELS.calculated,
        result: r.scenarioExposureIndex,
        text: calculatedText(r.scenarioExposureIndex),
        input: inputOf(share.chokepointTransitImportSharePercent, 'percent', share.referencePeriod, sources, {
          kind: 'dependency-share',
          recordId: share.id,
          sourceRecordIds: sources.map((s) => s.id as string),
        }),
      });
    }

    const text = chartText('', name);
    commodities[commodityId] = {
      commodityId,
      name,
      baseline,
      baselineDailyFlow: calcFigure(figures.baselineDailyFlow, 'per day'),
      dailyReducedFlow: calcFigure(figures.dailyReducedFlow, 'per day'),
      cumulativeReducedFlow: calcFigure(figures.cumulativeReducedFlow, null),
      exposure,
      exposureDisclaimer: SCENARIO_EXPOSURE_DISCLAIMER,
      flowChart: text.flow,
      exposureChart: text.exposure,
    };
    announcementEntries.push({ name, figures });
  }

  return {
    mode: 'historical',
    analysisDate,
    scenario: {
      magnitude: {
        label: CLASS_LABELS.hypothetical,
        value: scenario.magnitudePercent,
        unit: 'percent',
        text: `${scenario.magnitudePercent} percent`,
      },
      duration: {
        label: CLASS_LABELS.hypothetical,
        value: scenario.durationDays,
        unit: 'days',
        text: `${scenario.durationDays} days`,
      },
      commodityScope: scenario.commodityScope,
    },
    commodityIds: ids,
    commodities,
    formulas: FORMULAS,
    assumptions: [...ENGINE_ASSUMPTIONS],
    engine,
    announcement: fitAnnouncement(
      HISTORICAL_ANNOUNCEMENT_PREFIX,
      announcementBodies(announcementEntries, scenario.durationDays),
    ),
  };
}

/* ---------- Demo branch ---------- */

/** Maps a Demo flow to an engine FlowInput through the fixed table; null when the id is not in the table. */
export function mapDemoFlow(flow: DemoFlow): FlowInput | null {
  const commodityId = DEMO_COMMODITY_MAP[flow.commodityId as string];
  if (!commodityId) return null;
  const out: FlowInput = {
    chokepointId: flow.chokepointId as string,
    commodityId,
    baselineTransitFlow: flow.value,
    unit: flow.unit,
    timeBasis: flow.timeBasis,
  };
  if (flow.periodDayCount) out.periodDayCount = flow.periodDayCount.days;
  return out;
}

/** Maps a Demo share to an engine DependencyShareInput through the fixed table; null when not in the table. */
export function mapDemoShare(share: DemoDependencyShare, economyName: string): DependencyShareInput | null {
  const commodityId = DEMO_COMMODITY_MAP[share.commodityId as string];
  if (!commodityId) return null;
  return {
    chokepointId: share.chokepointId as string,
    commodityId,
    economyId: share.economyId as string,
    economyName,
    chokepointTransitImportSharePercent: share.chokepointTransitImportSharePercent,
  };
}

function demoScenario(scenario: ActiveScenario): DemoViewModelBase['scenario'] {
  return {
    magnitude: {
      label: CLASS_LABELS.hypothetical,
      value: scenario.magnitudePercent,
      unit: 'percent',
      text: `${scenario.magnitudePercent} percent`,
      marker: DEMO_MARKER,
    },
    duration: {
      label: CLASS_LABELS.hypothetical,
      value: scenario.durationDays,
      unit: 'days',
      text: `${scenario.durationDays} days`,
      marker: DEMO_MARKER,
    },
    commodityScope: scenario.commodityScope,
  };
}

/** Historical becomes Illustrative; Hypothetical and Calculated are unchanged. */
function toDemoClassLabel(label: ClassLabel): DemoClassLabel {
  return label === CLASS_LABELS.historical ? ILLUSTRATIVE_LABEL : label;
}

/**
 * New presentation copies of the engine FORMULAS for the demo branch. Only classification fields are
 * mapped; every other field (including `text`) is copied verbatim. The engine objects are not mutated.
 */
function demoFormulas(): DemoFormulas {
  const out: Record<string, DemoFormulaDescriptor> = {};
  for (const [key, descriptor] of Object.entries(FORMULAS)) {
    out[key] = {
      ...descriptor,
      inputs: descriptor.inputs.map((input) => ({ ...input, classLabel: toDemoClassLabel(input.classLabel) })),
      resultClassLabel: toDemoClassLabel(descriptor.resultClassLabel),
    };
  }
  return out as DemoFormulas;
}

function demoCommodityName(demo: DemoState, commodityId: CommodityId): string {
  const found = demo.demo?.commodities.find((c) => DEMO_COMMODITY_MAP[c.id as string] === commodityId);
  return found?.name ?? commodityId;
}

function selectDemo({ demo, scenario, analysisDate }: SelectViewModelInput): DemoViewModel {
  const ids = commoditiesInScope(scenario.commodityScope);
  const base = {
    mode: 'demo' as const,
    analysisDate,
    scenario: demoScenario(scenario),
    commodityIds: ids,
    formulas: demoFormulas(),
    titlePrefix: DEMO_TITLE_PREFIX as typeof DEMO_TITLE_PREFIX,
    noSourceText: DEMO_NO_SOURCE_TEXT as typeof DEMO_NO_SOURCE_TEXT,
  };

  const data = demo.status === 'ready' ? demo.demo : undefined;
  if (!data) {
    const unavailable: DemoBaselineUnavailable = { status: 'unavailable', text: DEMO_DATA_UNAVAILABLE_TEXT };
    const commodities: Record<string, DemoUnavailableCommodityViewModel> = {};
    for (const commodityId of ids) {
      const name = demoCommodityName(demo, commodityId);
      const text = chartText(DEMO_TITLE_PREFIX, name);
      commodities[commodityId] = {
        commodityId,
        name,
        baseline: unavailable,
        baselineDailyFlow: unavailable,
        dailyReducedFlow: unavailable,
        cumulativeReducedFlow: unavailable,
        exposure: [],
        flowChart: text.flow,
        exposureChart: text.exposure,
      };
    }
    return {
      ...base,
      demoStatus: demo.status === 'error' ? 'error' : 'loading',
      unavailableText: DEMO_DATA_UNAVAILABLE_TEXT,
      file: demo.file,
      ...(demo.status === 'error' ? { error: demo.error } : {}),
      commodities,
      assumptions: [...ENGINE_ASSUMPTIONS],
      announcement: fitAnnouncement(DEMO_ANNOUNCEMENT_PREFIX, [DEMO_DATA_UNAVAILABLE_TEXT + '.']),
    };
  }

  // Ready: map demo records to engine inputs through the fixed table; only in-scope commodities.
  const flowRecords = new Map<CommodityId, { flow: DemoFlow; input: FlowInput }>();
  for (const flow of data.flows) {
    const input = mapDemoFlow(flow);
    if (!input) continue;
    const commodityId = input.commodityId as CommodityId;
    if (ids.includes(commodityId) && !flowRecords.has(commodityId)) flowRecords.set(commodityId, { flow, input });
  }
  const flows = [...flowRecords.values()].map((r) => r.input);

  const economyName = new Map<string, string>(data.economies.map((e) => [e.id as string, e.name]));
  const shareRecords = new Map<string, { share: DemoDependencyShare; input: DependencyShareInput }>();
  for (const share of data.dependencyShares) {
    const input = mapDemoShare(share, economyName.get(share.economyId as string) ?? (share.economyId as string));
    if (!input) continue;
    const key = `${input.commodityId}\u0000${input.economyId}`;
    if (!ids.includes(input.commodityId as CommodityId) || shareRecords.has(key)) continue;
    shareRecords.set(key, { share, input });
  }
  const dependencyShares = [...shareRecords.values()].map((r) => r.input);

  const engine = calculate({ scenario, flows, dependencyShares });
  const ranked = rankExposureByCommodity(engine.exposureByCommodity);

  const calcFigure = (result: CalculatedValue, rate: RateSuffix): DemoCalculatedFigure => ({
    label: CLASS_LABELS.calculated,
    result,
    text: calculatedText(result, rate),
    marker: DEMO_MARKER,
  });
  const demoInput = (
    value: number,
    unit: string,
    assumption: string,
    itemId: string,
    rate: RateSuffix = null,
  ): DemoInput => ({
    label: ILLUSTRATIVE_LABEL,
    value,
    unit,
    text: quantityText(value, unit, rate),
    noSourceText: DEMO_NO_SOURCE_TEXT,
    fictionalAssumption: assumption,
    evidence: { kind: 'demo-item', itemId },
  });

  const commodities: Record<string, DemoCommodityViewModel> = {};
  const announcementEntries: { name: string; figures: FlowFigures }[] = [];
  for (const commodityId of ids) {
    const name = demoCommodityName(demo, commodityId);
    const rec = flowRecords.get(commodityId);
    const figures = figuresOf(rec ? engine.perCommodity[commodityId] : undefined);

    let baseline: DemoBaseline | DemoBaselineUnavailable;
    if (rec) {
      const { flow } = rec;
      baseline = {
        status: 'available',
        ...demoInput(flow.value, flow.unit, flow.fictionalAssumption, flow.id, rateOfTimeBasis(flow.timeBasis)),
        timeBasis: flow.timeBasis,
        periodDayCount: flow.periodDayCount
          ? {
              label: CLASS_LABELS.hypothetical,
              days: flow.periodDayCount.days,
              text: `${flow.periodDayCount.days} days`,
              marker: DEMO_MARKER,
            }
          : null,
      };
    } else {
      baseline = { status: 'unavailable', text: DEMO_DATA_UNAVAILABLE_TEXT };
    }

    const exposure: DemoExposureEntry[] = [];
    for (const r of ranked[commodityId] ?? []) {
      const sr = shareRecords.get(`${commodityId}\u0000${r.economyId}`);
      if (!sr) continue;
      exposure.push({
        economyId: r.economyId,
        economyName: r.economyName,
        label: CLASS_LABELS.calculated,
        result: r.scenarioExposureIndex,
        text: calculatedText(r.scenarioExposureIndex),
        marker: DEMO_MARKER,
        input: demoInput(
          sr.share.chokepointTransitImportSharePercent,
          'percent',
          sr.share.fictionalAssumption,
          sr.share.id,
        ),
      });
    }

    const text = chartText(DEMO_TITLE_PREFIX, name);
    commodities[commodityId] = {
      commodityId,
      name,
      baseline,
      baselineDailyFlow: calcFigure(figures.baselineDailyFlow, 'per day'),
      dailyReducedFlow: calcFigure(figures.dailyReducedFlow, 'per day'),
      cumulativeReducedFlow: calcFigure(figures.cumulativeReducedFlow, null),
      exposure,
      exposureDisclaimer: SCENARIO_EXPOSURE_DISCLAIMER,
      flowChart: text.flow,
      exposureChart: text.exposure,
    };
    announcementEntries.push({ name, figures });
  }

  return {
    ...base,
    demoStatus: 'ready',
    commodities,
    assumptions: [...ENGINE_ASSUMPTIONS, ...data.assumptions],
    engine,
    announcement: fitAnnouncement(DEMO_ANNOUNCEMENT_PREFIX, announcementBodies(announcementEntries, scenario.durationDays)),
  };
}

/* ---------- Entry point ---------- */

/**
 * Derives everything a View displays. The result is a union discriminated on `mode`. In Historical
 * mode `demo` is never read; in demo mode `dataset` is never read.
 */
export function selectViewModel(input: SelectViewModelInput & { mode: 'historical' }): HistoricalViewModel;
export function selectViewModel(input: SelectViewModelInput & { mode: 'demo' }): DemoViewModel;
export function selectViewModel(input: SelectViewModelInput): ViewModel;
export function selectViewModel(input: SelectViewModelInput): ViewModel {
  return input.mode === 'demo' ? selectDemo(input) : selectHistorical(input);
}
