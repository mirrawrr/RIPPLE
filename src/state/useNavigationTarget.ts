import { useCallback } from 'react';
import { useLocation, type To } from 'react-router-dom';
import { useMode } from './ModeProvider';
import { useScenario } from './ScenarioProvider';
import { navigationTarget } from './urlSync';

/**
 * Builds the target for any in-app link or call-to-action (Req 1.3, 22.13). Scenario and mode come
 * from STATE, not from the verbatim URL, so the same parameters are carried everywhere.
 */
export function useNavigationTarget(): (pathname: string) => To {
  const { scenario } = useScenario();
  const { mode } = useMode();
  const { search } = useLocation();
  return useCallback(
    (pathname: string) => navigationTarget(pathname, search, scenario, mode),
    [search, scenario, mode],
  );
}
