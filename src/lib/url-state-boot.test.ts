import { describe, it, expect, vi, afterEach } from 'vitest';
import vm from 'node:vm';
import { URL_STATE_INLINE_JS, URL_STATE_KEY, URL_STATE_ARRIVE_EVENT } from './url-state-boot';
import { decodeNumberDetailed, registerUrlField, resetUrlStateForTests, getRestoreStatus } from './url-state';
import { createFakeBrowser, type FakeBrowser } from './url-state-test-env';

const PAGE = 'https://www.calcrun.com/tools/income-and-planning/salary-uk/';

/** Run the real head boot against a fake browser, the way a classic <script> would see it. */
function runBoot(b: FakeBrowser): void {
  const context = vm.createContext({
    window: b.window,
    location: b.location,
    history: b.history,
    document: {},
    Event,
  });
  vm.runInContext(URL_STATE_INLINE_JS, context);
}

/** What the TypeScript fallback does with the same page: bind one field, which initialises the store. */
function runFallback(b: FakeBrowser): void {
  resetUrlStateForTests();
  vi.stubGlobal('window', b.window);
  registerUrlField({ key: 'probe', decode: (raw) => decodeNumberDetailed(raw), apply: () => {}, current: () => '0' });
}

function outcome(b: FakeBrowser) {
  return {
    href: b.location.href,
    state: JSON.parse(JSON.stringify(b.history.state)),
    arrived: b.window.calcrunStateArrived ?? false,
    inMemory: b.window.calcrunStateIn ?? null,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetUrlStateForTests();
});

const CORPUS = [
  '#uk-salary=41237&uk-pension=0',
  '#faq',
  '#',
  '',
  '#results&a=1',
  '#a=1&results',
  '#:~:text=x=y',
  '#=5&a=1',
  '#a=1&a=2',
  '#a=%zz',
  '#%zz=1&b=2',
  '#__proto__=1&constructor=2',
  '#a=b=c',
  '#a=%26&b=%3D&c=%23',
  '#a=1&&b=2',
  '#a=',
  '#&',
  '#a=1#b=2',
  '#debts=%5B%7B%22name%22%3A%22Card%22%7D%5D',
  '#name=caf%C3%A9',
  '#=41237',
  '#%ZZ=41237',
  '#faq&=41237',
  '#=41237&uk-salary=50000&%ZZ=1',
  '#uk-salary=41237&uk-salary=99999',
  '#results&%ZZ=41237&faq',
  '#:~:text=a&=41237',
  '#==',
  '#=',
  `#${Array.from({ length: 260 }, (_, i) => `k${i}=${i}`).join('&')}`,
];

describe('head boot: the same result as the TypeScript fallback', () => {
  for (const hash of CORPUS) {
    it(`${hash.slice(0, 60) || '(empty)'}`, () => {
      const viaBoot = createFakeBrowser(`${PAGE}?utm_source=x${hash}`);
      runBoot(viaBoot);
      const viaFallback = createFakeBrowser(`${PAGE}?utm_source=x${hash}`);
      runFallback(viaFallback);
      expect(outcome(viaBoot)).toEqual(outcome(viaFallback));
    });
  }
});

