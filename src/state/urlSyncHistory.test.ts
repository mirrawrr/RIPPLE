/**
 * Task 5.4: behaviour of the URL sync decision logic (`syncStep`) driven against the real
 * `scenarioReducer` and an in-memory history. Covers Req 1.4, 1.5, 6.10.
 *
 * Not covered here (no DOM/testing-library in this repo): React effect timing, StrictMode double
 * effects and real react-router integration. Those belong to the Playwright tests (5.6, 13.x).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTROL_LABELS, SCENARIO_DEFAULTS } from '../config/constants';
import type { ActiveScenario } from '../engine/types';
import {
  createInitialScenarioState,
  scenarioReducer,
  type ScenarioAction,
  type ScenarioState,
} from './scenarioReducer';
import { scenarioActions as act } from './scenarioReducer';
import {
  INITIAL_SYNC_STATE,
  buildSyncedSearch,
  searchForNavigation,
  syncStep,
  type SyncState,
} from './urlSync';

const D = SCENARIO_DEFAULTS;
const STEP_CAP = 25;

interface Entry {
  pathname: string;
  search: string; // with leading '?' or ''
  hash: string;
  state: unknown;
}

/** Test-only model of the hook + router + provider. */
class Harness {
  entries: Entry[];
  index = 0;
  scenarioState: ScenarioState = createInitialScenarioState(D);
  sync: SyncState = INITIAL_SYNC_STATE;
  corrections: string[] = [];
  replaces = 0;
  pushes = 0;
  steps = 0;
  private lastDeps: { search: string; scenario: ActiveScenario; pathname: string } | null = null;

  constructor(url: string) {
    const u = new URL(url, 'http://x');
    this.entries = [{ pathname: u.pathname, search: u.search, hash: u.hash, state: null }];
    this.settle();
  }

  get loc(): Entry {
    return this.entries[this.index];
  }
  get scenario(): ActiveScenario {
    return this.scenarioState.scenario;
  }
  get params(): URLSearchParams {
    return new URLSearchParams(this.loc.search);
  }

  dispatch(a: ScenarioAction): void {
    this.scenarioState = scenarioReducer(this.scenarioState, a);
    this.settle();
  }
  /** Link click / manual navigation to a new entry. */
  push(url: string): void {
    const u = new URL(url, 'http://x');
    this.entries.splice(this.index + 1);
    this.entries.push({ pathname: u.pathname, search: u.search, hash: u.hash, state: null });
    this.index++;
    this.pushes++;
    this.settle();
  }
  back(): void {
    this.index--;
    this.settle();
  }
  forward(): void {
    this.index++;
    this.settle();
  }
  /** Re-run the effect until its dependencies stop changing; fail on loops. */
  settle(): void {
    for (let i = 0; i < STEP_CAP; i++) {
      const deps = { search: this.loc.search, scenario: this.scenario, pathname: this.loc.pathname };
      const l = this.lastDeps;
      if (l && l.search === deps.search && l.scenario === deps.scenario && l.pathname === deps.pathname) return;
      this.lastDeps = deps;
      this.steps++;
      const step = syncStep(this.sync, { search: deps.search, scenario: deps.scenario }, D);
      this.sync = step.state;
      for (const action of step.actions) {
        if (action.type === 'hydrate') {
          this.scenarioState = scenarioReducer(this.scenarioState, act.hydrate(action.scenario));
        } else if (action.type === 'corrections') {
          this.corrections.push(...action.items);
        } else {
          this.loc.search = action.search === '' ? '' : `?${action.search}`;
          this.replaces++;
        }
      }
    }
    throw new Error(`sync did not quiesce within ${STEP_CAP} steps (write loop)`);
  }
}

const sc = (m: number, d: number, c: ActiveScenario['commodityScope']): ActiveScenario => ({
  magnitudePercent: m,
  durationDays: d,
  commodityScope: c,
});
const canon = (s: ActiveScenario, extra = ''): string => `?${buildSyncedSearch(extra, s)}`;
const MAG = `m (${CONTROL_LABELS.magnitudePercent}) reset to 25`;
const DUR = `d (${CONTROL_LABELS.durationDays}) reset to 7`;

