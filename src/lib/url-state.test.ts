import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  encodeNumber,
  decodeNumber,
  decodeNumberDetailed,
  encodeEnum,
  decodeEnum,
  encodeBool,
  decodeBool,
  encodeJson,
  decodeJson,
  parseStateFragment,
  serialiseStateFragment,
  buildTransferUrl,
  SHARE_LINK_NOTICE,
  MAX_JSON_PARAM_LENGTH,
  STATE_WRITE_DEBOUNCE_MS,
  ARRIVAL_EVENT_DELAY_MS,
  UrlStateProvider,
  useUrlNumber,
  useUrlEnum,
  useUrlBool,
  useUrlJson,
  useUrlStateEnabled,
  registerUrlField,
  reportUrlFieldValue,
  acknowledgeUrlField,
  clearRestoreOutcomes,
  getRestoreStatus,
  getShareableUrl,
  getUnusedStateKeys,
  flushUrlState,
  resetUrlStateForTests,
  type DecodedParam,
  type NumberCodecOptions,
} from './url-state';
import { URL_STATE_KEY, URL_STATE_MAX_PAIRS } from './url-state-boot';
import { trackStateTransfer } from './state-events';
import { createFakeBrowser, type FakeBrowser } from './url-state-test-env';

/* -- Pure codecs -------------------------------------------------------------- */

describe('number codec', () => {
  it('encodes compactly without exponents', () => {
    expect(encodeNumber(350000)).toBe('350000');
    expect(encodeNumber(6.75)).toBe('6.75');
    expect(encodeNumber(-12.5)).toBe('-12.5');
    expect(encodeNumber(0)).toBe('0');
    expect(encodeNumber(Infinity)).toBeNull();
    expect(encodeNumber(NaN)).toBeNull();
    expect(encodeNumber(1e21)).toBeNull();
    expect(encodeNumber(1e-7)).toBeNull();
  });

  it('round-trips', () => {
    for (const v of [0, 1, 7.25, 6.125, 350000, 9999999, -40, 0.5]) {
      expect(decodeNumber(encodeNumber(v))).toBe(v);
    }
  });

  it('rejects anything that is not a plain number', () => {
    for (const raw of ['', ' ', 'abc', '1e9', '1,000', '1.2.3', '0x10', 'Infinity', 'NaN', '--1', '5k', '$5']) {
      expect(decodeNumber(raw)).toBeNull();
      expect(decodeNumberDetailed(raw).status).toBe('failed');
    }
    expect(decodeNumber(null)).toBeNull();
    expect(decodeNumber(undefined)).toBeNull();
    expect(decodeNumberDetailed(null).status).toBe('failed');
  });

  it('clamps to [min, max] and rounds integers', () => {
    expect(decodeNumber('15000000', { min: 0, max: 10000000 })).toBe(10000000);
    expect(decodeNumber('-5', { min: 0, max: 100 })).toBe(0);
    expect(decodeNumber('29.6', { integer: true, min: 1, max: 40 })).toBe(30);
    expect(decodeNumber(' 42 ')).toBe(42);
    expect(decodeNumber('.5')).toBe(0.5);
  });

  it('reports restored, adjusted (with both numbers) and failed', () => {
    const opts: NumberCodecOptions = { min: 0, max: 100 };
    expect(decodeNumberDetailed('41', opts)).toEqual({ status: 'restored', value: 41 });
    expect(decodeNumberDetailed('0', opts)).toEqual({ status: 'restored', value: 0 });
    expect(decodeNumberDetailed('-0', opts)).toEqual({ status: 'restored', value: 0 });
    expect(decodeNumberDetailed('500', opts)).toEqual({ status: 'adjusted', value: 100, original: 500, adjusted: 100 });
    expect(decodeNumberDetailed('-3', opts)).toEqual({ status: 'adjusted', value: 0, original: -3, adjusted: 0 });
    expect(decodeNumberDetailed('29.6', { integer: true })).toEqual({ status: 'adjusted', value: 30, original: 29.6, adjusted: 30 });
    expect(decodeNumberDetailed('abc', opts)).toEqual({ status: 'failed' });
  });
});

