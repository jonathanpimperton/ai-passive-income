/**
 * W3-NAV-LABELS (external review 01 s2; plan-2026-11 Section 0, session 9).
 *
 * - "Mortgage market" label and a rules line that follows the selection, on mortgage affordability
 *   and rent vs buy, in all three regions; every other calculator keeps "Display currency".
 * - The homepage take-home preview carries the method link, the rates' source (HMRC, or IRS and SSA) and
 *   their last-checked date.
 * - 320 px: every control on the homepage first screen, and every control in each open question of
 *   the preview, lies inside document.documentElement.clientWidth and is not cut off by an
 *   overflow-hidden ancestor, at 320, 360 and 390 px, with and without the cookie notice.
 *   (body.scrollWidth stays equal to the viewport even when a control is clipped, so the old
 *   horizontal-overflow checks could not see it.)
 * - The mobile accordion keeps an opened question below the site header even when the collapse of
 *   the question above it runs late (a fixed 360 ms check used to miss that).
 * - Menus: the group names, the mortgage questions, the keyboard (Enter/Space open, Escape closes,
 *   focus returns to the trigger) and the "Find a calculator" search on desktop and phone.
 *
 * Runs against a built preview or the dev server. GA and /api are blocked in every context.
 */
import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { UK_RATES_LAST_CHECKED } from '../src/lib/uk-rates';
import { getUsRates, US_DEFAULT_TAX_YEAR } from '../src/lib/us-rates';

const GA = /(googletagmanager|google-analytics|analytics\.google|doubleclick)\.(com|net)/;

test.use({ timezoneId: 'America/New_York', locale: 'en-US' });

async function prepare(context: BrowserContext, opts: { cookieChoice?: boolean; currency?: string } = {}) {
  await context.route(GA, (r) => r.abort());
  await context.route(/\/api\//, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await context.addInitScript(
    ({ cookieChoice, currency }: { cookieChoice: boolean; currency?: string }) => {
      try {
        if (cookieChoice) localStorage.setItem('calcrun-cookie-consent', 'accepted');
        localStorage.setItem('calcrun.introSeen', '1');
        sessionStorage.setItem('calcrun.introSeen', '1');
        if (currency) localStorage.setItem('calcrun.currency', currency);
      } catch {
        /* storage may be unavailable */
      }
    },
    { cookieChoice: opts.cookieChoice !== false, currency: opts.currency },
  );
}

/** The island that contains `selector` has hydrated (Astro drops `ssr` once React owns it). */
async function islandHydrated(page: Page, selector: string) {
  await page.waitForFunction(
    (sel: string) => {
      const el = document.querySelector(sel);
      const island = el?.closest('astro-island');
      return !!el && !!island && !island.hasAttribute('ssr') && Object.keys(el).some((k) => k.startsWith('__reactFiber$'));
    },
    selector,
    { timeout: 30000 },
  );
}

