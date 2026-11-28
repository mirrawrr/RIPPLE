import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONTROL_LABELS, SCENARIO_DEFAULTS } from '../config/constants';
import { ScenarioProvider, useScenario } from './ScenarioProvider';
import { createInitialScenarioState, scenarioActions, scenarioReducer } from './scenarioReducer';

describe('scenarioReducer smoke', () => {
  const init = createInitialScenarioState();

  it('starts at defaults with no errors', () => {
    expect(init.scenario).toEqual({ magnitudePercent: 25, durationDays: 7, commodityScope: 'both' });
    expect(init.errors).toEqual({});
  });

  it('applies a valid magnitude', () => {
    const s = scenarioReducer(init, scenarioActions.setMagnitude(' 040 '));
    expect(s.scenario.magnitudePercent).toBe(40);
    expect(s.errors).toEqual({});
  });

  it('keeps the last valid duration and sets the exact error on invalid input', () => {
    const s = scenarioReducer(init, scenarioActions.setDuration('400'));
    expect(s.scenario.durationDays).toBe(7);
    expect(s.drafts.durationDays).toBe('400');
    expect(s.errors.durationDays).toBe(`${CONTROL_LABELS.durationDays} must be a whole number from 1 to 365.`);
  });

  it('reset restores defaults and clears errors', () => {
    let s = scenarioReducer(init, scenarioActions.setMagnitude('60'));
    s = scenarioReducer(s, scenarioActions.setDuration('x'));
    s = scenarioReducer(s, scenarioActions.setScope('bad'));
    expect(Object.keys(s.errors)).toHaveLength(2);
    s = scenarioReducer(s, scenarioActions.reset());
    expect(s).toEqual(createInitialScenarioState(SCENARIO_DEFAULTS));
  });

  it('returns the same state object when nothing changes', () => {
    expect(scenarioReducer(init, scenarioActions.setScope('both'))).toBe(init);
    expect(scenarioReducer(init, scenarioActions.reset())).toBe(init);
  });
});

describe('ScenarioProvider', () => {
  it('exposes defaults through useScenario', () => {
    const Probe = () => {
      const { scenario } = useScenario();
      return createElement('span', null, JSON.stringify(scenario));
    };
    const html = renderToString(createElement(ScenarioProvider, null, createElement(Probe)));
    expect(html).toContain('magnitudePercent');
    expect(html).toContain('25');
  });

  it('throws outside the provider', () => {
    const Probe = () => {
      useScenario();
      return null;
    };
    expect(() => renderToString(createElement(Probe))).toThrow(/ScenarioProvider/);
  });
});

describe('state module purity', () => {
  it('imports no DOM, network, data or engine runtime', () => {
    for (const f of ['scenarioReducer.ts', 'ScenarioProvider.tsx']) {
      const src = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
      for (const m of src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+'([^']+)'/gms)) {
        const [, typeOnly, spec] = m;
        if (spec.startsWith('../data') || spec === 'react-dom' || spec.startsWith('react-dom/')) {
          throw new Error(`${f} imports ${spec}`);
        }
        if (spec.startsWith('../engine') && !typeOnly) throw new Error(`${f} runtime-imports ${spec}`);
      }
      expect(src).not.toMatch(/\b(fetch|document|window|localStorage|Math\.random|Date\.now)\b/);
    }
  });
});

// ---- Task 5.2: focused reducer unit tests (Req 1.3, 5.7, 6.5) ----
import { COMMODITY_SCOPE_ERROR_MESSAGE, DURATION_RANGE, MAGNITUDE_RANGE } from '../config/constants';
import type { ScenarioAction, ScenarioState } from './scenarioReducer';

const MAG_ERR = `${CONTROL_LABELS.magnitudePercent} must be a whole number from ${MAGNITUDE_RANGE.min} to ${MAGNITUDE_RANGE.max}.`;
const DUR_ERR = `${CONTROL_LABELS.durationDays} must be a whole number from ${DURATION_RANGE.min} to ${DURATION_RANGE.max}.`;

