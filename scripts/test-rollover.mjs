#!/usr/bin/env node
/**
 * test-rollover.mjs -- rehearse the 1 January US tax-year rollover end to end.
 *
 * Builds the site twice, as if on 31 Dec 2026 and on 2 Jan 2027 (CALCRUN_TODAY pins the build's
 * "today"; it is ignored in CI and Cloudflare builds), copies each build to
 * test-results/rollover/dist-<date>, then runs tests/prod/rollover.spec.ts against each one
 * with the BROWSER clock set to the other side of 1 January (and to the same side, as a
 * control). The spec checks: no React hydration error, and the visible figures equal the
 * engine values for the visitor's date, on the homepage engine, Capital Gains, Rent vs Buy
 * and the retirement contribution calculator.
 *
 * USAGE (from the repo root; needs `npx playwright install chromium` once)
 *   node scripts/test-rollover.mjs                 # build both, then test both (about 4 minutes)
 *   node scripts/test-rollover.mjs --skip-build    # reuse test-results/rollover/dist-* from a previous run
 *   PORT=4441 node scripts/test-rollover.mjs       # your own port (default 4441); Git Bash
 *   $env:PORT=4441; node scripts/test-rollover.mjs # PowerShell
 *   node scripts/test-rollover.mjs -- --grep "capital gains"   # extra args go to Playwright
 *
 * It only reads and writes under dist/ (the build output) and test-results/rollover/. The
 * servers are started and stopped by Playwright (scripts/serve-prod.mjs, production config).
 * Nothing leaves the machine: GA/GTM are blocked in every browser context.
 *
 * Exit code: 0 = every combination passed.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_DATES = ['2026-12-31', '2027-01-02'];
const OUT = path.join(ROOT, 'test-results', 'rollover');

const argv = process.argv.slice(2);
const dashDash = argv.indexOf('--');
const ownArgs = dashDash >= 0 ? argv.slice(0, dashDash) : argv;
const playwrightArgs = dashDash >= 0 ? argv.slice(dashDash + 1) : [];
const skipBuild = ownArgs.includes('--skip-build');

function run(label, args, env) {
  console.log(`\n=== ${label}`);
  const result = spawnSync(process.execPath, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

const distFor = (date) => path.join(OUT, `dist-${date}`);

if (!skipBuild) {
  for (const date of BUILD_DATES) {
    const env = { CALCRUN_TODAY: date };
    if (run(`freshness guard on ${date}`, ['scripts/check-rates-freshness.mjs'], env) !== 0) process.exit(1);
    // Same build as `npm run build` (output goes to dist/, which the island-preload step expects).
    if (run(`astro build as if today were ${date}`, ['node_modules/astro/astro.js', 'build'], env) !== 0) process.exit(1);
    fs.rmSync(distFor(date), { recursive: true, force: true });
    fs.mkdirSync(OUT, { recursive: true });
    fs.cpSync(path.join(ROOT, 'dist'), distFor(date), { recursive: true });
    console.log(`copied dist -> ${path.relative(ROOT, distFor(date))}`);
  }
}

let failed = false;
for (const date of BUILD_DATES) {
  if (!fs.existsSync(path.join(distFor(date), 'index.html'))) {
    console.error(`missing ${distFor(date)}: run without --skip-build first`);
    process.exit(1);
  }
  const status = run(
    `playwright: build of ${date}`,
    ['node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.rollover.config.ts', ...playwrightArgs],
    { ROLLOVER_BUILD: date },
  );
  if (status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
