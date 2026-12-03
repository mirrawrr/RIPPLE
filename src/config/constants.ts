/**
 * Shared constants and exact-copy strings. These are the only place the
 * exact texts below may appear in src/ (tested in constants.test.ts).
 */

/** Commodity identifiers (design: Scenario domain types). */
export type CommodityId = 'oil' | 'lng';

/** Commodity_Scope URL values (Req 6.10). */
export type CommodityScope = CommodityId | 'both';

/** Accepted Commodity_Scope values (Req 6.10). Canonical list. */
export const COMMODITY_SCOPES = ['oil', 'lng', 'both'] as const satisfies readonly CommodityScope[];

// Compile-time check: every CommodityScope member appears in COMMODITY_SCOPES.
type _ScopesCoverType = CommodityScope extends (typeof COMMODITY_SCOPES)[number] ? true : never;
const _scopesCoverType: _ScopesCoverType = true;
void _scopesCoverType;

/** Approved display labels per commodity: scope radios and commodity panel headings. */
export const COMMODITY_DISPLAY_LABELS = { oil: 'Crude oil', lng: 'LNG' } as const satisfies Record<CommodityId, string>;

/** Control labels, verbatim from Requirement 5 criteria 1 and 2 (plus scope label). */
export const CONTROL_LABELS = {
  magnitudePercent: 'Hypothetical percentage reduction in baseline transit flow',
  durationDays: 'Hypothetical duration (days)',
  commodityScope: 'Commodity scope',
} as const;

/** Statement shown at all times beside the scenario controls (Req 5.8). */
export const HYPOTHETICAL_REDUCTION_STATEMENT =
  'Disruption magnitude is a hypothetical percentage reduction in baseline transit flow, not a measured reduction in physical capacity. This scenario does not predict any event.';

/** Error shown for an invalid Commodity_Scope (Req 6.10). */
export const COMMODITY_SCOPE_ERROR_MESSAGE = 'Commodity scope must be one of oil, lng or both.';

/** Scenario defaults (Req 5.1, 5.2, 5.3, 5.7). */
export const SCENARIO_DEFAULTS = {
  magnitudePercent: 25,
  durationDays: 7,
  commodityScope: 'both',
} as const satisfies {
  magnitudePercent: number;
  durationDays: number;
  commodityScope: CommodityScope;
};

/** Disruption_Magnitude whole-number range, inclusive (Req 6.1). */
export const MAGNITUDE_RANGE = { min: 0, max: 100 } as const;

/** Disruption_Duration whole-number range in days, inclusive (Req 6.1). */
export const DURATION_RANGE = { min: 1, max: 365 } as const;

/** Stale_Threshold in months (Req 12.9). Configurable constant. */
export const STALE_THRESHOLD_MONTHS = 12;

/** Maximum economies in ranked Scenario_Exposure_Index lists (Req 8.2). */
export const TOP_N_EXPOSURE = 5;

/** RIPPLE tagline (Req 2.1). */
export const TAGLINE = 'One event. A thousand consequences.';

/** Product vision, shown on the Overview (design amendment 2026-12-02). */
export const PRODUCT_VISION = 'Understand an interconnected universe.';

/** Plain-language explanation of RIPPLE on the Overview. It claims only what the product does today. */
export const PRODUCT_EXPLANATION =
  'RIPPLE is a way to investigate how one event can connect geography, energy, trade, countries and markets. It shows the evidence and the uncertainty behind each claim.';

/** MVP-scope statement (Req 2.1). */
export const MVP_SCOPE_STATEMENT = 'This first version covers only the Strait of Hormuz, crude oil and LNG.';

/** Static-data statement (Req 2.5). */
export const STATIC_DATA_STATEMENT =
  'RIPPLE uses curated static data. It has no live vessel tracking and makes no forecasts.';

/** Class_Label definitions of 25 words or fewer each, visible without interaction (Req 2.4). */
export const CLASS_DEFINITIONS = {
  historical: 'Recorded in a cited source for a stated reference period. It describes the past, not current conditions.',
  hypothetical: 'An assumption or scenario input chosen by the user. It does not describe a measured event and predicts nothing.',
  calculated: 'A result worked out by RIPPLE from input values with the formulas shown. It is not a measurement.',
} as const;