const run = (s: ScenarioState, ...actions: ScenarioAction[]) => actions.reduce(scenarioReducer, s);
const A = scenarioActions;

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

describe('valid numeric updates', () => {
  it.each([
    ['setMagnitude', 'magnitudePercent', '0', 0],
    ['setMagnitude', 'magnitudePercent', '100', 100],
    ['setMagnitude', 'magnitudePercent', '007', 7],
    ['setDuration', 'durationDays', '1', 1],
    ['setDuration', 'durationDays', '365', 365],
    ['setDuration', 'durationDays', '0030', 30],
  ] as const)('%s(%j) -> %s = %d, draft is raw text, no error', (action, field, raw, value) => {
    const s = scenarioReducer(createInitialScenarioState(), A[action](raw));
    expect(s.scenario[field]).toBe(value);
    expect(s.drafts[field]).toBe(raw);
    expect(s.errors[field]).toBeUndefined();
  });
});

describe('rejected numeric input keeps the last valid value', () => {
  it.each(['', 'abc', '5.0', '-1', '101'])('magnitude %j', (raw) => {
    const s = scenarioReducer(createInitialScenarioState(), A.setMagnitude(raw));
    expect(s.scenario.magnitudePercent).toBe(SCENARIO_DEFAULTS.magnitudePercent);
    expect(s.drafts.magnitudePercent).toBe(raw);
    expect(s.errors.magnitudePercent).toBe(MAG_ERR);
  });

  it.each(['0', '366'])('duration %j', (raw) => {
    const s = scenarioReducer(createInitialScenarioState(), A.setDuration(raw));
    expect(s.scenario.durationDays).toBe(SCENARIO_DEFAULTS.durationDays);
    expect(s.drafts.durationDays).toBe(raw);
    expect(s.errors.durationDays).toBe(DUR_ERR);
  });

  it('retains a previously accepted value, not the default', () => {
    const s = run(createInitialScenarioState(), A.setMagnitude('60'), A.setMagnitude('101'), A.setDuration('30'), A.setDuration('0'));
    expect(s.scenario.magnitudePercent).toBe(60);
    expect(s.scenario.durationDays).toBe(30);
    expect(s.drafts).toEqual({ magnitudePercent: '101', durationDays: '0' });
  });
});

describe('error clearing', () => {
  it('invalid then valid clears the error and shows the valid text', () => {
    const s = run(createInitialScenarioState(), A.setMagnitude('abc'), A.setMagnitude('45'));
    expect(s.errors).toEqual({});
    expect(s.drafts.magnitudePercent).toBe('45');
    expect(s.scenario.magnitudePercent).toBe(45);
  });

  it('valid duration leaves the magnitude error and draft intact', () => {
    const s = run(createInitialScenarioState(), A.setMagnitude('abc'), A.setDuration('10'));
    expect(s.errors).toEqual({ magnitudePercent: MAG_ERR });
    expect(s.drafts.magnitudePercent).toBe('abc');
    expect(s.scenario.durationDays).toBe(10);
  });

  it('records both numeric errors and fixing one clears only that one', () => {
    let s = run(createInitialScenarioState(), A.setMagnitude('x'), A.setDuration('y'));
    expect(s.errors).toEqual({ magnitudePercent: MAG_ERR, durationDays: DUR_ERR });
    s = scenarioReducer(s, A.setMagnitude('5'));
    expect(s.errors).toEqual({ durationDays: DUR_ERR });
    expect(s.drafts.durationDays).toBe('y');
  });

  it('scope errors are independent of numeric errors', () => {
    let s = run(createInitialScenarioState(), A.setMagnitude('x'), A.setScope('gas'));
    expect(s.errors).toEqual({ magnitudePercent: MAG_ERR, commodityScope: COMMODITY_SCOPE_ERROR_MESSAGE });
    s = scenarioReducer(s, A.setScope('oil'));
    expect(s.errors).toEqual({ magnitudePercent: MAG_ERR });
    s = run(s, A.setScope('gas'), A.setMagnitude('5'));
    expect(s.errors).toEqual({ commodityScope: COMMODITY_SCOPE_ERROR_MESSAGE });
  });
});

