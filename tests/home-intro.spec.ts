/**
 * W3-INTRO: the homepage story is opt-in, and its chapters stay usable in both scroll directions.
 *
 * - Every first visit lands in daylight (no autoplay): H1, header search and the first tool
 *   routes sit inside the first viewport, and nothing overflows sideways at 320 px.
 * - "Watch the story" starts the theater; the chapter links work after forward, reverse and
 *   rapid scrolling (external review 1B: after Owe it -> Keep it the visible chapter was
 *   click-dead while the hidden one stayed active).
 * - Visibility, hit testing, focus and assistive-technology exposure (inert) stay in step.
 * - Reduced motion, skip and starting the story again.
 *
 * Runs against any server that serves the built site (the project's dev server, or
 * `astro preview` on a private port). The story helpers also work on the pre-opt-in build,
 * where a first visit autoplays, so the reverse-scroll checks can be run red against it.
 */
import { test, expect } from '@playwright/test';
import {
  AT, DESKTOP, PHONE, SALARY_LABEL, SALARY_UK, SALARY_VALUE,
  expectOnly, goTo, hitsLink, jumpTo, openStory, settleOn,
} from './home-story-helpers';

/** Block analytics in every page of the context (the built HTML carries the production tag). */
test.beforeEach(async ({ context }) => {
  await context.route(/google-analytics\.com|googletagmanager\.com/, (r) => r.abort());
});

/* ════════════════ First visit: daylight, direct routes ════════════════ */

test.describe('first visit lands in daylight', () => {
  for (const [name, size] of [['desktop 1363x936', DESKTOP], ['phone 390x844', PHONE]] as const) {
    test(`${name}: no autoplay; H1, search and the first tool routes are in the first viewport`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);

      const cls = await page.locator('html').getAttribute('class');
      expect(cls).not.toContain('intro-play');
      expect(cls).toContain('intro-seen');
      expect(await page.locator('#track').evaluate((el) => getComputedStyle(el).display)).toBe('contents');
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      const boxes = await page.evaluate(() => {
        const vis = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const first = (sel: string) => Array.from(document.querySelectorAll(sel)).find(vis) as HTMLElement | undefined;
        const box = (el?: HTMLElement) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
        };
        return {
          vh: window.innerHeight,
          vw: document.documentElement.clientWidth,
          h1: box(document.querySelector<HTMLElement>('#main-content h1') ?? undefined),
          search: box(first('#site-search-input') ?? first('.search-toggle')),
          tab: box(first('[role="tab"]') ?? first('[id^="engine-mobile-tab-"]')),
          route: box(first('.engine-panel a[href^="/tools/"]')),
          watch: box(first('#story-start')),
        };
      });
      for (const key of ['h1', 'search', 'tab', 'route', 'watch'] as const) {
        const b = boxes[key];
        expect(b, `${key} is rendered`).not.toBeNull();
        expect(b!.top, `${key} top`).toBeGreaterThanOrEqual(0);
        expect(b!.bottom, `${key} bottom inside ${boxes.vh}px`).toBeLessThanOrEqual(boxes.vh);
        expect(b!.right, `${key} right`).toBeLessThanOrEqual(boxes.vw);
      }
      // The visitor's first calculation is also in view: the engine heading starts above the fold
      await expect(page.locator('#daylight-title')).toBeInViewport();
    });
  }

  test('320px wide: no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(m.sw).toBeLessThanOrEqual(m.cw);
  });

  test('a first visit is the same in every region and storage state: no intro flag is written, a stale one is removed', async ({ page }) => {
    await page.addInitScript(() => {
      try { localStorage.setItem('calcrun.introSeen', '1'); sessionStorage.setItem('calcrun.introSeen', '1'); } catch { /* storage blocked */ }
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => [localStorage.getItem('calcrun.introSeen'), sessionStorage.getItem('calcrun.introSeen')])).toEqual([null, null]);
    expect(await page.locator('html').getAttribute('class')).not.toContain('intro-play');
  });

  test('the privacy page no longer lists the intro flag', async ({ page }) => {
    await page.goto('/privacy/');
    await expect(page.locator('body')).not.toContainText('calcrun.introSeen');
  });

  test('with scripts off the homepage is the daylight page and offers no dead story control', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('#main-content h1')).toBeVisible();
    await expect(page.locator('#story-start')).toBeHidden();
    expect(await page.locator('#track').evaluate((el) => getComputedStyle(el).display)).toBe('contents');
    await ctx.close();
  });
});

