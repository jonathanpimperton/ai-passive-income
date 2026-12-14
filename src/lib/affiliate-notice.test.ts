/**
 * W3-AFF-NOTICE (session 9, external review): the "may be affiliate links" notice above a
 * calculator appears only when a link on the page is PAID (a tracked partner). Pages whose
 * provider cards are all unpaid (salary-uk: "We are not paid for these links") carry no top
 * notice and show the reader's next calculation before the cards. FTC rule kept: a page
 * WITH a paid link has a clear disclosure before the first paid link.
 *
 * The pure part runs over the real tool frontmatter. The built-HTML part needs dist/
 * (run after `npm run build`); it skips when dist/ is absent, like the hub spot-checks.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AFFILIATE_PARTNERS, partnersForPage, pageHasPaidLink } from './affiliate-data';
import { resolveInlineAffiliate, INLINE_AFFILIATE_TOOLS } from '../components/ui/ResultAffiliate';

const ROOT = resolve(__dirname, '..', '..');
const TOOLS_DIR = join(ROOT, 'src', 'data', 'tools');

function frontmatterPrograms(slug: string): string[] {
  const md = readFileSync(join(TOOLS_DIR, `${slug}.md`), 'utf8');
  const block = md.match(/^affiliatePrograms:[ \t]*\r?\n((?:[ \t]+-[^\n]*\n)*)/m);
  if (!block) return [];
  return [...block[1].matchAll(/-\s*"?([^"\r\n]+?)"?\s*$/gm)].map((m) => m[1]);
}
const hasAffiliateContext = (slug: string) => /^affiliateContext:/m.test(readFileSync(join(TOOLS_DIR, `${slug}.md`), 'utf8'));
const toolSlugs = readdirSync(TOOLS_DIR).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
const trackedIds = Object.values(AFFILIATE_PARTNERS).filter((p) => p.tracked).map((p) => p.id);

describe('pageHasPaidLink', () => {
  it('is false when every listed partner is unpaid, true when one is tracked', () => {
    expect(pageHasPaidLink(['Nutmeg'], 'salary-uk')).toBe(false);
    expect(pageHasPaidLink(['Betterment', 'Wealthfront'], 'compound-interest')).toBe(false);
    expect(pageHasPaidLink(['NordPass'], 'password-generator')).toBe(true);
    expect(pageHasPaidLink(['Betterment', 'NordVPN'], 'compound-interest')).toBe(true);
    expect(pageHasPaidLink([], 'salary-uk')).toBe(false);
    expect(pageHasPaidLink(undefined, 'salary-uk')).toBe(false);
  });

  it('a retired partner id in frontmatter is ignored, not a paid link', () => {
    expect(pageHasPaidLink(['LendingClub', 'Marcus'], 'compound-interest')).toBe(false);
  });

  it('UK salary (the review page): not paid, so no top notice', () => {
    expect(frontmatterPrograms('salary-uk')).toContain('Nutmeg');
    expect(hasAffiliateContext('salary-uk')).toBe(true);
    expect(pageHasPaidLink(frontmatterPrograms('salary-uk'), 'salary-uk')).toBe(false);
  });

  it('exactly the password generator and the QR code page list a paid partner today', () => {
    const paid = toolSlugs.filter((s) => pageHasPaidLink(frontmatterPrograms(s), s));
    expect(paid.sort()).toEqual(['password-generator', 'qr-code']);
    expect(trackedIds.sort()).toEqual(['NordPass', 'NordVPN']);
  });

  it('no inline (results panel) card on a page is paid unless the page itself shows the notice', () => {
    // ToolPageLayout counts inline cards too. This pins the data it reads: when a tracked
    // partner is ever added to ResultAffiliate, the page's top notice appears with it.
    for (const slug of INLINE_AFFILIATE_TOOLS) {
      for (const region of ['US', 'UK', 'EU'] as const) {
        const inline = resolveInlineAffiliate(slug, region);
        if (inline?.partner.tracked) {
          expect(inline.disclosure, `${slug}/${region}`).toMatch(/Affiliate link/);
        } else if (inline) {
          expect(inline.disclosure, `${slug}/${region}`).toMatch(/We are not paid for this link/);
        }
      }
    }
  });

  it('the provider cards of a page without a paid link say so themselves', () => {
    const src = readFileSync(join(ROOT, 'src', 'components', 'ui', 'AffiliateLinks.astro'), 'utf8');
    expect(src).toContain('We are not paid for these links.');
    // risk notes are built into the same line, whichever partners are listed
    expect(src).toContain('...warnings');
    expect(partnersForPage(['Nutmeg'], 'salary-uk').some((p) => p.tracked)).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Built HTML                                                          */
