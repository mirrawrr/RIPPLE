import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { AppMode } from '../config/constants';
import { createInitialModeState, modeActions, modeReducer } from './modeReducer';

export interface ModeContextValue {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
}

const ModeContext = createContext<ModeContextValue | null>(null);

export function ModeProvider({
  initialMode,
  children,
}: {
  /** Optional starting mode (URL hydration, task 5.9). Invalid or absent: historical. */
  initialMode?: AppMode;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(modeReducer, initialMode, createInitialModeState);

  const setMode = useCallback((mode: AppMode) => dispatch(modeActions.setMode(mode)), []);

  const value = useMemo<ModeContextValue>(() => ({ mode: state.mode, setMode }), [state.mode, setMode]);

  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

export function useMode(): ModeContextValue {
  const ctx = useContext(ModeContext);
  if (ctx === null) throw new Error('useMode must be used inside <ModeProvider>.');
  return ctx;
}
