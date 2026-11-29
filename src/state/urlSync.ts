/**
 * Pure helpers for the scenario state/URL bridge (task 5.3; Req 1.4, 1.5, 6.10; design:
 * "Scenario query parameters and state/URL synchronisation"). No DOM, React or router code.
 *
 * Search strings returned by this module never carry a leading '?'.
 * The `mode` parameter is never interpreted here: it is preserved verbatim.
 */
import { CONTROL_LABELS } from '../config/constants';
import {
  URL_PARAM_DURATION,
  URL_PARAM_MAGNITUDE,
  URL_PARAM_SCOPE,
  decodeScenarioFromSearchParams,
  encodeScenarioToSearchParams,
} from '../domain/urlCodec';
import type { ActiveScenario } from '../engine/types';

const stripQuestionMark = (s: string): string => (s.startsWith('?') ? s.slice(1) : s);

function safeDecode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
}

/** Raw pairs `[rawSegment, decodedKey | null, rawValue]`, empty segments dropped. */
function rawPairs(rawSearch: string): Array<[string, string | null, string]> {
  const out: Array<[string, string | null, string]> = [];
  for (const seg of stripQuestionMark(rawSearch).split('&')) {
    if (seg === '') continue;
    const eq = seg.indexOf('=');
    const rawKey = eq === -1 ? seg : seg.slice(0, eq);
    const rawValue = eq === -1 ? '' : seg.slice(eq + 1);
    out.push([seg, safeDecode(rawKey), rawValue]);
  }
  return out;
}

/**
 * Fields `m` / `d` whose first occurrence carries a literal '+' in the RAW value. URLSearchParams
 * would turn it into a space, which Req 6.2 accepts, so the codec cannot see it. '%2B' and '%20'
 * are not literal '+'. Other parameters are ignored.
 */
export function findLiteralPlusFields(rawSearch: string): Array<'m' | 'd'> {
  const seen = new Set<string>();
  const found: Array<'m' | 'd'> = [];
  for (const [, key, rawValue] of rawPairs(rawSearch)) {
    if (key !== URL_PARAM_MAGNITUDE && key !== URL_PARAM_DURATION) continue;
    if (seen.has(key)) continue; // first occurrence only (URLSearchParams.get)
    seen.add(key);
    if (rawValue.includes('+')) found.push(key);
  }
  return found;
}

/** Same text as the codec's private `correction()`; a test pins them together. */
function correctionText(param: string, label: string, def: number | string): string {
  return `${param} (${label}) reset to ${def}`;
}

const PARAM_ORDER: readonly string[] = [URL_PARAM_MAGNITUDE, URL_PARAM_DURATION, URL_PARAM_SCOPE];
const paramOf = (c: string): string => c.split(' ', 1)[0];

export function decodeUrlScenario(
  rawSearch: string,
  defaults: ActiveScenario,
): { scenario: ActiveScenario; corrections: string[] } {
  const decoded = decodeScenarioFromSearchParams(new URLSearchParams(rawSearch), defaults);
  const scenario = { ...decoded.scenario };
  const corrections = [...decoded.corrections];
  let added = false;
  for (const field of findLiteralPlusFields(rawSearch)) {
    if (corrections.some((c) => paramOf(c) === field)) continue; // already corrected by the codec
    if (field === URL_PARAM_MAGNITUDE) {
      scenario.magnitudePercent = defaults.magnitudePercent;
      corrections.push(correctionText(field, CONTROL_LABELS.magnitudePercent, defaults.magnitudePercent));
    } else {
      scenario.durationDays = defaults.durationDays;
      corrections.push(correctionText(field, CONTROL_LABELS.durationDays, defaults.durationDays));
    }
    added = true;
  }
  if (added) corrections.sort((a, b) => PARAM_ORDER.indexOf(paramOf(a)) - PARAM_ORDER.indexOf(paramOf(b)));
  return { scenario, corrections };
}

