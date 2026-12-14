/**
 * W3-SCEN-ANSWER (session 9, external review 01 s3): on a scenario page the answer card (resultSummary)
 * is the single on-page statement of the answer. The title and description keep it for search
 * snippets; the first H2 and the opening paragraph must add something new instead of repeating it.
 *
 * Reads the real scenario files and resolves figure tokens exactly as the content collection does.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { resolveFiguresPlain } from './figures';

const DIR = join(__dirname, '..', 'data', 'scenarios');
const resolve = (s: string) => resolveFiguresPlain(s).text;

interface Parsed {
  slug: string;
  summary: string;
  h2: string;
  opening: string;
  body: string;
}

function parse(file: string): Parsed {
  const raw = readFileSync(join(DIR, file), 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`no frontmatter in ${file}`);
  const fm = yaml.load(m[1]) as Record<string, unknown>;
  const lines = m[2].split('\n');
  const h = lines.findIndex((l) => l.startsWith('## '));
  const opening = lines.slice(h + 1).find((l) => l.trim()) ?? '';
  return {
    slug: fm.slug as string,
    summary: resolve(String(fm.resultSummary)),
    h2: resolve(lines[h].replace(/^##\s+/, '')),
    opening: resolve(opening),
    body: resolve(m[2]),
  };
}

/**
 * Figures in the answer card that are results (3 or more digits). A figure is matched as a whole number:
 * 7,471 is not found inside 57,471.
 */
function cardFigures(summary: string): string[] {
  return [...summary.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((x) => x[0]).filter((f) => f.replace(/\D/g, '').length >= 3);
}
const contains = (text: string, figure: string) => new RegExp(`(?<![\\d,.])${figure.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d]|,\\d)`).test(text);

/** Card figures that are the page's INPUTS (a salary, a starting balance, a survey year), which the opening may restate. */
const CARD_INPUTS: Record<string, string[]> = {
  '100k-investment-dividend-reinvest': ['100,000'],
  'compound-daily-vs-monthly': ['100'],
  'net-worth-at-30': ['2025'],
  'plan-5-student-loans-explained': ['40,000'],
  'save-10k-emergency-in-1-year': ['500'],
  'save-for-house-deposit': ['5,000'],
  // The sentence "investing $1,781 a month ... you accumulate $1,500,000" is false without its premise.
  'retire-at-50-fire': ['1,781'],
};

const files = readdirSync(DIR).filter((f) => f.endsWith('.md')).sort();
const pages = files.map(parse);

/**
 * Pages where a card figure legitimately recurs near the top, with the reason.
 * - pay-rise-shock-uk: the review asked for the answer beside its assumptions on this page.
 */
const EXCEPTIONS = new Set(['pay-rise-shock-uk']);

describe('scenario pages: the first H2 and opening do not repeat the answer card', () => {
  it('there are scenario pages to check', () => {
    expect(pages.length).toBeGreaterThan(30);
  });

  for (const p of pages) {
    if (EXCEPTIONS.has(p.slug)) continue;
    it(p.slug, () => {
      const figures = cardFigures(p.summary).filter((f) => !(CARD_INPUTS[p.slug] ?? []).includes(f));
      for (const f of figures) {
        expect(contains(p.h2, f), `first H2 repeats card figure ${f}`).toBe(false);
        expect(contains(p.opening, f), `opening paragraph repeats card figure ${f}`).toBe(false);
      }
    });
  }

  it('the pay-rise guide puts the answer beside its 2026/27 assumptions, all as engine figures', () => {
    const p = pages.find((x) => x.slug === 'pay-rise-shock-uk')!;
    const raw = readFileSync(join(DIR, 'pay-rise-shock-uk.md'), 'utf8');
    const opening = raw.slice(raw.indexOf('## What the rise is worth'));
    const para = opening.split('\n').slice(1).find((l) => l.trim()) ?? '';
    // Review sample: about 600 a month; 2,000 income tax and 800 National Insurance; 7,200 a year.
    expect(p.opening).toContain('about £600 more a month');
    expect(p.opening).toContain('£2,000 goes to income tax and £800 to National Insurance');
    expect(p.opening).toContain('£7,200 more a year');
    expect(p.opening).toContain('2026/27 rates for England, Wales and Northern Ireland');
    expect(p.opening).toContain('1257L');
    expect(p.opening).toMatch(/no pension or student loan/);
    // The money figures in the raw opening are tokens, never typed digits.
    const typed = para.replace(/\{\{[\s\S]*?\}\}/g, '').match(/£\s?\d[\d,]*/g) ?? [];
    expect(typed.filter((t) => t !== '£40,000' && t !== '£50,000' && t !== '£10,000')).toEqual([]);
  });

  it('no scenario page is left with an unresolved token or NaN', () => {
    for (const p of pages) {
      expect(p.body, p.slug).not.toContain('{{');
      expect(p.body, p.slug).not.toMatch(/\bNaN\b/);
    }
  });
});
