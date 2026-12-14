/**
 * W3-STATE / W3-GA-URL privacy tests (plan session 9, external review follow-up
 * of 14 Dec 2026).
 *
 * A synthetic salary of 41,237 at 0% pension (so a hard-coded 50k preset or a
 * receiving default of 5% cannot pass) travels in the URL fragment through
 * arrival, reload, Back, a same-site link and a copied link opened in a fresh
 * browser. The amount must appear in no request to our host (URL, Referer,
 * body), no Referer, no document.referrer and no analytics payload, with
 * analytics on (UK default, EEA after Accept) and off (declined, EEA without a
 * choice).
 *
 * Page under test: /dev-fixtures/url-state/ -- a dev-server-only page (see
 * src/pages/dev-fixtures/[fixture].astro; `astro build` generates nothing
 * there) that enables URL state with the real BaseLayout, so the head boot, the
 * consent loader and the GA config are the production ones. No real calculator
 * enables URL state yet.
 *
 * Analytics: nothing may reach Google. Every request to a Google host is
 * answered locally. gtag.js is replaced by GTAG_EMULATOR below, a stand-in that
 * behaves like the WORST plausible gtag.js: it sends page_view on config using
 * the config's page_location / page_referrer, and it ALSO sends a page_view on
 * every history.pushState / replaceState / popstate / hashchange that reads the
 * LIVE address and the previous live address (what GA4 enhanced measurement
 * "page changes based on browser history events" could do). The collect requests
 * it makes are recorded, never sent. What the real gtag.js does under that
 * setting is an owner dashboard check; this test shows that, even in the worst
 * case, the address it can read never carries the figures, because the head boot
 * removes them before gtag.js is requested.
 */
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

const FIXTURE = '/dev-fixtures/url-state/';
const AMOUNT = '41237';
const START = `${FIXTURE}#fx-salary=${AMOUNT}&fx-pension=0`;
const RESULT_41237 = 'Salary 41237, pension 0, region england, loan no';
const CONSENT_KEY = 'calcrun-cookie-consent';
/** The notice's failure sentence ("didn\u2019t", with a typographic apostrophe). */
const CARRIED_OVER = /didn.t carry over/;
const SHARE_NOTICE = 'Anyone with this link can see the figures you entered.';

const GTAG_EMULATOR = `(function () {
  var ID = new URL(document.currentScript.src).searchParams.get('id');
  var cfg = {};
  var last = location.href;
  function send(name, params, live) {
    if (window['ga-disable-' + ID]) return;
    var p = params || {};
    var dl = live ? location.href : (cfg.page_location || location.href);
    var dr = live ? last : (cfg.page_referrer !== undefined ? cfg.page_referrer : document.referrer);
    var q = 'v=2&tid=' + ID + '&en=' + encodeURIComponent(name) + '&dl=' + encodeURIComponent(dl) + '&dr=' + encodeURIComponent(dr) + '&live=' + (live ? 1 : 0);
    Object.keys(p).forEach(function (k) { q += '&ep.' + k + '=' + encodeURIComponent(p[k]); });
    fetch('https://www.google-analytics.com/g/collect?' + q, { method: 'POST', body: '', mode: 'no-cors', keepalive: true });
  }
  function handle(a) {
    if (!a || !a[0]) return;
    if (a[0] === 'config') {
      Object.keys(a[2] || {}).forEach(function (k) { cfg[k] = a[2][k]; });
      if (!a[2] || a[2].send_page_view !== false) send('page_view', {}, false);
    } else if (a[0] === 'event') {
      send(a[1], a[2], false);
    }
  }
  var dl = window.dataLayer = window.dataLayer || [];
  dl.slice().forEach(handle);
  dl.push = function () { for (var i = 0; i < arguments.length; i++) handle(arguments[i]); return dl.length; };
  function historyEvent() {
    if (location.href === last) return;
    send('page_view', {}, true);
    last = location.href;
  }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    history[m] = function () { var r = orig.apply(this, arguments); historyEvent(); return r; };
  });
  window.addEventListener('popstate', historyEvent);
  window.addEventListener('hashchange', historyEvent);
})();`;

