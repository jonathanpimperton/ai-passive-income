/**
 * Year-rollover E2E (plan-2026-11 W3-ROLLOVER): tests/prod/rollover.spec.ts against ONE prebuilt
 * dist served with the production config (scripts/serve-prod.mjs), built as if on a chosen date.
 *
 * Run it through the wrapper, which builds both dates and runs this config once per build:
 *   node scripts/test-rollover.mjs                # PORT=4441 node scripts/test-rollover.mjs for your own port
 *
 * Or by hand for one build (after `node scripts/test-rollover.mjs` has made the dist copies):
 *   Git Bash:    ROLLOVER_BUILD=2026-12-31 PORT=4441 npx playwright test -c playwright.rollover.config.ts
 *   PowerShell:  $env:ROLLOVER_BUILD='2026-12-31'; $env:PORT=4441; npx playwright test -c playwright.rollover.config.ts
 *
 * ROLLOVER_BUILD is the date the served build was made for (2026-12-31 or 2027-01-02). Without it
 * every test in the spec is skipped, so `npm run test:prod` (which also scans tests/prod) is
 * unaffected. The server is started by Playwright and never reused; pick a free port.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT || 4441);
const BUILD = process.env.ROLLOVER_BUILD || '';
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/prod',
  testMatch: /rollover\.spec\.ts$/,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results/rollover/playwright',
  use: {
    baseURL,
    headless: true,
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: BUILD
    ? {
        command: `node scripts/serve-prod.mjs --quiet --port ${PORT} --dist test-results/rollover/dist-${BUILD}`,
        url: `${baseURL}/`,
        reuseExistingServer: false,
        timeout: 60_000,
        stdout: 'ignore',
        stderr: 'pipe',
      }
    : undefined,
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Belt and braces with the route-abort in tests/prod/fixtures.ts: GA/GTM resolve to nothing.
        launchOptions: {
          args: [
            '--host-resolver-rules=MAP google-analytics.com ~NOTFOUND, MAP *.google-analytics.com ~NOTFOUND, ' +
              'MAP googletagmanager.com ~NOTFOUND, MAP *.googletagmanager.com ~NOTFOUND, ' +
              'MAP analytics.google.com ~NOTFOUND, MAP *.analytics.google.com ~NOTFOUND',
          ],
        },
      },
    },
  ],
});