describe('commodityScope', () => {
  it.each(['oil', 'lng', 'both'] as const)('accepts %s without a draft', (v) => {
    const start = run(createInitialScenarioState(), A.setScope(v === 'oil' ? 'lng' : 'oil'));
    const s = scenarioReducer(start, A.setScope(v));
    expect(s.scenario.commodityScope).toBe(v);
    expect(s.errors.commodityScope).toBeUndefined();
    expect(s.drafts).toEqual({});
  });

  it.each(['Oil', '', 'gas', ' both'])('rejects %j and keeps the last valid scope', (raw) => {
    const s = run(createInitialScenarioState(), A.setScope('lng'), A.setScope(raw));
    expect(s.scenario.commodityScope).toBe('lng');
    expect(s.errors.commodityScope).toBe(COMMODITY_SCOPE_ERROR_MESSAGE);
    expect(s.drafts).toEqual({});
  });

  it('a valid scope clears the scope error', () => {
    const s = run(createInitialScenarioState(), A.setScope('gas'), A.setScope('oil'));
    expect(s.errors).toEqual({});
  });
});

describe('reset', () => {
  it('restores defaults exactly and empties drafts and errors', () => {
    const dirty = run(
      createInitialScenarioState(),
      A.setMagnitude('60'),
      A.setDuration('30'),
      A.setScope('lng'),
      A.setMagnitude('abc'),
      A.setDuration('999'),
      A.setScope('gas'),
    );
    expect(Object.keys(dirty.errors)).toHaveLength(3);
    const s = scenarioReducer(dirty, A.reset());
    expect(s.scenario).toEqual(SCENARIO_DEFAULTS);
    expect(s.drafts).toEqual({});
    expect(s.errors).toEqual({});
    expect(Object.keys(s).sort()).toEqual(['drafts', 'errors', 'scenario']);
    expect(s.scenario).not.toHaveProperty('mode');
  });

  it('also clears drafts when values are already at defaults', () => {
    const s = scenarioReducer(scenarioReducer(createInitialScenarioState(), A.setMagnitude('25')), A.reset());
    expect(s.drafts).toEqual({});
  });
});

describe('state identity and immutability', () => {
  const base = run(createInitialScenarioState(), A.setMagnitude('60'), A.setDuration('x'));

  it('returns the identical object for no-op actions', () => {
    expect(scenarioReducer(base, A.setMagnitude('60'))).toBe(base);
    expect(scenarioReducer(base, A.setDuration('x'))).toBe(base);
    expect(scenarioReducer(base, A.setScope(base.scenario.commodityScope))).toBe(base);
    const pristine = createInitialScenarioState();
    expect(scenarioReducer(pristine, A.reset())).toBe(pristine);
  });

  it('returns a new object for changing actions and never mutates the previous state', () => {
    const frozen = deepFreeze(structuredClone(base));
    const snapshot = structuredClone(base);
    const actions = [A.setMagnitude('61'), A.setMagnitude('zz'), A.setDuration('9'), A.setScope('oil'), A.setScope('gas'), A.reset()];
    for (const a of actions) {
      const next = scenarioReducer(frozen, a);
      expect(next).not.toBe(frozen);
      expect(frozen).toEqual(snapshot);
    }
  });
});