describe('enum, bool and JSON codecs', () => {
  it('enum matches by string form', () => {
    const terms = [10, 15, 20, 25, 30] as const;
    expect(decodeEnum('30', terms)).toBe(30);
    expect(decodeEnum('31', terms)).toBeNull();
    expect(decodeEnum(encodeEnum(15), terms)).toBe(15);
    expect(decodeEnum('plan2', ['none', 'plan1', 'plan2'] as const)).toBe('plan2');
    expect(decodeEnum('PLAN2', ['none', 'plan1', 'plan2'] as const)).toBeNull();
    expect(decodeEnum(null, terms)).toBeNull();
  });

  it('bool', () => {
    expect(decodeBool(encodeBool(true))).toBe(true);
    expect(decodeBool(encodeBool(false))).toBe(false);
    expect(decodeBool('true')).toBe(true);
    expect(decodeBool('yes')).toBeNull();
    expect(decodeBool(null)).toBeNull();
  });

  interface Debt {
    name: string;
    balance: number;
  }
  const validateDebts = (v: unknown): Debt[] | null =>
    Array.isArray(v) &&
    v.length <= 10 &&
    v.every((d) => d && typeof d.name === 'string' && typeof d.balance === 'number' && Number.isFinite(d.balance))
      ? (v as Debt[])
      : null;

  it('JSON round-trips through a validator', () => {
    const debts = [{ name: 'Card', balance: 3000 }, { name: 'Car', balance: 12000 }];
    expect(decodeJson(encodeJson(debts), validateDebts)).toEqual(debts);
  });

  it('JSON rejects malformed, invalid or oversized params', () => {
    expect(decodeJson('{not json', validateDebts)).toBeNull();
    expect(decodeJson('[{"name":1}]', validateDebts)).toBeNull();
    expect(decodeJson('x'.repeat(MAX_JSON_PARAM_LENGTH + 1), validateDebts)).toBeNull();
    expect(encodeJson('x'.repeat(MAX_JSON_PARAM_LENGTH))).toBeNull();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(encodeJson(cyclic)).toBeNull();
  });
});

/* -- Fragment codec ----------------------------------------------------------- */