interface Hit {
  url: string;
  body: string;
  referer: string;
  params: URLSearchParams;
}

interface Recorded {
  /** Analytics collect requests, intercepted and answered locally (never sent). */
  hits: Hit[];
  /** Requests to our own host. */
  requests: Array<{ url: string; method: string; postData: string | null; headers: Promise<Record<string, string>> }>;
  gtagScriptRequests: string[];
  /** Requests to any other host: aborted; the test fails if there are any. */
  unexpected: string[];
}

interface Scenario {
  timezoneId: string;
  consent?: 'accepted' | 'declined';
}

async function instrumented(browser: Browser, baseURL: string, scenario: Scenario): Promise<{ context: BrowserContext; rec: Recorded }> {
  const context = await browser.newContext({
    baseURL,
    timezoneId: scenario.timezoneId,
    locale: 'en-GB',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const ownHost = new URL(baseURL).hostname;
  const rec: Recorded = { hits: [], requests: [], gtagScriptRequests: [], unexpected: [] };
  if (scenario.consent) {
    await context.addInitScript(([k, v]) => window.localStorage.setItem(k, v), [CONSENT_KEY, scenario.consent]);
  }
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === ownHost) return route.continue();
    if (/(^|\.)googletagmanager\.com$/.test(url.hostname)) {
      rec.gtagScriptRequests.push(request.url());
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: GTAG_EMULATOR });
    }
    if (/(^|\.)(google-analytics\.com|analytics\.google\.com)$/.test(url.hostname)) {
      const headers = await request.allHeaders();
      rec.hits.push({ url: request.url(), body: request.postData() ?? '', referer: headers.referer ?? '', params: url.searchParams });
      return route.fulfill({ status: 204, body: '' });
    }
    rec.unexpected.push(request.url());
    return route.abort();
  });
  context.on('request', (request) => {
    if (new URL(request.url()).hostname !== ownHost) return;
    rec.requests.push({ url: request.url(), method: request.method(), postData: request.postData(), headers: request.allHeaders() });
  });
  return { context, rec };
}

/** The figure appears nowhere that leaves the page: host requests, Referer headers, analytics payloads. */
async function expectNoLeak(rec: Recorded, needle = AMOUNT): Promise<void> {
  expect(rec.unexpected, 'no request to a host other than ours or a (stubbed) Google host').toEqual([]);
  for (const r of rec.requests) {
    const headers = await r.headers;
    expect(r.url, 'request URL').not.toContain(needle);
    expect(r.postData ?? '', `body of ${r.url}`).not.toContain(needle);
    expect(headers.referer ?? '', `Referer of ${r.url}`).not.toContain(needle);
    expect(headers.referer ?? '', `Referer of ${r.url}`).not.toContain('fx-salary');
  }
  for (const h of rec.hits) {
    for (const part of [h.url, h.body, h.referer]) {
      expect(decodeURIComponent(part), 'analytics payload').not.toContain(needle);
      expect(decodeURIComponent(part), 'analytics payload').not.toContain('fx-salary');
      expect(decodeURIComponent(part), 'analytics payload').not.toContain('fx-pension');
    }
  }
}

/** The Copy link row of the real ShareButton panel (the notice sits in the same row). */
const copyLinkItem = (page: Page) => page.locator('li').filter({ has: page.getByRole('button', { name: /Copy link|Copied/ }) });

/** Make window.open record the URL instead of opening a provider window. */
async function captureWindowOpen(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __opened: string[]; open: (u: string) => null };
    w.__opened = [];
    w.open = (u: string) => {
      w.__opened.push(String(u));
      return null;
    };
  });
}

const openedUrls = (page: Page) => page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);

const eventHits = (rec: Recorded, name: string) => rec.hits.filter((h) => h.params.get('en') === name);