/* ════════════════ The story, from the control ════════════════ */

test.describe('the story plays from the control and its links survive reverse scrolling', () => {
  for (const [name, size] of [['desktop', DESKTOP], ['phone', PHONE]] as const) {
    test.describe(name, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize(size);
      });

      test('the control starts the theater from the top', async ({ page }) => {
        await openStory(page);
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(page.locator('#main-content h1')).toBeVisible();
        await expect(page.locator('#story-skip')).toBeVisible();
        // Chapter titles are kept
        await goTo(page, AT.grow);
        await settleOn(page, 'grow');
        await expect(page.locator('#chapter-grow .chapter-title')).toHaveText('Grow it.');
        await goTo(page, AT.keep);
        await settleOn(page, 'keep');
        await expect(page.locator('#chapter-keep .chapter-title')).toHaveText('Keep it.');
        await goTo(page, AT.owe);
        await settleOn(page, 'owe');
        await expect(page.locator('#chapter-owe .chapter-title')).toHaveText('Owe it.');
      });

      test('forward: each chapter in turn is the only one active, clickable and focusable', async ({ page }) => {
        await openStory(page);
        for (const id of ['grow', 'keep', 'owe'] as const) {
          await goTo(page, AT[id]);
          await settleOn(page, id);
          await expectOnly(page, id);
        }
      });

      test('control: scrolling straight down to Keep it, the salary amount opens its own calculator', async ({ page }) => {
        await openStory(page);
        await goTo(page, AT.keep);
        await settleOn(page, 'keep');
        expect(await hitsLink(page, SALARY_VALUE), 'hit test lands on the salary row').toBe(true);
        await page.locator(SALARY_VALUE).click({ timeout: 5000 });
        await expect(page).toHaveURL(new RegExp(SALARY_UK));
      });

      for (const part of ['amount', 'label'] as const) {
        test(`Owe it -> Keep it: the salary ${part} opens its own calculator`, async ({ page }) => {
          await openStory(page);
          await goTo(page, AT.keep);
          await settleOn(page, 'keep');
          await goTo(page, AT.owe);
          await settleOn(page, 'owe');
          await goTo(page, AT.keep);
          await settleOn(page, 'keep');

          expect(await hitsLink(page, part === 'amount' ? SALARY_VALUE : SALARY_LABEL), 'hit test lands on the salary row').toBe(true);
          await page.locator(part === 'amount' ? SALARY_VALUE : SALARY_LABEL).click({ timeout: 5000 });
          await expect(page).toHaveURL(new RegExp(SALARY_UK));
        });
      }

      test('Owe it -> Keep it: only Keep it is visible, active, clickable, focusable and exposed', async ({ page }) => {
        await openStory(page);
        await goTo(page, AT.owe);
        await settleOn(page, 'owe');
        await goTo(page, AT.keep);
        await settleOn(page, 'keep');
        await expectOnly(page, 'keep');
      });

      test('Keep it -> Grow it (reverse across the first boundary) is just as live', async ({ page }) => {
        await openStory(page);
        await goTo(page, AT.keep);
        await settleOn(page, 'keep');
        await goTo(page, AT.grow);
        await settleOn(page, 'grow');
        await expectOnly(page, 'grow');
        await page.locator('#chapter-grow a.figure-row').first().click({ timeout: 5000 });
        await expect(page).toHaveURL(/\/scenarios\/investment-growth\/|\/tools\//);
      });

      test('rapid scrolling back and forth ends in a consistent, clickable state', async ({ page }) => {
        await openStory(page);
        const sweep = [0.2, 0.72, 0.45, 0.74, 0.33, 0.7, 0.4, 0.75, 0.5, 0.8, 0.3, 0.72, 0.53];
        for (const p of sweep) {
          await jumpTo(page, p);
          await page.waitForTimeout(90);
        }
        await page.waitForTimeout(1500);
        await settleOn(page, 'keep');
        await expectOnly(page, 'keep');
        expect(await hitsLink(page, SALARY_VALUE)).toBe(true);
        await page.locator(SALARY_VALUE).click({ timeout: 5000 });
        await expect(page).toHaveURL(new RegExp(SALARY_UK));
      });

      test('scrolling with the wheel in steps (forward to Owe it, back to Keep it) keeps the links live', async ({ page }) => {
        await openStory(page);
        await page.mouse.move(size.width / 2, size.height / 2);
        const range = await page.evaluate(() => (document.getElementById('track') as HTMLElement).offsetHeight - window.innerHeight);
        const target = (p: number) => p * range;
        const wheelTo = async (p: number) => {
          for (let i = 0; i < 80; i++) {
            const y = await page.evaluate(() => window.scrollY);
            const d = target(p) - y;
            if (Math.abs(d) < 8) break;
            await page.mouse.wheel(0, Math.max(-400, Math.min(400, d)));
            await page.waitForTimeout(30);
          }
        };
        await wheelTo(AT.owe);
        await page.waitForTimeout(1500);
        await settleOn(page, 'owe');
        await wheelTo(AT.keep);
        await page.waitForTimeout(1500);
        await settleOn(page, 'keep');
        await expectOnly(page, 'keep');
        await page.locator(SALARY_VALUE).click({ timeout: 5000 });
        await expect(page).toHaveURL(new RegExp(SALARY_UK));
      });
    });
  }

  test.describe('keyboard (desktop)', () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(DESKTOP);
    });

    test('after Owe it -> Keep it: Tab reaches only Keep it rows; Shift+Tab goes back; Enter follows the link', async ({ page }) => {
      await openStory(page);
      await goTo(page, AT.owe);
      await settleOn(page, 'owe');
      await goTo(page, AT.keep);
      await settleOn(page, 'keep');

      const where = () => page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a) return 'none';
        const ch = a.closest('.chapter');
        if (ch) return `${ch.id}:${(a as HTMLAnchorElement).getAttribute('href')}`;
        return a.id || a.tagName.toLowerCase();
      });

      await page.locator('#story-skip').focus();
      await page.keyboard.press('Tab');
      expect(await where()).toBe('chapter-keep:/tools/income-and-planning/salary-uk/');
      await page.keyboard.press('Tab');
      expect(await where()).toBe('chapter-keep:/tools/income-and-planning/salary-us/');
      await page.keyboard.press('Tab');
      expect(await where()).toBe('chapter-keep:/tools/economic/stamp-duty/');
      await page.keyboard.press('Shift+Tab');
      expect(await where()).toBe('chapter-keep:/tools/income-and-planning/salary-us/');
      await page.keyboard.press('Shift+Tab');
      expect(await where()).toBe('chapter-keep:/tools/income-and-planning/salary-uk/');
      await page.keyboard.press('Shift+Tab');
      expect(await where()).toBe('story-skip');

      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(SALARY_UK));
    });

    test('a focused story link that leaves the screen hands focus to a visible control, not to the page body', async ({ page }) => {
      await openStory(page);
      await goTo(page, AT.keep);
      await settleOn(page, 'keep');
      await page.locator(SALARY_VALUE).locator('xpath=ancestor::a').focus();
      expect(await page.evaluate(() => (document.activeElement as HTMLElement).getAttribute('href'))).toBe(SALARY_UK);

      await goTo(page, AT.owe);
      await settleOn(page, 'owe');
      const after = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        return {
          isBody: !a || a === document.body || a === document.documentElement,
          visible: !!a && a.getClientRects().length > 0 && getComputedStyle(a).visibility !== 'hidden',
          hiddenChapter: !!a && !!a.closest('.chapter:not(.active)'),
        };
      });
      expect(after.isBody, 'focus is not lost to the body').toBe(false);
      expect(after.visible, 'the focused control is visible').toBe(true);
      expect(after.hiddenChapter, 'focus is not inside a hidden chapter').toBe(false);
    });

    test('focus on a link whose chapter stays on screen is left alone', async ({ page }) => {
      await openStory(page);
      await goTo(page, AT.keep);
      await settleOn(page, 'keep');
      const link = page.locator('#chapter-keep a.figure-row').nth(1);
      await link.focus();
      // A nudge inside the same chapter's window changes nothing for the focused control
      await goTo(page, AT.keep + 0.01);
      expect(await page.evaluate(() => (document.activeElement as HTMLElement).getAttribute('href'))).toBe('/tools/income-and-planning/salary-us/');
    });
  });
});