describe('fragment codec', () => {
  it('parses key=value pairs, with or without the leading #', () => {
    expect(parseStateFragment('#salary=41237&pension=0')).toEqual({
      pairs: [['salary', '41237'], ['pension', '0']],
      rest: [],
      dropped: 0,
    });
    expect(parseStateFragment('salary=1')).toEqual({ pairs: [['salary', '1']], rest: [], dropped: 0 });
  });

  it('round-trips arbitrary keys and values, including reserved characters', () => {
    const pairs: Array<[string, string]> = [
      ['uk-salary', '41237'],
      ['uk-pension', '0'],
      ['debts', '[{"name":"Card & Co","balance":3000}]'],
      ['note', 'a=b&c=d #x?y'],
      ['name', 'café £'],
    ];
    const hash = `#${serialiseStateFragment(pairs)}`;
    expect(hash).not.toMatch(/[ "{}[\]]/);
    expect(parseStateFragment(hash).pairs).toEqual(pairs);
  });

  it('treats tokens without = as anchors and leaves anchor-only fragments with no pairs', () => {
    expect(parseStateFragment('#faq')).toEqual({ pairs: [], rest: ['faq'], dropped: 0 });
    expect(parseStateFragment('#results&salary=1&pension=0')).toEqual({
      pairs: [['salary', '1'], ['pension', '0']],
      rest: ['results'],
      dropped: 0,
    });
    expect(parseStateFragment('')).toEqual({ pairs: [], rest: [], dropped: 0 });
    expect(parseStateFragment('#')).toEqual({ pairs: [], rest: [], dropped: 0 });
  });

  it('leaves text-fragment directives alone; counts empty keys and repeated keys (first wins) as dropped', () => {
    expect(parseStateFragment('#:~:text=foo=bar')).toEqual({ pairs: [], rest: [':~:text=foo=bar'], dropped: 0 });
    expect(parseStateFragment('#=5&salary=1')).toMatchObject({ pairs: [['salary', '1']], dropped: 1 });
    expect(parseStateFragment('#salary=1&salary=2')).toMatchObject({ pairs: [['salary', '1']], dropped: 1 });
  });

  it('keeps an undecodable value raw (so the strict decoders fail it); an undecodable key is dropped but counted', () => {
    expect(parseStateFragment('#salary=%zz').pairs).toEqual([['salary', '%zz']]);
    expect(parseStateFragment('#%zz=1&pension=0')).toMatchObject({ pairs: [['pension', '0']], dropped: 1 });
  });

  it('caps the number of pairs and counts the overflow as dropped', () => {
    const many = Array.from({ length: URL_STATE_MAX_PAIRS + 50 }, (_, i) => `k${i}=${i}`).join('&');
    const parsed = parseStateFragment(`#${many}`);
    expect(parsed.pairs).toHaveLength(URL_STATE_MAX_PAIRS);
    expect(parsed.dropped).toBe(50);
  });

  it('does not let __proto__ keys pollute anything', () => {
    const { pairs } = parseStateFragment('#__proto__=1&constructor=2');
    expect(pairs).toEqual([['__proto__', '1'], ['constructor', '2']]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('buildTransferUrl', () => {
  it('writes every field explicitly, including zero and values equal to any default', () => {
    expect(buildTransferUrl('/tools/income-and-planning/salary-uk/', { 'uk-salary': 41237, 'uk-pension': 0 })).toBe(
      '/tools/income-and-planning/salary-uk/#uk-salary=41237&uk-pension=0',
    );
    expect(buildTransferUrl('/tools/x/', { 'x-on': false, 'x-term': 30, 'x-plan': 'plan2' })).toBe(
      '/tools/x/#x-on=0&x-term=30&x-plan=plan2',
    );
  });

  it('accepts entries in order and an absolute origin', () => {
    const entries: Array<[string, number]> = [['b-two', 2], ['a-one', 1]];
    expect(buildTransferUrl('/t/', entries, { origin: 'https://www.calcrun.com' })).toBe('https://www.calcrun.com/t/#b-two=2&a-one=1');
  });

  it('returns null rather than a link to defaults when it cannot be faithful', () => {
    expect(buildTransferUrl('/t/', {})).toBeNull(); // nothing to carry
    expect(buildTransferUrl('/t/', { 'x-a': NaN })).toBeNull(); // an invalid input transfers nothing
    expect(buildTransferUrl('/t/', { 'x-a': Infinity })).toBeNull();
    expect(buildTransferUrl('/t/?x=1', { 'x-a': 1 })).toBeNull(); // a query is never part of a transfer
    expect(buildTransferUrl('/t/#faq', { 'x-a': 1 })).toBeNull();
    expect(buildTransferUrl('//evil.example/', { 'x-a': 1 })).toBeNull();
    expect(buildTransferUrl('t/', { 'x-a': 1 })).toBeNull();
    expect(buildTransferUrl('/t/', { 'Bad Key': 1 })).toBeNull();
    expect(buildTransferUrl('/t/', [['x-a', 1], ['x-a', 2]])).toBeNull(); // duplicate key
  });

  it('never puts the figures in a query string', () => {
    const url = buildTransferUrl('/t/', { 'x-a': 41237 }) as string;
    expect(url.includes('?')).toBe(false);
    expect(url.split('#')[0]).not.toContain('41237');
  });

  it('exposes the share copy', () => {
    expect(SHARE_LINK_NOTICE).toBe('Anyone with this link can see the figures you entered.');
  });
});

/* -- Store, against a fake browser ------------------------------------------------ */

const PAGE = 'https://www.calcrun.com/tools/income-and-planning/salary-uk/';
let browser: FakeBrowser;

function install(href: string, state: unknown = null): FakeBrowser {
  resetUrlStateForTests();
  browser = createFakeBrowser(href, state);
  vi.stubGlobal('window', browser.window);
  return browser;
}

/**
 * An input bound to the store, standing in for the hooks: restoring applies the
 * value and reports it (the hooks do that in an effect); `edit` is the visitor.
 */
function bind<T>(
  key: string,
  initial: T,
  decode: (raw: string) => DecodedParam<T>,
  encode: (v: T) => string | null,
  label?: string,
) {
  let value = initial;
  const set = (v: T) => {
    value = v;
    reportUrlFieldValue(key, encode(v));
  };
  const unregister = registerUrlField({
    key,
    label,
    decode: (raw) => decode(raw),
    apply: (v) => set(v as T),
    current: () => encode(value),
  });
  return {
    get value() {
      return value;
    },
    edit(v: T) {
      acknowledgeUrlField(key);
      set(v);
    },
    unregister,
  };
}

const numberField = (key: string, initial: number, options: NumberCodecOptions = {}, label?: string) =>
  bind(key, initial, (raw) => decodeNumberDetailed(raw, options), encodeNumber, label);

function enumField<T extends string | number>(key: string, initial: T, allowed: readonly T[], label?: string) {
  return bind<T>(
    key,
    initial,
    (raw) => {
      const v = decodeEnum(raw, allowed);
      return v === null ? { status: 'failed' } : { status: 'restored', value: v };
    },
    encodeEnum,
    label,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetUrlStateForTests();
});

describe('arrival through the fragment (fallback path, no head boot)', () => {
  it('restores the figures, moves them into history.state and strips them from the address', () => {
    install(`${PAGE}#uk-salary=41237&uk-pension=0`);
    const salary = numberField('uk-salary', 35000, { min: 0, max: 1_000_000 }, 'Salary');
    const pension = numberField('uk-pension', 5, { min: 0, max: 100 }, 'Pension');
    expect(salary.value).toBe(41237);
    expect(pension.value).toBe(0); // an explicit 0 beats the receiving default of 5
    expect(browser.location.hash).toBe('');
    expect(browser.location.href).toBe(PAGE);
    expect(browser.history.state).toEqual({
      [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237'], ['uk-pension', '0']] },
    });
    expect(getRestoreStatus().worst).toBe('restored');
    expect(getRestoreStatus().blocked).toBe(false);
  });

  it('never writes the query string, and ignores state in it', () => {
    install(`${PAGE}?uk-salary=99999&utm_source=x#uk-salary=41237`);
    const salary = numberField('uk-salary', 35000);
    expect(salary.value).toBe(41237); // the fragment, not the query
    salary.edit(50000);
    flushUrlState();
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(browser.location.search).toBe('?uk-salary=99999&utm_source=x'); // untouched
    for (const call of browser.history.replaceCalls) {
      // every write leaves the address alone or drops only the fragment
      if (call.url !== undefined) expect(new URL(call.url, PAGE).search).toBe('?uk-salary=99999&utm_source=x');
    }
  });

  it('leaves section anchors alone and does not touch the address for them', () => {
    install(`${PAGE}#faq`);
    numberField('uk-salary', 35000);
    expect(browser.location.hash).toBe('#faq');
    expect(browser.history.replaceCalls).toHaveLength(0);
    expect(getRestoreStatus().worst).toBe('none');
  });

  it('removes EVERY token containing = from the address, parsed or not, keeping plain anchors', () => {
    for (const [hash, left] of [
      ['#=41237', ''],
      ['#%ZZ=41237', ''],
      ['#faq&=41237', '#faq'],
      ['#=41237&uk-salary=50000&%ZZ=1', ''],
      ['#uk-salary=41237&uk-salary=99999', ''],
      ['#results&%ZZ=41237&faq', '#results&faq'],
      ['#:~:text=a&=41237', '#:~:text=a'],
    ] as const) {
      install(`${PAGE}${hash}`);
      numberField('uk-bound', 0);
      expect(browser.location.hash, hash).toBe(left);
      expect(browser.location.href.includes('41237'), hash).toBe(false);
      expect(browser.history.replaceCalls.length, hash).toBe(1);
      expect(getRestoreStatus().blocked).toBe(false);
    }
  });

  it('keeps an anchor that travels with state', () => {
    install(`${PAGE}#results&uk-salary=41237`);
    const salary = numberField('uk-salary', 35000);
    expect(salary.value).toBe(41237);
    expect(browser.location.hash).toBe('#results');
  });

  it('keeps edits in history.state (debounced), never in the address', () => {
    install(PAGE);
    const salary = numberField('uk-salary', 35000);
    const pension = numberField('uk-pension', 5);
    salary.edit(48000);
    expect(browser.history.replaceCalls).toHaveLength(0); // debounced
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(browser.history.replaceCalls).toHaveLength(1);
    expect(browser.history.replaceCalls[0].url).toBeUndefined(); // the address is not rewritten
    expect(browser.location.href).toBe(PAGE);
    // explicit values for every owned field, the untouched default included
    expect(browser.history.state).toEqual({
      [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '48000'], ['uk-pension', '5']] },
    });
    expect(pension.value).toBe(5);
  });

  it('survives a reload and Back in the same tab through history.state', () => {
    install(`${PAGE}#uk-salary=41237&uk-pension=0`);
    numberField('uk-salary', 35000).edit(41500);
    numberField('uk-pension', 5);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    const saved = browser.history.state;
    // Reload: the same entry (stripped address, kept state) in a fresh page life
    install(PAGE, saved);
    const salary = numberField('uk-salary', 35000, { min: 0, max: 1_000_000 });
    const pension = numberField('uk-pension', 5);
    expect(salary.value).toBe(41500);
    expect(pension.value).toBe(0);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS * 2);
    expect(browser.history.replaceCalls).toHaveLength(0); // restoring does not rewrite the entry
  });

  it('does not report a reload as a transfer arrival', () => {
    const gtag = vi.fn();
    install(PAGE, { [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237']] } });
    browser.window.gtag = gtag;
    numberField('uk-salary', 35000);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 100);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('reads nothing from localStorage or sessionStorage and writes nothing to them', () => {
    install(`${PAGE}#uk-salary=41237`);
    const touched: string[] = [];
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(browser.window, name, {
        get() {
          touched.push(name);
          throw new Error('storage must not be used');
        },
      });
    }
    numberField('uk-salary', 35000).edit(42000);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    getShareableUrl();
    expect(touched).toEqual([]);
  });

  it('ignores a corrupt history.state', () => {
    install(PAGE, { [URL_STATE_KEY]: { v: 7, p: 'nope' }, other: 1 });
    const salary = numberField('uk-salary', 35000);
    expect(salary.value).toBe(35000);
    salary.edit(1);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    // other members of history.state are preserved
    expect(browser.history.state).toEqual({ other: 1, [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '1']] } });
  });
});

describe('getShareableUrl', () => {
  it('is the bare page URL (no query, no fragment) when nothing is bound', () => {
    install(`${PAGE}?utm_source=reddit&embed#faq`);
    expect(getShareableUrl()).toBe(PAGE);
  });

  it('writes every owned param explicitly, values equal to defaults included', () => {
    install(`${PAGE}?utm_source=reddit#uk-salary=41237&uk-pension=0`);
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5);
    numberField('uk-student-loan', 0); // untouched, equal to its default
    enumField('uk-region', 'england', ['england', 'scotland'] as const);
    expect(getShareableUrl()).toBe(`${PAGE}#uk-salary=41237&uk-pension=0&uk-student-loan=0&uk-region=england`);
  });

  it('round-trips into a fresh browser', () => {
    install(`${PAGE}#uk-salary=41237&uk-pension=0`);
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5);
    const link = getShareableUrl();
    install(link); // someone opens the copied link
    const salary = numberField('uk-salary', 35000);
    const pension = numberField('uk-pension', 5);
    expect([salary.value, pension.value]).toEqual([41237, 0]);
    expect(browser.location.hash).toBe('');
  });

  it('leaves unmounted fields out of the link and keeps their last value for the next write', () => {
    install(PAGE);
    const a = numberField('uk-a', 1);
    numberField('uk-b', 2);
    a.edit(10);
    a.unregister();
    expect(getShareableUrl()).toBe(`${PAGE}#uk-b=2`);
    flushUrlState();
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(browser.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-a', '10'], ['uk-b', '2']] } });
    const again = numberField('uk-a', 1); // remounts with the parent's own state; the store does not re-apply
    expect(again.value).toBe(1);
  });
});

describe('restore outcomes', () => {
  it('reports restored, adjusted (original and adjusted), failed and unknown keys', () => {
    install(`${PAGE}#uk-salary=41237&uk-pension=500&uk-bonus=abc&uk-mystery=7&uk-region=wales`);
    numberField('uk-salary', 35000, { min: 0, max: 1_000_000 }, 'Salary');
    const pension = numberField('uk-pension', 5, { min: 0, max: 100 }, 'Pension');
    const bonus = numberField('uk-bonus', 0, { min: 0, max: 1_000_000 }, 'Bonus');
    const region = enumField('uk-region', 'england', ['england', 'scotland'] as const, 'Region');
    const status = getRestoreStatus();
    expect(status.outcomes.map((o) => [o.key, o.status])).toEqual([
      ['uk-salary', 'restored'],
      ['uk-pension', 'adjusted'],
      ['uk-bonus', 'failed'],
      ['uk-region', 'failed'],
    ]);
    expect(status.adjusted).toEqual([{ key: 'uk-pension', label: 'Pension', status: 'adjusted', original: 500, adjusted: 100 }]);
    expect(status.failed.map((o) => o.label)).toEqual(['Bonus', 'Region']);
    expect(status.worst).toBe('failed');
    expect(status.blocked).toBe(true);
    // adjusted applies the clamped value; failed leaves the default in place and never applies it as a result
    expect(pension.value).toBe(100);
    expect(bonus.value).toBe(0);
    expect(region.value).toBe('england');
    expect(getUnusedStateKeys()).toEqual(['uk-mystery']);
  });

  it('adjusted alone does not block, and ranks below failed', () => {
    install(`${PAGE}#uk-pension=500`);
    numberField('uk-pension', 5, { min: 0, max: 100 }, 'Pension');
    expect(getRestoreStatus().worst).toBe('adjusted');
    expect(getRestoreStatus().blocked).toBe(false);
  });

  it('a field the link does not mention has no outcome', () => {
    install(`${PAGE}#uk-salary=41237`);
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5);
    expect(getRestoreStatus().outcomes.map((o) => o.key)).toEqual(['uk-salary']);
  });

  it('a failed field stays blocked until the visitor corrects it, then the notice clears', () => {
    install(`${PAGE}#uk-salary=abc`);
    const salary = numberField('uk-salary', 35000, { min: 0 }, 'Salary');
    expect(getRestoreStatus().blocked).toBe(true);
    salary.edit(35000); // the visitor types the same number as the default
    expect(getRestoreStatus().blocked).toBe(false);
    expect(getRestoreStatus().outcomes).toEqual([]);
  });

  it('a failed field keeps its ORIGINAL value in history.state and Share links until corrected', () => {
    install(`${PAGE}#uk-salary=abc&uk-pension=3`);
    const salary = numberField('uk-salary', 35000);
    const pension = numberField('uk-pension', 5);
    pension.edit(4); // another field changes, the failed one is still unresolved
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(browser.history.state).toEqual({
      [URL_STATE_KEY]: { v: 1, p: [['uk-salary', 'abc'], ['uk-pension', '4']] },
    });
    expect(getShareableUrl()).toBe(`${PAGE}#uk-salary=abc&uk-pension=4`);
    salary.edit(40000);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(getShareableUrl()).toBe(`${PAGE}#uk-salary=40000&uk-pension=4`);
  });

  it('clearRestoreOutcomes (a Reset button) clears every outcome', () => {
    install(`${PAGE}#uk-salary=abc&uk-pension=500`);
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5, { max: 100 });
    expect(getRestoreStatus().outcomes).toHaveLength(2);
    clearRestoreOutcomes();
    expect(getRestoreStatus().outcomes).toEqual([]);
    expect(getRestoreStatus().blocked).toBe(false);
  });

  it('restores a field that mounts later (a tab opened after arrival) from the arrival state', () => {
    install(`${PAGE}#uk-salary=41237&uk-extra=9`);
    numberField('uk-salary', 35000);
    numberField('uk-salary-2', 1).edit(2);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(getUnusedStateKeys()).toEqual(['uk-extra']);
    const extra = numberField('uk-extra', 0);
    expect(extra.value).toBe(9); // the arrival state survived the writes in between
    expect(getUnusedStateKeys()).toEqual([]);
  });

  it('publishes a new snapshot when outcomes change', () => {
    install(`${PAGE}#uk-salary=abc`);
    numberField('uk-salary', 35000);
    const before = getRestoreStatus();
    acknowledgeUrlField('uk-salary');
    const after = getRestoreStatus();
    expect(after).not.toBe(before);
    expect(after.worst).toBe('none');
  });
});

describe('a link pasted into an open tool (hashchange)', () => {
  it('re-applies the new state, strips it again and reports a fresh arrival', () => {
    const gtag = vi.fn();
    install(PAGE);
    browser.window.gtag = gtag;
    const salary = numberField('uk-salary', 35000);
    salary.edit(36000);
    browser.navigateHash('#uk-salary=41237');
    expect(salary.value).toBe(41237);
    expect(browser.location.hash).toBe('');
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(browser.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237']] } });
  });

  it('does not write pre-arrival values over the arrival between the navigation and the re-render', () => {
    install(PAGE);
    // A field whose state updates only on its next render: apply does NOT report the value yet
    let rendered = 36000;
    registerUrlField({
      key: 'uk-salary',
      decode: (raw) => decodeNumberDetailed(raw),
      apply: () => {},
      current: () => String(rendered),
    });
    reportUrlFieldValue('uk-salary', '36000');
    browser.navigateHash('#uk-salary=41237');
    // popstate -> arrival (state written into the new entry), then hashchange: it must not rewrite 36000
    expect(browser.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237']] } });
    expect(getShareableUrl()).toBe(`${PAGE}#uk-salary=41237`);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS * 2);
    expect(browser.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '41237']] } });
    rendered = 41237;
  });

  it('carries the state into the new history entry when an anchor is clicked', () => {
    install(PAGE);
    const salary = numberField('uk-salary', 35000);
    salary.edit(48000);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    browser.navigateHash('#faq'); // new entry, state null
    expect(browser.history.state).toEqual({ [URL_STATE_KEY]: { v: 1, p: [['uk-salary', '48000']] } });
    expect(browser.location.hash).toBe('#faq');
  });
});