test.describe('figures carried in the fragment never leave the page', () => {
  for (const [name, scenario] of [
    ['analytics on by default (UK)', { timezoneId: 'Europe/London' }],
    ['analytics accepted (EEA)', { timezoneId: 'Europe/Berlin', consent: 'accepted' }],
  ] as Array<[string, Scenario]>) {
    test(`41,237 at 0% through arrival, reload, Back, a same-site link and a copied link: ${name}`, async ({ browser, baseURL }) => {
      const { context, rec } = await instrumented(browser, baseURL!, scenario);
      const page = await context.newPage();
      const base = new URL(baseURL!).origin;

      // Arrival: restored (explicit 0% beats the page's own 5%), and the address is clean
      await page.goto(START);
      await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
      expect(page.url()).toBe(`${base}${FIXTURE}`);
      expect(await page.evaluate(() => JSON.stringify(history.state))).toContain('fx-salary');

      // The analytics events: a clean page_view, and exactly one transfer event with only a slug and an outcome
      await expect.poll(() => eventHits(rec, 'state_transfer').length).toBe(1);
      const view = eventHits(rec, 'page_view')[0];
      expect(view.params.get('dl')).toBe(`${base}${FIXTURE}`);
      expect(view.params.get('dr')).toBe('');
      const transfer = eventHits(rec, 'state_transfer')[0];
      expect(transfer.params.get('ep.tool_slug')).toBe('fixture');
      expect(transfer.params.get('ep.outcome')).toBe('restored');
      expect(Array.from(transfer.params.keys()).filter((k) => k.startsWith('ep.')).sort()).toEqual(['ep.outcome', 'ep.tool_slug']);
      expect(rec.gtagScriptRequests.length).toBeGreaterThan(0);
      // No history-driven page view carried the address with the figures (the strip happened before gtag.js loaded)
      expect(rec.hits.filter((h) => h.params.get('live') === '1' && h.params.get('dl')!.includes('#'))).toEqual([]);

      // Edit, then reload: history.state carries the edit, not the address
      const salary = page.getByLabel('Salary', { exact: true });
      await salary.fill('41500');
      await salary.press('Enter');
      await expect(page.getByTestId('result')).toHaveText('Salary 41500, pension 0, region england, loan no');
      await page.waitForTimeout(450); // past the 300 ms state write
      await page.reload();
      await expect(page.getByTestId('result')).toHaveText('Salary 41500, pension 0, region england, loan no');
      expect(page.url()).toBe(`${base}${FIXTURE}`);

      // A same-site link: the next page sees a referrer without the figures
      await page.getByTestId('result').scrollIntoViewIfNeeded();
      await page.locator('#same-site-link').click();
      await page.waitForURL('**/about/');
      expect(await page.evaluate(() => document.referrer)).toBe(`${base}${FIXTURE}`);
      await expect.poll(() => rec.hits.filter((h) => h.params.get('dl') === `${base}/about/`).length).toBeGreaterThan(0);
      const aboutView = rec.hits.filter((h) => h.params.get('dl') === `${base}/about/` && h.params.get('en') === 'page_view')[0];
      expect(aboutView.params.get('dr')).toBe(`${base}${FIXTURE}`);

      // Back returns to the edited source with the edited figures
      await page.goBack();
      await expect(page.getByTestId('result')).toHaveText('Salary 41500, pension 0, region england, loan no');
      expect(page.url()).toBe(`${base}${FIXTURE}`);

      // Share builds a portable fragment link with EVERY field, defaults included
      await salary.fill(AMOUNT);
      await salary.press('Enter');
      await page.waitForTimeout(450);
      await page.getByTestId('share').click();
      const link = (await page.getByTestId('share-url').textContent())!;
      expect(link).toBe(`${base}${FIXTURE}#fx-salary=${AMOUNT}&fx-pension=0&fx-region=england&fx-loan=0`);
      await page.getByRole('button', { name: 'Share', exact: true }).click();
      await expect(copyLinkItem(page).locator('[data-share-notice]')).toHaveText(SHARE_NOTICE); // beside Copy link

      // The copied link, opened in a fresh browser (new context, no shared state), restores the same figures
      const fresh = await instrumented(browser, baseURL!, scenario);
      const freshPage = await fresh.context.newPage();
      await freshPage.goto(link.slice(base.length));
      await expect(freshPage.getByTestId('result')).toHaveText(RESULT_41237);
      expect(freshPage.url()).toBe(`${base}${FIXTURE}`);

      await page.waitForTimeout(600); // let any trailing analytics settle
      await expectNoLeak(rec);
      await expectNoLeak(fresh.rec);
      await context.close();
      await fresh.context.close();
    });
  }

  test('analytics declined: the figures stay local and analytics never loads', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London', consent: 'declined' });
    const page = await context.newPage();
    await page.goto(START);
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    await page.reload();
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    await page.waitForTimeout(900);
    expect(rec.gtagScriptRequests).toEqual([]);
    expect(rec.hits).toEqual([]);
    await expectNoLeak(rec);
    await context.close();
  });

  test('EEA without a choice: analytics does not load, the figures still carry over', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/Berlin' });
    const page = await context.newPage();
    await page.goto(START);
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    await page.waitForTimeout(900);
    expect(rec.gtagScriptRequests).toEqual([]);
    expect(rec.hits).toEqual([]);
    await expectNoLeak(rec);
    await context.close();
  });

  test('analytics accepted mid-page after arrival: still no figure in any payload', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/Berlin' });
    const page = await context.newPage();
    await page.goto(START);
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    expect(rec.hits).toEqual([]);
    await page.evaluate(() => (window as unknown as { calcrunConsent: { set: (v: string) => void } }).calcrunConsent.set('accepted'));
    await expect.poll(() => eventHits(rec, 'page_view').length).toBeGreaterThan(0);
    const view = eventHits(rec, 'page_view')[0];
    expect(view.params.get('dl')).toBe(`${new URL(baseURL!).origin}${FIXTURE}`);
    await page.waitForTimeout(600);
    await expectNoLeak(rec);
    await context.close();
  });

  test('a link pasted into the open tool (hashchange) is moved out of the address before any history-driven page view reads it', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(FIXTURE);
    await expect(page.getByTestId('result')).toHaveText('Salary 35000, pension 5, region england, loan no');
    await expect.poll(() => eventHits(rec, 'page_view').length).toBeGreaterThan(0);
    await page.evaluate(() => {
      window.location.hash = '#fx-salary=50000&fx-pension=0';
    });
    await expect(page.getByTestId('result')).toHaveText('Salary 50000, pension 0, region england, loan no');
    expect(await page.evaluate(() => window.location.hash)).toBe('');
    await expect.poll(() => eventHits(rec, 'state_transfer').length).toBe(1);
    await page.waitForTimeout(600);
    await expectNoLeak(rec, '50000');
    await context.close();
  });

  for (const [hash, left] of [
    ['#=41237', ''],
    ['#%ZZ=41237', ''],
    ['#faq&=41237', '#faq'],
  ] as const) {
    test(`a malformed state token leaves the address too, so no history-driven page view reads it: ${hash}`, async ({ browser, baseURL }) => {
      const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
      const page = await context.newPage();
      await page.goto(`${FIXTURE}${hash}`);
      await expect(page.getByTestId('result')).toHaveText('Salary 35000, pension 5, region england, loan no');
      expect(await page.evaluate(() => window.location.hash)).toBe(left);
      expect(page.url()).not.toContain(AMOUNT);
      await expect.poll(() => eventHits(rec, 'page_view').length).toBeGreaterThan(0);
      // A later history-driven page view (an anchor click) reads the live address
      await page.evaluate(() => {
        window.location.hash = '#elsewhere';
      });
      await expect.poll(() => rec.hits.some((h) => h.params.get('live') === '1')).toBe(true);
      // The link carried a figure nothing could bind: counted as a failed transfer
      await expect.poll(() => eventHits(rec, 'state_transfer').length).toBe(1);
      expect(eventHits(rec, 'state_transfer')[0].params.get('ep.outcome')).toBe('failed');
      await page.waitForTimeout(500);
      await expectNoLeak(rec);
      await context.close();
    });
  }

  test('a link key no field binds is counted as a failed transfer, without alarming the visitor', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${START}&fx-bonus=9`);
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    await expect(page.locator('[data-url-restore-notice]')).toHaveCount(0);
    await expect.poll(() => eventHits(rec, 'state_transfer').length).toBe(1);
    expect(eventHits(rec, 'state_transfer')[0].params.get('ep.outcome')).toBe('failed');
    await context.close();
  });

  test('harness check: a page that DOES put the figures in its address is caught', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(FIXTURE);
    await expect.poll(() => eventHits(rec, 'page_view').length).toBeGreaterThan(0);
    await page.evaluate(() => window.history.pushState(null, '', `${window.location.pathname}#fx-salary=41237`));
    await expect.poll(() => rec.hits.some((h) => h.params.get('live') === '1' && h.params.get('dl')!.includes('41237'))).toBe(true);
    await context.close();
  });

  test('anchors keep working: no state event, the address is left alone', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${FIXTURE}#main-content`);
    await expect(page.getByTestId('result')).toHaveText('Salary 35000, pension 5, region england, loan no');
    expect(page.url()).toMatch(/#main-content$/);
    expect(await page.evaluate(() => history.state)).toBeNull();
    await page.waitForTimeout(900);
    expect(eventHits(rec, 'state_transfer')).toEqual([]);
    const view = eventHits(rec, 'page_view')[0];
    expect(view.params.get('dl')).not.toContain('#'); // GA never gets a fragment, anchors included
    await context.close();
  });
});