/** Definition of the Illustrative_Label, shown with the class definitions in demo mode only (Task 8.1). */
export const ILLUSTRATIVE_DEFINITION =
  'A synthetic, fictional value used only in demo mode. It has no source and describes nothing real.';

/** Reference_Statement, shown on every View (Req 12.10). */
export const REFERENCE_STATEMENT =
  'Figures describe the stated reference period. They are not a claim about current conditions or current flows.';

/** Scenario_Exposure_Disclaimer (Req 12.5). */
export const SCENARIO_EXPOSURE_DISCLAIMER =
  'Simplified, illustrative dependency indicator. Not a prediction of supply loss, economic damage, or commodity price changes.';

/** Older_Period_Notice (Req 12.9). */
export const OLDER_PERIOD_NOTICE =
  'Older reference period - check it is still appropriate for your purpose.';

/** Qualitative_Label (Req 9.7, 11.4). */
export const QUALITATIVE_LABEL = 'Qualitative documented dependency - not quantified';

/** Class_Label names (Req 12.1). */
export const CLASS_LABELS = {
  historical: 'Historical',
  hypothetical: 'Hypothetical',
  calculated: 'Calculated',
} as const;

export type ClassLabel = (typeof CLASS_LABELS)[keyof typeof CLASS_LABELS];

/* ---------- Illustrative Demo Mode (Req 22) ---------- */

/** The two App_Modes (Req 22.1). URL values of the `mode` parameter. */
export const APP_MODES = ['historical', 'demo'] as const;
export type AppMode = (typeof APP_MODES)[number];

/** Historical_Mode is the default App_Mode (Req 22.1). */
export const DEFAULT_APP_MODE = 'historical' as const satisfies AppMode;

/** Illustrative_Label: the fourth Class_Label, demo mode only (Req 22.6). Not part of CLASS_LABELS. */
export const ILLUSTRATIVE_LABEL = 'Illustrative';

/** Class_Label values permitted in demo mode: no "Historical" (design: Illustrative Demo Mode). */
export type DemoClassLabel =
  | typeof ILLUSTRATIVE_LABEL
  | (typeof CLASS_LABELS)['hypothetical']
  | (typeof CLASS_LABELS)['calculated'];

/** Demo_Marker: not a Class_Label (Req 22.6). */
export const DEMO_MARKER = 'Illustrative demo';

/** Demo_Banner_Text (Req 22.5). */
export const DEMO_BANNER_TEXT =
  'ILLUSTRATIVE DEMO MODE - synthetic data and fictional assumptions. Not historical, not current, not a prediction.';

/** Demo_Data_Notice (Req 22.14). Also the literal value of `notice` in the Demo_Dataset. */
export const DEMO_DATA_NOTICE =
  'Synthetic illustrative data for demonstration only. No Source_Record exists for these values. They are not Historical Observations and make no claim about any real flow, economy, or dependency.';

/** Demo_No_Source_Text (Req 22.6, 22.14). */
export const DEMO_NO_SOURCE_TEXT = 'No Source_Record - synthetic illustrative value';

/** Demo_Reference_Statement (Req 22.8). */
export const DEMO_REFERENCE_STATEMENT =
  'Demo figures have no reference period. They describe no real conditions, flows, or economies.';

/** Demo_Brief_Header (Req 22.15). */
export const DEMO_BRIEF_HEADER = 'ILLUSTRATIVE DEMO BRIEF - synthetic data, not historical or predictive';

/** Demo_Brief_Footer (Req 22.15). */
export const DEMO_BRIEF_FOOTER = 'End of illustrative demo brief. Every figure above is synthetic and fictional.';

/** Statement that replaces the Qualitative_Label section of the demo brief (Req 22.15). */
export const DEMO_NO_QUALITATIVE_TEXT = 'No qualitative dependencies are defined in the demo data.';

