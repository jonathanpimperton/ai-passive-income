/**
 * Shared helpers for the homepage story specs (tests/home-intro.spec.ts on the dev/preview server,
 * tests/prod/home-story.spec.ts on the production-config server).
 *
 * The story is a scroll-scrubbed timeline over a 700vh track. These helpers jump to a fraction of
 * it, wait for the 1.1 s scrub to arrive, and read what a visitor, a pointer and assistive
 * technology could reach (visibility, .active, inert, pointer-events, focusability).
 */
import { expect, type Page } from '@playwright/test';

export const DESKTOP = { width: 1363, height: 936 };
export const PHONE = { width: 390, height: 844 };
export const SALARY_UK = '/tools/income-and-planning/salary-uk/';

/** Start the story the way a visitor does: the control. (Pre-opt-in builds autoplay on a first visit.) */
export async function openStory(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const control = page.locator('#story-start');
  if (await control.count()) {
    await control.click();
    await page.waitForLoadState('networkidle');
  }
  await expect(page.locator('html')).toHaveClass(/intro-play/);
  await expect(page.locator('#track')).toBeVisible();
  // Let load-time scroll restoration and ScrollTrigger's first refresh finish (both land within ~700 ms)
  await page.waitForTimeout(1000);
}

/** Jump to a fraction of the track (0 = the question, 1 = the daylight handoff) without waiting. */
export async function jumpTo(page: Page, progress: number): Promise<void> {
  await page.evaluate((p) => {
    const track = document.getElementById('track') as HTMLElement;
    window.scrollTo({ top: p * (track.offsetHeight - window.innerHeight), behavior: 'instant' });
  }, progress);
}

/** Scroll to a fraction of the track and let the scrubbed timeline (1.1 s smoothing) arrive. */
export async function goTo(page: Page, progress: number): Promise<void> {
  await jumpTo(page, progress);
  await page.waitForTimeout(1500);
}

/** Mid-chapter positions: the chapter's rows are fully in and its out-transition has not begun. */
export const AT = { grow: 0.34, keep: 0.53, owe: 0.72 } as const;
export type Chapter = keyof typeof AT;

/** Wait until the scrubbed timeline has settled on `id`: that chapter fully shown, the others hidden. */
export async function settleOn(page: Page, id: Chapter): Promise<void> {
  await page.waitForFunction((want) => {
    return ['grow', 'keep', 'owe'].every((c) => {
      const el = document.getElementById(`chapter-${c}`) as HTMLElement;
      const cs = getComputedStyle(el);
      if (c !== want) return cs.visibility === 'hidden';
      const rows = Array.from(el.querySelectorAll<HTMLElement>('.figure-row'));
      return cs.visibility === 'visible' && Number(cs.opacity) > 0.99 && rows.every((r) => Number(getComputedStyle(r).opacity) > 0.99);
    });
  }, id, { timeout: 15000 });
}

export interface ChapterState {
  id: string;
  visible: boolean;
  active: boolean;
  inert: boolean;
  pointerEvents: string;
  /** Can any of the chapter's links take focus? (tested by focusing and reading activeElement) */
  linkFocusable: boolean;
}

/** One snapshot of what a visitor, a pointer and assistive technology could reach. */
export async function chapterStates(page: Page): Promise<ChapterState[]> {
  return page.evaluate(() => {
    const before = document.activeElement as HTMLElement | null;
    const out = ['grow', 'keep', 'owe'].map((id) => {
      const el = document.getElementById(`chapter-${id}`) as HTMLElement;
      const cs = getComputedStyle(el);
      const links = Array.from(el.querySelectorAll<HTMLElement>('a.figure-row'));
      let linkFocusable = false;
      for (const a of links) {
        a.focus({ preventScroll: true });
        if (document.activeElement === a) linkFocusable = true;
      }
      return {
        id,
        visible: cs.visibility === 'visible' && Number(cs.opacity) > 0.5,
        active: el.classList.contains('active'),
        inert: el.hasAttribute('inert'),
        pointerEvents: cs.pointerEvents,
        linkFocusable,
      };
    });
    (document.activeElement as HTMLElement | null)?.blur();
    before?.focus?.({ preventScroll: true });
    return out;
  });
}

/** Exactly `want` is visible, active, clickable and focusable; the others are none of those. */
export async function expectOnly(page: Page, want: Chapter): Promise<void> {
  const states = await chapterStates(page);
  for (const s of states) {
    const mine = s.id === want;
    expect(s.visible, `${s.id} visible`).toBe(mine);
    expect(s.active, `${s.id} active`).toBe(mine);
    expect(s.pointerEvents, `${s.id} pointer-events`).toBe(mine ? 'auto' : 'none');
    expect(s.linkFocusable, `${s.id} links focusable`).toBe(mine);
    if (!mine) expect(s.inert, `${s.id} inert`).toBe(true);
    else expect(s.inert, `${s.id} not inert`).toBe(false);
  }
}

/** The element under the centre of `target` belongs to the link (a real hit test). */
export async function hitsLink(page: Page, target: string): Promise<boolean> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && !!hit.closest('#chapter-keep a.figure-row[href*="salary-uk"]');
  }, target);
}

export const SALARY_VALUE = '#chapter-keep a.figure-row[href*="salary-uk"] .figure-value';
export const SALARY_LABEL = '#chapter-keep a.figure-row[href*="salary-uk"] .figure-label';
