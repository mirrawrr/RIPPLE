/**
 * Two-way bridge between the reducers (scenario and mode) and the URL (tasks 5.3 and 5.9; Req 1.4,
 * 1.5, 6.10, 22.3, 22.13). It is the single URL writer and carries the whole AppState through the
 * 4.20 codec. Must be used inside a React Router, <ModeProvider> and <ScenarioProvider>. The hook
 * only ever rewrites the current entry (`replace: true`); View changes are the NavigationBar's job
 * and use `searchForNavigation`.
 *
 * The decision logic is the pure `syncStep` in urlSync.ts (tested in urlSyncHistory.test.ts);
 * this hook only applies its actions.
 *
 * Loop prevention: (1) equality check before every write (`needsWrite`), (2) searches this hook
 * wrote are remembered and the matching location change is ignored, (3) `hydrate` and `setMode`
 * return the identical state when values already match, and normalisation is idempotent.
 * No browser storage is used.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SCENARIO_DEFAULTS } from '../config/constants';
import { useMode } from './ModeProvider';
import { useScenario } from './ScenarioProvider';
import { INITIAL_SYNC_STATE, searchForNavigation, syncStep, type SyncState } from './urlSync';

export { searchForNavigation };

export interface UrlCorrections {
  /** Correction entries in arrival order; each decode appends. Nothing is dropped silently. */
  corrections: string[];
  /** Clear the queue (the notice was dismissed or shown). */
  dismiss: () => void;
}

export function useScenarioUrlSync(): UrlCorrections {
  const { scenario, hydrate } = useScenario();
  const { mode, setMode } = useMode();
  const location = useLocation();
  const navigate = useNavigate();
  const [corrections, setCorrections] = useState<string[]>([]);
  const dismiss = useCallback(() => setCorrections([]), []);

  /** Decision memory between effect runs (previous search/state, own pending writes). */
  const syncRef = useRef<SyncState>(INITIAL_SYNC_STATE);

  const { pathname, hash, search, state } = location;

  useEffect(() => {
    const step = syncStep(syncRef.current, { search, scenario, mode }, SCENARIO_DEFAULTS);
    syncRef.current = step.state;
    for (const action of step.actions) {
      if (action.type === 'hydrate') {
        hydrate(action.scenario);
      } else if (action.type === 'setMode') {
        setMode(action.mode);
      } else if (action.type === 'corrections') {
        setCorrections((prev) => [...prev, ...action.items]);
      } else {
        navigate({ pathname, search: action.search, hash }, { replace: true, state });
      }
    }
  }, [search, scenario, mode, pathname, hash, state, hydrate, setMode, navigate]);

  return { corrections, dismiss };
}