describe('initial load (Req 1.4)', () => {
  it('hydrates a valid URL with no write when already canonical', () => {
    const url = canon(sc(40, 10, 'oil'));
    const h = new Harness(`/${url}`);
    expect(h.scenario).toEqual(sc(40, 10, 'oil'));
    expect(h.replaces).toBe(0);
    expect(h.corrections).toEqual([]);
    expect(h.loc.search).toBe(url);
  });

  it('normalises an empty URL with replace, keeping history length 1', () => {
    const h = new Harness('/');
    expect(h.scenario).toEqual(D);
    expect(h.loc.search).toBe(canon(D));
    expect(h.replaces).toBe(1);
    expect(h.entries).toHaveLength(1);
    expect(h.pushes).toBe(0);
  });

  it('normalises a non-canonical valid URL (param order) via replace; keeps values', () => {
    const h = new Harness('/?c=oil&d=10&m=40');
    expect(h.scenario).toEqual(sc(40, 10, 'oil'));
    expect(h.loc.search).toBe(canon(sc(40, 10, 'oil')));
    expect(h.entries).toHaveLength(1);
    expect(h.corrections).toEqual([]);
  });
});

describe('scenario edits (Req 1.5)', () => {
  it('each valid edit is exactly one replace and never a new entry', () => {
    const h = new Harness(`/${canon(D)}`);
    const before = h.replaces;
    h.dispatch(act.setMagnitude('40'));
    expect(h.replaces).toBe(before + 1);
    expect(h.loc.search).toBe(canon(sc(40, 7, 'both')));
    h.dispatch(act.setDuration('14'));
    h.dispatch(act.setScope('lng'));
    expect(h.replaces).toBe(before + 3);
    expect(h.entries).toHaveLength(1);
    expect(h.pushes).toBe(0);
    expect(h.loc.search).toBe(canon(sc(40, 14, 'lng')));
  });

  it('repeated edits keep history length and the URL reflects the latest scenario', () => {
    const h = new Harness('/');
    for (const v of ['10', '20', '30', '40', '50']) {
      h.dispatch(act.setMagnitude(v));
      expect(h.params.get('m')).toBe(v);
    }
    expect(h.entries).toHaveLength(1);
  });

  it('no-op or invalid edits do not write', () => {
    const h = new Harness('/');
    const r = h.replaces;
    h.dispatch(act.setMagnitude('25')); // same value
    h.dispatch(act.setMagnitude('abc')); // rejected, scenario unchanged
    h.dispatch(act.setDuration('0'));
    expect(h.replaces).toBe(r);
    expect(h.loc.search).toBe(canon(D));
  });

  it('reset writes the defaults with a single replace', () => {
    const h = new Harness('/');
    h.dispatch(act.setMagnitude('60'));
    const r = h.replaces;
    h.dispatch(act.reset());
    expect(h.replaces).toBe(r + 1);
    expect(h.loc.search).toBe(canon(D));
    expect(h.entries).toHaveLength(1);
  });
});

describe('malformed parameters: one correction per bad parameter (Req 6.10)', () => {
  it.each([
    ['?m=abc', [MAG], sc(25, 7, 'both')],
    ['?m=1000', [MAG], sc(25, 7, 'both')],
    ['?d=0', [DUR], sc(25, 7, 'both')],
    ['?d=1.5', [DUR], sc(25, 7, 'both')],
    ['?m=abc&d=0', [MAG, DUR], sc(25, 7, 'both')],
    ['?m=50&d=zzz', [DUR], sc(50, 7, 'both')],
    ['?m=zzz&d=20&c=oil', [MAG], sc(25, 20, 'oil')],
  ] as const)('%s', (search, expected, scenario) => {
    const h = new Harness(`/${search}`);
    expect(h.corrections).toEqual(expected);
    expect(h.scenario).toEqual(scenario);
    expect(h.loc.search).toBe(canon(scenario));
    expect(h.replaces).toBe(1);
    expect(h.entries).toHaveLength(1);
  });

  it('bad c gives exactly one correction naming c; valid m and d kept', () => {
    const h = new Harness('/?m=50&d=9&c=coal');
    expect(h.corrections).toHaveLength(1);
    expect(h.corrections[0].startsWith('c ')).toBe(true);
    expect(h.scenario).toEqual(sc(50, 9, 'both'));
  });

  it('m, d and c all bad give three corrections', () => {
    const h = new Harness('/?m=x&d=y&c=z');
    expect(h.corrections).toHaveLength(3);
    expect(h.corrections.map((c) => c.split(' ')[0]).sort()).toEqual(['c', 'd', 'm']);
    expect(h.scenario).toEqual(D);
  });
});