/**
 * Canonical m, d, c first, then every other existing parameter verbatim and in original order.
 * Existing m/d/c entries (including duplicates) are removed. Idempotent.
 */
export function buildSyncedSearch(currentRawSearch: string, scenario: ActiveScenario): string {
  const canonical = encodeScenarioToSearchParams(scenario).toString();
  const others = rawPairs(currentRawSearch)
    .filter(([, key]) => key !== URL_PARAM_MAGNITUDE && key !== URL_PARAM_DURATION && key !== URL_PARAM_SCOPE)
    .map(([seg]) => seg);
  return [canonical, ...others].join('&');
}

export function needsWrite(currentRawSearch: string, scenario: ActiveScenario): boolean {
  return stripQuestionMark(currentRawSearch) !== buildSyncedSearch(currentRawSearch, scenario);
}

/** Search string for View navigation links (push is the NavigationBar's job; Req 1.3). */
export const searchForNavigation = buildSyncedSearch;

/** Memory of the sync decision logic between effect runs (kept in a ref by the hook). */
export interface SyncState {
  /** What the previous step saw; null before mount. */
  seen: { search: string; scenario: ActiveScenario } | null;
  /** Searches written (replace) and not yet seen coming back as a location change. */
  ownWrites: string[];
}

export const INITIAL_SYNC_STATE: SyncState = { seen: null, ownWrites: [] };

export type SyncAction =
  | { type: 'hydrate'; scenario: ActiveScenario }
  | { type: 'corrections'; items: string[] }
  /** Rewrite the current history entry with this search (no leading '?'). */
  | { type: 'replace'; search: string };

/**
 * Pure decision step of the hook's effect. `input.search` is the location search (may start with
 * '?'), `input.scenario` the current reducer scenario. Returns the next memory and the actions
 * to apply, in order. Behaviour is the former inline logic of `useScenarioUrlSync`.
 */
export function syncStep(
  state: SyncState,
  input: { search: string; scenario: ActiveScenario },
  defaults: ActiveScenario,
): { state: SyncState; actions: SyncAction[] } {
  const { search, scenario } = input;
  const actions: SyncAction[] = [];
  let ownWrites = [...state.ownWrites];

  const write = (nextSearch: string) => {
    if (ownWrites[ownWrites.length - 1] === nextSearch) return; // identical write already in flight
    ownWrites = [...ownWrites, nextSearch];
    actions.push({ type: 'replace', search: nextSearch });
  };

  const adoptUrl = () => {
    const decoded = decodeUrlScenario(search, defaults);
    actions.push({ type: 'hydrate', scenario: decoded.scenario });
    if (decoded.corrections.length > 0) actions.push({ type: 'corrections', items: decoded.corrections });
    if (needsWrite(search, decoded.scenario)) write(buildSyncedSearch(search, decoded.scenario));
  };

  const prev = state.seen;
  const seen = { search, scenario };

  if (prev === null) {
    adoptUrl(); // mount: URL is parsed once and normalised with replace
    return { state: { seen, ownWrites }, actions };
  }

  if (prev.search !== search) {
    const idx = ownWrites.indexOf(stripQuestionMark(search));
    if (idx !== -1) {
      ownWrites.splice(0, idx + 1); // our own write coming back: ignore
    } else {
      ownWrites = []; // external change (back/forward, manual edit)
      adoptUrl();
      return { state: { seen, ownWrites }, actions };
    }
  }

  if (!scenariosEqual(prev.scenario, scenario) && needsWrite(search, scenario)) {
    write(buildSyncedSearch(search, scenario));
  }
  return { state: { seen, ownWrites }, actions };
}

export function scenariosEqual(a: ActiveScenario, b: ActiveScenario): boolean {
  return (
    a.magnitudePercent === b.magnitudePercent &&
    a.durationDays === b.durationDays &&
    a.commodityScope === b.commodityScope
  );
}