describe('view switching never mutates scenario fields (Req 1.3)', () => {
  it('ignores unknown (e.g. navigation) actions: identical state returned', () => {
    const s = run(createInitialScenarioState(), A.setMagnitude('60'), A.setScope('oil'));
    for (const type of ['navigate', 'setView', 'setMode']) {
      expect(scenarioReducer(s, { type } as unknown as ScenarioAction)).toBe(s);
    }
  });

  it('all actions the reducer knows are scenario actions only', () => {
    // Task 5.3 adds the single approved `hydrate` action (URL sync only).
    expect(Object.keys(scenarioActions).sort()).toEqual(['hydrate', 'reset', 'setDuration', 'setMagnitude', 'setScope']);
  });

  it('two different views under one provider read identical scenario values', () => {
    const initial = { magnitudePercent: 80, durationDays: 90, commodityScope: 'lng' } as const;
    const ViewA = () => createElement('i', null, `A:${JSON.stringify(useScenario().scenario)}`);
    const ViewB = () => createElement('b', null, `B:${JSON.stringify(useScenario().scenario)}`);
    const views = createElement('div', null, createElement(ViewA), createElement(ViewB));
    const html = renderToString(
      createElement(ScenarioProvider, { initialScenario: { ...initial }, children: views }),
    );
    const json = JSON.stringify(initial).replace(/"/g, '&quot;');
    expect(html).toContain(`A:${json}`);
    expect(html).toContain(`B:${json}`);
  });
});

describe('separation from demo mode', () => {
  it('state and scenario have exactly the specified keys and no action mentions mode', () => {
    const s = createInitialScenarioState();
    expect(Object.keys(s).sort()).toEqual(['drafts', 'errors', 'scenario']);
    expect(Object.keys(s.scenario).sort()).toEqual(['commodityScope', 'durationDays', 'magnitudePercent']);
    for (const a of [A.setMagnitude('1'), A.setDuration('1'), A.setScope('oil'), A.reset()]) {
      expect(JSON.stringify(a).toLowerCase()).not.toContain('mode');
    }
  });
});

// ---- Task 5.3: hydrate action (URL sync) ----
describe('hydrate', () => {
  const dirty = run(createInitialScenarioState(), A.setMagnitude('60'), A.setDuration('x'), A.setScope('gas'));

  it('replaces the scenario and clears drafts and errors', () => {
    const s = scenarioReducer(dirty, A.hydrate({ magnitudePercent: 10, durationDays: 90, commodityScope: 'oil' }));
    expect(s.scenario).toEqual({ magnitudePercent: 10, durationDays: 90, commodityScope: 'oil' });
    expect(s.drafts).toEqual({});
    expect(s.errors).toEqual({});
    expect(Object.keys(s).sort()).toEqual(['drafts', 'errors', 'scenario']);
    expect(s.scenario).not.toHaveProperty('mode');
  });

  it('strips extra fields such as mode from the payload', () => {
    const payload = { magnitudePercent: 10, durationDays: 90, commodityScope: 'oil', mode: 'demo' };
    const s = scenarioReducer(createInitialScenarioState(), A.hydrate(payload as never));
    expect(s.scenario).not.toHaveProperty('mode');
  });

  it.each([
    [{ magnitudePercent: 101, durationDays: 7, commodityScope: 'both' }],
    [{ magnitudePercent: 25, durationDays: 0, commodityScope: 'both' }],
    [{ magnitudePercent: 25, durationDays: 7, commodityScope: 'gas' }],
    [{ magnitudePercent: 2.5, durationDays: 7, commodityScope: 'both' }],
    [{ magnitudePercent: 25, durationDays: 7.5, commodityScope: 'both' }],
    [{ magnitudePercent: '25', durationDays: 7, commodityScope: 'both' }],
  ])('invalid payload %j returns the identical state', (payload) => {
    expect(scenarioReducer(dirty, A.hydrate(payload as never))).toBe(dirty);
  });

  it('returns the identical state when values match and drafts/errors are empty', () => {
    const base = run(createInitialScenarioState(), A.setScope('lng'));
    const clean = { ...base, drafts: {}, errors: {} };
    expect(scenarioReducer(clean, A.hydrate({ ...clean.scenario }))).toBe(clean);
  });

  it('matching values still clear stale drafts/errors', () => {
    const s = scenarioReducer(dirty, A.hydrate({ ...dirty.scenario }));
    expect(s).not.toBe(dirty);
    expect(s.drafts).toEqual({});
    expect(s.errors).toEqual({});
  });

  it('does not mutate a frozen prior state', () => {
    const frozen = deepFreeze(structuredClone(dirty));
    const snapshot = structuredClone(dirty);
    scenarioReducer(frozen, A.hydrate({ magnitudePercent: 1, durationDays: 1, commodityScope: 'oil' }));
    expect(frozen).toEqual(snapshot);
  });
});
