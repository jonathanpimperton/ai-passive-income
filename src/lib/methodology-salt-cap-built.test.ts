/**
 * The Rent vs Buy methodology page states the SALT cap from the rates module, for the tax year
 * the site was BUILT in (plan-2026-11 W3-ROLLOVER, REQUEST 2): a build made before 1 January
 * prints the 2026 cap ($40,400), a build made from 1 January 2027 prints $40,804. A hand-typed
 * "$40,400 ... for 2026" used to stay on the page after the rollover.
 *
 * Reads the BUILT page, so it runs after `npm run build` and skips when dist/ is absent. The
 * build and this test must see the same date: with CALCRUN_TODAY set, set it for both, e.g.
 *   CALCRUN_TODAY=2027-01-02 npm run build && CALCRUN_TODAY=2027-01-02 npx vitest run
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { US_DEFAULT_TAX_YEAR, US_TAX_YEAR, getUsRates } from './us-rates';

const PAGE = 'dist/how-we-calculate/rent-vs-buy/index.html';
const built = existsSync(PAGE);

/** The figures the statute gives, by build year (literals on purpose: a data change must be deliberate). */
const BY_YEAR: Record<number, { cap: string; phaseDownStart: string }> = {
  2026: { cap: '$40,400', phaseDownStart: '$505,000' },
  2027: { cap: '$40,804', phaseDownStart: '$510,050' },
};

describe.skipIf(!built)('how-we-calculate/rent-vs-buy: SALT cap follows the build year', () => {
  const html = built ? readFileSync(PAGE, 'utf8') : '';
  const expected = BY_YEAR[US_DEFAULT_TAX_YEAR];

  it('has literal pins for the year this build was made for', () => {
    expect(expected, `add ${US_DEFAULT_TAX_YEAR} to BY_YEAR`).toBeDefined();
    expect(getUsRates().saltCap).toBe(Number(expected.cap.replace(/\D/g, '')));
  });

  it('the assumptions sentence names the build year and its cap', () => {
    expect(html).toContain(`share the ${expected.cap} SALT cap for ${US_TAX_YEAR}</li>`);
  });

  it('the limitations sentence gives the phase-down threshold of the build year', () => {
    expect(html).toContain(`SALT cap phase-down above ${expected.phaseDownStart} of income is not modelled`);
  });

  it('the worked example stays pinned to 2026 and prints the 2026 cap in every build', () => {
    expect(html).toContain(`The SALT cap for 2026 is ${BY_YEAR[2026].cap} under 26 U.S.C. 164(b)(7)`);
  });

  it('no stale hand-typed cap: a 2027 build never says "$40,400 SALT cap for 2026" or "$40,400 SALT cap for 2027"', () => {
    if (US_DEFAULT_TAX_YEAR === 2027) {
      expect(html).not.toContain('$40,400 SALT cap for 2026');
      expect(html).not.toContain('$40,400 SALT cap for 2027');
      expect(html).not.toContain('above $505,000 of income');
    }
  });
});