describe('back / forward (Req 1.4)', () => {
  function twoScenarios() {
    const h = new Harness('/');
    h.dispatch(act.setMagnitude('50')); // entry 0: m=50
    h.push(`/${canon(sc(60, 7, 'both'))}`); // entry 1: m=60 (pushed link)
    return h;
  }

  it('restores each scenario without writes or new entries', () => {
    const h = twoScenarios();
    expect(h.scenario.magnitudePercent).toBe(60);
    const r = h.replaces;
    h.back();
    expect(h.scenario).toEqual(sc(50, 7, 'both'));
    h.forward();
    expect(h.scenario).toEqual(sc(60, 7, 'both'));
    h.back();
    expect(h.scenario.magnitudePercent).toBe(50);
    expect(h.replaces).toBe(r);
    expect(h.entries).toHaveLength(2);
    expect(h.corrections).toEqual([]);
  });

  it('an edit after back rewrites only the current entry', () => {
    const h = twoScenarios();
    h.back();
    h.dispatch(act.setDuration('21'));
    expect(h.entries).toHaveLength(2);
    expect(h.entries[1].search).toBe(canon(sc(60, 7, 'both')));
    expect(h.params.get('d')).toBe('21');
  });

  it('stepping back to a non-canonical entry normalises it with one replace', () => {
    const h = new Harness('/');
    h.push('/?m=33&d=5&c=lng&extra=1'); // non-canonical order, pushed externally
    expect(h.loc.search).toBe(canon(sc(33, 5, 'lng'), 'extra=1'));
    h.back();
    h.forward();
    expect(h.scenario).toEqual(sc(33, 5, 'lng'));
    expect(h.entries).toHaveLength(2);
  });
});

describe('manual URL edits', () => {
  it('invalid manual edit: hydrate, corrections, one replace to the normalised form', () => {
    const h = new Harness('/');
    const r = h.replaces;
    h.push('/?m=abc&d=12&c=oil');
    expect(h.scenario).toEqual(sc(25, 12, 'oil'));
    expect(h.corrections).toEqual([MAG]);
    expect(h.replaces).toBe(r + 1);
    expect(h.loc.search).toBe(canon(sc(25, 12, 'oil')));
    expect(h.entries).toHaveLength(2); // the manual navigation itself is the only new entry
  });

  it('valid but non-canonical manual edit: hydrate, no corrections, one replace', () => {
    const h = new Harness('/');
    const r = h.replaces;
    h.push('/?c=lng&m=70');
    expect(h.scenario).toEqual(sc(70, 7, 'lng'));
    expect(h.corrections).toEqual([]);
    expect(h.replaces).toBe(r + 1);
  });
});

