/**
 * US tax-year rollover (plan-2026-11 W3-ROLLOVER, owner decision B).
 *
 * The default US tax year used to be fixed at build time. A build made in December and still
 * served in January rendered the old year's figures on the server while the browser computed the
 * new year (a React hydration error, then stale figures until a redeploy). The islands that show
 * year-dependent figures now hydrate with the year the server rendered and then switch to the
 * year for the visitor's own date (src/hooks/useUsTaxYear.ts; SalaryCalc and the homepage engine
 * do the same with their own attributes).
 *
 * This spec serves ONE production-config build made as if on ROLLOVER_BUILD (2026-12-31 or
 * 2027-01-02, via CALCRUN_TODAY) and opens four pages with the BROWSER clock (page.clock) on each
 * side of 1 January:
 *   - homepage take-home engine     - Capital Gains calculator (US tab)
 *   - Rent vs Buy (US)               - Retirement contribution (401(k) limit note)
 * For every combination: no React hydration error and no uncaught page error, and the visible
 * figures equal the engine values for the BROWSER's year (expected values are computed from the
 * src/lib engines in this file, not typed in). Where the two dates are on different sides of
 * 1 January, one control test strips the server's year from the markup and shows that the same
 * page then DOES report a hydration error, so a green run means the detector can see the bug.
 *
 * RUN IT through the wrapper (builds both dates, runs this file once per build, needs a free port):
 *   node scripts/test-rollover.mjs                      # builds, then PORT 4441 by default
 *   PORT=4441 node scripts/test-rollover.mjs --skip-build
 * or one build at a time: see the header of playwright.rollover.config.ts.
 * Without ROLLOVER_BUILD every test here is skipped, so `npm run test:prod` ignores it.
 *
 * GA/GTM and /api are blocked in every context (fixtures.ts, plus the config's host rules).
 */
import { test, expect, waitForIsland } from './fixtures';
import type { Page } from '@playwright/test';
import { getUsRates, type UsTaxYear } from '../../src/lib/us-rates';
import { calculateUSCgt } from '../../src/lib/capital-gains';
import { simulateRentVsBuy, TRANSACTION_COST_DEFAULTS } from '../../src/lib/rent-vs-buy';
import { defaultMortgageRate } from '../../src/lib/market-rates';
import { takeHomeUs } from '../../src/components/homepage/engine-math';
import { formatCurrency, formatNumber } from '../../src/lib/calculator-utils';

const BUILD = process.env.ROLLOVER_BUILD ?? '';
const BUILD_YEAR = Number(BUILD.slice(0, 4)) as UsTaxYear;
const BROWSER_DATES = ['2026-12-31', '2027-01-02'] as const;

test.skip(!BUILD, 'set ROLLOVER_BUILD (use node scripts/test-rollover.mjs)');

test.use({ timezoneId: 'America/New_York', locale: 'en-US', viewport: { width: 1280, height: 900 } });

const PATHS = {
  capitalGains: '/tools/economic/capital-gains-tax/',
  rentVsBuy: '/tools/debt-and-loans/rent-vs-buy/',
  retirementContribution: '/tools/income-and-planning/retirement-contribution/',
};

/** Message shapes React (production and development builds) uses for a hydration mismatch. */
const HYDRATION = /#418|#419|#422|#423|#425|hydrat|did not match|didn't match|server rendered/i;

/** Starts collecting page errors and console errors/warnings; read the result after the page settles. */
function watchPage(page: Page) {
  const pageErrors: string[] = [];
  const hydration: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
    if (HYDRATION.test(err.message)) hydration.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    if (HYDRATION.test(msg.text())) hydration.push(`${msg.type()}: ${msg.text()}`);
  });
  return { pageErrors, hydration };
}

async function setBrowserDate(page: Page, isoDate: string) {
  // Noon UTC is the same calendar day in New York (the test time zone).
  await page.clock.setFixedTime(new Date(`${isoDate}T12:00:00Z`));
}

