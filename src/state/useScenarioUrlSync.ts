/**
 * Two-way bridge between the scenario reducer and the URL (task 5.3; Req 1.4, 1.5, 6.10).
 * Must be used inside a React Router and inside <ScenarioProvider>. The hook only ever
 * rewrites the current entry (`replace: true`); View changes are the NavigationBar's job and
 * use `searchForNavigation`. It never reads or interprets `mode`.
 *
 * Loop prevention: (1) equality check before every write (`needsWrite`), (2) searches this hook
 * wrote are remembered and the matching location change is ignored, (3) `hydrate` returns the
 * identical state when values already match, and normalisation is idempotent.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SCENARIO_DEFAULTS } from '../config/constants';
import type { ActiveScenario } from '../engine/types';
import { useScenario } from './ScenarioProvider';
import {
  buildSyncedSearch,
  decodeUrlScenario,
  needsWrite,
  scenariosEqual,
  searchForNavigation,
} from './urlSync';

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

  /** What the previous effect run saw; null before mount. */
  const seen = useRef<{ search: string; scenario: ActiveScenario } | null>(null);
  /** Searches this hook wrote and has not yet seen come back as a location change. */
  const ownWrites = useRef<string[]>([]);

  const { pathname, hash, search, state } = location;

  useEffect(() => {
    const write = (nextSearch: string) => {
      const queue = ownWrites.current;
      if (queue[queue.length - 1] === nextSearch) return; // identical write already in flight
      ownWrites.current = [...queue, nextSearch];
      navigate({ pathname, search: nextSearch, hash }, { replace: true, state });
    };

    const adoptUrl = () => {
      const decoded = decodeUrlScenario(search, SCENARIO_DEFAULTS);
      hydrate(decoded.scenario);
      if (decoded.corrections.length > 0) {
        setCorrections((prev) => [...prev, ...decoded.corrections]);
      }
      if (needsWrite(search, decoded.scenario)) write(buildSyncedSearch(search, decoded.scenario));
    };

    const prev = seen.current;
    seen.current = { search, scenario };

    if (prev === null) {
      adoptUrl(); // mount: URL is parsed once and normalised with replace
      return;
    }

    if (prev.search !== search) {
      const idx = ownWrites.current.indexOf(search.replace(/^\?/, ''));
      if (idx !== -1) {
        ownWrites.current.splice(0, idx + 1); // our own write coming back: ignore
      } else {
        ownWrites.current = []; // external change (back/forward, manual edit)
        adoptUrl();
        return;
      }
    }

    if (!scenariosEqual(prev.scenario, scenario) && needsWrite(search, scenario)) {
      write(buildSyncedSearch(search, scenario));
    }
  }, [search, scenario, pathname, hash, state, hydrate, navigate]);

  return { corrections, dismiss };
}