/** Demo_Title_Prefix for chart titles and data-table captions, trailing space included (Req 22.7). */
export const DEMO_TITLE_PREFIX = 'Illustrative demo - ';

/** Document-title prefix in demo mode, trailing space included (Req 22.7). */
export const DEMO_DOCUMENT_TITLE_PREFIX = '[Illustrative demo] ';

/** Prefix of every scenario-result announcement in demo mode (Req 22.7). */
export const DEMO_ANNOUNCEMENT_PREFIX = 'Illustrative demo.';

/** Mode_Toggle labels (glossary). `toDemo` shows in Historical_Mode, `toHistorical` in demo mode. */
export const MODE_TOGGLE_LABELS = {
  toDemo: 'Switch to Illustrative demo mode',
  toHistorical: 'Return to Historical mode',
} as const;

/** Label of the Demo_Banner control (Req 22.4). Same text as the Mode_Toggle label in demo mode. */
export const DEMO_BANNER_RETURN_LABEL = MODE_TOGGLE_LABELS.toHistorical;

/** Mode_Announcements, keyed by the mode just entered (Req 22.3). */
export const MODE_ANNOUNCEMENTS = {
  demo: 'Illustrative demo mode on. Figures are synthetic and not historical.',
  historical: 'Historical mode on.',
} as const;

/** Shown in place of each demo figure when the Demo_Dataset is not ready (Req 22.12). */
export const DEMO_DATA_UNAVAILABLE_TEXT = 'Demo data unavailable';

/** Required prefix of every Demo_Dataset identifier (Req 22.10). Content rule, enforced by build check D3. */
export const DEMO_ID_PREFIX = 'demo-';

/** Value of `kind` in the Demo_Dataset (design: Demo_Dataset). */
export const DEMO_DATASET_KIND = 'illustrative-demo';

/** Marker every fictional economy name must contain (Req 22.10). Enforced by build check D3. */
export const DEMO_FICTIONAL_MARKER = '(fictional)';

/** Text every demo unit must contain, case-insensitive (Req 22.10). Enforced by build check D3. */
export const DEMO_UNIT_MARKER = 'demo';

/** Demo flow values and shares must be multiples of this number (Req 22.10). Enforced by build check D3. */
export const DEMO_VALUE_MULTIPLE = 10;

/**
 * Publisher names that must not appear in any string of the Demo_Dataset (Req 22.10).
 * Matched case-insensitively as whole terms by build check D3.
 */
export const DEMO_FORBIDDEN_SOURCE_NAMES = ['EIA', 'IEA', 'UNCTAD', 'Vortexa', 'Kpler', 'OPEC'] as const;

/* ---------- Dataset availability texts ---------- */

/** Shown in place of a value whose required Historical_Observation has no Source_Record (Req 4.10). */
export const SOURCE_UNAVAILABLE_TEXT = 'Source unavailable';

/** Shown in place of a commodity's Scenario_Exposure_Index chart when it has no Quantified_Economy (Req 7.17, 8.4; design: Error Handling). */
export const NO_VERIFIED_COUNTRY_DATA_TEXT = 'No verified country-level data available for this commodity';

/** Plain-language note beside a Historical figure that cannot be calculated because no verified baseline is loaded (presentation only). */
export const NO_VERIFIED_BASELINE_EXPLANATION =
  'No verified baseline is loaded for this commodity, so this figure cannot be calculated.';

/** Plain-language note beside "Demo data unavailable" while the Demo_Dataset is loading (presentation only). */
export const DEMO_DATA_LOADING_EXPLANATION = 'The illustrative demo data is loading.';

/** Plain-language note beside "Demo data unavailable" after the Demo_Dataset failed to load (presentation only). */
export const DEMO_DATA_ERROR_EXPLANATION = 'The illustrative demo data could not be loaded.';

/** Footer text when the Curated_Dataset version or Build_Date cannot be read (Req 12.11; design: Error Handling). */
export const DATASET_VERSION_UNAVAILABLE_TEXT = 'Dataset version unavailable';

/* ---------- Evidence panel (Req 10, 22.14) ---------- */

