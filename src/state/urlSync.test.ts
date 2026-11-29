import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CONTROL_LABELS, SCENARIO_DEFAULTS } from '../config/constants';
import { decodeScenarioFromSearchParams } from '../domain/urlCodec';
import type { ActiveScenario } from '../engine/types';
import { ModeProvider } from './ModeProvider';
import { ScenarioProvider } from './ScenarioProvider';
import { createInitialScenarioState, scenarioActions, scenarioReducer } from './scenarioReducer';
import { useScenarioUrlSync } from './useScenarioUrlSync';
import {
  buildSyncedSearch,
  decodeUrlScenario,
  decodeUrlState,
  findLiteralPlusFields,
  navigationTarget,
  needsWrite,
  searchForNavigation,
} from './urlSync';

const D = SCENARIO_DEFAULTS;
const sc = (m: number, d: number, c: ActiveScenario['commodityScope']): ActiveScenario => ({
  magnitudePercent: m,
  durationDays: d,
  commodityScope: c,
});
const MAG_CORR = `m (${CONTROL_LABELS.magnitudePercent}) reset to 25`;
const DUR_CORR = `d (${CONTROL_LABELS.durationDays}) reset to 7`;

describe('findLiteralPlusFields', () => {
  it.each([
    ['?m=+5', ['m']],
    ['d=+30', ['d']],
    ['m=+5&d=+6', ['m', 'd']],
    ['?m=%2B5', []],
    ['?m=%205', []],
    ['?m=5&c=both&x=a+b', []],
    ['?c=+both', []],
    ['?mode=a+b', []],
    ['?m=5&m=+6', []], // first occurrence only
    ['?m=+5&m=6', ['m']],
    ['?%6D=+5', ['m']], // encoded key
    ['?%E0%A4%A=+5&m=5', []], // malformed key is skipped, not thrown
  ])('%j -> %j', (raw, expected) => {
    expect(findLiteralPlusFields(raw)).toEqual(expected);
  });
});

