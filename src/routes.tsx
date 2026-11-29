import { createBrowserRouter, createMemoryRouter, type RouteObject } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { DatasetProvider } from './data/DatasetProvider';
import type { ActiveScenario } from './engine/types';
import { ScenarioProvider } from './state/ScenarioProvider';
import { ExploreView } from './views/ExploreView';
import { IntelligenceBriefView } from './views/IntelligenceBriefView';
import { NotFoundView } from './views/NotFoundView';
import { OverviewView } from './views/OverviewView';
import { ScenarioLabView } from './views/ScenarioLabView';
import { VIEWS, type ViewHandle } from './views/viewConfig';

/** The single base-path constant, shared with Vite's `base` (design: Static Deployment and Routing). */
export const ROUTER_BASENAME: string = import.meta.env.BASE_URL;

export interface AppRoutesOptions {
  /** Test seam: starting scenario for ScenarioProvider (production hydrates from the URL). */
  initialScenario?: ActiveScenario;
}

const handleOf = (viewId: ViewHandle['viewId']): ViewHandle => ({ viewId });

/**
 * Layout route: providers sit above the outlet and stay mounted across View changes. They live
 * inside the router because the URL sync hook (called once, in AppShell) needs router context.
 */
function Root({ initialScenario }: AppRoutesOptions) {
  return (
    <DatasetProvider>
      {/* ModeProvider (and DemoDatasetProvider) are inserted here by tasks 5.8 and 5.9. */}
      <ScenarioProvider initialScenario={initialScenario}>
        <AppShell />
      </ScenarioProvider>
    </DatasetProvider>
  );
}

export function createAppRoutes(options: AppRoutesOptions = {}): RouteObject[] {
  const [overview, explore, lab, brief] = VIEWS;
  return [
    {
      element: <Root {...options} />,
      children: [
        { path: overview.path, element: <OverviewView />, handle: handleOf(overview.id) },
        { path: explore.path, element: <ExploreView />, handle: handleOf(explore.id) },
        { path: lab.path, element: <ScenarioLabView />, handle: handleOf(lab.id) },
        { path: brief.path, element: <IntelligenceBriefView />, handle: handleOf(brief.id) },
        // Unknown path: the Overview with a notice; the URL is not changed (Req 1.7).
        { path: '*', element: <NotFoundView />, handle: handleOf(overview.id) },
      ],
    },
  ];
}

let browserRouter: ReturnType<typeof createBrowserRouter> | undefined;

export function getBrowserRouter() {
  browserRouter ??= createBrowserRouter(createAppRoutes(), { basename: ROUTER_BASENAME });
  return browserRouter;
}

/** In-memory router for tests. */
export function createTestRouter(url: string, options: AppRoutesOptions = {}) {
  return createMemoryRouter(createAppRoutes(options), { initialEntries: [url] });
}