describe('history.replaceState refused (sandboxed frame)', () => {
  it('keeps working in memory and reports that reload will not keep the state', () => {
    install(`${PAGE}#uk-salary=41237`);
    browser.history.throwOnReplace = new DOMException('The operation is insecure.', 'SecurityError');
    const salary = numberField('uk-salary', 35000);
    expect(salary.value).toBe(41237); // still restored for this page life
    expect(getRestoreStatus().persisted).toBe(false);
    expect(browser.location.hash).toBe('#uk-salary=41237'); // the address could not be rewritten
    salary.edit(42000);
    vi.advanceTimersByTime(STATE_WRITE_DEBOUNCE_MS);
    expect(getShareableUrl()).toBe(`${PAGE}#uk-salary=42000`);
  });
});

/* -- The GA4 event ----------------------------------------------------------- */

describe('state_transfer event', () => {
  function arrive(hash: string) {
    install(`${PAGE}${hash}`);
    const gtag = vi.fn();
    browser.window.gtag = gtag;
    return gtag;
  }

  it('carries only the tool slug and the worst outcome, once, after the fields settled', () => {
    const gtag = arrive('#uk-salary=41237&uk-pension=500&uk-bonus=abc');
    numberField('uk-salary', 35000, { max: 1_000_000 });
    numberField('uk-pension', 5, { max: 100 });
    numberField('uk-bonus', 0);
    expect(gtag).not.toHaveBeenCalled(); // quiet-period debounce
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', 'state_transfer', { tool_slug: 'salary-uk', outcome: 'failed' });
    vi.advanceTimersByTime(5000);
    expect(gtag).toHaveBeenCalledTimes(1); // once per arrival
  });

  it('never includes any figure from the inputs', () => {
    const gtag = arrive('#uk-salary=41237&uk-pension=0');
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    const payload = JSON.stringify(gtag.mock.calls);
    for (const figure of ['41237', '35000', '"0"']) expect(payload).not.toContain(figure);
    expect(Object.keys(gtag.mock.calls[0][2]).sort()).toEqual(['outcome', 'tool_slug']);
    expect(gtag.mock.calls[0][2].outcome).toBe('restored');
  });

  it('reports adjusted when nothing failed', () => {
    const gtag = arrive('#uk-salary=41237&uk-pension=500');
    numberField('uk-salary', 35000);
    numberField('uk-pension', 5, { max: 100 });
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].outcome).toBe('adjusted');
  });

  it('counts a link key no field binds as failed, even when every bound field restored', () => {
    const gtag = arrive('#uk-salary=41237&uk-bonus=9');
    numberField('uk-salary', 35000);
    expect(getRestoreStatus().worst).toBe('restored');
    expect(getUnusedStateKeys()).toEqual(['uk-bonus']);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].outcome).toBe('failed');
  });

  it('does not count a link key as unused once a field binds it (a tab opened within the quiet period)', () => {
    const gtag = arrive('#uk-salary=41237&uk-extra=9');
    numberField('uk-salary', 35000);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS - 50);
    numberField('uk-extra', 0);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(getUnusedStateKeys()).toEqual([]);
    expect(gtag.mock.calls[0][2].outcome).toBe('restored');
  });

  it('counts an unparseable token as failed, even when every parsed field restored', () => {
    const gtag = arrive('#uk-salary=41237&=50000');
    numberField('uk-salary', 35000);
    expect(getRestoreStatus().worst).toBe('restored');
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].outcome).toBe('failed');
    expect(JSON.stringify(gtag.mock.calls)).not.toContain('50000');
  });

  it('reports failed for a link made only of malformed tokens once any field registers', () => {
    const gtag = arrive('#%ZZ=41237');
    numberField('uk-salary', 35000);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].outcome).toBe('failed');
    expect(browser.location.hash).toBe('');
  });

  it('reports failed when fields registered but none of the link keys matched', () => {
    const gtag = arrive('#nothing-here=1');
    numberField('uk-salary', 35000);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].outcome).toBe('failed');
  });

  it('uses the provider slug when given', () => {
    const gtag = arrive('#uk-salary=41237');
    registerUrlField({
      key: 'uk-salary',
      toolSlug: 'mortgage-payment',
      decode: (raw) => decodeNumberDetailed(raw),
      apply: () => {},
      current: () => '35000',
    });
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag.mock.calls[0][2].tool_slug).toBe('mortgage-payment');
  });

  it('sends nothing when analytics is declined, off, framed or not loaded', () => {
    for (const consent of [{ choice: 'declined', loaded: true }, { off: true, loaded: false }, { embed: true, loaded: false }]) {
      const gtag = arrive('#uk-salary=41237');
      browser.window.calcrunConsent = consent;
      numberField('uk-salary', 35000);
      vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
      expect(gtag).not.toHaveBeenCalled();
    }
    // Google's own opt-out flag, set by Decline mid-page
    const gtag = arrive('#uk-salary=41237');
    browser.window.calcrunConsent = { id: 'G-TEST', choice: 'accepted', loaded: true };
    browser.window['ga-disable-G-TEST'] = true;
    numberField('uk-salary', 35000);
    vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('does not throw when there is no gtag at all', () => {
    install(`${PAGE}#uk-salary=41237`);
    numberField('uk-salary', 35000);
    expect(() => vi.advanceTimersByTime(ARRIVAL_EVENT_DELAY_MS + 50)).not.toThrow();
  });

  it('refuses a slug or outcome that could carry a figure', () => {
    const gtag = vi.fn();
    install(PAGE);
    browser.window.gtag = gtag;
    expect(trackStateTransfer('41237', 'restored')).toBe(false);
    expect(trackStateTransfer('salary uk', 'restored')).toBe(false);
    expect(trackStateTransfer('salary-uk', '41237' as never)).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
    expect(trackStateTransfer('salary-uk', 'restored')).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'state_transfer', { tool_slug: 'salary-uk', outcome: 'restored' });
  });
});

/* -- Hooks without a browser ------------------------------------------------------- */

describe('hooks without a browser', () => {
  function Probe() {
    const enabled = useUrlStateEnabled();
    const [n] = useUrlNumber('n', 5, { min: 0, max: 10 });
    const [e] = useUrlEnum('e', 'b', ['a', 'b'] as const);
    const [b] = useUrlBool('b', true);
    const [j] = useUrlJson('j', [1, 2], (v) => (Array.isArray(v) ? (v as number[]) : null));
    return createElement('span', null, `${enabled}|${n}|${e}|${b}|${j.join(',')}`);
  }

  it('render their defaults on the server (disabled by default)', () => {
    expect(renderToStaticMarkup(createElement(Probe))).toBe('<span>false|5|b|true|1,2</span>');
  });

  it('render their defaults on the server even inside an enabled provider', () => {
    const html = renderToStaticMarkup(createElement(UrlStateProvider, { enabled: true }, createElement(Probe)));
    expect(html).toBe('<span>true|5|b|true|1,2</span>');
  });

  it('getShareableUrl is empty on the server', () => {
    expect(getShareableUrl()).toBe('');
  });
});
