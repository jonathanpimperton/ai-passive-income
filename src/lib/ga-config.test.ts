import { describe, it, expect } from 'vitest';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * W3-GA-URL: the page_location and page_referrer the consent loader gives GA4.
 * Runs the real loader script (extracted from BaseLayout.astro) against a fake
 * page and reads what it passes to gtag('config', ...).
 */
const LAYOUT = readFileSync(resolve(__dirname, '../layouts/BaseLayout.astro'), 'utf8');
const EXPRESSION = /const CONSENT_JS =([\s\S]*?);\r?\n---/.exec(LAYOUT)?.[1];

interface Page {
  href: string;
  referrer?: string;
  region?: string;
  choice?: string;
}

function runLoader(page: Page): { config: Record<string, unknown> | null; entries: unknown[][]; scripts: string[] } {
  if (!EXPRESSION) throw new Error('CONSENT_JS not found in BaseLayout.astro');
  const source = new Function('GA_ID', 'noAnalytics', `return (${EXPRESSION})`)('G-TEST', false) as string;
  if (typeof source !== 'string' || source.length < 100) throw new Error('CONSENT_JS did not evaluate to a script');
  const url = new URL(page.href);
  const scripts: string[] = [];
  const store = new Map<string, string>();
  if (page.choice) store.set('calcrun-cookie-consent', page.choice);
  // The page's global object is the window: `window.gtag = ...` must be callable as `gtag(...)`
  const window: Record<string, unknown> = {
    calcrunRegion: page.region ?? 'UK',
    location: { href: url.href, search: url.search, pathname: url.pathname, hostname: url.hostname },
    document: {
      referrer: page.referrer ?? '',
      cookie: '',
      head: { appendChild: (s: { src: string }) => scripts.push(s.src) },
      createElement: () => ({}),
    },
    calcrunStore: { get: (k: string) => store.get(k) ?? null, set: (k: string, v: string) => store.set(k, v) },
    URL,
    URLSearchParams,
    encodeURIComponent,
  };
  window.window = window;
  window.self = window;
  window.top = window;
  vm.runInNewContext(source, window);
  const entries = ((window.dataLayer ?? []) as ArrayLike<unknown>[]).map((a) => Array.from(a));
  const config = entries.find((e) => e[0] === 'config');
  return { config: config ? (config[2] as Record<string, unknown>) : null, entries, scripts };
}

describe('GA4 page_location and page_referrer (W3-GA-URL)', () => {
  it('sends origin + path only: no fragment, no query', () => {
    const { config } = runLoader({ href: 'https://www.calcrun.com/tools/income-and-planning/salary-uk/?salary=41237&gclid=abc#fx-salary=41237' });
    expect(config?.page_location).toBe('https://www.calcrun.com/tools/income-and-planning/salary-uk/');
  });

  it('keeps utm_* params and nothing else', () => {
    const { config } = runLoader({
      href: 'https://www.calcrun.com/tools/x/?utm_source=reddit&salary=41237&UTM_Medium=post&fbclid=1&utm_campaign=a%20b#faq',
    });
    expect(config?.page_location).toBe('https://www.calcrun.com/tools/x/?utm_source=reddit&UTM_Medium=post&utm_campaign=a%20b');
  });

  it('sanitises a same-site referrer, so a query on the previous page never reaches GA4', () => {
    const { config } = runLoader({
      href: 'https://www.calcrun.com/about/',
      referrer: 'https://www.calcrun.com/tools/x/?salary=41237&utm_source=reddit',
    });
    expect(config?.page_referrer).toBe('https://www.calcrun.com/tools/x/?utm_source=reddit');
  });

  it('sanitises an external referrer to its path (the source host is all attribution needs)', () => {
    const { config } = runLoader({ href: 'https://www.calcrun.com/', referrer: 'https://www.google.com/search?q=my+salary+41237+after+tax' });
    expect(config?.page_referrer).toBe('https://www.google.com/search');
  });

  it('leaves page_referrer unset when there is no referrer, rather than sending an empty override', () => {
    const { config } = runLoader({ href: 'https://www.calcrun.com/' });
    expect(config).not.toBeNull();
    expect('page_referrer' in (config as object)).toBe(false);
    expect(config?.page_location).toBe('https://www.calcrun.com/');
  });

  it('keeps the privacy settings and loads gtag.js with the stream id', () => {
    const { config, scripts } = runLoader({ href: 'https://www.calcrun.com/' });
    expect(config?.allow_google_signals).toBe(false);
    expect(config?.allow_ad_personalization_signals).toBe(false);
    expect(scripts).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TEST']);
  });

  it('does not configure or load anything when the visitor declined or the EEA has not accepted', () => {
    for (const page of [{ href: 'https://www.calcrun.com/', choice: 'declined' }, { href: 'https://www.calcrun.com/', region: 'EEA' }]) {
      const { config, scripts } = runLoader(page);
      expect(config).toBeNull();
      expect(scripts).toEqual([]);
    }
  });
});