/* ------------------------------------------------------------------ */

const DIST = join(ROOT, 'dist');
const built = existsSync(join(DIST, 'tools', 'income-and-planning', 'salary-uk', 'index.html'));

function htmlFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) htmlFiles(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}
const page = (rel: string) => readFileSync(join(DIST, rel, 'index.html'), 'utf8');
const BANNER = /<p class="affiliate-disclosure\b/;
const PAID_URLS = Object.values(AFFILIATE_PARTNERS).filter((p) => p.tracked).map((p) => p.url);
/** Index of the first paid (tracked) partner link in a built page, or -1. HTML may escape & as &#38; or &amp;. */
function firstPaidIndex(html: string): number {
  const found = PAID_URLS.flatMap((u) => [u, u.replace(/&/g, '&#38;'), u.replace(/&/g, '&amp;')].map((v) => html.indexOf(v))).filter((i) => i >= 0);
  return found.length ? Math.min(...found) : -1;
}

describe.skipIf(!built)('built pages: affiliate notice (W3-AFF-NOTICE)', () => {
  it('salary-uk (no paid link) has no top notice and says the cards are unpaid', () => {
    const html = page('tools/income-and-planning/salary-uk');
    expect(html).not.toMatch(BANNER);
    expect(html).not.toContain('may be affiliate links');
    expect(html).toContain('We are not paid for these links.');
    expect(html).not.toContain('go.nordpass.io');
  });

  it('salary-uk: the next calculation (Related calculators) comes before the provider cards, and only once', () => {
    const html = page('tools/income-and-planning/salary-uk');
    const related = html.indexOf('data-related-before-cards');
    const cards = html.indexOf('class="affiliate-box');
    expect(related).toBeGreaterThan(-1);
    expect(cards).toBeGreaterThan(related);
    expect((html.match(/>Related (calculators|tools)</g) ?? []).length).toBe(1);
    // and both come after the calculator island, before the How-it-works tabs
    expect(related).toBeGreaterThan(html.indexOf('data-calc-section'));
    expect(cards).toBeLessThan(html.indexOf('id="tool-tabs-container"'));
  });

  it('password generator and QR code (NordPass, NordVPN: paid) keep the notice, before the first paid link', () => {
    for (const rel of ['tools/utility/password-generator', 'tools/utility/qr-code']) {
      const html = page(rel);
      const banner = html.search(BANNER);
      const firstPaid = firstPaidIndex(html);
      expect(banner, rel).toBeGreaterThan(-1);
      expect(firstPaid, `${rel}: paid link present`).toBeGreaterThan(-1);
      expect(banner, rel).toBeLessThan(firstPaid);
      expect(html, rel).toContain('Affiliate link');
      // a paid page keeps its existing order: no Related block ahead of the cards
      expect(html, rel).not.toContain('data-related-before-cards');
    }
  });

  it('the banner appears on a built tool page if and only if the page has a paid link', () => {
    const dirs = htmlFiles(join(DIST, 'tools'));
    expect(dirs.length).toBeGreaterThan(30);
    for (const file of dirs) {
      const html = readFileSync(file, 'utf8');
      const hasPaid = firstPaidIndex(html) >= 0;
      const rel = file.slice(DIST.length + 1);
      if (/^tools[\\/][^\\/]+[\\/]index\.html$/.test(rel) || /^tools[\\/]index\.html$/.test(rel)) continue; // category / index pages
      expect(BANNER.test(html), rel).toBe(hasPaid);
    }
  });

  it('every built page (tools, scenarios, comparisons) discloses before its first paid link', () => {
    for (const file of htmlFiles(DIST)) {
      const html = readFileSync(file, 'utf8');
      const firstPaid = firstPaidIndex(html);
      if (firstPaid < 0) continue;
      const before = html.slice(0, firstPaid);
      expect(/pay us a commission|may earn a commission|affiliate links?\b/i.test(before), file.slice(DIST.length + 1)).toBe(true);
    }
  });

  it('risk notes stay: investing pages keep capital at risk, mortgage pages keep the repossession warning', () => {
    expect(page('tools/income-and-planning/salary-uk')).toContain('Capital at risk');
    expect(page('tools/debt-and-loans/mortgage-payment')).toContain('Your home may be repossessed');
    expect(page('tools/saving-and-growth/compound-interest')).toContain('Capital at risk');
  });
});
