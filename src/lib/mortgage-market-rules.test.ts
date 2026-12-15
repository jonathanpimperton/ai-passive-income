/**
 * "Mortgage market" rules line (W3-NAV-LABELS). The line under the selector names the rules the
 * selected market applies, in the words of the two calculators' methodology pages, and quotes the
 * calculator's own defaults rather than typed figures.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { AFFORDABILITY_DEFAULTS } from './mortgage-affordability';
import { TRANSACTION_COST_DEFAULTS } from './rent-vs-buy';
import { MORTGAGE_MARKET_LABEL, affordabilityMarketNote, rentVsBuyMarketNote } from './mortgage-market-rules';

const md = (slug: string) => readFileSync(`src/data/methodologies/${slug}.md`, 'utf8');

describe('mortgage market selector copy', () => {
  it('uses the visible label "Mortgage market"', () => {
    expect(MORTGAGE_MARKET_LABEL).toBe('Mortgage market');
  });

  describe('mortgage affordability', () => {
    const us = affordabilityMarketNote('us', AFFORDABILITY_DEFAULTS);
    const uk = affordabilityMarketNote('uk', AFFORDABILITY_DEFAULTS);
    const eur = affordabilityMarketNote('eur', AFFORDABILITY_DEFAULTS);

    it('names the rules of each market and differs by market', () => {
      expect(us).toMatch(/^US rules: front-end and back-end debt-to-income limits \(28\/36 by default\)\.$/);
      expect(uk).toMatch(/^UK rules: an income multiple \(4\.5x by default\) and a lender stress test/);
      expect(eur).toMatch(/^Euro area rules: a single limit on loan and debt payments \(36% of gross income by default\)\.$/);
      expect(new Set([us, uk, eur]).size).toBe(3);
    });

    it('quotes the calculator defaults, not typed numbers', () => {
      const changed = { ...AFFORDABILITY_DEFAULTS, frontEndPct: 31, backEndPct: 43, ltiCap: 5, eurMaxDebtServicePct: 40 };
      expect(affordabilityMarketNote('us', changed)).toContain('(31/43 by default)');
      expect(affordabilityMarketNote('uk', changed)).toContain('(5x by default)');
      expect(affordabilityMarketNote('eur', changed)).toContain('(40% of gross income by default)');
    });

    it('matches what the methodology page says each market uses', () => {
      const m = md('mortgage-affordability');
      expect(m).toContain('Housing Limit (Front-End DTI), US');
      expect(m).toContain('All-Debt Limit (Back-End DTI), US');
      expect(m).toContain('Income Multiple Cap, UK');
      expect(m).toContain('Stress Test Margin, UK');
      expect(m).toMatch(/Euro area: one combined limit on the loan payment plus other debts, as a share of gross income/);
    });
  });

  describe('rent vs buy', () => {
    it('names the rules of each market and differs by market', () => {
      const us = rentVsBuyMarketNote('us');
      const uk = rentVsBuyMarketNote('uk');
      const eur = rentVsBuyMarketNote('eur');
      expect(us).toMatch(/itemising beats the standard deduction/);
      expect(uk).toMatch(/^UK rules: no mortgage interest tax relief is modelled/);
      expect(eur).toMatch(/^Euro area rules: no mortgage interest tax relief is modelled/);
      expect(new Set([us, uk, eur]).size).toBe(3);
    });

    it('stays true to the calculator: UK and euro costs start at zero, US costs do not', () => {
      expect(TRANSACTION_COST_DEFAULTS.uk).toEqual({ closingCostPct: 0, sellingCostPct: 0 });
      expect(TRANSACTION_COST_DEFAULTS.eur).toEqual({ closingCostPct: 0, sellingCostPct: 0 });
      expect(TRANSACTION_COST_DEFAULTS.us.closingCostPct).toBeGreaterThan(0);
      expect(rentVsBuyMarketNote('uk')).toContain('start at zero');
      expect(rentVsBuyMarketNote('eur')).toContain('start at zero');
      expect(rentVsBuyMarketNote('us')).not.toContain('start at zero');
    });

    it('matches what the methodology page says', () => {
      const m = md('rent-vs-buy');
      expect(m).toContain('UK and euro area: no mortgage interest tax relief is modelled');
      expect(m).toMatch(/UK and euro area buying and selling costs start at 0%/);
      expect(m).toMatch(/only to the extent that itemising beats the standard deduction/);
    });
  });
});
