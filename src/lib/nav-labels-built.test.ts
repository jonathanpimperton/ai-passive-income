/**
 * Site menu and header search labels (W3-NAV-LABELS, external review 01 s2), checked in the BUILT
 * homepage (every page carries the same header, so one page is enough). Runs after `npm run build`
 * and skips when dist/ is absent, like the other built-HTML checks.
 *
 * - The Tools menu names the four financial groups by task, on desktop and in the mobile menu. Only
 *   the menu changes: CATEGORIES keeps its names, slugs and URLs.
 * - Mortgage affordability and mortgage payment each carry a plain question wherever the menu lists
 *   them (desktop panel, mobile Popular list, mobile category group).
 * - Retirement tools, comparisons, the answer-table hubs and the calculation-method pages stay linked.
 * - The header search is labelled "Find a calculator" (field, placeholder, narrow-screen button).
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIES, getToolBySlug, getToolPath } from './tools-data';

const PAGE = 'dist/index.html';
const built = existsSync(PAGE);

/** The part of the page from one marker up to the next (the menus nest divs, so markers beat tag matching). */
function slice(html: string, startMarker: string, endMarker?: string): string {
  const a = html.indexOf(startMarker);
  expect(a, `${startMarker} is in the page`).toBeGreaterThan(-1);
  if (!endMarker) return html.slice(a);
  const b = html.indexOf(endMarker, a);
  expect(b, `${endMarker} follows`).toBeGreaterThan(a);
  return html.slice(a, b);
}

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

interface Anchor {
  href: string;
  cls: string;
  /** Visible text of the link, hint included */
  text: string;
  /** Text of the hint span inside the link, or null */
  hint: string | null;
  /** The link's aria-label (its accessible name), or null */
  label: string | null;
}

/** Every <a> in the markup (Astro adds data-astro-* attributes, so attributes are read by name). */
function anchors(html: string): Anchor[] {
  return [...html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: /href="([^"]*)"/.exec(m[1])?.[1] ?? '',
    cls: /class="([^"]*)"/.exec(m[1])?.[1] ?? '',
    text: text(m[2]),
    hint: /<span class="(?:nav|m)-hint"[^>]*>([\s\S]*?)<\/span>/.exec(m[2])?.[1] ?? null,
    label: /aria-label="([^"]*)"/.exec(m[1])?.[1] ?? null,
  }));
}

describe('category names stay as they were (the menu relabels, CATEGORIES does not)', () => {
  it('CATEGORIES labels and slugs are unchanged', () => {
    expect(CATEGORIES['saving-and-growth'].label).toBe('Saving & Growth');
    expect(CATEGORIES['debt-and-loans'].label).toBe('Debt & Loans');
    expect(CATEGORIES['income-and-planning'].label).toBe('Income & Planning');
    expect(CATEGORIES.economic.label).toBe('Tax & Inflation');
    expect(CATEGORIES.economic.slug).toBe('economic');
  });
});

