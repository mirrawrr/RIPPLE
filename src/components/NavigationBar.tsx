import { Link, useLocation, useMatches } from 'react-router-dom';
import { searchForNavigation } from '../state/urlSync';
import { useScenario } from '../state/ScenarioProvider';
import { VIEWS, isViewHandle, type ViewId } from '../views/viewConfig';

/** The View currently displayed, from the matched route's `handle` (the catch-all shows the Overview). */
export function useCurrentViewId(): ViewId | null {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const h = matches[i].handle;
    if (isViewHandle(h)) return h.viewId;
  }
  return null;
}

/**
 * Four View links (Req 1.1, 1.3, 1.6, 14.3). Each target is built from the current Active_Scenario
 * and the current unrelated parameters (including `mode`), so a click PUSHes a new entry and keeps state.
 */
export function NavigationBar() {
  const { scenario } = useScenario();
  const { search } = useLocation();
  const current = useCurrentViewId();
  const navSearch = searchForNavigation(search, scenario);
  return (
    <nav aria-label="Primary">
      <ul>
        {VIEWS.map((v) => (
          <li key={v.id}>
            <Link
              to={{ pathname: v.path, search: navSearch === '' ? '' : `?${navSearch}`, hash: '' }}
              aria-current={v.id === current ? 'page' : undefined}
            >
              {v.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