/* ════════════════ Skip, start again, history ════════════════ */

test.describe('skip, start again and history', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP);
  });

  test('skip jumps to the calculators and focuses them', async ({ page }) => {
    await openStory(page);
    await page.locator('#story-skip').click();
    await expect(page.locator('#daylight-title')).toBeFocused();
    await expect(page.locator('#daylight-title')).toBeInViewport();
    // Still true a moment later: nothing (the cookie notice included) moves the page after the jump
    await page.waitForTimeout(800);
    await expect(page.locator('#daylight-title')).toBeInViewport();
  });

  test('the page-level skip link lands on the calculators, with the cookie notice open', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#cookie-banner')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to the calculators' })).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    await expect(page.locator('#daylight-title')).toBeInViewport();
    await expect(page.locator('#daylight-title')).toBeFocused();
  });

  test('a fresh navigation to the homepage is compact again; the control starts the story a second time', async ({ page }) => {
    await openStory(page);
    await page.goto('/about/');
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).not.toHaveClass(/intro-play/);
    const control = page.locator('#story-start');
    if (await control.count()) {
      await control.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html')).toHaveClass(/intro-play/);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    }
  });

  test('Back from a story link returns to the same chapter at the same scroll position', async ({ page }) => {
    await openStory(page);
    await goTo(page, AT.keep);
    await settleOn(page, 'keep');
    const y = await page.evaluate(() => Math.round(window.scrollY));
    expect(y, 'the story is scrolled to Keep it before leaving').toBeGreaterThan(1000);
    await page.locator(SALARY_VALUE).click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(SALARY_UK));
    await page.goBack();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-play/);
    await expect(page.locator('#main-content h1')).toBeVisible();
    // The browser restores the offset (the entry is not left in manual scroll restoration)
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 8000 }).toBeCloseTo(y, -2);
    await page.waitForTimeout(1500);
    await settleOn(page, 'keep');
    await expectOnly(page, 'keep');
    expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
  });

  test('the story opens at the question, then hands scroll restoration back to the browser at the first scroll', async ({ page }) => {
    await openStory(page);
    // Left on "auto" for the reload, Chromium puts the visitor 252-439px down the theater
    expect(await page.evaluate(() => Math.round(window.scrollY)), 'the story opens at the question').toBe(0);
    await goTo(page, AT.keep);
    expect(await page.evaluate(() => history.scrollRestoration), 'after the first scroll').toBe('auto');
    // A resize makes ScrollTrigger refresh; it must not write a stale mode back
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => history.scrollRestoration), 'after a refresh').toBe('auto');
    await goTo(page, AT.owe);
    expect(await page.evaluate(() => history.scrollRestoration), 'while scrolling on').toBe('auto');
  });

  test('starting the story from a scrolled page reopens it at the question (instant scroll, no manual mode)', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo({ top: 150, behavior: 'instant' }));
    await page.locator('#story-start').click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-play/);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(0);
    await expect(page.locator('#main-content h1')).toBeInViewport();
  });

  test('the control is hidden while the story plays (the theater has its own skip)', async ({ page }) => {
    await openStory(page);
    await expect(page.locator('#story-start')).toBeHidden();
  });
});