const formatChecked = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${months[m - 1]} ${y}`;
};

/* ── "Mortgage market" selector ─────────────────────────────── */

const MARKET_TOOLS = [
  {
    name: 'mortgage affordability',
    path: '/tools/debt-and-loans/mortgage-affordability/',
    notes: {
      USD: 'US rules: front-end and back-end debt-to-income limits (28/36 by default).',
      GBP: 'UK rules: an income multiple (4.5x by default) and a lender stress test on the payment.',
      EUR: 'Euro area rules: a single limit on loan and debt payments (36% of gross income by default).',
    },
  },
  {
    name: 'rent vs buy',
    path: '/tools/debt-and-loans/rent-vs-buy/',
    notes: {
      USD: 'US rules: mortgage interest and property tax save tax only if itemising beats the standard deduction.',
      GBP: 'UK rules: no mortgage interest tax relief is modelled, and buying and selling costs start at zero, so add stamp duty and fees.',
      EUR: 'Euro area rules: no mortgage interest tax relief is modelled, and buying and selling costs start at zero, so add your own.',
    },
  },
] as const;

for (const tool of MARKET_TOOLS) {
  test(`${tool.name}: "Mortgage market" label with a rules line that follows the selection`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(tool.path);
    await islandHydrated(page, '[role="group"][aria-labelledby]');

    const group = page.getByRole('group', { name: 'Mortgage market' });
    await expect(group).toBeVisible();
    // The old label is gone from this tool, the visible text is the accessible name.
    await expect(page.getByText('Display currency')).toHaveCount(0);

    const note = async () => {
      const id = await group.getAttribute('aria-describedby');
      expect(id, 'the group is described by the rules line').toBeTruthy();
      return (await page.locator(`[id="${id}"]`).innerText()).trim();
    };

    for (const [code, symbol] of [['GBP', '£'], ['EUR', '€'], ['USD', '$']] as const) {
      await group.getByRole('button', { name: `${symbol} ${code}` }).click();
      await expect(group.getByRole('button', { name: `${symbol} ${code}` })).toHaveAttribute('aria-pressed', 'true');
      for (const other of ['USD', 'GBP', 'EUR'].filter((c) => c !== code)) {
        await expect(group.getByRole('button', { name: new RegExp(`${other}$`) })).toHaveAttribute('aria-pressed', 'false');
      }
      await expect.poll(note).toBe(tool.notes[code]);
    }
  });

  test(`${tool.name}: the rules line is visible, short and keeps clear of the inputs at 390px`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(tool.path);
    await islandHydrated(page, '[role="group"][aria-labelledby]');
    const group = page.getByRole('group', { name: 'Mortgage market' });
    const id = await group.getAttribute('aria-describedby');
    const note = page.locator(`[id="${id}"]`);
    await expect(note).toBeVisible();
    const box = (await note.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}

test('other calculators keep the plain "Display currency" selector', async ({ page, context }) => {
  await prepare(context);
  for (const path of [
    '/tools/saving-and-growth/compound-interest/',
    '/tools/debt-and-loans/mortgage-payment/',
  ]) {
    await page.goto(path);
    await islandHydrated(page, 'astro-island button[aria-pressed]');
    await expect(page.getByText('Display currency')).toBeVisible();
    await expect(page.getByText('Mortgage market', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Mortgage market' })).toHaveCount(0);
  }
});

/* ── Homepage preview: proof beside the take-home figure ──────── */

async function openTakeHomePanel(page: Page) {
  if ((page.viewportSize()?.width ?? 1280) >= 1024) {
    await page.getByRole('tab', { name: /take-home pay/i }).click();
    return page.locator('#engine-panel');
  }
  const button = page.locator('#engine-mobile-tab-3');
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  return page.locator('#engine-mobile-panel-3');
}

for (const width of [1363, 390]) {
  test(`homepage preview: method link, source and last-checked date beside the take-home figure at ${width}px`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width, height: width > 1000 ? 936 : 844 });
    await page.goto('/');
    await islandHydrated(page, '#engine-panel, #engine-mobile-panel-0');

    const panel = await openTakeHomePanel(page);
    const proof = panel.locator('[data-engine-proof]');
    await expect(proof).toBeVisible();
    await expect(proof.getByRole('link', { name: 'How this is calculated' })).toHaveAttribute('href', '/how-we-calculate/salary-us/');
    // The source and the date: the US publishers, and the rates module's date formatted from the string (never typed in the component)
    await expect(proof).toContainText('Source: IRS and SSA');
    await expect(proof).toContainText(`Rates last checked ${formatChecked(getUsRates(US_DEFAULT_TAX_YEAR).lastChecked)}`);
    // no-break spaces inside the name keep "IRS and SSA" on one line at 320 px
    await expect(proof).toHaveText(/^How this is calculated · Source: IRS\u00a0and\u00a0SSA · Rates last checked \d{1,2} \w+ \d{4}$/);

    // The figure the proof sits beside keeps equal weight: monthly and annual are both still there
    await expect(panel.locator('[data-engine-net="monthly"]')).toBeVisible();
    await expect(panel.locator('[data-engine-net="annual"]')).toBeVisible();

    // The UK button switches the link, the source and the date to the UK rates
    await panel.getByRole('button', { name: 'UK', exact: true }).click();
    await expect(proof.getByRole('link', { name: 'How this is calculated' })).toHaveAttribute('href', '/how-we-calculate/salary-uk/');
    await expect(proof).toContainText('Source: HMRC');
    await expect(proof).not.toContainText('IRS');
    await expect(proof).toContainText(`Rates last checked ${formatChecked(UK_RATES_LAST_CHECKED)}`);

    // The link goes to the method page
    await proof.getByRole('link', { name: 'How this is calculated' }).click();
    await expect(page).toHaveURL(/\/how-we-calculate\/salary-uk\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/how we calculate/i);
  });
}

/* ── 320 px fit: nothing is cut off by the viewport or an overflow-hidden ancestor ───── */

interface Cut {
  control: string;
  left: number;
  right: number;
  limit: number;
  by: string;
}

/**
 * Visible controls in `scopeSelector` (or the page) that start inside the first `maxTop` px (or all
 * of them when maxTop is null) and are cut off: outside the viewport width, or outside an ancestor
 * that clips horizontally (overflow hidden or clip).
 */
async function cutOffControls(page: Page, scopeSelector: string | null, maxTop: number | null): Promise<{ checked: number; cut: Cut[] }> {
  return page.evaluate(
    ({ scopeSelector, maxTop }) => {
      const root: ParentNode = scopeSelector ? document.querySelector(scopeSelector)! : document;
      const clientWidth = document.documentElement.clientWidth;
      const controls = Array.from(
        root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [role="tab"], [tabindex]:not([tabindex="-1"])'),
      );
      const cut: { control: string; left: number; right: number; limit: number; by: string }[] = [];
      let checked = 0;
      const name = (el: HTMLElement) =>
        `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className && typeof el.className === 'string' ? `.${el.className.split(/\s+/).slice(0, 2).join('.')}` : ''} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}"`;
      for (const el of controls) {
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) continue; // sr-only, hidden
        if (el.closest('[inert], [hidden], [aria-hidden="true"]')) continue; // collapsed accordion panels, decorative duplicates
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        if (maxTop !== null && r.top >= maxTop) continue;
        checked += 1;
        if (r.left < -0.5) cut.push({ control: name(el), left: r.left, right: r.right, limit: 0, by: 'viewport left' });
        if (r.right > clientWidth + 0.5) cut.push({ control: name(el), left: r.left, right: r.right, limit: clientWidth, by: 'viewport' });
        for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
          const pcs = getComputedStyle(p);
          if (pcs.overflowX === 'hidden' || pcs.overflowX === 'clip') {
            const pr = p.getBoundingClientRect();
            if (r.right > pr.right + 0.5 || r.left < pr.left - 0.5) {
              cut.push({ control: name(el), left: r.left, right: r.right, limit: pr.right, by: `overflow-hidden ancestor ${name(p)}` });
              break;
            }
          }
        }
      }
      return { checked, cut };
    },
    { scopeSelector, maxTop },
  );
}

