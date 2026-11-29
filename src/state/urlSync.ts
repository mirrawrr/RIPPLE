/**
 * Pure helpers for the AppState/URL bridge (tasks 5.3 and 5.9; Req 1.4, 1.5, 6.10, 22.3, 22.13;
 * design: "Scenario query parameters and state/URL synchronisation"). No DOM, React or router code.
 *
 * Search strings returned by this module never carry a leading '?'.
 * AppState = scenario + App_Mode, carried through the 4.20 codec. `mode=demo` is written only in
 * demo mode. Every existing `mode` entry (invalid or repeated included) is replaced by the
 * canonical one, so an invalid value is never preserved.
 */
import { CONTROL_LABELS, DEFAULT_APP_MODE, type AppMode } from '../config/constants';
import {
  URL_PARAM_DURATION,
  URL_PARAM_MAGNITUDE,
  URL_PARAM_MODE,
  URL_PARAM_SCOPE,
  decodeAppStateFromSearchParams,
  encodeAppStateToSearchParams,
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

const PARAM_ORDER: readonly string[] = [URL_PARAM_MAGNITUDE, URL_PARAM_DURATION, URL_PARAM_SCOPE, URL_PARAM_MODE];
const paramOf = (c: string): string => c.split(' ', 1)[0];

/** Adds the literal-'+' corrections for m/d that the codec cannot see. Mutates its arguments. */
function applyLiteralPlus(
  rawSearch: string,
  scenario: ActiveScenario,
  corrections: string[],
  defaults: ActiveScenario,
): void {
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
}

/**
 * Decodes scenario AND mode from a raw search through the 4.20 AppState codec, then applies the
 * literal-'+' handling for m/d. Invalid or repeated `mode` gives historical with exactly one
 * `mode reset to historical` correction.
 */
export function decodeUrlState(
  rawSearch: string,
  defaults: ActiveScenario,
): { scenario: ActiveScenario; mode: AppMode; corrections: string[] } {
  const decoded = decodeAppStateFromSearchParams(new URLSearchParams(rawSearch), {
    scenario: defaults,
    mode: DEFAULT_APP_MODE,
  });
  const scenario = { ...decoded.state.scenario };
  const corrections = [...decoded.corrections];
  applyLiteralPlus(rawSearch, scenario, corrections, defaults);
  return { scenario, mode: decoded.state.mode, corrections };
}

/** Scenario-only view of `decodeUrlState` (corrections about `mode` are not included). */
export function decodeUrlScenario(
  rawSearch: string,
  defaults: ActiveScenario,
): { scenario: ActiveScenario; corrections: string[] } {
  const { scenario, corrections } = decodeUrlState(rawSearch, defaults);
  return { scenario, corrections: corrections.filter((c) => paramOf(c) !== URL_PARAM_MODE) };
}

/**
 * Canonical m, d, c, then `mode=demo` (demo mode only), then every other existing parameter
 * verbatim and in original order. Existing m/d/c/mode entries (including duplicates and invalid
 * values) are removed. Idempotent.
 */
export function buildSyncedSearch(
  currentRawSearch: string,
  scenario: ActiveScenario,
  mode: AppMode = DEFAULT_APP_MODE,
): string {
  const canonical = encodeAppStateToSearchParams({ scenario, mode }).toString();
  const others = rawPairs(currentRawSearch)
    .filter(
      ([, key]) =>
        key !== URL_PARAM_MAGNITUDE &&
        key !== URL_PARAM_DURATION &&
        key !== URL_PARAM_SCOPE &&
        key !== URL_PARAM_MODE,
    )
    .map(([seg]) => seg);
  return [canonical, ...others].join('&');
}

export function needsWrite(
  currentRawSearch: string,
  scenario: ActiveScenario,
  mode: AppMode = DEFAULT_APP_MODE,
): boolean {
  return stripQuestionMark(currentRawSearch) !== buildSyncedSearch(currentRawSearch, scenario, mode);
}

/**
 * Search string for View links and call-to-actions (push is the caller's job; Req 1.3, 22.13).
 * Built from STATE (scenario and mode), never from a verbatim `m`/`d`/`c`/`mode` in the URL.
 */
export const searchForNavigation = buildSyncedSearch;

/** Router target (`{ pathname, search, hash }`) for a link carrying the state. */
export function navigationTarget(
  pathname: string,
  currentRawSearch: string,
  scenario: ActiveScenario,
  mode: AppMode,
): { pathname: string; search: string; hash: string } {
  const search = searchForNavigation(currentRawSearch, scenario, mode);
  return { pathname, search: search === '' ? '' : `?${search}`, hash: '' };
}

/** Memory of the sync decision logic between effect runs (kept in a ref by the hook). */
export interface SyncState {
  /** What the previous step saw; null before mount. */
  seen: { search: string; scenario: ActiveScenario; mode: AppMode } | null;
  /** Searches written (replace) and not yet seen coming back as a location change. */
  ownWrites: string[];
}

export const INITIAL_SYNC_STATE: SyncState = { seen: null, ownWrites: [] };

export type SyncAction =
  | { type: 'hydrate'; scenario: ActiveScenario }
  | { type: 'setMode'; mode: AppMode }
  | { type: 'corrections'; items: string[] }
  /** Rewrite the current history entry with this search (no leading '?'). */
  | { type: 'replace'; search: string };

/**
 * Pure decision step of the hook's effect. `input.search` is the location search (may start with
 * '?'), `input.scenario` and `input.mode` the current reducer values. Returns the next memory and
 * the actions to apply, in order.
 */
export function syncStep(
  state: SyncState,
  input: { search: string; scenario: ActiveScenario; mode: AppMode },
  defaults: ActiveScenario,
): { state: SyncState; actions: SyncAction[] } {
  const { search, scenario, mode } = input;
  const actions: SyncAction[] = [];
  let ownWrites = [...state.ownWrites];

  const write = (nextSearch: string) => {
    if (ownWrites[ownWrites.length - 1] === nextSearch) return; // identical write already in flight
    ownWrites = [...ownWrites, nextSearch];
    actions.push({ type: 'replace', search: nextSearch });
  };

  const adoptUrl = () => {
    const decoded = decodeUrlState(search, defaults);
    actions.push({ type: 'hydrate', scenario: decoded.scenario });
    actions.push({ type: 'setMode', mode: decoded.mode });
    if (decoded.corrections.length > 0) actions.push({ type: 'corrections', items: decoded.corrections });
    if (needsWrite(search, decoded.scenario, decoded.mode)) {
      write(buildSyncedSearch(search, decoded.scenario, decoded.mode));
    }
  };

  const prev = state.seen;
  const seen = { search, scenario, mode };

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

  const stateChanged = !scenariosEqual(prev.scenario, scenario) || prev.mode !== mode;
  if (stateChanged && needsWrite(search, scenario, mode)) {
    write(buildSyncedSearch(search, scenario, mode));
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
