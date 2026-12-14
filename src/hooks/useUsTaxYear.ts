import { useEffect, useState } from 'react';
import { US_DEFAULT_TAX_YEAR, defaultUsTaxYearFor, isUsTaxYear, type UsTaxYear } from '../lib/us-rates';
import { taxClockNow } from '../lib/tax-years.mjs';

/**
 * US tax year for an island that server-renders year-dependent figures.
 *
 * The page is built once but served for months, and the default year rolls over
 * on 1 January. A page built in December and opened in January would otherwise
 * render 2026 figures on the server and compute 2027 in the browser (a hydration
 * mismatch, then stale figures until the next deploy). So:
 *
 * - the server renders the year it was built for and writes it into the markup
 *   as `data-us-tax-year` on the island's root (write `data-us-tax-year={year}` there);
 * - the first client render reads that attribute back and uses the same year, so
 *   hydration matches exactly;
 * - an effect straight after mount switches to the default year for the
 *   visitor's own date.
 *
 * SalaryCalc and the homepage DecisionEngine do the same with their own
 * attributes (they also honour the visitor's saved year choice, which these
 * islands have no control for).
 */

/** Attribute on the island's root that carries the year the server rendered. */
export const US_YEAR_ATTR = 'data-us-tax-year';

/**
 * The year the server rendered, read from the first element carrying
 * `data-us-tax-year`. Every island on one page comes from one build, so before
 * any mount effect runs, any match is the right one (useUsTaxYear remembers the
 * first read for that reason). Null on the server, or when the markup has none.
 */
export function readRenderedUsTaxYear(
  doc: Pick<Document, 'querySelector'> | null = typeof document === 'undefined' ? null : document,
): UsTaxYear | null {
  const raw = doc?.querySelector(`[${US_YEAR_ATTR}]`)?.getAttribute(US_YEAR_ATTR);
  if (raw == null) return null;
  const year = Number(raw);
  return isUsTaxYear(year) ? year : null;
}

/**
 * The server-rendered year, read once per page load and then remembered. The
 * first island reads it before its own mount effect rewrites its attribute; a
 * later island (e.g. `client:visible`) could otherwise find an attribute that an
 * earlier island has already switched to the visitor's year, and mismatch.
 * Never cached on the server, where module state outlives a single page.
 */
let cachedRenderedYear: UsTaxYear | null | undefined;
export function serverRenderedYear(): UsTaxYear | null {
  if (typeof document === 'undefined') return null;
  if (cachedRenderedYear === undefined) cachedRenderedYear = readRenderedUsTaxYear(document);
  return cachedRenderedYear;
}

/** Test hook: forget the remembered year (each test simulates a fresh page). */
export function resetRenderedUsTaxYearCache(): void {
  cachedRenderedYear = undefined;
}

/**
 * The year to compute with. Pass the returned year to the engines
 * (`getUsRates(year)`) and render `data-us-tax-year={year}` on the island's root.
 */
export function useUsTaxYear(): UsTaxYear {
  const [year, setYear] = useState<UsTaxYear>(() => serverRenderedYear() ?? US_DEFAULT_TAX_YEAR);
  useEffect(() => {
    const today = defaultUsTaxYearFor(taxClockNow());
    setYear((current) => (current === today ? current : today));
  }, []);
  return year;
}
