import { Link, useMatches } from 'react-router-dom';
import { useNavigationTarget } from '../state/useNavigationTarget';
import { VIEWS, isViewHandle, viewById, type ViewId } from '../views/viewConfig';

/** The View currently displayed, from the matched route's `handle` (the catch-all shows the Overview). */
export function useCurrentViewId(): ViewId | null {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const h = matches[i].handle;
    if (isViewHandle(h)) return h.viewId;
  }
  return null;
}

/** Name of the page displayed: the route's `pageTitle`, else the View label. Null outside a View route. */
export function useCurrentPageTitle(): string | null {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const h = matches[i].handle;
    if (isViewHandle(h)) return h.pageTitle ?? viewById(h.viewId).label;
  }
  return null;
}

/**
 * Four View links (Req 1.1, 1.3, 1.6, 14.3, 22.13). Each target is built from the current
 * Active_Scenario, the current App_Mode (both from state) and the current unrelated parameters,
 * so a click PUSHes a new entry and keeps state.
 */
export function NavigationBar() {
  const target = useNavigationTarget();
  const current = useCurrentViewId();
  return (
    <nav aria-label="Primary">
      <ul>
        {VIEWS.map((v) => (
          <li key={v.id}>
            <Link to={target(v.path)} aria-current={v.id === current ? 'page' : undefined}>
              {v.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