test.describe('reload in the middle of the story (phone)', () => {
  test.use({ viewport: PHONE });

  test('Owe it -> reload returns to Owe it, live and clickable', async ({ page }) => {
    await openStory(page);
    await goTo(page, AT.owe);
    await settleOn(page, 'owe');
    const y = await page.evaluate(() => Math.round(window.scrollY));
    expect(y).toBeGreaterThan(1000);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-play/);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 8000 }).toBeCloseTo(y, -2);
    await page.waitForTimeout(1500);
    await settleOn(page, 'owe');
    await expectOnly(page, 'owe');
    expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
  });
});

test.describe('the control in embeds, on phones and when it cannot start', () => {
  test('?embed: the control is not offered (it could only reload into daylight)', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/?embed');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#story-start')).toBeHidden();
  });

  test('framed homepage: the control is not offered', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/about/');
    await page.evaluate(() => {
      const f = document.createElement('iframe');
      f.id = 'home-frame';
      f.src = '/';
      f.width = '1200';
      f.height = '800';
      document.body.appendChild(f);
    });
    const frame = page.frameLocator('#home-frame');
    await expect(frame.locator('#main-content h1')).toBeVisible();
    await expect(frame.locator('#story-start')).toBeHidden();
  });

  test('phone: 16px text and a 44px touch target', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const m = await page.locator('#story-start').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { h: Math.round(r.height), w: Math.round(r.width), font: getComputedStyle(el).fontSize };
    });
    expect(m.font).toBe('16px');
    expect(m.h).toBeGreaterThanOrEqual(44);
    expect(m.w).toBeGreaterThanOrEqual(44);
  });

  test('when the page history is blocked the control says so, keeps focus and does not reload', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.addInitScript(() => {
      History.prototype.replaceState = function () {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      };
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => { (window as unknown as { __same: boolean }).__same = true; });
    const control = page.locator('#story-start');
    // The live region exists (visually hidden) before anything is announced
    const note = page.locator('#story-start-note');
    expect(await note.evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
    await control.focus();
    await control.click();
    await expect(note).toHaveText('The story cannot start in this browser.');
    await expect(control).toHaveAttribute('aria-disabled', 'true');
    await expect(control).toBeFocused();
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same), 'the page did not reload').toBe(true);
    await expect(page.locator('html')).not.toHaveClass(/intro-play/);
  });
});

