import { describe, it, expect } from 'vitest';
import { remarkFiguresPlugin, contentCacheKey, taxClockKey } from './remark-figures.mjs';

/**
 * The content cache must not outlive the default tax year the figures were rendered for: a build
 * made as if on 31 Dec 2026 and one made as if on 2 Jan 2027 print different figures from the
 * same Markdown (plan-2026-11 W3-ROLLOVER; before this, a local CALCRUN_TODAY rehearsal reused
 * Markdown rendered for the other year).
 */
describe('taxClockKey', () => {
  it('differs across 1 January (US) and is stable within a year', () => {
    const dec = taxClockKey(new Date(2026, 11, 31));
    const jan = taxClockKey(new Date(2027, 0, 2));
    expect(dec).not.toBe(jan);
    expect(taxClockKey(new Date(2026, 5, 1))).toBe(dec);
    expect(taxClockKey(new Date(2027, 0, 1))).toBe(jan);
  });

  it('names the default US and UK years', () => {
    expect(taxClockKey(new Date(2026, 11, 31))).toBe('us2026-uk2026/27');
    expect(taxClockKey(new Date(2027, 0, 2))).toBe('us2027-uk2026/27');
  });

  it('changes the content cache key the Astro config digest sees (same engine sources, different side of 1 January)', () => {
    const dec = contentCacheKey(undefined, new Date(2026, 11, 31));
    const jan = contentCacheKey(undefined, new Date(2027, 0, 2));
    expect(dec).toMatch(/^[0-9a-f]{16}$/);
    expect(jan).not.toBe(dec);
    expect(contentCacheKey(undefined, new Date(2026, 5, 1))).toBe(dec);
  });

  it('the exported plugin entry uses the key for today (the tax clock)', () => {
    expect((remarkFiguresPlugin[1] as { cacheKey: string }).cacheKey).toBe(contentCacheKey());
  });
});
