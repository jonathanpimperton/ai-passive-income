import { describe, it, expect, vi, afterEach } from 'vitest';
import { US_YEAR_ATTR, readRenderedUsTaxYear, serverRenderedYear, resetRenderedUsTaxYearCache } from './useUsTaxYear';
import { US_TAX_YEARS, defaultUsTaxYearFor } from '../lib/us-rates';

/** A document with one element carrying `data-us-tax-year`, or none. */
function docWith(value: string | null): Pick<Document, 'querySelector'> {
  return {
    querySelector: (selector: string) =>
      selector === `[${US_YEAR_ATTR}]` && value !== null
        ? ({ getAttribute: (name: string) => (name === US_YEAR_ATTR ? value : null) } as unknown as Element)
        : null,
  };
}

describe('readRenderedUsTaxYear (the year the server rendered)', () => {
  it('reads the year from the island root, so the first client render matches the server', () => {
    expect(readRenderedUsTaxYear(docWith('2026'))).toBe(2026);
    expect(readRenderedUsTaxYear(docWith('2027'))).toBe(2027);
  });

  it('is null when there is no markup to read (client-only render, or the server has no island)', () => {
    expect(readRenderedUsTaxYear(docWith(null))).toBeNull();
    expect(readRenderedUsTaxYear(null)).toBeNull();
  });

  it('ignores a value that is not a year with data (never trusts markup it cannot compute with)', () => {
    for (const bad of ['', 'abc', '2025', '2028', '20270', '2027.5', 'NaN']) {
      expect(readRenderedUsTaxYear(docWith(bad)), bad).toBeNull();
    }
  });

  it('is null in an environment with no document (server render)', () => {
    // vitest runs in node: there is no global document
    expect(typeof document).toBe('undefined');
    expect(readRenderedUsTaxYear()).toBeNull();
  });
});

describe('the year an island switches to after mount (visitor local date)', () => {
  it('rolls over at local midnight on 1 January', () => {
    expect(defaultUsTaxYearFor(new Date(2026, 11, 31, 23, 59, 59))).toBe(2026);
    expect(defaultUsTaxYearFor(new Date(2027, 0, 1, 0, 0, 0))).toBe(2027);
  });

  it('keeps using the newest dataset after the last year with data ends', () => {
    // The year after the newest dataset has no data: a stale deploy falls back to the newest year, never undefined
    const newest = US_TAX_YEARS[US_TAX_YEARS.length - 1];
    expect(defaultUsTaxYearFor(new Date(newest + 1, 0, 2))).toBe(newest);
  });
});

describe('serverRenderedYear (remembered once per page load)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetRenderedUsTaxYearCache();
  });

  it('keeps the first read when a later island finds an attribute already switched', () => {
    vi.stubGlobal('document', docWith('2026'));
    expect(serverRenderedYear()).toBe(2026);
    // An earlier island's mount effect has rewritten its attribute to the visitor's year
    vi.stubGlobal('document', docWith('2027'));
    expect(serverRenderedYear()).toBe(2026);
  });

  it('reads again after a reset (a fresh page)', () => {
    vi.stubGlobal('document', docWith('2026'));
    expect(serverRenderedYear()).toBe(2026);
    resetRenderedUsTaxYearCache();
    vi.stubGlobal('document', docWith('2027'));
    expect(serverRenderedYear()).toBe(2027);
  });

  it('never caches on the server (no document)', () => {
    expect(serverRenderedYear()).toBeNull();
    vi.stubGlobal('document', docWith('2027'));
    expect(serverRenderedYear()).toBe(2027);
  });
});
