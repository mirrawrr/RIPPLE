import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AppMode } from '../config/constants';
import { SCENARIO_DEFAULTS } from '../config/constants';
import { ModeProvider, useMode } from './ModeProvider';
import { createInitialModeState, modeActions, modeReducer } from './modeReducer';
import { createInitialScenarioState, scenarioActions, scenarioReducer } from './scenarioReducer';

describe('modeReducer', () => {
  const init = createInitialModeState();

  it('defaults to historical', () => {
    expect(init).toEqual({ mode: 'historical' });
  });

  it('accepts an initial demo mode and falls back to historical for invalid input', () => {
    expect(createInitialModeState('demo').mode).toBe('demo');
    expect(createInitialModeState('Demo' as AppMode).mode).toBe('historical');
    expect(createInitialModeState(undefined).mode).toBe('historical');
  });

  it('setMode changes only the mode', () => {
    const demo = modeReducer(init, modeActions.setMode('demo'));
    expect(demo).toEqual({ mode: 'demo' });
    expect(modeReducer(demo, modeActions.setMode('historical'))).toEqual({ mode: 'historical' });
  });

  it('returns the identical state for the same mode', () => {
    expect(modeReducer(init, modeActions.setMode('historical'))).toBe(init);
    const demo = createInitialModeState('demo');
    expect(modeReducer(demo, modeActions.setMode('demo'))).toBe(demo);
  });

  it('ignores invalid modes and unknown actions without enabling demo', () => {
    for (const bad of ['Demo', 'DEMO', '', 'x', undefined, null, 1]) {
      expect(modeReducer(init, modeActions.setMode(bad as unknown as AppMode))).toBe(init);
    }
    const demo = createInitialModeState('demo');
    expect(modeReducer(demo, modeActions.setMode('x' as AppMode))).toBe(demo);
    for (const a of [{ type: 'reset' }, { type: 'setMagnitude', raw: '5' }, { type: 'nope' }]) {
      expect(modeReducer(demo, a as never)).toBe(demo);
    }
  });

  it('scenario actions never touch the mode, and mode actions never touch the scenario state', () => {
    const mode = createInitialModeState('demo');
    const scenario = scenarioReducer(createInitialScenarioState(), scenarioActions.setMagnitude('60'));
    for (const a of [
      scenarioActions.setMagnitude('10'),
      scenarioActions.setDuration('x'),
      scenarioActions.setScope('both'),
      scenarioActions.reset(),
      scenarioActions.hydrate(SCENARIO_DEFAULTS),
    ]) {
      expect(modeReducer(mode, a as never)).toBe(mode);
    }
    expect(scenarioReducer(scenario, modeActions.setMode('historical') as never)).toBe(scenario);
    expect(scenarioReducer(scenario, modeActions.setMode('demo') as never)).toBe(scenario);
  });
});

describe('ModeProvider', () => {
  const Probe = () => createElement('span', null, `mode=${useMode().mode}`);

  it('exposes historical by default', () => {
    expect(renderToString(createElement(ModeProvider, null, createElement(Probe)))).toContain('mode=historical');
  });

  it('exposes demo for initialMode demo', () => {
    const html = renderToString(createElement(ModeProvider, { initialMode: 'demo', children: createElement(Probe) }));
    expect(html).toContain('mode=demo');
  });

  it('falls back to historical for an invalid initialMode', () => {
    const html = renderToString(
      createElement(ModeProvider, { initialMode: 'bogus' as AppMode, children: createElement(Probe) }),
    );
    expect(html).toContain('mode=historical');
  });

  it('throws outside the provider', () => {
    expect(() => renderToString(createElement(Probe))).toThrow(/ModeProvider/);
  });
});

describe('mode state module purity', () => {
  it('imports no data, engine runtime, router or demo loader and uses no browser globals', () => {
    for (const f of ['modeReducer.ts', 'ModeProvider.tsx']) {
      const src = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
      for (const m of src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+'([^']+)'/gms)) {
        const [, typeOnly, spec] = m;
        expect(spec, `${f} imports ${spec}`).not.toMatch(/^\.\.\/data|react-router|react-dom|demoLoader/);
        if (spec.startsWith('../engine') && !typeOnly) throw new Error(`${f} runtime-imports ${spec}`);
      }
      expect(src).not.toMatch(/\b(fetch|document|window|localStorage|sessionStorage|Math\.random|Date\.now)\b/);
    }
  });
});
