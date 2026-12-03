import { useState, type ReactNode } from 'react';
import { createBrowserRouter, createMemoryRouter, useLocation, type RouteObject } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { DEFAULT_APP_MODE, SCENARIO_DEFAULTS } from './config/constants';
import { DatasetProvider } from './data/DatasetProvider';
import { DemoDatasetProvider } from './data/DemoDatasetProvider';
import { decodeAppStateFromSearchParams } from './domain/urlCodec';
import type { ActiveScenario } from './engine/types';
import { ModeProvider, useMode } from './state/ModeProvider';
import { ScenarioProvider } from './state/ScenarioProvider';
import { ExploreView } from './views/ExploreView';
import { HORMUZ_INVESTIGATION_PATH, HORMUZ_TITLE } from './investigations/hormuz';
import { IntelligenceBriefView } from './views/IntelligenceBriefView';
import { InvestigationView } from './views/InvestigationView';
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

/** Gives DemoDatasetProvider the current mode. It never fetches unless the mode is 'demo'. */
function DemoDataForMode({ children }: { children: ReactNode }) {
  const { mode } = useMode();
  return <DemoDatasetProvider mode={mode}>{children}</DemoDatasetProvider>;
}

/**
 * Layout route: providers sit above the outlet and stay mounted across View changes. They live
 * inside the router because the URL sync hook (called once, in AppShell) needs router context.
 * Order: ModeProvider > DatasetProvider > DemoDatasetProvider > ScenarioProvider > AppShell.
 * The starting mode is read from the first location (no flash of Historical content on a
 * `?mode=demo` deep link); the sync hook then normalises the URL and corrects invalid values.
 */
function Root({ initialScenario }: AppRoutesOptions) {
  const { search } = useLocation();
  const [initialMode] = useState(
    () =>
      decodeAppStateFromSearchParams(new URLSearchParams(search), {
        scenario: SCENARIO_DEFAULTS,
        mode: DEFAULT_APP_MODE,
      }).state.mode,
  );
  return (
    <ModeProvider initialMode={initialMode}>
      <DatasetProvider>
        <DemoDataForMode>
          <ScenarioProvider initialScenario={initialScenario}>
            <AppShell />
          </ScenarioProvider>
        </DemoDataForMode>
      </DatasetProvider>
    </ModeProvider>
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
        // Case study (Task 23.2): not a fifth View. It sits under the Overview, which stays the current navigation item.
        // Its pageTitle is announced on arrival because the View id does not change.
        {
          path: HORMUZ_INVESTIGATION_PATH,
          element: <InvestigationView />,
          handle: { ...handleOf(overview.id), pageTitle: HORMUZ_TITLE } satisfies ViewHandle,
        },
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
