/**
 * Two-way bridge between the scenario reducer and the URL (task 5.3; Req 1.4, 1.5, 6.10).
 * Must be used inside a React Router and inside <ScenarioProvider>. The hook only ever
 * rewrites the current entry (`replace: true`); View changes are the NavigationBar's job and
 * use `searchForNavigation`. It never reads or interprets `mode`.
 *
 * The decision logic is the pure `syncStep` in urlSync.ts (tested in urlSyncHistory.test.ts);
 * this hook only applies its actions.
 *
 * Loop prevention: (1) equality check before every write (`needsWrite`), (2) searches this hook
 * wrote are remembered and the matching location change is ignored, (3) `hydrate` returns the
 * identical state when values already match, and normalisation is idempotent.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SCENARIO_DEFAULTS } from '../config/constants';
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
  const location = useLocation();
  const navigate = useNavigate();
  const [corrections, setCorrections] = useState<string[]>([]);
  const dismiss = useCallback(() => setCorrections([]), []);

  /** Decision memory between effect runs (previous search/scenario, own pending writes). */
  const syncRef = useRef<SyncState>(INITIAL_SYNC_STATE);

  const { pathname, hash, search, state } = location;

  useEffect(() => {
    const step = syncStep(syncRef.current, { search, scenario }, SCENARIO_DEFAULTS);
    syncRef.current = step.state;
    for (const action of step.actions) {
      if (action.type === 'hydrate') {
        hydrate(action.scenario);
      } else if (action.type === 'corrections') {
        setCorrections((prev) => [...prev, ...action.items]);
      } else {
        navigate({ pathname, search: action.search, hash }, { replace: true, state });
      }
    }
  }, [search, scenario, pathname, hash, state, hydrate, navigate]);

  return { corrections, dismiss };
}