describe('preservation of unrelated URL parts', () => {
  it('keeps unrelated params, pathname and hash through edits and normalisation', () => {
    const h = new Harness('/view/x?foo=bar&m=bad&z=1#frag');
    h.dispatch(act.setMagnitude('30'));
    expect(h.loc.pathname).toBe('/view/x');
    expect(h.loc.hash).toBe('#frag');
    expect(h.loc.search).toBe(canon(sc(30, 7, 'both'), 'foo=bar&z=1'));
  });

  it('hook forwards pathname and hash (and state) to navigate with replace', () => {
    const src = readFileSync(new URL('./useScenarioUrlSync.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/navigate\(\s*\{\s*pathname,\s*search:\s*action\.search,\s*hash\s*\},\s*\{\s*replace:\s*true,\s*state\s*\}/);
    expect(src).not.toMatch(/replace:\s*false/);
  });
});

describe('no write loops', () => {
  it('own writes are not re-adopted: one step per cause, bounded', () => {
    const h = new Harness('/?m=abc&d=0&c=zz');
    expect(h.replaces).toBe(1);
    expect(h.corrections).toHaveLength(3); // not duplicated by the echo of our own write
    expect(h.steps).toBeLessThanOrEqual(3);
  });

  it('normalisation is idempotent', () => {
    for (const url of ['/', '/?m=abc', '/?c=oil&m=5&x=1&m=6', '/?m=%2B5&d=+3']) {
      const h = new Harness(url);
      const s = h.loc.search;
      expect(buildSyncedSearch(s, h.scenario)).toBe(s.replace(/^\?/, ''));
      const r = h.replaces;
      h.settle();
      h.push(`/${s}`);
      expect(h.replaces).toBe(r);
    }
  });

  it('quiesces within the cap across a mixed sequence', () => {
    const h = new Harness('/?m=x');
    h.dispatch(act.setMagnitude('11'));
    h.push('/?d=q&m=bad');
    h.back();
    h.forward();
    h.dispatch(act.setScope('oil'));
    h.dispatch(act.reset());
    expect(h.steps).toBeLessThan(40);
  });

  it('syncStep alone produces no actions when called again with unchanged inputs', () => {
    const s = sc(40, 7, 'oil');
    const first = syncStep(INITIAL_SYNC_STATE, { search: canon(s), scenario: s }, D);
    const second = syncStep(first.state, { search: canon(s), scenario: s }, D);
    expect(second.actions).toEqual([]);
  });

  it('the harness itself fails on a genuine loop', () => {
    const h = new Harness('/');
    let n = 0;
    const orig = h.scenarioState;
    expect(() => {
      // Force perpetually changing deps to prove the cap triggers.
      const spin = h as unknown as { settle(): void; loc: Entry };
      for (let i = 0; i < 1; i++) {
        Object.defineProperty(h, 'scenario', {
          get: () => ({ ...orig.scenario, magnitudePercent: 10 + (n++ % 2) }),
        });
      }
      spin.settle();
    }).toThrow(/write loop/);
  });
});

describe("literal '+' (Req 6.2/6.10)", () => {
  it("literal '+' in m and d: one correction each, URL replaced", () => {
    const h = new Harness('/?m=+5&d=+3&c=oil');
    expect(h.corrections).toEqual([MAG, DUR]);
    expect(h.scenario).toEqual(sc(25, 7, 'oil'));
    expect(h.loc.search).toBe(canon(sc(25, 7, 'oil')));
    expect(h.replaces).toBe(1);
  });

  it("literal '+' in m only", () => {
    const h = new Harness('/?m=+5&d=9');
    expect(h.corrections).toEqual([MAG]);
    expect(h.scenario).toEqual(sc(25, 9, 'both'));
  });

  it("unrelated '+' stays untouched and uncorrected", () => {
    const h = new Harness('/?m=30&q=a+b');
    expect(h.corrections).toEqual([]);
    expect(h.loc.search).toBe(canon(sc(30, 7, 'both'), 'q=a+b'));
    expect(h.loc.search).toContain('q=a+b');
  });

  it("'%2B' is not a literal plus", () => {
    const h = new Harness('/?m=%2B5');
    expect(h.corrections).not.toContain(MAG + ' ');
    expect(h.corrections.every((c) => c.startsWith('m '))).toBe(true);
  });
});

describe('mode is preserved verbatim and never becomes demo (Req 1.4)', () => {
  it.each(['mode=historical', 'mode=demo', 'mode=garbage', 'mode=a&mode=b'])('%s', (mode) => {
    const h = new Harness(`/?m=40&${mode}`);
    const modeOf = () => h.loc.search.split('&').filter((p) => p.startsWith('mode=')).join('&');
    expect(modeOf()).toBe(mode);
    h.dispatch(act.setMagnitude('55'));
    expect(modeOf()).toBe(mode);
    h.push(`/?m=bad&${mode}`); // malformed + mode
    expect(modeOf()).toBe(mode);
    h.back();
    h.forward();
    expect(modeOf()).toBe(mode);
    expect(h.corrections.some((c) => c.startsWith('mode'))).toBe(false);
  });

  it('absent mode is not added (never becomes demo)', () => {
    const h = new Harness('/?m=bad');
    h.dispatch(act.setMagnitude('40'));
    expect(h.params.has('mode')).toBe(false);
  });
});

describe('stale drafts and errors', () => {
  it('are cleared after external hydration (back/forward, manual edit)', () => {
    const h = new Harness('/');
    h.push('/?m=45&d=7&c=both');
    h.dispatch(act.setMagnitude('abc'));
    expect(h.scenarioState.errors.magnitudePercent).toBeDefined();
    expect(h.scenarioState.drafts.magnitudePercent).toBe('abc');
    h.back();
    expect(h.scenarioState.errors).toEqual({});
    expect(h.scenarioState.drafts).toEqual({});

    h.dispatch(act.setDuration('999'));
    expect(h.scenarioState.errors.durationDays).toBeDefined();
    h.push('/?m=45&d=7&c=both');
    expect(h.scenarioState.errors).toEqual({});
    expect(h.scenarioState.drafts).toEqual({});
  });
});

describe('view navigation (push belongs to Task 5.5)', () => {
  it('a pushed link built with searchForNavigation keeps the scenario and adds exactly one entry', () => {
    const h = new Harness('/');
    h.dispatch(act.setMagnitude('42'));
    h.dispatch(act.setScope('lng'));
    const r = h.replaces;
    const search = searchForNavigation(h.loc.search, h.scenario);
    h.push(`/other?${search}`);
    expect(h.loc.pathname).toBe('/other');
    expect(h.scenario).toEqual(sc(42, 7, 'lng'));
    expect(h.entries).toHaveLength(2);
    expect(h.replaces).toBe(r); // already canonical: no write
    expect(h.corrections).toEqual([]);
    h.back();
    expect(h.loc.pathname).toBe('/');
    expect(h.scenario).toEqual(sc(42, 7, 'lng'));
  });
  // Limit: the NavigationBar that performs this push is Task 5.5; only the URL contract is checked.
});