/** Evidence_Panel names and open/close control labels (Req 10.1, 10.9, 14). */
export const EVIDENCE_PANEL_LABELS = {
  /** Accessible name of the complementary region and text of its heading. */
  panel: 'Evidence panel',
  open: 'Open evidence panel',
  close: 'Close evidence panel',
} as const;

/** DOM id of the single Evidence_Panel region; the open controls point to it with aria-controls. */
export const EVIDENCE_PANEL_ID = 'evidence-panel';

/** Section headings inside the Evidence_Panel (Req 10.2, 10.4). */
export const EVIDENCE_SECTION_HEADINGS = {
  sources: 'Sources',
  assumptions: 'Assumptions',
  referencePeriods: 'Data reference periods',
  limitations: 'Modelling limitations',
} as const;

/** Field labels of one Source_Record (Req 10.4). */
export const EVIDENCE_SOURCE_FIELD_LABELS = {
  publisher: 'Publisher',
  title: 'Title',
  publicationDate: 'Publication date',
  referencePeriod: 'Data reference period',
  units: 'Units',
  licenceAttribution: 'Licence and attribution',
  verificationStatus: 'Verification status',
  link: 'Source link',
} as const;

/** Shown in place of a Source_Record's missing publication date or data reference period (Req 10.5). */
export const EVIDENCE_NOT_AVAILABLE_TEXT = 'not available';

/** Hint appended to every Source_Record link so its new-tab behaviour is announced (Req 10.6, 14). */
export const EVIDENCE_NEW_TAB_HINT = 'opens in a new tab';

/** Statements for an empty category of a focused item (Req 10.3). */
export const EVIDENCE_NONE_RECORDED = {
  sources: 'No sources are recorded for this item.',
  assumptions: 'No assumptions are recorded for this item.',
  referencePeriods: 'No data reference periods are recorded for this item.',
} as const;

/** General mode, Historical_Mode: the dataset holds no Source_Record (Req 10.7). Never an invented source. */
export const EVIDENCE_NO_SOURCES_IN_DATASET_TEXT = 'No sources are recorded in the loaded dataset.';

/** General mode while the Curated_Dataset is still loading. */
export const EVIDENCE_SOURCES_LOADING_TEXT = 'Loading sources';

/** Intro line of the Evidence_Panel when no item is focused (Req 10.7). */
export const EVIDENCE_GENERAL_INTRO = 'No item is focused. Showing the general modelling limitations and all sources.';

/** Intro line of the Evidence_Panel in demo mode when no item is focused (Req 22.14). */
export const EVIDENCE_DEMO_GENERAL_INTRO = 'No item is focused. Showing the general modelling limitations.';

/** Prefix of the focused-item line, followed by the item's label. */
export const EVIDENCE_FOCUSED_ITEM_PREFIX = 'Evidence for:';

/** Modelling limitations of Req 10.8, one constant each. The Scenario_Exposure_Disclaimer is the seventh. */
export const EVIDENCE_LIMITATION_STATIC_DATA =
  'Static historical data. Figures describe the stated reference periods, not current conditions.';
export const EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION =
  'The disruption is a hypothetical percentage reduction in baseline transit flow, not measured capacity.';
/** Followed by the engine assumptions in brackets, e.g. "(zero rerouting, zero pipeline bypass, zero stock drawdown)". */
export const EVIDENCE_LIMITATION_NO_REROUTING = 'No rerouting, pipeline bypass or stock drawdown is modelled';
export const EVIDENCE_LIMITATION_NO_PRICE_MODELLING = 'No price or economic modelling.';
export const EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA = 'No live vessel data.';
export const EVIDENCE_LIMITATION_NO_PREDICTION = 'No prediction of events.';

/** The two extra limitations shown for a Demo_Dataset item (Req 22.14). */
export const EVIDENCE_LIMITATION_SYNTHETIC_DATA = 'Synthetic data: every demo value is invented for illustration.';
export const EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES =
  'Fictional economies: the demo economies do not exist and stand for no real country.';
