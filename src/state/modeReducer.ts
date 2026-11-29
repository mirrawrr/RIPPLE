/**
 * Pure App_Mode reducer (design: ModeProvider; Req 22.1, 22.3, 18.9).
 * One action: setMode. Scenario actions, reset and View changes never reach this reducer's state.
 * Only values in APP_MODES are accepted; anything else returns the identical state.
 * No DOM, network, storage, clock or randomness.
 */
import { APP_MODES, DEFAULT_APP_MODE, type AppMode } from '../config/constants';

export interface ModeState {
  mode: AppMode;
}

export type ModeAction = { type: 'setMode'; mode: AppMode };

export const modeActions = {
  setMode: (mode: AppMode): ModeAction => ({ type: 'setMode', mode }),
};

function isAppMode(value: unknown): value is AppMode {
  return typeof value === 'string' && (APP_MODES as readonly string[]).includes(value);
}

/** Invalid initial values fall back to the default (historical); never enables demo. */
export function createInitialModeState(initial: AppMode = DEFAULT_APP_MODE): ModeState {
  return { mode: isAppMode(initial) ? initial : DEFAULT_APP_MODE };
}

export function modeReducer(state: ModeState, action: ModeAction): ModeState {
  if (action !== null && typeof action === 'object' && action.type === 'setMode') {
    if (!isAppMode(action.mode) || action.mode === state.mode) return state;
    return { mode: action.mode };
  }
  return state;
}