test.describe('restore outcomes', () => {
  test('a field that cannot be restored is named, the result is withheld, and the failure is counted without values', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${FIXTURE}#fx-salary=abc&fx-pension=500&fx-region=mars&fx-loan=1`);
    const notice = page.locator('[data-url-restore-notice]');
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('role', 'status');
    await expect(notice).toContainText(CARRIED_OVER);
    await expect(notice).toContainText('Salary and Region'); // names each input that failed
    await expect(notice).toContainText('Pension'); // names the adjusted input
    await expect(notice).toContainText('500'); // the value in the link
    await expect(notice).toContainText('100'); // the value used
    await expect(page.getByTestId('result')).toHaveText('No result'); // never a default presented as the answer

    await expect.poll(() => eventHits(rec, 'state_transfer').length).toBe(1);
    expect(eventHits(rec, 'state_transfer')[0].params.get('ep.outcome')).toBe('failed');
    expect(eventHits(rec, 'state_transfer')[0].params.get('ep.tool_slug')).toBe('fixture');

    // Correct one failed field: still withheld while the other is unresolved
    const salary = page.getByLabel('Salary', { exact: true });
    await salary.fill(AMOUNT);
    await salary.press('Enter');
    await expect(page.getByTestId('result')).toHaveText('No result');
    await expect(notice).toContainText('Region');
    await expect(notice).not.toContainText('Salary and');
    // Correct the other: the result returns with the visitor's own figures
    await page.getByLabel('Region').selectOption('scotland');
    await expect(page.getByTestId('result')).toHaveText('Salary 41237, pension 100, region scotland, loan yes');
    await expect(notice).toContainText('Pension'); // the adjustment stays visible until that input is edited
    await expect(notice).not.toContainText(CARRIED_OVER);

    await page.waitForTimeout(500);
    await expectNoLeak(rec, '500');
    await context.close();
  });

  test('a failed value survives a reload as a failure, not as a default', async ({ browser, baseURL }) => {
    const { context } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${FIXTURE}#fx-salary=abc&fx-pension=3`);
    await expect(page.getByTestId('result')).toHaveText('No result');
    await page.getByLabel('Pension', { exact: true }).fill('4');
    await page.getByLabel('Pension', { exact: true }).press('Enter');
    await page.waitForTimeout(450); // state write
    await page.reload();
    await expect(page.getByTestId('result')).toHaveText('No result');
    await expect(page.locator('[data-url-restore-notice]')).toContainText(CARRIED_OVER);
    await expect(page.locator('[data-url-restore-notice]')).toContainText('Salary');
    await context.close();
  });

  test('Reset returns to the page start and clears the notice', async ({ browser, baseURL }) => {
    const { context } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${FIXTURE}#fx-salary=abc&fx-pension=500`);
    await expect(page.getByTestId('result')).toHaveText('No result');
    await page.getByTestId('reset').click();
    await expect(page.getByTestId('result')).toHaveText('Salary 35000, pension 5, region england, loan no');
    await expect(page.locator('[data-url-restore-notice]')).toHaveCount(0);
    await context.close();
  });
});

