/**
 * Mobile menu keyboard behaviour (HOME follow-ups (f) and (g)), in Chromium and Firefox.
 *
 * (f) Escape closes the menu with a 200 ms animation. Tab pressed inside that window used to land
 *     in the vanishing menu and then fall to <body>: the menu is now inert from the first moment
 *     of closing, so Tab continues from the menu button into the page.
 * (g) Firefox's natural Tab order left some items only half inside the scrolling panel; every
 *     item must be fully inside it when it takes focus.
 * (h) The scroll that fixes (g) is for keyboard focus only: a tap or click on an item that is only
 *     partly inside the panel must still activate it.
 *
 * Production-config server (playwright.prod.config.ts); GA/GTM are aborted by ./fixtures.
 */
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const TOOL = '/tools/saving-and-growth/compound-interest/';

test.describe('mobile menu keyboard (390x664)', () => {
  test.use({ timezoneId: 'Europe/London', locale: 'en-GB', viewport: { width: 390, height: 664 } });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try { localStorage.setItem('calcrun-cookie-consent', 'accepted'); } catch { /* storage blocked */ }
    });
    await page.goto(TOOL);
    await page.waitForLoadState('networkidle');
    await page.locator('#mobile-menu-btn').click();
    await expect(page.locator('#mobile-menu .mobile-panel')).toBeVisible();
    await page.waitForTimeout(500); // slide-in animation
  });

  test('Escape then an immediate Tab moves on from the menu button, never into the closing menu or <body>', async ({ page }) => {
    await page.keyboard.press('Escape');
    // Focus goes back to the trigger as soon as the menu starts to close...
    const where = () => page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      return { id: a.id, inMenu: !!document.getElementById('mobile-menu')?.contains(a), isBody: a === document.body };
    });
    expect(await where()).toEqual({ id: 'mobile-menu-btn', inMenu: false, isBody: false });
    // ...and the closing menu is inert, so the very next Tab (well inside the 200 ms) goes to the page.
    expect(await page.evaluate(() => (document.getElementById('mobile-menu') as HTMLElement & { inert: boolean }).inert)).toBe(true);
    await page.keyboard.press('Tab');
    const next = await where();
    expect(next.inMenu).toBe(false);
    expect(next.isBody).toBe(false);
    expect(next.id).not.toBe('mobile-menu-btn');
    // Once closed it stays closed and out of the tab order.
    await expect(page.locator('#mobile-menu')).toBeHidden();
    await page.keyboard.press('Tab');
    expect((await where()).inMenu).toBe(false);
  });

  test('reopening right after closing works: the menu is interactive again with focus on Close', async ({ page }) => {
    await page.keyboard.press('Escape');
    await page.locator('#mobile-menu-btn').click(); // inside the closing animation
    await expect(page.locator('#mobile-menu .mobile-panel')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (document.getElementById('mobile-menu') as HTMLElement & { inert: boolean }).inert)).toBe(false);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('mobile-menu-close');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.getElementById('mobile-menu')?.contains(document.activeElement))).toBe(true);
  });

  // Firefox decides whether to scroll an item by how much of it is already visible, so which stops
  // end up cut off depends on the panel height: check three phone heights, not one.
  for (const height of [664, 600, 720]) test(`natural Tab order brings every item fully into the panel at 390x${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(300); // layout settles
    // Open every category so there are plenty of stops.
    for (const b of await page.locator('#mobile-menu .m-group-btn').all()) await b.click();
    await page.waitForTimeout(500); // groups finish expanding
    await page.evaluate(() => {
      (document.querySelector('#mobile-menu .mobile-panel') as HTMLElement).scrollTop = 0;
      document.getElementById('mobile-menu-close')!.focus({ preventScroll: true });
    });
    const stops = await page.evaluate(() => document.querySelectorAll('#mobile-menu a[href], #mobile-menu button:not([disabled])').length);
    expect(stops).toBeGreaterThan(40);
    const partial: string[] = [];
    for (let i = 0; i < stops + 2; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(40);
      const s = await page.evaluate(() => {
        const menu = document.getElementById('mobile-menu')!;
        const a = document.activeElement as HTMLElement;
        const p = menu.querySelector('.mobile-panel')!.getBoundingClientRect();
        const r = a.getBoundingClientRect();
        return {
          inMenu: menu.contains(a),
          name: (a.getAttribute('aria-label') || a.textContent || a.tagName).trim().replace(/\s+/g, ' ').slice(0, 30),
          // Sub-pixel layout can leave an item a fraction of a pixel past the edge.
          fully: r.height > 0 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1,
        };
      });
      expect(s.inMenu, `stop ${i + 1} stays in the menu`).toBe(true);
      if (!s.fully) partial.push(`${i + 1}: ${s.name}`);
    }
    expect(partial, 'items only partly inside the panel when focused').toEqual([]);
  });
});

/* ── (h) A tap or click on an item that is only partly inside the panel still activates it ──
 * The panel scrolls, so the last item showing is often cut off. A tap focuses the item on pointer-down
 * (Chromium: touch and mouse; Firefox: mouse). If that focus scrolled the panel (the fix for (g)), the
 * pointer-up would land on another element, the click would go to their common parent and nothing would
 * happen. Only keyboard focus (:focus-visible) may scroll the panel. */

const PARTLY_VISIBLE = [
  {
    name: 'a tool link (Debt Payoff) with 20 px showing',
    selector: '#mobile-menu .m-group-inner a[href*="debt-payoff"]',
    showing: 20,
    openGroup: 1, // Borrowing & mortgages
    navigatesTo: /\/tools\/debt-and-loans\/debt-payoff\//,
  },
  {
    // not the first closed one: with every group closed the panel cannot scroll far enough up to leave only 20 px of it showing
    name: 'a category button (Utility Tools) with 20 px showing',
    selector: '#mobile-menu .m-group-btn >> nth=4',
    showing: 20,
    openGroup: null,
    navigatesTo: null,
  },
] as const;

/** Opens the menu, scrolls the panel so only `showing` px of the item show at its bottom, then taps or clicks 8 px below the item's top. */
async function pressPartlyVisible(page: Page, c: (typeof PARTLY_VISIBLE)[number], kind: 'touch' | 'mouse') {
  await page.goto(TOOL);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
  const menuButton = page.locator('#mobile-menu-btn');
  if (kind === 'touch') await menuButton.tap();
  else await menuButton.click();
  await expect(page.locator('#mobile-menu .mobile-panel')).toBeVisible();
  await page.waitForTimeout(500); // slide-in animation
  if (c.openGroup !== null) {
    // el.click() opens the group without focusing anything, so the panel does not scroll
    await page.locator('#mobile-menu .m-group-btn').nth(c.openGroup).evaluate((b) => (b as HTMLElement).click());
    await page.waitForTimeout(500); // group finishes expanding
  }
  const item = page.locator(c.selector).first();
  const geo = await item.evaluate((el, showing) => {
    const panel = el.closest('.mobile-panel')!;
    const panelBottom = panel.getBoundingClientRect().bottom;
    panel.scrollTop += el.getBoundingClientRect().top - panelBottom + showing;
    const r = el.getBoundingClientRect();
    return { top: r.top, x: r.left + Math.min(60, r.width / 2), showing: panelBottom - r.top };
  }, c.showing);
  await page.waitForTimeout(150);
  if (!c.navigatesTo) expect(await item.getAttribute('aria-expanded'), 'the category starts closed').toBe('false');
  const y = geo.top + 8;
  // The premise: only about 20 px of the item show, and the point we press is on the item itself.
  expect(Math.abs(geo.showing - c.showing), `${geo.showing} px of the item show`).toBeLessThanOrEqual(1);
  expect(await item.evaluate((el, [x, py]) => document.elementFromPoint(x, py)?.closest('a, button') === el, [geo.x, y]), 'the pressed point is on the item').toBe(true);
  if (kind === 'touch') await page.touchscreen.tap(geo.x, y);
  else await page.mouse.click(geo.x, y);
  return item;
}

for (const c of PARTLY_VISIBLE) {
  test.describe(`mouse click on ${c.name}`, () => {
    test.use({ timezoneId: 'Europe/London', locale: 'en-GB', viewport: { width: 390, height: 664 } });

    test('activates it', async ({ page }) => {
      await page.addInitScript(() => {
        try { localStorage.setItem('calcrun-cookie-consent', 'accepted'); } catch { /* storage blocked */ }
      });
      const item = await pressPartlyVisible(page, c, 'mouse');
      if (c.navigatesTo) await expect(page).toHaveURL(c.navigatesTo);
      else await expect(item).toHaveAttribute('aria-expanded', 'true');
    });
  });

  test.describe(`touch tap on ${c.name}`, () => {
    test.use({ timezoneId: 'Europe/London', locale: 'en-GB', viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    // Firefox has no mobile emulation: its pointer path is the mouse test above.
    test.skip(({ browserName }) => browserName !== 'chromium', 'touch emulation is Chromium-only');

    test('activates it', async ({ page }) => {
      await page.addInitScript(() => {
        try { localStorage.setItem('calcrun-cookie-consent', 'accepted'); } catch { /* storage blocked */ }
      });
      const item = await pressPartlyVisible(page, c, 'touch');
      if (c.navigatesTo) await expect(page).toHaveURL(c.navigatesTo);
      else await expect(item).toHaveAttribute('aria-expanded', 'true');
    });
  });
}