for (const width of [320, 360, 390]) {
  for (const cookie of ['no notice', 'cookie notice open'] as const) {
    test(`homepage first screen at ${width}px (${cookie}): every control fits inside the viewport width`, async ({ page, context }) => {
      await prepare(context, { cookieChoice: cookie === 'no notice' });
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await islandHydrated(page, '#engine-mobile-panel-0, #engine-panel');
      if (cookie === 'cookie notice open') await expect(page.locator('#cookie-banner')).toBeVisible();

      const { checked, cut } = await cutOffControls(page, null, 800);
      expect(checked, 'the first screen has controls to check').toBeGreaterThan(3);
      expect(cut, JSON.stringify(cut, null, 1)).toEqual([]);
    });
  }

  for (const id of [0, 1, 2, 3]) {
    test(`homepage preview question ${id + 1} at ${width}px: every control, including "Open full calculator", fits`, async ({ page, context }) => {
      await prepare(context);
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await islandHydrated(page, '#engine-mobile-panel-0, #engine-panel');

      const button = page.locator(`#engine-mobile-tab-${id}`);
      if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      const panel = page.locator(`#engine-mobile-panel-${id}`);
      const cta = panel.getByRole('link', { name: 'Open full calculator' });
      await expect(cta).toBeVisible();
      await cta.scrollIntoViewIfNeeded();

      const box = (await cta.boundingBox())!;
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(clientWidth);

      const { checked, cut } = await cutOffControls(page, `#engine-mobile-panel-${id}`, null);
      expect(checked).toBeGreaterThan(2);
      expect(cut, JSON.stringify(cut, null, 1)).toEqual([]);
    });
  }
}

/* ── Mobile accordion: the opened question is brought back into view after the collapse ends ── */

