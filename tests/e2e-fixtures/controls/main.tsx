/**
 * TEST-ONLY fixture (never part of the production build). Mounts the real AppShell with the same
 * provider order as src/routes.tsx, and renders ScenarioControls at "/" so the browser test can
 * check that control errors reach the shell's single live region. Served only by the Playwright
 * fixture web server (tests/e2e-fixtures/controls/vite.config.ts).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';
import { AppShell } from '../../../src/components/AppShell';
import { ScenarioControls } from '../../../src/components/ScenarioControls';
import { DEFAULT_APP_MODE } from '../../../src/config/constants';
import { DatasetProvider } from '../../../src/data/DatasetProvider';
import { DemoDatasetProvider } from '../../../src/data/DemoDatasetProvider';
import { ModeProvider } from '../../../src/state/ModeProvider';
import { ScenarioProvider } from '../../../src/state/ScenarioProvider';
import '../../../src/shell.css';

const router = createBrowserRouter([
  {
    element: (
      <ModeProvider initialMode={DEFAULT_APP_MODE}>
        <DatasetProvider>
          <DemoDatasetProvider mode={DEFAULT_APP_MODE}>
            <ScenarioProvider>
              <AppShell />
            </ScenarioProvider>
          </DemoDatasetProvider>
        </DatasetProvider>
      </ModeProvider>
    ),
    children: [{ path: '/', element: <ScenarioControls />, handle: { viewId: 'scenario-lab' } }],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
