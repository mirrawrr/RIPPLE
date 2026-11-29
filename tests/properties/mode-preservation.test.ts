/**
 * Task 5.8: App_Mode is independent of the Active_Scenario (Req 22.1, 22.3, 18.9).
 * Lives under tests/ because src/ must not import fast-check.
 * The combined app is modelled as two independent reducers; View changes are a no-op for both.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { APP_MODES, type AppMode } from '../../src/config/constants';
import { modeActions, modeReducer, createInitialModeState } from '../../src/state/modeReducer';
import {
  createInitialScenarioState,
  scenarioActions,
  scenarioReducer,
  type ScenarioAction,
} from '../../src/state/scenarioReducer';
import { arbValidScenarioInput } from '../generators';

const arbRaw = fc.oneof(fc.integer({ min: -50, max: 500 }).map(String), fc.string({ maxLength: 8 }));

type Step = { kind: 'scenario'; action: ScenarioAction } | { kind: 'view' };

const arbStep: fc.Arbitrary<Step> = fc.oneof(
  arbRaw.map((r): Step => ({ kind: 'scenario', action: scenarioActions.setMagnitude(r) })),
  arbRaw.map((r): Step => ({ kind: 'scenario', action: scenarioActions.setDuration(r) })),
  arbRaw.map((r): Step => ({ kind: 'scenario', action: scenarioActions.setScope(r) })),
  fc.constant<Step>({ kind: 'scenario', action: scenarioActions.reset() }),
  arbValidScenarioInput.map((s): Step => ({ kind: 'scenario', action: scenarioActions.hydrate(s) })),
  fc.constant<Step>({ kind: 'view' }),
);

const arbMode = fc.constantFrom<AppMode>(...APP_MODES);

describe('mode independence', () => {
  // **Validates: Requirements 22.1, 18.9**
  it('scenario actions, reset and View changes never change the mode', () => {
    fc.assert(
      fc.property(arbMode, fc.array(arbStep, { maxLength: 30 }), (initial, steps) => {
        const mode0 = createInitialModeState(initial);
        let mode = mode0;
        let scenario = createInitialScenarioState();
        for (const step of steps) {
          if (step.kind === 'scenario') {
            scenario = scenarioReducer(scenario, step.action);
            mode = modeReducer(mode, step.action as never);
          }
          expect(mode).toBe(mode0);
        }
      }),
    );
  });

  // **Validates: Requirements 22.3**
  it('a mode change leaves every Active_Scenario value unchanged', () => {
    fc.assert(
      fc.property(fc.array(arbStep, { maxLength: 20 }), fc.array(arbMode, { minLength: 1, maxLength: 6 }), (steps, modes) => {
        let scenario = createInitialScenarioState();
        for (const step of steps) if (step.kind === 'scenario') scenario = scenarioReducer(scenario, step.action);
        const before = scenario;
        const snapshot = { ...scenario.scenario };
        let mode = createInitialModeState();
        for (const m of modes) {
          mode = modeReducer(mode, modeActions.setMode(m));
          scenario = scenarioReducer(scenario, modeActions.setMode(m) as never);
          expect(mode.mode).toBe(m);
          expect(scenario).toBe(before);
          expect(scenario.scenario).toEqual(snapshot);
        }
      }),
    );
  });
});