for (const collapseMs of [300, 900]) {
  test(`mobile accordion at 360px: opening take-home leaves its header and figures in view when the collapse takes ${collapseMs} ms`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/');
    await islandHydrated(page, '#engine-mobile-panel-0');
    // A late collapse (a slow or busy device): the check at 360 ms used to run mid-collapse, see the
    // header still low, do nothing, and leave the figure above the top of the screen at the end.
    await page.addStyleTag({ content: `.engine-panel { transition-duration: ${collapseMs}ms !important; }` });

    const header = page.locator('#engine-mobile-tab-3');
    await header.click();
    await expect(header).toHaveAttribute('aria-expanded', 'true');
    // collapse + the smooth scroll that follows it
    await page.waitForTimeout(collapseMs + 1600);

    const top = (await header.boundingBox())!.y;
    expect(top, 'the opened question header is not under the 72px site header').toBeGreaterThanOrEqual(71);
    const monthly = page.locator('#engine-mobile-panel-3 [data-engine-net="monthly"]');
    const annual = page.locator('#engine-mobile-panel-3 [data-engine-net="annual"]');
    for (const fig of [monthly, annual]) {
      const b = (await fig.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(780);
    }
  });
}

test('mobile accordion with reduced motion: the opened question is still brought into view, without a smooth scroll', async ({ page, context }) => {
  await prepare(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await islandHydrated(page, '#engine-mobile-panel-0');
  const header = page.locator('#engine-mobile-tab-3');
  await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(900);
  expect((await header.boundingBox())!.y).toBeGreaterThanOrEqual(71);
  const b = (await page.locator('#engine-mobile-panel-3 [data-engine-net="monthly"]').boundingBox())!;
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height).toBeLessThanOrEqual(780);
});

/**
 * A visitor who scrolls while the question above is still collapsing is never pulled back: the
 * visitor-scroll listeners are attached when the question opens, so the check (the smooth scroll
 * that follows the collapse) is cancelled instead of running after their scroll.
 */
async function openTakeHomeDuringCollapse(page: Page, opts: { via?: 'click' | 'enter'; collapseMs?: number } = {}) {
  const { via = 'click', collapseMs } = opts;
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await islandHydrated(page, '#engine-mobile-panel-0');
  const header = page.locator('#engine-mobile-tab-3');
  await header.scrollIntoViewIfNeeded();
  // the question that is open (the first) collapses when the take-home one opens
  await expect(page.locator('#engine-mobile-tab-0')).toHaveAttribute('aria-expanded', 'true');
  // a slower collapse makes the window the test acts inside wide enough to hit on a busy machine
  if (collapseMs) await page.addStyleTag({ content: `.engine-panel { transition-duration: ${collapseMs}ms !important; }` });
  if (via === 'click') {
    await header.click();
  } else {
    await header.focus();
    await page.keyboard.press('Enter');
  }
  await expect(header).toHaveAttribute('aria-expanded', 'true');
  return header;
}

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/**
 * How far the page may move back up after the visitor scrolled and still count as "not pulled back".
 * The browser's own scroll anchoring moves the page by up to about 50 px while the panel above
 * collapses; the pull-back this guards against is 400 to 1000 px.
 */
const ANCHORING_TOLERANCE = 150;

test('mobile accordion at 360px: a visitor who wheels down during the collapse is not pulled back', async ({ page, context }) => {
  await prepare(context);
  await page.addInitScript(() => {
    (window as unknown as { __wheels: number }).__wheels = 0;
    window.addEventListener('wheel', () => { (window as unknown as { __wheels: number }).__wheels += 1; }, { passive: true });
  });
  await openTakeHomeDuringCollapse(page);
  await page.waitForTimeout(60);
  await page.mouse.wheel(0, 700);
  // the collapse (300 ms) is over; the check would have started its smooth scroll by now
  await page.waitForTimeout(500);
  const afterWheel = await scrollY(page);
  await page.waitForTimeout(2500);
  const settled = await scrollY(page);
  expect(await page.evaluate(() => (window as unknown as { __wheels: number }).__wheels), 'the wheel reached the page').toBeGreaterThan(0);
  expect(settled, `scrollY ${afterWheel} -> ${settled}: the page was pulled back after the visitor scrolled`).toBeGreaterThanOrEqual(afterWheel - ANCHORING_TOLERANCE);
});

test('mobile accordion at 360px: a visitor who presses PageDown during the collapse is not pulled back', async ({ page, context }) => {
  await prepare(context);
  await openTakeHomeDuringCollapse(page);
  await page.waitForTimeout(60);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(500);
  const afterKey = await scrollY(page);
  await page.waitForTimeout(2500);
  expect(await scrollY(page), 'PageDown was not undone').toBeGreaterThanOrEqual(afterKey - ANCHORING_TOLERANCE);
});