test.describe('the real Share control (review S2)', () => {
  const PROVIDERS: Array<[string, string]> = [
    ['Twitter / X', 'twitter.com/intent/tweet'],
    ['Facebook', 'facebook.com/sharer/sharer.php'],
    ['LinkedIn', 'linkedin.com/sharing/share-offsite'],
    ['Reddit', 'reddit.com/submit'],
  ];

  test('Copy link carries the figures with the notice beside it; every social button shares the page only', async ({ browser, baseURL }) => {
    const { context, rec } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    const base = new URL(baseURL!).origin;
    await page.goto(START);
    await expect(page.getByTestId('result')).toHaveText(RESULT_41237);
    await captureWindowOpen(page);
    const trigger = page.getByRole('button', { name: 'Share', exact: true });

    for (const [label, host] of PROVIDERS) {
      await trigger.click();
      await expect(copyLinkItem(page).locator('[data-share-notice]')).toHaveText(SHARE_NOTICE);
      await page.getByRole('button', { name: label }).click();
      const urls = await openedUrls(page);
      const url = urls[urls.length - 1];
      expect(url, label).toContain(host);
      expect(url, label).not.toContain('#');
      expect(url, label).not.toContain('%23');
      expect(url, label).not.toContain(AMOUNT);
      expect(url, label).not.toContain('fx-');
      expect(decodeURIComponent(new URL(url).searchParams.get('u') ?? new URL(url).searchParams.get('url') ?? ''), label).toBe(`${base}${FIXTURE}`);
    }

    await trigger.click();
    await copyLinkItem(page).getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${base}${FIXTURE}#fx-salary=${AMOUNT}&fx-pension=0&fx-region=england&fx-loan=0`,
    );
    await expect(copyLinkItem(page).locator('[data-share-notice]')).toHaveText(SHARE_NOTICE);

    await page.waitForTimeout(500);
    await expectNoLeak(rec); // including the share_tool events
    expect(eventHits(rec, 'share_tool').length).toBeGreaterThan(0);
    await context.close();
  });

  test('while a field failed to restore there is nothing to share', async ({ browser, baseURL }) => {
    const { context } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    await page.goto(`${FIXTURE}#fx-salary=abc&fx-pension=3`);
    await expect(page.getByTestId('result')).toHaveText('No result');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.locator('[data-share-blocked]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Facebook' })).toHaveCount(0);
    // Correcting the field brings the options back
    const salary = page.getByLabel('Salary', { exact: true });
    await salary.fill(AMOUNT);
    await salary.press('Enter');
    await expect(page.getByTestId('result')).toHaveText('Salary 41237, pension 3, region england, loan no');
    // (typing in the field moved focus out of the control, which closes the panel)
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.locator('[data-share-blocked]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
    await context.close();
  });

  test('a calculator page with URL state off behaves as before: no notice, bare link, bare provider URLs', async ({ browser, baseURL }) => {
    const { context } = await instrumented(browser, baseURL!, { timezoneId: 'Europe/London' });
    const page = await context.newPage();
    const base = new URL(baseURL!).origin;
    const path = '/tools/income-and-planning/salary-uk/';
    await page.goto(path);
    await captureWindowOpen(page);
    const trigger = page.getByRole('button', { name: 'Share', exact: true }).first();
    await trigger.scrollIntoViewIfNeeded();
    // The island hydrates when the browser is idle: a click before that does nothing, so click until it opens
    await expect
      .poll(async () => {
        if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
        return trigger.getAttribute('aria-expanded');
      })
      .toBe('true');
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
    await expect(page.locator('[data-share-notice]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${base}${path}`);
    // the panel stays open after Copy link
    await page.getByRole('button', { name: 'Facebook' }).click();
    const urls = await openedUrls(page);
    expect(urls[0]).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${base}${path}`)}`);
    await context.close();
  });
});