/** The year the SERVER rendered, read from the raw HTML (not the hydrated DOM). */
async function serverYear(page: Page, urlPath: string, attr: string): Promise<number> {
  const html = await (await page.request.get(urlPath)).text();
  const m = new RegExp(`${attr}="(\\d{4})"`).exec(html);
  expect(m, `${urlPath} has ${attr} in its server-rendered HTML`).not.toBeNull();
  return Number(m![1]);
}

async function enter(page: Page, id: string, text: string) {
  const input = page.locator(`input#${id}`);
  await input.click();
  await input.press('ControlOrMeta+a');
  await input.pressSequentially(text, { delay: 10 });
  await input.press('Tab');
}

const usd = (v: number) => formatCurrency(v, 'USD');

for (const browserDate of BROWSER_DATES) {
  const year = Number(browserDate.slice(0, 4)) as UsTaxYear;
  const crossing = year !== BUILD_YEAR;
  const rates = getUsRates(year);

  test.describe(`build of ${BUILD}, browser on ${browserDate} (${crossing ? 'across 1 January' : 'same year, control'})`, () => {
    test('the build really is for its own date', async ({ page }) => {
      expect(await serverYear(page, '/', 'data-engine-year')).toBe(BUILD_YEAR);
      expect(await serverYear(page, PATHS.capitalGains, 'data-us-tax-year')).toBe(BUILD_YEAR);
      expect(await serverYear(page, PATHS.rentVsBuy, 'data-us-tax-year')).toBe(BUILD_YEAR);
      expect(await serverYear(page, PATHS.retirementContribution, 'data-us-tax-year')).toBe(BUILD_YEAR);
    });

    test('homepage take-home engine', async ({ page }) => {
      const watch = watchPage(page);
      await setBrowserDate(page, browserDate);
      await page.goto('/');
      await page.getByRole('tab', { name: /take-home pay/i }).waitFor();
      await waitForIsland(page, '#engine-panel');
      await page.getByRole('tab', { name: /take-home pay/i }).click();
      const panel = page.locator('#engine-panel');

      const salary = 85_000; // the engine's default US salary
      const expected = takeHomeUs(salary, year);
      await expect(page.locator('[data-engine-year]')).toHaveAttribute('data-engine-year', String(year));
      await expect(panel.getByText(new RegExp(`${year} federal tax and FICA`))).toBeVisible();
      await expect(panel.locator('[data-engine-net="annual"]')).toHaveText(`$${formatNumber(Math.round(expected.netAnnual))}`);
      await expect(panel.locator('[data-engine-net="monthly"]')).toHaveText(`$${formatNumber(Math.round(expected.netAnnual / 12))}`);
      if (crossing) {
        // The figure is not the build year's: the test can tell the two years apart.
        const other = takeHomeUs(salary, BUILD_YEAR).netAnnual;
        expect(Math.round(other)).not.toBe(Math.round(expected.netAnnual));
      }

      await page.waitForTimeout(500);
      expect(watch.hydration).toEqual([]);
      expect(watch.pageErrors).toEqual([]);
    });

    test('capital gains calculator (US)', async ({ page }) => {
      const watch = watchPage(page);
      await setBrowserDate(page, browserDate);
      await page.goto(PATHS.capitalGains);
      await waitForIsland(page, '#cgt-results');
      const root = page.locator('[data-us-tax-year]');
      await expect(root).toHaveAttribute('data-us-tax-year', String(year));
      await expect(page.getByText(`US figures use ${year} federal rates.`)).toBeVisible();

      // Defaults: $50,000 -> $80,000, long-term, single, $75,000 other taxable income.
      const defaults = calculateUSCgt(50_000, 80_000, 'long', 'single', 75_000, rates);
      const magiRow = page.locator('tr', { hasText: 'Modified AGI for NIIT' });
      await expect(magiRow.locator('td')).toHaveText(usd(defaults.magi));

      // A lower income puts the gain across the year's 0% / 15% line: the tax differs by year.
      const lower = calculateUSCgt(50_000, 80_000, 'long', 'single', 50_000, rates);
      await enter(page, 'cgt-us-income', '50000');
      await expect(page.locator('[data-headline-result]')).toHaveText(usd(Math.round(lower.totalTax)));
      if (crossing) {
        const buildYearTax = calculateUSCgt(50_000, 80_000, 'long', 'single', 50_000, getUsRates(BUILD_YEAR)).totalTax;
        expect(Math.round(buildYearTax)).not.toBe(Math.round(lower.totalTax));
      }

      await page.waitForTimeout(500);
      expect(watch.hydration).toEqual([]);
      expect(watch.pageErrors).toEqual([]);
    });

    test('rent vs buy (US)', async ({ page }) => {
      const watch = watchPage(page);
      await setBrowserDate(page, browserDate);
      await page.goto(PATHS.rentVsBuy);
      await waitForIsland(page, '#rvb-price');
      await expect(page.locator('[data-us-tax-year]')).toHaveAttribute('data-us-tax-year', String(year));
      // The SALT hint (Advanced settings; present in the DOM while collapsed) names the year and its cap.
      await expect(page.locator('#rvb-advanced')).toContainText(`Shares the ${year} SALT cap (${usd(rates.saltCap)})`);

      // The island's defaults (RentVsBuyCalc DEFAULTS and the US region defaults).
      const base = {
        homePrice: 350_000, downPaymentPct: 20, mortgageRate: defaultMortgageRate('us', 30), loanTermYears: 30,
        closingCostPct: TRANSACTION_COST_DEFAULTS.us.closingCostPct, sellingCostPct: TRANSACTION_COST_DEFAULTS.us.sellingCostPct,
        propertyTaxRate: 1, homeInsurance: 1800, hoaMonthly: 0, maintenanceRate: 1, homeAppreciation: 3,
        monthlyRent: 1800, rentIncrease: 3, rentersInsurance: 15, investmentReturn: 7, timeHorizon: 10,
        region: 'us' as const, marginalTaxRate: 22, filingStatus: 'single' as const,
        otherItemizedDeductions: 0, stateLocalIncomeTax: 0,
      };
      const saving = simulateRentVsBuy({ ...base, taxYear: year }).totalTaxSaving;
      expect(saving, 'the default case itemises, so the sentence below is the saving one').toBeGreaterThan(0);
      await expect(page.getByText(/Itemising mortgage interest and property tax saves an estimated/)).toContainText(
        `${usd(saving)} in tax over 10 years`,
      );
      if (crossing) {
        const buildYearSaving = simulateRentVsBuy({ ...base, taxYear: BUILD_YEAR }).totalTaxSaving;
        expect(usd(buildYearSaving)).not.toBe(usd(saving));
      }

      await page.waitForTimeout(500);
      expect(watch.hydration).toEqual([]);
      expect(watch.pageErrors).toEqual([]);
    });

    test('retirement contribution calculator (401(k) limit note)', async ({ page }) => {
      const watch = watchPage(page);
      await setBrowserDate(page, browserDate);
      await page.goto(PATHS.retirementContribution);
      await waitForIsland(page, '[data-headline-result]');
      await expect(page.locator('[data-us-tax-year]')).toHaveAttribute('data-us-tax-year', String(year));
      // At the default age (under 50) the limit quoted is the plain employee limit of that year.
      await expect(page.getByText(/401\(k\) employee limit of/)).toContainText(
        `${year} 401(k) employee limit of ${usd(rates.retirement401k.limit)}`,
      );

      await page.waitForTimeout(500);
      expect(watch.hydration).toEqual([]);
      expect(watch.pageErrors).toEqual([]);
    });

    if (crossing) {
      test('control: without the server year in the markup the same page does report a hydration error', async ({ page }) => {
        const watch = watchPage(page);
        await setBrowserDate(page, browserDate);
        // Remove data-us-tax-year from the served HTML, so the first client render cannot reuse the server's year.
        await page.route(`**${PATHS.capitalGains}`, async (route) => {
          const response = await route.fetch();
          const body = (await response.text()).replace(/ data-us-tax-year="\d{4}"/g, '');
          await route.fulfill({ response, body });
        });
        await page.goto(PATHS.capitalGains);
        await waitForIsland(page, '#cgt-results');
        await page.waitForTimeout(1000);
        expect(watch.hydration.length, 'a year mismatch between server HTML and first client render is reported').toBeGreaterThan(0);
      });
    }
  });
}