describe('decodeUrlScenario', () => {
  it('literal + resets m with exactly one correction', () => {
    const r = decodeUrlScenario('?m=+5', D);
    expect(r.scenario).toEqual(D);
    expect(r.corrections).toEqual([MAG_CORR]);
  });
  it('literal + resets d to 7', () => {
    const r = decodeUrlScenario('?d=+30', D);
    expect(r.scenario.durationDays).toBe(7);
    expect(r.corrections).toEqual([DUR_CORR]);
  });
  it('%2B5 is rejected by normal validation, one correction (not duplicated)', () => {
    const r = decodeUrlScenario('?m=%2B5', D);
    expect(r.scenario.magnitudePercent).toBe(25);
    expect(r.corrections).toEqual([MAG_CORR]);
  });
  it('%205 is accepted as 5, no correction', () => {
    const r = decodeUrlScenario('?m=%205', D);
    expect(r.scenario.magnitudePercent).toBe(5);
    expect(r.corrections).toEqual([]);
  });
  it('a literal + on an already invalid value is not corrected twice', () => {
    expect(decodeUrlScenario('?m=+abc', D).corrections).toEqual([MAG_CORR]);
  });
  it('plus in unrelated params is ignored', () => {
    const r = decodeUrlScenario('?m=5&c=both&x=a+b', D);
    expect(r.scenario).toEqual(sc(5, 7, 'both'));
    expect(r.corrections).toEqual([]);
  });
  it('c=+both is handled by scope validation only (rejected by the codec: " both")', () => {
    const r = decodeUrlScenario('?c=+both', D);
    expect(r.scenario.commodityScope).toBe('both');
    expect(r.corrections).toHaveLength(1);
    expect(r.corrections[0]).toMatch(/^c \(/);
  });
  it('both fields reset, corrections in m, d order', () => {
    const r = decodeUrlScenario('m=+5&d=+6', D);
    expect(r.scenario).toEqual(D);
    expect(r.corrections).toEqual([MAG_CORR, DUR_CORR]);
  });
  it('repeated m: only the first occurrence decides', () => {
    expect(decodeUrlScenario('?m=5&m=+6', D).scenario.magnitudePercent).toBe(5);
    expect(decodeUrlScenario('?m=+5&m=6', D).scenario.magnitudePercent).toBe(25);
  });
  it('literal-plus correction text is identical to a codec-produced correction', () => {
    const viaCodec = decodeScenarioFromSearchParams(new URLSearchParams('m=abc&d=abc'), D).corrections;
    expect(decodeUrlScenario('m=+5&d=+6', D).corrections).toEqual(viaCodec);
  });
  it('valid params, missing params and malformed values', () => {
    expect(decodeUrlScenario('?m=60&d=30&c=lng', D)).toEqual({ scenario: sc(60, 30, 'lng'), corrections: [] });
    expect(decodeUrlScenario('', D)).toEqual({ scenario: D, corrections: [] });
    const bad = decodeUrlScenario('?m=101&d=0&c=gas', D);
    expect(bad.scenario).toEqual(D);
    expect(bad.corrections).toHaveLength(3);
  });
});

describe('decodeUrlState (scenario + mode through the 4.20 codec)', () => {
  const MODE_CORR = 'mode reset to historical';
  it.each([
    ['', 'historical', []],
    ['?mode=historical', 'historical', []],
    ['?mode=demo', 'demo', []],
    ['?mode=Demo', 'historical', [MODE_CORR]],
    ['?mode=', 'historical', [MODE_CORR]],
    ['?mode=demo&mode=demo', 'historical', [MODE_CORR]],
    ['?mode=demo&mode=historical', 'historical', [MODE_CORR]],
  ] as const)('%j -> %s %j', (search, mode, corrections) => {
    const r = decodeUrlState(search, D);
    expect(r.mode).toBe(mode);
    expect(r.corrections).toEqual(corrections);
  });
  it('keeps valid parameters when mode is invalid; corrections ordered m, d, c, mode', () => {
    const r = decodeUrlState('?m=40&d=+5&c=oil&mode=x', D);
    expect(r.scenario).toEqual(sc(40, 7, 'oil'));
    expect(r.corrections).toEqual([DUR_CORR, MODE_CORR]);
  });
  it('decodeUrlScenario never reports mode corrections', () => {
    expect(decodeUrlScenario('?mode=x', D).corrections).toEqual([]);
  });
});

describe('navigationTarget (nav links and call-to-actions)', () => {
  it('builds the search from state, not from the verbatim URL', () => {
    const t = navigationTarget('/explore', '?m=1&mode=Demo&x=1', sc(40, 10, 'oil'), 'historical');
    expect(t).toEqual({ pathname: '/explore', search: '?m=40&d=10&c=oil&x=1', hash: '' });
    expect(navigationTarget('/', '', D, 'demo').search).toBe('?m=25&d=7&c=both&mode=demo');
  });
});

describe('buildSyncedSearch / needsWrite', () => {
  it('puts canonical m, d, c first and keeps other params in order', () => {
    expect(buildSyncedSearch('?x=1&c=oil&y=a+b&m=5', sc(5, 7, 'oil'))).toBe('m=5&d=7&c=oil&x=1&y=a+b');
  });
  // Task 5.9: mode is no longer carried verbatim. It is written from STATE (Req 22.13).
  it('writes mode from state: demo writes mode=demo, historical omits it, invalid or repeated entries are dropped', () => {
    expect(buildSyncedSearch('?mode=Demo&m=5', D)).toBe('m=25&d=7&c=both');
    expect(buildSyncedSearch('?mode=demo&mode=historical', D)).toBe('m=25&d=7&c=both');
    expect(buildSyncedSearch('?mode=demo', D)).toBe('m=25&d=7&c=both'); // state mode defaults to historical
    expect(buildSyncedSearch('?mode=demo', D, 'demo')).toBe('m=25&d=7&c=both&mode=demo');
    expect(buildSyncedSearch('?x=1&mode=Demo&mode=demo&y=2', D, 'demo')).toBe('m=25&d=7&c=both&mode=demo&x=1&y=2');
    expect(buildSyncedSearch('?mode=historical&x=1', D, 'historical')).toBe('m=25&d=7&c=both&x=1');
    expect(buildSyncedSearch('', D)).not.toContain('mode');
  });
  it('collapses duplicate m/d/c and keeps duplicates of other params', () => {
    expect(buildSyncedSearch('?m=1&m=2&d=3&d=4&c=oil&c=lng&z=1&z=2', D)).toBe('m=25&d=7&c=both&z=1&z=2');
  });
  it('leading ? is optional; searchForNavigation is the same function', () => {
    expect(buildSyncedSearch('m=1', D)).toBe(buildSyncedSearch('?m=1', D));
    expect(searchForNavigation).toBe(buildSyncedSearch);
  });
  it('needsWrite is false after normalisation and true after a scenario change', () => {
    const s = sc(40, 10, 'oil');
    const normal = buildSyncedSearch('?junk=1&m=zz', s);
    expect(needsWrite(normal, s)).toBe(false);
    expect(needsWrite(`?${normal}`, s)).toBe(false);
    expect(needsWrite(normal, sc(41, 10, 'oil'))).toBe(true);
    expect(needsWrite('?m=40&d=10&c=oil&x=1', s)).toBe(false);
    expect(needsWrite('?x=1&m=40&d=10&c=oil', s)).toBe(true); // wrong order: rewritten once
    expect(needsWrite('', s)).toBe(true);
  });
});

describe('back/forward and own-write simulation (pure level)', () => {
  it('searches [s1, s2, s1] decode to the expected scenarios', () => {
    const s1 = '?m=10&d=20&c=oil';
    const s2 = '?m=90&d=100&c=lng';
    expect([s1, s2, s1].map((s) => decodeUrlScenario(s, D).scenario)).toEqual([
      sc(10, 20, 'oil'),
      sc(90, 100, 'lng'),
      sc(10, 20, 'oil'),
    ]);
  });
  it('hydrate with matching values returns the identical state (no re-render loop)', () => {
    const start = scenarioReducer(createInitialScenarioState(), scenarioActions.hydrate(sc(10, 20, 'oil')));
    const again = scenarioReducer(start, scenarioActions.hydrate(decodeUrlScenario('?m=10&d=20&c=oil', D).scenario));
    expect(again).toBe(start);
  });
  it('an own write equals the normalised string, so ignoring it is exact', () => {
    const s = sc(33, 44, 'lng');
    const written = buildSyncedSearch('?x=1&m=5', s);
    expect(buildSyncedSearch(`?${written}`, s)).toBe(written);
    expect(decodeUrlScenario(`?${written}`, D).scenario).toEqual(s);
  });
});

describe('useScenarioUrlSync (source level; effects are covered by 5.4/e2e)', () => {
  const src = readFileSync(new URL('./useScenarioUrlSync.ts', import.meta.url), 'utf8');
  it('uses router hooks, always replaces and never pushes', () => {
    expect(src).toMatch(/from 'react-router-dom'/);
    expect(src).toMatch(/useLocation/);
    expect(src).toMatch(/useNavigate/);
    expect(src).toMatch(/replace: true/);
    expect(src).not.toMatch(/push/i);
    expect(src).not.toMatch(/setTimeout|localStorage|sessionStorage/);
  });
  it('renders inside a router and provider without throwing', () => {
    const Probe = () => {
      const { corrections } = useScenarioUrlSync();
      return createElement('span', null, `n=${corrections.length}`);
    };
    const html = renderToString(
      createElement(
        MemoryRouter,
        { initialEntries: ['/?m=999'] },
        createElement(ModeProvider, null, createElement(ScenarioProvider, null, createElement(Probe))),
      ),
    );
    expect(html).toContain('n=0'); // effects do not run during server rendering
  });
});