describe('head boot', () => {
  it('moves the state into history.state, strips it from the address and flags the arrival', () => {
    const b = createFakeBrowser(`${PAGE}#uk-salary=41237&uk-pension=0`);
    runBoot(b);
    expect(b.location.href).toBe(PAGE);
    expect(b.location.hash).toBe('');
    expect(b.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237'], ['uk-pension', '0']] } });
    expect(b.window.calcrunStateArrived).toBe(true);
  });

  it('removes EVERY token containing = from the address, parsed or not, and counts what it could not parse', () => {
    for (const [hash, left, dropped] of [
      ['#=41237', '', 1],
      ['#%ZZ=41237', '', 1],
      ['#faq&=41237', '#faq', 1],
      ['#=41237&uk-salary=50000&%ZZ=1', '', 2],
      ['#uk-salary=41237&uk-salary=99999', '', 1],
      ['#results&%ZZ=41237&faq', '#results&faq', 1],
    ] as const) {
      const b = createFakeBrowser(`${PAGE}${hash}`);
      runBoot(b);
      expect(b.location.hash, hash).toBe(left);
      expect(b.location.href.includes('41237'), hash).toBe(false);
      expect(b.window.calcrunStateArrived, hash).toBe(true);
      const entry = (b.history.state as Record<string, { d?: number }>)[URL_STATE_KEY];
      expect(entry.d, hash).toBe(dropped);
    }
  });

  it('leaves text-fragment directives alone', () => {
    const b = createFakeBrowser(`${PAGE}#:~:text=a=b`);
    runBoot(b);
    expect(b.location.hash).toBe('#:~:text=a=b');
    expect(b.history.replaceCalls).toHaveLength(0);
  });

  it('does nothing at all for anchors and for pages without a fragment', () => {
    for (const url of [PAGE, `${PAGE}#faq`, `${PAGE}?utm_source=x`]) {
      const b = createFakeBrowser(url);
      runBoot(b);
      expect(b.location.href).toBe(url);
      expect(b.history.replaceCalls).toHaveLength(0);
      expect(b.window.calcrunStateArrived).toBeUndefined();
    }
  });

  it('keeps the rest of history.state and the query string', () => {
    const b = createFakeBrowser(`${PAGE}?utm_source=x#results&a=1`, { scrollY: 120 });
    runBoot(b);
    expect(b.location.href).toBe(`${PAGE}?utm_source=x#results`);
    expect(b.history.state).toEqual({ scrollY: 120, [URL_STATE_KEY]: { v: 1, p: [['a', '1']] } });
  });

  it('survives a non-object history.state', () => {
    const b = createFakeBrowser(`${PAGE}#a=1`, [1, 2, 3]);
    runBoot(b);
    expect(b.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['a', '1']] } });
  });

  it('falls back to memory when replaceState is refused, and leaves the address alone', () => {
    const b = createFakeBrowser(`${PAGE}#a=1`);
    b.history.throwOnReplace = new DOMException('The operation is insecure.', 'SecurityError');
    expect(() => runBoot(b)).not.toThrow();
    expect(b.location.hash).toBe('#a=1');
    expect(b.window.calcrunStateIn).toEqual({ v: 1, p: [['a', '1']] });
    expect(b.window.calcrunStateArrived).toBe(true);
  });

  it('handles a fragment pasted into an open page and tells the page', () => {
    const b = createFakeBrowser(PAGE);
    const heard: string[] = [];
    b.window.addEventListener(URL_STATE_ARRIVE_EVENT, () => heard.push('arrive'));
    runBoot(b);
    b.navigateHash('#uk-salary=41237');
    expect(b.location.hash).toBe('');
    expect(b.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237']] } });
    expect(heard).toEqual(['arrive']);
    b.navigateHash('#faq'); // an anchor: no event, address untouched
    expect(b.location.hash).toBe('#faq');
    expect(heard).toEqual(['arrive']);
  });

  it('has the figures out of the address before any later popstate or hashchange listener (e.g. an analytics history listener) runs', () => {
    const b = createFakeBrowser(PAGE);
    runBoot(b); // the head boot registers first
    const seen: string[] = [];
    // What gtag.js would do after it loads: read the live address on history events
    b.window.addEventListener('popstate', () => seen.push(`popstate:${b.location.href}`));
    b.window.addEventListener('hashchange', () => seen.push(`hashchange:${b.location.href}`));
    b.navigateHash('#uk-salary=41237&uk-pension=0');
    expect(seen).toEqual([`popstate:${PAGE}`, `hashchange:${PAGE}`]);
    expect(seen.join('')).not.toContain('41237');
  });

  it('drives bound fields through the arrive event when both are present', () => {
    const b = createFakeBrowser(PAGE);
    runBoot(b);
    resetUrlStateForTests();
    vi.stubGlobal('window', b.window);
    let applied: unknown = null;
    registerUrlField({
      key: 'uk-salary',
      decode: (raw) => decodeNumberDetailed(raw),
      apply: (v) => {
        applied = v;
      },
      current: () => '35000',
    });
    b.navigateHash('#uk-salary=41237');
    expect(applied).toBe(41237);
    expect(b.location.hash).toBe('');
    expect(getRestoreStatus().worst).toBe('restored');
  });

  it('is plain ES5 (it runs before anything else on the page)', () => {
    expect(URL_STATE_INLINE_JS).not.toMatch(/=>|\blet\b|\bconst\b|`|\.\.\./);
    expect(URL_STATE_INLINE_JS).not.toMatch(/localStorage|sessionStorage|calcrunStore/);
  });
});
