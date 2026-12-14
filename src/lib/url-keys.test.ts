import { describe, it, expect } from 'vitest';
import { URL_KEY_PATTERN, URL_KEY_SECTIONS, isValidUrlKey } from './url-keys';

describe('url keys', () => {
  it('accepts lower-case slug-like keys only', () => {
    for (const key of ['uk-salary', 'mort-price', 'a', 'dp-debts', 'x1-y2']) expect(isValidUrlKey(key)).toBe(true);
    for (const key of ['', 'UK-salary', '1abc', 'a b', 'a=b', 'a&b', 'a#b', 'a_b', '-a', 'x'.repeat(41)]) {
      expect(isValidUrlKey(key)).toBe(false);
    }
    expect(URL_KEY_PATTERN.test('uk-salary')).toBe(true);
  });

  it('every registered key is valid and unique across all sections', () => {
    const seen = new Map<string, string>();
    for (const [section, keys] of Object.entries(URL_KEY_SECTIONS)) {
      for (const [key, label] of Object.entries(keys)) {
        expect(isValidUrlKey(key), `${section}: ${key}`).toBe(true);
        expect(label.trim().length, `${section}: ${key} needs a label`).toBeGreaterThan(0);
        expect(seen.has(key), `${key} appears in ${seen.get(key)} and ${section}`).toBe(false);
        seen.set(key, section);
      }
    }
  });
});
