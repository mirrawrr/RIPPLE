import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4173',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      // The command builds first, so allow time before the preview server answers.
      timeout: 180_000,
    },
    {
      // Test-only fixture (ScenarioControls inside the real AppShell); never part of dist/.
      command: 'npx vite --config tests/e2e-fixtures/controls/vite.config.ts',
      url: 'http://localhost:4174',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      // Test-only fixture (MapComponent with empty or synthetic features); never part of dist/.
      command: 'npx vite --config tests/e2e-fixtures/map/vite.config.ts',
      url: 'http://localhost:4175',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
});