describe.skipIf(!built)('built header and menus', () => {
  const html = built ? readFileSync(PAGE, 'utf8') : '';
  const desktop = built ? slice(html, 'id="nav-panel-tools"', 'id="nav-trigger-guides"') : '';
  const guides = built ? slice(html, 'id="nav-panel-guides"', '<div class="flex items-center gap-1') : '';
  // the dialog's one <nav> (aria-label "Mobile") ends the menu; the page content after it is not part of it
  const mobileMenu = built ? slice(html, 'id="mobile-menu"', '</nav>') : '';

  const GROUPS = ['Savings & investing', 'Borrowing & mortgages', 'Take-home pay & planning', 'Tax & inflation'];

  it('desktop Tools menu headings are task names, in group order, with the file group unchanged', () => {
    const headings = [...desktop.matchAll(/<p class="nav-col-heading"[^>]*>(.*?)<\/p>/g)].map((m) => text(m[1]));
    expect(headings).toEqual([...GROUPS, 'File & developer tools']);
    for (const old of ['Saving & Growth', 'Debt & Loans', 'Income & Planning', 'Tax & Inflation']) {
      expect(text(desktop)).not.toContain(old);
    }
  });

  it('mobile menu groups use the same names; utility and file groups keep theirs', () => {
    const buttons = [...mobileMenu.matchAll(/<button[^>]*class="m-group-btn"[^>]*>\s*<span[^>]*>(.*?)<\/span>/g)].map((m) => text(m[1]));
    expect(buttons).toEqual([...GROUPS, CATEGORIES.utility.label, CATEGORIES['file-tools'].label]);
  });

  it('keeps "View all N tools" (desktop), "All tools" (header) and "All N tools" (mobile)', () => {
    expect(text(desktop)).toMatch(/View all \d+ tools/);
    expect(text(mobileMenu)).toMatch(/All \d+ tools/);
    expect(anchors(html).some((a) => a.href === '/tools/' && a.text === 'All tools')).toBe(true);
  });

  describe('mortgage questions', () => {
    const QUESTIONS: Array<[string, string, string]> = [
      ['mortgage-affordability', 'Mortgage Affordability', 'How much can I borrow?'],
      ['mortgage-payment', 'Mortgage Payment', 'What will I pay each month?'],
    ];
    for (const [slug, name, question] of QUESTIONS) {
      const href = getToolPath(getToolBySlug(slug)!);
      it(`${name}: "${question}" under the name in the desktop panel`, () => {
        const links = anchors(desktop).filter((a) => a.href === href);
        expect(links).toHaveLength(1);
        expect(links[0].text).toBe(`${name} ${question}`);
        expect(links[0].hint).toBe(question);
        // the accessible name keeps a colon right after the tool name ("Name: question", not "Name question")
        expect(links[0].label).toBe(`${name}: ${question}`);
      });
      it(`${name}: the same question in the mobile Popular list and its category group`, () => {
        const links = anchors(mobileMenu).filter((a) => a.href === href);
        expect(links).toHaveLength(2);
        for (const l of links) {
          expect(l.text).toBe(`${name} ${question}`);
          expect(l.hint).toBe(question);
          expect(l.label).toBe(`${name}: ${question}`);
        }
      });
    }

    it('no other tool gets a question, and it is small secondary text, not a badge', () => {
      const withHint = [...anchors(desktop), ...anchors(mobileMenu)].filter((a) => a.hint !== null);
      expect(withHint).toHaveLength(1 + 2 + 2 + 1);
      expect(withHint.every((a) => a.label?.endsWith(`: ${a.hint}`))).toBe(true);
      expect(html).not.toMatch(/class="(?:nav|m)-hint[^"]*badge/);
    });
  });

  describe('everything stays reachable', () => {
    for (const slug of ['retirement-savings', 'retirement-contribution', 'retirement-age']) {
      const href = getToolPath(getToolBySlug(slug)!);
      it(`retirement tool ${slug} is in the desktop menu and the mobile menu`, () => {
        expect(anchors(desktop).some((a) => a.href === href)).toBe(true);
        expect(anchors(mobileMenu).some((a) => a.href === href)).toBe(true);
      });
    }

    it('desktop Guides menu links the answer tables, comparisons and calculation methods', () => {
      const hrefs = anchors(guides).map((a) => a.href);
      for (const href of [
        '/scenarios/uk-take-home-pay/', '/scenarios/us-take-home-pay/', '/scenarios/mortgage-payments-by-amount/',
        '/scenarios/investment-growth/', '/scenarios/', '/comparisons/', '/comparisons/pension-vs-isa-uk/',
        '/how-we-calculate/salary-uk/', '/how-we-calculate/salary-us/', '/how-we-calculate/mortgage-payment/',
        '/how-we-calculate/compound-interest/', '/author/',
      ]) {
        expect(hrefs, href).toContain(href);
      }
    });

    it('mobile menu links the take-home tables, scenarios, comparisons, a calculation method and the author', () => {
      const hrefs = anchors(mobileMenu).map((a) => a.href);
      for (const href of [
        '/scenarios/uk-take-home-pay/', '/scenarios/us-take-home-pay/', '/scenarios/', '/comparisons/',
        '/how-we-calculate/salary-uk/', '/author/',
      ]) {
        expect(hrefs, href).toContain(href);
      }
    });
  });

  describe('header search', () => {
    it('the field is labelled "Find a calculator" (placeholder and accessible label)', () => {
      expect(html).toMatch(/<label for="site-search-input" class="sr-only"[^>]*>Find a calculator<\/label>/);
      const input = /<input[^>]*id="site-search-input"[^>]*>/.exec(html)?.[0] ?? '';
      expect(input).toContain('placeholder="Find a calculator"');
    });
    it('the narrow-screen button has the same name', () => {
      const toggle = /<button[^>]*data-search-toggle[^>]*>/.exec(html)?.[0] ?? '';
      expect(toggle).toContain('aria-label="Find a calculator"');
      expect(html).not.toContain('aria-label="Search"');
    });
  });
});
