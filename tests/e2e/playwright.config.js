const { defineConfig } = require('@playwright/test');

const servedOrigin = 'http://127.0.0.1:4173';
const fileProjectTests = [
  '**/ai-decision-integration.spec.js',
  '**/ai-live-decisions.spec.js',
  '**/ai-decision-policies.spec.js',
  '**/1204-history.spec.js',
  '**/security-helpers.spec.js',
  '**/boot.spec.js',
  '**/bookmark-picker.spec.js',
  '**/determinism.spec.js',
  '**/eager-courts.spec.js',
  '**/event-system-moments.spec.js',
  '**/family-growth.spec.js',
  '**/holywar-adapter.spec.js',
  '**/holywar-lifecycle.spec.js',
  '**/holywar-ui.spec.js',
  '**/journeys.spec.js',
  '**/music.spec.js',
  '**/player-feedback-milestone-4.spec.js',
  '**/religions.spec.js',
  '**/ruler-titles.spec.js',
  '**/save-v4-integration.spec.js',
  '**/settlement-engine.spec.js',
  '**/settlement-real-data.spec.js',
  '**/simulation.spec.js',
  '**/time-controls-settings.spec.js',
  '**/time-controls-ticks.spec.js',
  '**/time-controls-tabs.spec.js',
  '**/time-controls-diagnostics.spec.js'
];
const compatibilityProjectTests = [
  '**/ai-decision-integration.spec.js',
  '**/security-helpers.spec.js',
  '**/boot.spec.js',
  '**/holywar-accessibility.spec.js',
  '**/journeys.spec.js',
  '**/map-simple-update.spec.js',
  '**/save-v4-integration.spec.js',
  '**/title-id-migration.spec.js',
  '**/indexeddb-storage.spec.js'
];
const firefoxUse = {
  browserName: 'firefox',
  baseURL: servedOrigin
};

if (process.platform === 'win32') {
  // Restricted Windows sessions can block Firefox's sandboxed content subprocess.
  // This affects only the synthetic local test browser; Linux CI keeps its sandbox.
  firefoxUse.launchOptions = {
    env: Object.assign({}, process.env, {
      MOZ_DISABLE_CONTENT_SANDBOX: '1'
    })
  };
}

module.exports = defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  globalSetup: require.resolve('./support/global-setup'),
  timeout: 60 * 1000,
  expect: {
    timeout: 10 * 1000
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [['line'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    timezoneId: 'UTC',
    actionTimeout: 10 * 1000,
    navigationTimeout: 30 * 1000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'chromium-file',
      testMatch: fileProjectTests
    },
    {
      name: 'chromium-served',
      use: {
        baseURL: servedOrigin
      }
    },
    {
      name: 'firefox-served',
      testMatch: compatibilityProjectTests,
      use: firefoxUse
    },
    {
      name: 'webkit-served',
      testMatch: compatibilityProjectTests,
      use: {
        browserName: 'webkit',
        baseURL: servedOrigin
      }
    }
  ]
});
