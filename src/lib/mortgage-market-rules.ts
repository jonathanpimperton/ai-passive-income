/**
 * The one plain line the "Mortgage market" selector shows under its buttons: which rules the
 * selected market applies (W3-NAV-LABELS, external review 01 s2).
 *
 * Mortgage affordability and rent vs buy are the two calculators where the country choice changes
 * the model, not just the currency symbol, so they label the selector as the mortgage market. The
 * wording follows each calculator's methodology page (src/data/methodologies/mortgage-affordability.md
 * and rent-vs-buy.md). Defaults come in as arguments from the calculators' own constants, so the
 * line cannot drift from the numbers the tool uses. Types only are imported: no weight in the island.
 */
import type { RateRegion } from './market-rates';

/** The label the selector carries on these two tools (the default label is "Display currency"). */
export const MORTGAGE_MARKET_LABEL = 'Mortgage market';

/** The affordability defaults this line quotes (AFFORDABILITY_DEFAULTS has all four). */
export interface AffordabilityRuleDefaults {
  frontEndPct: number;
  backEndPct: number;
  ltiCap: number;
  eurMaxDebtServicePct: number;
}

/** Mortgage affordability: US front-end/back-end DTI, UK income multiple + stress test, euro-area single limit. */
export function affordabilityMarketNote(region: RateRegion, d: AffordabilityRuleDefaults): string {
  if (region === 'uk') return `UK rules: an income multiple (${d.ltiCap}x by default) and a lender stress test on the payment.`;
  if (region === 'eur') return `Euro area rules: a single limit on loan and debt payments (${d.eurMaxDebtServicePct}% of gross income by default).`;
  return `US rules: front-end and back-end debt-to-income limits (${d.frontEndPct}/${d.backEndPct} by default).`;
}

/** Rent vs buy: the US tax deduction test versus no interest relief and zero-start transaction costs elsewhere. */
export function rentVsBuyMarketNote(region: RateRegion): string {
  if (region === 'uk') {
    return 'UK rules: no mortgage interest tax relief is modelled, and buying and selling costs start at zero, so add stamp duty and fees.';
  }
  if (region === 'eur') {
    return 'Euro area rules: no mortgage interest tax relief is modelled, and buying and selling costs start at zero, so add your own.';
  }
  return 'US rules: mortgage interest and property tax save tax only if itemising beats the standard deduction.';
}