test('mobile accordion at 360px: tabbing into the opened panel during the collapse does not cancel the scroll into view', async ({ page, context }) => {
  await prepare(context);
  const header = await openTakeHomeDuringCollapse(page);
  await page.waitForTimeout(60);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(2500);
  expect((await header.boundingBox())!.y, 'the opened question header is below the 72px site header').toBeGreaterThanOrEqual(71);
});

test('mobile accordion at 360px: Space on a button in the opened panel during the collapse does not cancel the scroll into view', async ({ page, context }) => {
  await prepare(context);
  // Space on a button presses it and does not scroll the page, so it is not "the visitor took over"
  const header = await openTakeHomeDuringCollapse(page, { via: 'enter', collapseMs: 900 });
  await page.locator('#engine-mobile-panel-3 button', { hasText: /^UK$/ }).focus();
  await page.keyboard.press('Space');
  // the rest of the 900 ms collapse, then the smooth scroll that follows it
  await page.waitForTimeout(900 + 1600);
  await expect(page.locator('#engine-mobile-panel-3 [data-engine-proof]')).toContainText('Source: HMRC');
  expect((await header.boundingBox())!.y, 'the opened question header is below the 72px site header').toBeGreaterThanOrEqual(71);
});

/* ── Menus ─────────────────────────────────────────────────── */

const GROUPS = ['Savings & investing', 'Borrowing & mortgages', 'Take-home pay & planning', 'Tax & inflation'];

