/**
 * W3-INTRO on the production-config server (real _headers CSP, trailing-slash and 404 behaviour):
 * the story is opt-in, plays under the production Content-Security-Policy, and its links work
 * after reverse scrolling. The fuller matrix (rapid scrolling, keyboard, phone size) is in
 * tests/home-intro.spec.ts; this file proves nothing production-only breaks it.
 *
 * Every context aborts GA/GTM requests (./fixtures). The fixture still seeds the retired
 * `calcrun.introSeen` flag; the page ignores and clears it, so the first visit is still daylight.
 */
import { test, expect, collectCspViolations } from './fixtures';
import { AT, DESKTOP, SALARY_UK, SALARY_VALUE, expectOnly, goTo, hitsLink, openStory, settleOn } from '../home-story-helpers';

test.describe('homepage story (production config)', () => {
  test.use({ viewport: DESKTOP, timezoneId: 'Europe/London', locale: 'en-GB' });

  test('a first visit is daylight with the control; the story starts from it with no CSP violations', async ({ page }) => {
    const cspViolations = await collectCspViolations(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-seen/);
    await expect(page.locator('html')).not.toHaveClass(/intro-play/);
    await expect(page.locator('#story-start')).toBeVisible();
    await expect(page.locator('#daylight-title')).toBeInViewport();

    await page.locator('#story-start').click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-play/);
    await goTo(page, AT.keep);
    await settleOn(page, 'keep');
    expect(await cspViolations()).toEqual([]);
  });

  test('Owe it -> Keep it: only Keep it is live and the salary amount opens its calculator', async ({ page }) => {
    await openStory(page);
    await goTo(page, AT.keep);
    await settleOn(page, 'keep');
    await goTo(page, AT.owe);
    await settleOn(page, 'owe');
    await goTo(page, AT.keep);
    await settleOn(page, 'keep');
    await expectOnly(page, 'keep');
    expect(await hitsLink(page, SALARY_VALUE), 'hit test lands on the salary row').toBe(true);
    await page.locator(SALARY_VALUE).click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(SALARY_UK));
  });

  test('Back from a story link and a reload both return to the chapter, not to the top', async ({ page }) => {
    await openStory(page);
    await goTo(page, AT.keep);
    await settleOn(page, 'keep');
    const y = await page.evaluate(() => Math.round(window.scrollY));
    await page.locator(SALARY_VALUE).click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(SALARY_UK));
    await page.goBack();
    await page.waitForLoadState('networkidle');
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 8000 }).toBeCloseTo(y, -2);
    await page.waitForTimeout(1500);
    await settleOn(page, 'keep');
    await expectOnly(page, 'keep');
    expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');

    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 8000 }).toBeCloseTo(y, -2);
  });

  test('reduced motion: the story opens settled and its links work', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.locator('#story-start').click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveClass(/intro-static/);
    await page.locator(SALARY_VALUE).scrollIntoViewIfNeeded();
    await page.locator(SALARY_VALUE).click({ timeout: 5000 });
    await expect(page).toHaveURL(new RegExp(SALARY_UK));
  });
});
