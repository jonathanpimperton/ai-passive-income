/**
 * Site search (HOME-CHROME-05): index built from the real content files,
 * ranked with the same code the header combobox runs.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { TOOLS } from './tools-data';
import { resolveFiguresPlain } from './figures';
import {
  buildSearchIndex,
  prepareIndex,
  searchIndex,
  normalizeText,
  parseQuery,
  resultLabel,
  HUBS,
  type ArticleInput,
  type SearchEntry,
} from './search-index';
import {
  UK_SALARIES,
  US_SALARIES,
  MORTGAGE_AMOUNTS,
  INVEST_MONTHLY_AMOUNTS,
  INVEST_LUMP_SUMS,
  kAnchor,
} from '../components/scenarios/hub-config';

const ROOT = join(__dirname, '..', '..');

function frontmatter(file: string): Record<string, unknown> {
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error(`no frontmatter in ${file}`);
  return yaml.load(m[1]) as Record<string, unknown>;
}

function collection(dir: string): Record<string, unknown>[] {
  const base = join(ROOT, 'src', 'data', dir);
  return readdirSync(base)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => frontmatter(join(base, f)));
}

const toolMd = new Map(collection('tools').map((d) => [d.slug as string, d]));
// Resolve `{{ ... }}` figure tokens exactly as the content collection does, so the index under test
// carries the titles, descriptions and keywords the live /search-index.json carries.
const resolved = (v: unknown): string | undefined => (typeof v === 'string' ? resolveFiguresPlain(v).text : undefined);
const asArticle = (d: Record<string, unknown>): ArticleInput => ({
  title: resolved(d.title) as string,
  slug: d.slug as string,
  description: resolved(d.description),
  keywords: (d.keywords as string[] | undefined)?.map((k) => resolved(k) as string),
  toolSlug: d.toolSlug as string | undefined,
});

const entries: SearchEntry[] = buildSearchIndex({
  tools: TOOLS.map((t) => ({ ...t, keywords: ((toolMd.get(t.slug)?.keywords as string[]) || []).map((k) => resolved(k) as string) })),
  scenarios: collection('scenarios').map(asArticle),
  comparisons: collection('comparisons').map(asArticle),
  methodologies: collection('methodologies').map(asArticle),
});
const index = prepareIndex(entries);
const top = (q: string, region?: string) => searchIndex(index, q, { region })[0];
const urls = (q: string, region?: string) => searchIndex(index, q, { region }).map((e) => e.u);

describe('normalizeText', () => {
  it('canonicalises money and numbers', () => {
    expect(normalizeText('\u00a350,000')).toBe('50000');
    expect(normalizeText('50k salary')).toBe('50000 salary');
    expect(normalizeText('$1.5m')).toBe('1500000');
    expect(normalizeText('1,000,000')).toBe('1000000');
  });
  it('keeps 401(k) as the account, not 401,000', () => {
    expect(normalizeText('Roth 401(k)')).toBe('roth 401k');
    expect(normalizeText('401k')).toBe('401k');
    expect(normalizeText('403(b)')).toBe('403b');
  });
  it('drops punctuation and accents, keeps decimals', () => {
    expect(normalizeText('Take-Home Pay!')).toBe('take home pay');
    expect(normalizeText('Caf\u00e9 & co.')).toBe('cafe and co');
    expect(normalizeText('6.5% rate')).toBe('6.5 rate');
    expect(normalizeText('CSV \u2194 JSON')).toBe('csv json');
  });
});

describe('parseQuery', () => {
  it('turns known phrases into one concept with synonyms', () => {
    const q = parseQuery('take home pay');
    expect(q.concepts).toHaveLength(1);
    expect(q.concepts[0]).toContain('net pay');
  });
  it('drops soft stop-words and lifts the region word out', () => {
    const q = parseQuery('UK salary calculator');
    expect(q.region).toBe('UK');
    expect(q.concepts).toEqual([['salary']]);
  });
  it('empty or stop-word-only queries have no concepts', () => {
    expect(parseQuery('').concepts).toEqual([]);
    expect(parseQuery('the calculator').concepts).toEqual([]);
  });
});

describe('index contents', () => {
  it('covers every tool, scenario, comparison and methodology once', () => {
    const count = (k: string) => entries.filter((e) => e.k === k).length;
    expect(count('tool')).toBe(TOOLS.length);
    expect(count('scenario')).toBe(collection('scenarios').length);
    expect(count('comparison')).toBe(collection('comparisons').length);
    expect(count('method')).toBe(collection('methodologies').length);
    expect(count('hub')).toBe(4);
    const all = entries.map((e) => e.u);
    expect(new Set(all).size).toBe(all.length);
  });

  it('every URL is a site path with a trailing slash (anchor optional)', () => {
    for (const e of entries) expect(e.u).toMatch(/^\/[a-z0-9\-/]*\/(#[a-z0-9-]+)?$/);
  });

  it('is ASCII-safe JSON and stays small', () => {
    const json = JSON.stringify({ v: 1, entries });
    expect(json.length).toBeLessThan(90_000);
  });

  // The hub row anchors in HUBS must match the arrays the hub pages render. Both hubs and
  // this index read their row lists from the hubs' shared config (W2-SCEN).
  const hubSource = (name: string) => readFileSync(join(ROOT, 'src', 'pages', 'scenarios', `${name}.astro`), 'utf8');
  it('hub row anchors match the hub pages (drift fails here)', () => {
    expect([...HUBS.ukTakeHome.salaries]).toEqual(UK_SALARIES);
    expect([...HUBS.usTakeHome.salaries]).toEqual(US_SALARIES);
    expect([...HUBS.mortgage.amounts]).toEqual(MORTGAGE_AMOUNTS);
    expect([...HUBS.investment.monthly]).toEqual(INVEST_MONTHLY_AMOUNTS);
    expect([...HUBS.investment.lumpSums]).toEqual(INVEST_LUMP_SUMS);
    // And the anchor formats the hubs use (row id = kAnchor(value), investment rows by value)
    expect(kAnchor(50000)).toBe('50k');
    expect(hubSource('uk-take-home-pay')).toContain('id: kAnchor(salary)');
    expect(hubSource('us-take-home-pay')).toContain("id: year === mainYear ? kAnchor(salary) : undefined");
    expect(hubSource('mortgage-payments-by-amount')).toContain('id: kAnchor(amount)');
    expect(hubSource('investment-growth')).toContain('const id = `${monthly}-per-month`');
    expect(hubSource('investment-growth')).toContain('const id = `${principal}`');
  });
});

describe('acceptance queries (plan HO-5)', () => {
  it('"take home pay" -> a salary take-home calculator, region-aware', () => {
    expect(['/tools/income-and-planning/salary-uk/', '/tools/income-and-planning/salary-us/']).toContain(top('take home pay').u);
    expect(top('take home pay', 'UK').u).toBe('/tools/income-and-planning/salary-uk/');
    expect(top('take home pay', 'US').u).toBe('/tools/income-and-planning/salary-us/');
  });
  it('"compress pdf" -> PDF Compress', () => {
    expect(top('compress pdf').u).toBe('/tools/file-tools/pdf-compress/');
    expect(top('pdf compress').u).toBe('/tools/file-tools/pdf-compress/');
  });
  it('"isa" -> an ISA comparison, ISA vs GIA first', () => {
    expect(top('isa').u).toBe('/comparisons/isa-vs-general-investment/');
    expect(urls('isa').slice(0, 5).every((u) => /isa/.test(u))).toBe(true);
  });
  it('"401k" -> the retirement savings calculator, then 401(k) articles', () => {
    expect(top('401k').u).toBe('/tools/income-and-planning/retirement-savings/');
    expect(urls('401k').slice(1, 4).some((u) => u.includes('401k'))).toBe(true);
    expect(top('401(k)').u).toBe('/tools/income-and-planning/retirement-savings/');
  });
});

describe('other real queries from the review', () => {
  const cases: Array<[string, RegExp]> = [
    ['net pay', /salary-(uk|us)\/$/],
    ['paycheck', /salary-us\/$/],
    ['paye', /salary-uk\/$/],
    ['stamp duty', /stamp-duty\/$/],
    ['sdlt', /stamp-duty\/$/],
    ['cgt', /capital-gains-tax\/$/],
    ['heic', /heic-to-jpg\/$/],
    ['iphone photo', /heic-to-jpg\/$/],
    ['ltv', /mortgage-(payment|affordability)\/$/],
    ['scenarios', /^\/scenarios\/$/],
    ['mortgage', /mortgage-payment\/$/],
    ['favicon', /png-to-ico\/$/],
    ['take-home', /salary-(uk|us)\/$/],
    ['uk salary', /salary-uk\/$/],
    ['us salary', /salary-us\/$/],
    ['compound interest', /compound-interest\/$/],
    ['rent or buy', /rent-vs-buy\/$/],
  ];
  for (const [q, re] of cases) {
    it(`"${q}"`, () => {
      expect(top(q)?.u).toMatch(re);
    });
  }

  it('salary amounts land on the hub row or scenario for that salary', () => {
    const r = searchIndex(index, '50k salary uk', {});
    expect(r[0].u).toMatch(/50k|uk-take-home-pay\/#50k/);
    expect(r.some((e) => e.u === '/scenarios/uk-take-home-pay/#50k')).toBe(true);
    expect(searchIndex(index, '$80,000 after tax', { region: 'US' }).some((e) => e.u === '/scenarios/us-take-home-pay/#80k')).toBe(true);
    expect(searchIndex(index, '300k mortgage', {}).some((e) => e.u === '/scenarios/mortgage-payments-by-amount/#300k')).toBe(true);
  });

  it('garbage returns nothing rather than noise', () => {
    expect(searchIndex(index, 'zzqx', {})).toEqual([]);
    expect(searchIndex(index, '   ', {})).toEqual([]);
  });

  it('labels results by kind', () => {
    expect(resultLabel({ k: 'tool', u: '/tools/file-tools/pdf-compress/' })).toBe('File tool');
    expect(resultLabel({ k: 'tool', u: '/tools/utility/qr-code/' })).toBe('Tool');
    expect(resultLabel({ k: 'tool', u: '/tools/debt-and-loans/mortgage-payment/' })).toBe('Calculator');
    expect(resultLabel({ k: 'row', u: '/x/#1' })).toBe('Answer');
  });
});

// W3-SEARCH (session 9, external review 1C). Live evidence, 14 Dec 2026, UK selected: "pay rise" led with
// the 100k childcare cliff and showed the 40k to 50k worked example second. Scenario titles are number-led,
// so an article with the words in its headline beat the page that answers the question. The fix is the
// pay-rise synonym class, curated scenario aliases and the whole-query alias bonus (search-index.ts).
describe('pay rise queries (W3-SEARCH)', () => {
  const UK_RISE = '/scenarios/pay-rise-shock-uk/';
  const US_RAISE = '/scenarios/pay-rise-shock-us/';
  const CHILDCARE = '/scenarios/100k-childcare-cliff-uk/';

  for (const q of ['pay rise', 'payrise', 'pay increase', 'salary increase', 'Pay Rise', 'UK pay rise', 'a pay rise']) {
    it(`UK visitor: "${q}" leads with the UK 40k to 50k worked example`, () => {
      expect(urls(q, 'UK')[0]).toBe(UK_RISE);
    });
  }

  it('the childcare cliff is still found for "pay rise", after the worked example', () => {
    const r = urls('pay rise', 'UK');
    expect(r).toContain(CHILDCARE);
    expect(r.indexOf(CHILDCARE)).toBeGreaterThan(r.indexOf(UK_RISE));
  });

  for (const q of ['pay rise', 'payrise', 'pay increase', 'salary increase']) {
    it(`US visitor: "${q}" does not lead with a UK-only page (the US raise page exists)`, () => {
      expect(urls(q, 'US')[0]).toBe(US_RAISE);
    });
  }

  it('no region known (EEA or other): "pay rise" still leads with a pay-rise worked example, not the childcare cliff', () => {
    expect([UK_RISE, US_RAISE]).toContain(urls('pay rise')[0]);
    expect(urls('pay rise').slice(0, 2).sort()).toEqual([UK_RISE, US_RAISE].sort());
  });

  it('"raise" and "pay raise" keep the US worked example first, whichever region is selected', () => {
    for (const region of ['UK', 'US', undefined]) {
      expect(urls('raise', region)[0]).toBe(US_RAISE);
      expect(urls('pay raise', region)[0]).toBe(US_RAISE);
    }
  });

  it('the neighbouring queries from the review keep their first result', () => {
    // 50k after tax: the UK 50k page (UK selected, or nothing selected)
    expect(urls('50k after tax', 'UK')[0]).toBe('/scenarios/50k-salary-uk-take-home/');
    expect(urls('50k after tax')[0]).toBe('/scenarios/50k-salary-uk-take-home/');
    // 100k childcare: the childcare cliff, with or without the pound sign, in either region
    for (const q of ['100k childcare', '\u00a3100k childcare', '100k childcare cliff']) {
      expect(urls(q, 'UK')[0]).toBe(CHILDCARE);
      expect(urls(q, 'US')[0]).toBe(CHILDCARE);
    }
  });

  it('the pay-rise class is directional: bare "rise" or "increase" is not rewritten', () => {
    const q = parseQuery('pay rise');
    expect(q.concepts).toHaveLength(1);
    expect(q.concepts[0]).toEqual(expect.arrayContaining(['pay rise', 'payrise', 'pay increase', 'salary increase']));
    expect(q.concepts[0]).not.toContain('raise');
    expect(parseQuery('raise').concepts).toEqual([['raise']]);
  });

  it('a curated alias only outranks a headline mention for a whole-query match', () => {
    // "pay rise take home" is a longer question: no alias bonus, so ranking stays word based
    expect(urls('pay rise take home', 'UK')).toContain(UK_RISE);
  });

  // Review of W3-SEARCH: the first version gave EVERY curated alias (TOOL_TAGS too) the whole-query bonus, which
  // re-ordered unrelated queries. The bonus is for scenario aliases only; these queries must keep their old leaders.
  it('tool aliases get no whole-query bonus: unrelated queries keep their leaders', () => {
    const MORT_AFFORD = '/tools/debt-and-loans/mortgage-affordability/';
    for (const q of ['how much house', 'house']) {
      expect(urls(q, 'US')[0], `US "${q}"`).toBe(MORT_AFFORD);
      expect(urls(q)[0], `no region "${q}"`).toBe(MORT_AFFORD);
    }
    for (const q of ['savings', 'saving']) {
      for (const region of ['UK', 'US', undefined]) {
        expect(urls(q, region)[0], `"${q}" ${region}`).toBe('/tools/saving-and-growth/savings-goal/');
      }
    }
    for (const region of ['UK', 'US', undefined]) {
      expect(urls('jpg', region)[0], `jpg ${region}`).toBe('/tools/file-tools/image-compressor/');
    }
  });

  it('take home pay: own calculator first, then own take-home table, before the other region calculator', () => {
    const UK_CALC = '/tools/income-and-planning/salary-uk/';
    const US_CALC = '/tools/income-and-planning/salary-us/';
    const UK_TABLE = '/scenarios/uk-take-home-pay/';
    const US_TABLE = '/scenarios/us-take-home-pay/';
    for (const q of ['take home pay', 'take home', 'paycheck']) {
      const uk = urls(q, 'UK');
      expect(uk[0], `UK "${q}"`).toBe(UK_CALC);
      expect(uk.indexOf(UK_TABLE), `UK "${q}" table above salary-us`).toBeGreaterThan(-1);
      expect(uk.indexOf(UK_TABLE)).toBeLessThan(uk.indexOf(US_CALC));
      const us = urls(q, 'US');
      expect(us[0], `US "${q}"`).toBe(US_CALC);
      expect(us.indexOf(US_TABLE), `US "${q}" table above salary-uk`).toBeGreaterThan(-1);
      expect(us.indexOf(US_TABLE)).toBeLessThan(us.indexOf(UK_CALC));
    }
  });

  it('the result is labelled "Worked example" in both label tables (no new badge variant)', () => {
    expect(resultLabel({ k: 'scenario', u: UK_RISE })).toBe('Worked example');
    const searchUi = readFileSync(join(ROOT, 'src', 'components', 'ui', 'SiteSearch.astro'), 'utf8');
    expect(searchUi).toContain("scenario: 'Worked example'");
    expect(searchUi).not.toContain('Worked answer');
  });
});