test('desktop Tools menu: task names, mortgage questions, keyboard (Enter and Space open, Escape closes and returns focus)', async ({ page, context }) => {
  await prepare(context);
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const trigger = page.locator('#nav-trigger-tools');
  const panel = page.locator('#nav-panel-tools');
  await trigger.focus();

  for (const key of ['Enter', 'Space']) {
    await page.keyboard.press(key);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    // focus moves into the panel
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#nav-panel-tools'))).toBe(true);

    const headings = await panel.locator('.nav-col-heading').allInnerTexts();
    expect(headings.map((h) => h.trim().toLowerCase())).toEqual([...GROUPS, 'File & developer tools'].map((h) => h.toLowerCase()));

    await expect(panel.getByRole('link', { name: /Mortgage Affordability/ })).toContainText('How much can I borrow?');
    await expect(panel.getByRole('link', { name: /Mortgage Payment/ })).toContainText('What will I pay each month?');
    // each question sits under its own name, not inside another tool's link
    await expect(panel.getByRole('link', { name: /How much can I borrow\?/ })).toHaveCount(1);
    await expect(panel.getByRole('link', { name: /What will I pay each month\?/ })).toHaveCount(1);
    // the accessible name keeps a colon right after the tool name (not "Mortgage Payment What will ..." or "Mortgage Payment : ...")
    await expect(panel.getByRole('link', { name: 'Mortgage Payment: What will I pay each month?', exact: true })).toHaveCount(1);
    await expect(panel.getByRole('link', { name: 'Mortgage Affordability: How much can I borrow?', exact: true })).toHaveCount(1);

    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('nav-trigger-tools');
  }

  // retirement tools, the "All tools" link and the Guides menu are reachable from the same bar
  await trigger.click();
  for (const name of ['Retirement Savings', 'Retirement Contribution', 'Retirement Age']) {
    await expect(panel.getByRole('link', { name })).toBeVisible();
  }
  await expect(panel.getByRole('link', { name: /View all \d+ tools/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#nav-trigger-guides').click();
  const guides = page.locator('#nav-panel-guides');
  for (const name of ['UK take-home pay by salary', 'Mortgage payments by amount', 'All comparisons', 'How we calculate UK take-home pay']) {
    await expect(guides.getByRole('link', { name })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'All tools', exact: true }).first()).toBeVisible();
});

test('mobile menu: task names, mortgage questions, keyboard, focus returns to the menu button', async ({ page, context }) => {
  await prepare(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const menuBtn = page.locator('#mobile-menu-btn');
  await menuBtn.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('#mobile-menu');
  await expect(menu.locator('.mobile-panel')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('mobile-menu-close');

  // Popular lists both mortgage tools with their question
  const popular = menu.locator('nav[aria-label="Mobile"] > div').first();
  await expect(popular.getByRole('link', { name: /Mortgage Affordability/ })).toContainText('How much can I borrow?');
  await expect(popular.getByRole('link', { name: /Mortgage Payment/ })).toContainText('What will I pay each month?');
  // the accessible name keeps a colon right after the tool name
  await expect(popular.getByRole('link', { name: 'Mortgage Payment: What will I pay each month?', exact: true })).toHaveCount(1);

  // The category groups carry the task names; Enter and Space both open one
  const groupNames = await menu.locator('.m-group-btn > span:first-child').allInnerTexts();
  expect(groupNames.map((n) => n.trim())).toEqual([...GROUPS, 'Utility Tools', 'File Tools']);

  const borrowing = menu.getByRole('button', { name: /Borrowing & mortgages/ });
  await borrowing.focus();
  await page.keyboard.press('Enter');
  await expect(borrowing).toHaveAttribute('aria-expanded', 'true');
  const borrowingList = page.locator('#m-group-debt-and-loans');
  await expect(borrowingList.getByRole('link', { name: /Mortgage Affordability/ })).toContainText('How much can I borrow?');
  await expect(borrowingList.getByRole('link', { name: /Mortgage Payment/ })).toContainText('What will I pay each month?');
  await page.keyboard.press('Space');
  await expect(borrowing).toHaveAttribute('aria-expanded', 'false');

  const planning = menu.getByRole('button', { name: /Take-home pay & planning/ });
  await planning.click();
  for (const name of ['Retirement Savings', 'Retirement Contribution', 'Retirement Age']) {
    await expect(page.locator('#m-group-income-and-planning').getByRole('link', { name })).toBeVisible();
  }

  // The links the menu keeps: Guides, All tools
  await expect(menu.getByRole('link', { name: 'Comparisons', exact: true })).toBeVisible();
  await expect(menu.getByRole('link', { name: /^All \d+ tools$/ })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('mobile-menu-btn');
});

for (const width of [1024, 1100, 1280, 1363]) {
  test(`desktop Tools menu at ${width}px: every column's list starts at the same height and nothing is cut off`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.locator('#nav-trigger-tools').click();
    const panel = page.locator('#nav-panel-tools');
    await expect(panel).toBeVisible();

    // longer task names may wrap on a narrow screen; the lists under them must still line up
    const tops = await panel.locator('.nav-tools-grid > div').evaluateAll((cols) =>
      cols.map((c) => Math.round(c.querySelector('ul a')!.getBoundingClientRect().top)),
    );
    expect(new Set(tops).size, `first link tops by column: ${tops.join(', ')}`).toBe(1);

    const { cut } = await cutOffControls(page, '#nav-panel-tools', null);
    expect(cut, JSON.stringify(cut, null, 1)).toEqual([]);
  });
}

/* ── Header search: "Find a calculator" ─────────────────────── */

test('desktop header search is labelled "Find a calculator" and still finds things', async ({ page, context }) => {
  await prepare(context);
  await page.setViewportSize({ width: 1363, height: 936 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const input = page.getByRole('combobox', { name: 'Find a calculator' });
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute('placeholder', 'Find a calculator');
  await input.fill('mortgage');
  await expect(page.getByRole('listbox', { name: 'Search results' }).getByRole('option').first()).toBeVisible();
  await expect(page.getByRole('option', { name: /mortgage/i }).first()).toBeVisible();
});

for (const width of [320, 390]) {
  test(`phone header at ${width}px: the search button is named "Find a calculator", opens a field with the same label, and the header fits`, async ({ page, context }) => {
    await prepare(context);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const toggle = page.getByRole('button', { name: 'Find a calculator' });
    await expect(toggle).toBeVisible();
    // logo, search, theme and menu buttons all inside the width
    const { checked, cut } = await cutOffControls(page, '#site-header', null);
    expect(checked).toBeGreaterThanOrEqual(4);
    expect(cut, JSON.stringify(cut, null, 1)).toEqual([]);

    await toggle.click();
    const input = page.getByRole('combobox', { name: 'Find a calculator' });
    await expect(input).toBeVisible();
    await expect(input).toHaveAttribute('placeholder', 'Find a calculator');
    await input.fill('salary');
    await expect(page.getByRole('option', { name: /salary/i }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
  });
}