/* ════════════════ Reduced motion ════════════════ */

test.describe('reduced motion', () => {
  test.use({ viewport: DESKTOP });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('first visit is the daylight page; the control opens a settled story whose links work', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).not.toHaveClass(/intro-play/);
    const control = page.locator('#story-start');
    if (!(await control.count())) test.skip(true, 'pre-opt-in build: no control');
    await control.click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-static/);

    // Every chapter is on the page, settled: nothing waits for an animation
    for (const id of ['grow', 'keep', 'owe']) {
      const s = await page.locator(`#chapter-${id}`).evaluate((el) => {
        const cs = getComputedStyle(el);
        const rows = Array.from(el.querySelectorAll<HTMLElement>('.figure-row'));
        return { visible: cs.visibility === 'visible' && Number(cs.opacity) === 1, inert: el.hasAttribute('inert'), pointer: cs.pointerEvents, rowsShown: rows.every((r) => Number(getComputedStyle(r).opacity) === 1) };
      });
      expect(s, id).toEqual({ visible: true, inert: false, pointer: 'auto', rowsShown: true });
    }
    await page.locator(SALARY_VALUE).scrollIntoViewIfNeeded();
    await page.locator(SALARY_VALUE).click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(SALARY_UK));
  });

  test('skip works in the settled story', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const control = page.locator('#story-start');
    if (!(await control.count())) test.skip(true, 'pre-opt-in build: no control');
    await control.click();
    await page.waitForLoadState('networkidle');
    await page.locator('#story-skip').click();
    await expect(page.locator('#daylight-title')).toBeFocused();
  });
});
