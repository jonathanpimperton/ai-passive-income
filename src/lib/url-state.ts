/**
 * Client state restoration: calculator inputs carried in the URL FRAGMENT, and
 * values the visitor typed before an island hydrated.
 *
 * -- URL state (plan tasks CO-8, W3-STATE; ships DISABLED) ------------------
 * Wave 3 wraps each calculator in `<UrlStateProvider enabled>` and binds its
 * inputs, so a Share link or a transfer from another page reproduces the exact
 * result. Until then nothing is enabled and every hook below behaves exactly
 * like `useState`.
 *
 *   <UrlStateProvider enabled toolSlug="mortgage-payment">   // default enabled={false}
 *     <SliderInput id="mort-price" ... />  // sliders sync by their `id` automatically
 *     <UrlRestoreNotice />                 // says what could not be restored
 *   </UrlStateProvider>
 *
 *   const [term, setTerm] = useUrlEnum('mort-term', 30, [10, 15, 20, 25, 30, 35], { label: 'Term' });
 *   const [pmi, setPmi]   = useUrlBool('mort-pmi', true, { label: 'PMI' });
 *   const [debts, setDebts] = useUrlJson('dp-debts', DEFAULT_DEBTS, parseDebts, { label: 'Debts' });
 *   const { blocked } = useUrlRestoreStatus();  // true while a field failed to restore: show no result
 *
 * Why the fragment, and the privacy rules (privacy.astro: "The numbers you type
 * ... are not sent to us"; Google Analytics "never receives the numbers you
 * type into a calculator")
 * - State travels as `#key=value&key2=value2`. A browser never sends a fragment
 *   to the server and never puts it in a Referer or `document.referrer`. The
 *   query string is NEVER written or read for state.
 * - Arrival: src/lib/url-state-boot.ts runs in the head, before Google
 *   Analytics can load. It moves the pairs into `history.state` and removes
 *   every `key=value` token from the address with `history.replaceState`, parsed
 *   or not (a section anchor stays; a fragment with no `=` token is an anchor
 *   and is left alone). The functions here do the same if that boot is absent
 *   (the fallback path), and re-run it on `popstate` / `hashchange` (a link
 *   pasted into an open tool).
 * - Limit: the browser keeps the original navigation URL, fragment included, in
 *   `performance.getEntriesByType('navigation')[0].name`, and no script can
 *   clear it. What is clean after arrival is `location`, `document.URL`,
 *   `document.referrer` and what analytics and history listeners read from them.
 * - `history.state` survives reload and Back/Forward in that tab and nowhere
 *   else. Nothing is written to localStorage or sessionStorage, so there is no
 *   "last salary" for the next visitor on a shared computer.
 * - Edits update `history.state` (debounced 300 ms, `replaceState` with the URL
 *   left untouched), never the address.
 * - getShareableUrl() builds `origin + path + #` plus EVERY param owned by an
 *   enabled hook, values equal to the default included: a preview's 0% pension
 *   must not become the receiving tool's 5%. buildTransferUrl() does the same
 *   for links between pages. The link reveals the figures to anyone holding it
 *   (SHARE_LINK_NOTICE says so); a fragment is not encryption.
 *
 * Restore outcomes (replaces the old silent clamp / ignore rule)
 * - Per field: `restored` (exact), `adjusted` (clamped or rounded; the original
 *   and the applied number are kept) or `failed` (unparseable, or not one of
 *   the allowed values). Read them with useUrlRestoreStatus(); render
 *   <UrlRestoreNotice />.
 * - A failed field keeps the calculator's default in the input but the result
 *   MUST NOT be presented as the visitor's: `blocked` is true until the field
 *   is corrected. Correcting = calling the hook's setter after mount, a user
 *   commit in a SliderInput, or clearRestoreOutcomes() (a Reset button).
 * - While a field is unresolved (failed or adjusted) its ORIGINAL value stays in
 *   history.state and in Share links, so reload and Share stay faithful.
 * - One GA4 event, `state_transfer` (src/lib/state-events.ts), carries the tool
 *   slug and the worst outcome. Never values. A figure that did not carry over
 *   counts as `failed` even when every bound field restored: a link key no field
 *   binds (getUnusedStateKeys()), or a token that could not be parsed at all.
 *
 * Other rules
 * - Reads happen once per key, straight after hydration (layout effect, before
 *   paint). The server render and hydration render always use the default
 *   (static HTML cannot know the fragment).
 * - Keys must be unique on the site: src/lib/url-keys.ts (append-only).
 * - Embeds: nothing special; the boot is not present and the fallback applies.
 *
 * -- Pre-hydration DOM values (plan task CO-2) ------------------------------
 * useHydrationReconcile(ref, apply) reads a form control's live DOM value
 * once, straight after hydration. If the visitor typed into it (or the
 * browser restored it on Back navigation) before React took over, the value
 * differs from what the server rendered and `apply` receives it, so the
 * result matches what is on screen (review CALC-UX-A-02, A11Y-PERF-01).
 * SliderInput does this itself; calculators use the hook for their own
 * selects, checkboxes and plain text inputs.
 */
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from 'react';
import { URL_STATE_ARRIVE_EVENT, URL_STATE_KEY, URL_STATE_MAX_PAIRS } from './url-state-boot';
import { isValidUrlKey } from './url-keys';
import { trackStateTransfer, type StateTransferOutcome } from './state-events';

/* -- Pure codecs (unit-tested) ------------------------------- */

export interface NumberCodecOptions {
  min?: number;
  max?: number;
  /** Round to a whole number after decoding. */
  integer?: boolean;
}

/** Longest JSON payload accepted in one param (keeps share URLs sane). */
export const MAX_JSON_PARAM_LENGTH = 2000;

const PLAIN_NUMBER = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/;

/** Compact, exponent-free string for a finite number, or null. */
export function encodeNumber(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  if (Math.abs(value) >= 1e21) return null; // String() would switch to exponent form
  if (Math.abs(value) < 1e-6 && value !== 0) return null; // ditto for tiny values
  return String(value);
}

export type RestoreStatus = 'restored' | 'adjusted' | 'failed';

/** What decoding one raw value produced. `adjusted` only ever applies to numbers. */
export type DecodedParam<T> =
  | { status: 'restored'; value: T }
  | { status: 'adjusted'; value: T; original: number; adjusted: number }
  | { status: 'failed' };

/**
 * Strictly parse a URL number (no exponents, no separators), then clamp and
 * optionally round. `restored` when the number is used as written, `adjusted`
 * (with both numbers) when clamping or rounding changed it, `failed` otherwise.
 */
export function decodeNumberDetailed(raw: string | null | undefined, options: NumberCodecOptions = {}): DecodedParam<number> {
  if (raw == null) return { status: 'failed' };
  const s = raw.trim();
  if (!PLAIN_NUMBER.test(s)) return { status: 'failed' };
  let n = Number(s);
  if (!Number.isFinite(n)) return { status: 'failed' };
  if (n === 0) n = 0; // "-0" reads as 0
  let v = options.integer ? Math.round(n) : n;
  if (options.min != null && v < options.min) v = options.min;
  if (options.max != null && v > options.max) v = options.max;
  if (v === 0) v = 0;
  return v === n ? { status: 'restored', value: v } : { status: 'adjusted', value: v, original: n, adjusted: v };
}

/** The decoded (and, if needed, clamped) number, or null when unparseable. */
export function decodeNumber(raw: string | null | undefined, options: NumberCodecOptions = {}): number | null {
  const d = decodeNumberDetailed(raw, options);
  return d.status === 'failed' ? null : d.value;
}

export function encodeEnum(value: string | number): string {
  return String(value);
}

/** The allowed value whose string form equals `raw`, or null. */
export function decodeEnum<T extends string | number>(raw: string | null | undefined, allowed: readonly T[]): T | null {
  if (raw == null) return null;
  const match = allowed.find((option) => String(option) === raw);
  return match === undefined ? null : match;
}

export function encodeBool(value: boolean): string {
  return value ? '1' : '0';
}

export function decodeBool(raw: string | null | undefined): boolean | null {
  if (raw === '1' || raw === 'true') return true;
  if (raw === '0' || raw === 'false') return false;
  return null;
}

/** JSON for a param, or null when it can't be serialised or is too long. */
export function encodeJson(value: unknown): string | null {
  let json: string | undefined;
  try {
    json = JSON.stringify(value);
  } catch {
    return null; // cyclic or BigInt: reported as "cannot encode"
  }
  if (json === undefined || json.length > MAX_JSON_PARAM_LENGTH) return null;
  return json;
}

/**
 * Parse a JSON param and pass it through `validate`, which returns a clean
 * value or null. Malformed, oversized or invalid input gives null.
 */
export function decodeJson<T>(raw: string | null | undefined, validate: (value: unknown) => T | null): T | null {
  if (raw == null || raw.length > MAX_JSON_PARAM_LENGTH) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null; // malformed JSON: reported as "no valid value"
  }
  return validate(parsed);
}

const exact = <T,>(value: T | null): DecodedParam<T> => (value === null ? { status: 'failed' } : { status: 'restored', value });

/* -- Fragment codec (pure; mirrored by url-state-boot.ts) ------ */

export interface StateFragment {
  /** `key=value` pairs, percent-decoded, first occurrence of a key wins. */
  pairs: Array<[string, string]>;
  /** Anchor tokens (no `=`) and text-fragment directives, in order. */
  rest: string[];
  /**
   * `=` tokens that did not become a pair (empty or undecodable key, repeated
   * key, past the pair cap). They still leave the address; the count is kept so
   * the arrival can be reported as failed.
   */
  dropped: number;
}

function tryDecode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null; // malformed percent escape: the caller decides (key: drop, value: keep raw)
  }
}

/**
 * Split a location hash into state pairs and anchor tokens. A token with `=` is
 * state, parsed or not, and leaves the address either way (a malformed token
 * such as `=41237` must not keep its figure there). It becomes a pair when its
 * key is non-empty, decodes and has not been seen; otherwise it is counted in
 * `dropped`. A token without `=`, or a `:~:` text-fragment directive, is an
 * anchor and stays. An undecodable value is kept raw so the strict decoders
 * report the field as failed.
 */
export function parseStateFragment(hash: string): StateFragment {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  const pairs: Array<[string, string]> = [];
  const rest: string[] = [];
  let dropped = 0;
  if (body === '') return { pairs, rest, dropped };
  const seen = new Set<string>();
  for (const token of body.split('&')) {
    const eq = token.indexOf('=');
    if (eq < 0 || token.startsWith(':~:')) {
      rest.push(token);
      continue;
    }
    if (eq === 0) {
      dropped++;
      continue;
    }
    const key = tryDecode(token.slice(0, eq));
    if (key === null || seen.has(key)) {
      dropped++;
      continue;
    }
    seen.add(key);
    const rawValue = token.slice(eq + 1);
    const value = tryDecode(rawValue) ?? rawValue;
    if (pairs.length < URL_STATE_MAX_PAIRS) pairs.push([key, value]);
    else dropped++;
  }
  return { pairs, rest, dropped };
}

/** `k=v&k2=v2` (no leading `#`), keys and values percent-encoded. Keys must be non-empty. */
export function serialiseStateFragment(pairs: Iterable<readonly [string, string]>): string {
  const parts: string[] = [];
  for (const [key, value] of pairs) parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return parts.join('&');
}

/* -- Transfer links ------------------------------------------ */

export type TransferValue = number | boolean | string;

/** Shown beside Share controls (plan W3-STATE). */
export const SHARE_LINK_NOTICE = 'Anyone with this link can see the figures you entered.';

/** Encode a transfer value the way the hooks decode it; null when it cannot be (NaN, Infinity). */
export function encodeTransferValue(value: TransferValue): string | null {
  if (typeof value === 'number') return encodeNumber(value);
  if (typeof value === 'boolean') return encodeBool(value);
  return value;
}

/**
 * A link that opens `path` with calculator state: `path#k=v&k2=v2`. EVERY
 * field is written explicitly, including values equal to the receiving tool's
 * default (a preview's 0% pension must not become the full tool's 5%).
 *
 * Returns null, never a bare path, when it cannot build a faithful link: a
 * path that is not site-relative or already has a query or fragment, no
 * values, an invalid key (see url-keys.ts), or a value that cannot be encoded
 * (NaN, Infinity). A caller with an invalid or incomplete input must transfer
 * nothing rather than link to defaults. `origin` makes the link absolute.
 */
export function buildTransferUrl(
  path: string,
  values: Readonly<Record<string, TransferValue>> | Iterable<readonly [string, TransferValue]>,
  options: { origin?: string } = {},
): string | null {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#]/.test(path)) return null;
  const entries: Array<readonly [string, TransferValue]> =
    Symbol.iterator in Object(values)
      ? Array.from(values as Iterable<readonly [string, TransferValue]>)
      : Object.entries(values as Record<string, TransferValue>);
  if (entries.length === 0) return null;
  const pairs: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const [key, value] of entries) {
    if (!isValidUrlKey(key) || seen.has(key)) return null;
    seen.add(key);
    const encoded = encodeTransferValue(value);
    if (encoded === null) return null;
    pairs.push([key, encoded]);
  }
  return `${options.origin ?? ''}${path}#${serialiseStateFragment(pairs)}`;
}

/* -- Environment -------------------------------------------- */

interface StateWindow extends Window {
  /** Set by the head boot (or the fallback) when this page life consumed a state fragment. */
  calcrunStateArrived?: boolean;
  /** In-memory copy of the state when history.replaceState was refused. */
  calcrunStateIn?: { v: number; p: unknown; d?: unknown };
}

function stateWindow(): StateWindow | null {
  return typeof window === 'undefined' ? null : (window as StateWindow);
}

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

interface Stash {
  pairs: Array<[string, string]>;
  /** `=` tokens the arrival could not turn into a pair. */
  dropped: number;
}

/** `{ v: 1, p: [[key, value], ...], d?: dropped }` from untrusted storage, or null. */
function coerceStash(x: unknown): Stash | null {
  if (!isPlainObject(x) || x.v !== 1 || !Array.isArray(x.p)) return null;
  const pairs: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const item of x.p) {
    if (!Array.isArray(item) || item.length !== 2) continue;
    const [k, v] = item;
    if (typeof k !== 'string' || typeof v !== 'string' || k === '' || seen.has(k)) continue;
    seen.add(k);
    if (pairs.length < URL_STATE_MAX_PAIRS) pairs.push([k, v]);
  }
  const d = x.d;
  return { pairs, dropped: typeof d === 'number' && Number.isInteger(d) && d > 0 ? d : 0 };
}

/** The state of the current history entry (or the in-memory fallback). */
function readStash(w: StateWindow): Stash {
  const mem = coerceStash(w.calcrunStateIn);
  if (mem) return mem;
  const st = w.history.state;
  return (isPlainObject(st) ? coerceStash(st[URL_STATE_KEY]) : null) ?? { pairs: [], dropped: 0 };
}

/**
 * Fallback for the head boot: move a state fragment into history.state and
 * strip it from the address. Same rules as URL_STATE_INLINE_JS. Returns true
 * when the hash carried at least one `=` token (state, parsed or not).
 */
function ingestLocationFragment(w: StateWindow): boolean {
  const { pairs, rest, dropped } = parseStateFragment(w.location.hash);
  if (pairs.length === 0 && dropped === 0) return false;
  const st = w.history.state;
  const next: Record<string, unknown> = isPlainObject(st) ? { ...st } : {};
  const entry = dropped > 0 ? { v: 1, p: pairs, d: dropped } : { v: 1, p: pairs };
  next[URL_STATE_KEY] = entry;
  w.calcrunStateArrived = true;
  try {
    w.history.replaceState(next, '', w.location.pathname + w.location.search + (rest.length ? `#${rest.join('&')}` : ''));
  } catch {
    // replaceState refused (sandboxed frame): keep the state in memory for this page life
    w.calcrunStateIn = entry;
    persisted = false;
  }
  return true;
}

/* -- The store (one per page) --------------------------------- */

export interface UrlFieldMeta {
  /** Visible input label, used in restore notices. Defaults to the key. */
  label?: string;
}

export interface UrlFieldRegistration {
  key: string;
  label?: string;
  /** Tool slug for the GA4 event; defaults to the last path segment. */
  toolSlug?: string;
  /** Decode a raw value from a link or history.state. */
  decode: (raw: string) => DecodedParam<unknown>;
  /** Put a restored value into the field's state. */
  apply: (value: unknown) => void;
  /** The field's current value, encoded explicitly, or null when it cannot be encoded. */
  current: () => string | null;
}

export interface RestoreOutcome {
  key: string;
  label: string;
  status: RestoreStatus;
  /** Numbers only, `adjusted` only: the value in the link and the value used. */
  original?: number;
  adjusted?: number;
}

export interface RestoreStatusSnapshot {
  /** Every field restored from a link or history.state, not yet corrected or cleared. */
  outcomes: readonly RestoreOutcome[];
  failed: readonly RestoreOutcome[];
  adjusted: readonly RestoreOutcome[];
  /** The worst outcome across fields, or 'none' when nothing was restored. */
  worst: 'none' | RestoreStatus;
  /** True while any field failed: the calculator must not present its result as the visitor's. */
  blocked: boolean;
  /** False when history.replaceState was refused, so reload will not keep the state. */
  persisted: boolean;
}

/** Debounce for history.state writes. */
export const STATE_WRITE_DEBOUNCE_MS = 300;
/** Quiet time after the last registration or restore before the arrival event is sent. */
export const ARRIVAL_EVENT_DELAY_MS = 400;
/** A hashchange this soon after an arrival is the tail of the same navigation. */
const ARRIVAL_HASHCHANGE_WINDOW_MS = 1000;

let initialised = false;
let persisted = true;
let arrivalPending = false;
let toolSlug: string | undefined;
let stash = new Map<string, string>();
/** The arrival's `=` tokens that could not become a pair, and the keys it carried. */
let arrivalDropped = 0;
let arrivalKeys = new Set<string>();
/** Worst outcome recorded since the current arrival began. */
let arrivalWorst: 'none' | RestoreStatus = 'none';
/** When the last arrival was handled; the hashchange that follows a fragment navigation's popstate must not overwrite it. */
let arrivalHandledAt = 0;
let lastWritten = '';
const owned = new Map<string, string>();
const registrations = new Map<string, UrlFieldRegistration[]>();
const consumed = new Set<string>();
const outcomes = new Map<string, RestoreOutcome>();
const listeners = new Set<() => void>();
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let eventTimer: ReturnType<typeof setTimeout> | null = null;

const WORST_ORDER: Record<RestoreStatus, number> = { restored: 0, adjusted: 1, failed: 2 };

function worstOf(list: Iterable<RestoreOutcome>): 'none' | RestoreStatus {
  let worst: 'none' | RestoreStatus = 'none';
  for (const o of list) if (worst === 'none' || WORST_ORDER[o.status] > WORST_ORDER[worst]) worst = o.status;
  return worst;
}

const EMPTY_STATUS: RestoreStatusSnapshot = {
  outcomes: [],
  failed: [],
  adjusted: [],
  worst: 'none',
  blocked: false,
  persisted: true,
};
let snapshot: RestoreStatusSnapshot = EMPTY_STATUS;

function publish(): void {
  const all = Array.from(outcomes.values());
  snapshot = {
    outcomes: all,
    failed: all.filter((o) => o.status === 'failed'),
    adjusted: all.filter((o) => o.status === 'adjusted'),
    worst: worstOf(all),
    blocked: all.some((o) => o.status === 'failed'),
    persisted,
  };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current restore outcomes (non-reactive; hooks use useUrlRestoreStatus). */
export function getRestoreStatus(): RestoreStatusSnapshot {
  return snapshot;
}

/**
 * Reactive restore outcomes for the page. The server and hydration render see
 * "nothing restored"; the real outcomes arrive right after hydration.
 */
export function useUrlRestoreStatus(): RestoreStatusSnapshot {
  return useSyncExternalStore(subscribe, getRestoreStatus, () => EMPTY_STATUS);
}

/** True while a field has an outcome that still describes what the visitor sees. */
function isUnresolved(key: string): boolean {
  const o = outcomes.get(key);
  return !!o && (o.status === 'failed' || o.status === 'adjusted');
}

/** Params to keep in history.state: the arrival state, overlaid with every owned value. */
function historyParams(): Array<[string, string]> {
  const merged = new Map(stash);
  for (const [key, value] of owned) if (!isUnresolved(key)) merged.set(key, value);
  return Array.from(merged);
}

/** Params for a Share link: every owned key, explicit, unresolved fields as originally received. */
function shareParams(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [key, value] of owned) {
    const v = isUnresolved(key) ? stash.get(key) : value;
    if (v !== undefined) out.push([key, v]);
  }
  return out;
}

/** Write the state to history.state now (the URL is not touched). */
function writeState(force: boolean): void {
  if (writeTimer !== null) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  const w = stateWindow();
  if (!w || !initialised) return;
  const params = historyParams();
  if (params.length === 0) return;
  const serial = serialiseStateFragment(params);
  if (!force && serial === lastWritten) return;
  lastWritten = serial;
  const st = w.history.state;
  const next: Record<string, unknown> = isPlainObject(st) ? { ...st } : {};
  next[URL_STATE_KEY] = { v: 1, p: params };
  try {
    w.history.replaceState(next, '');
    if (!persisted) {
      persisted = true;
      publish();
    }
  } catch {
    // Refused (sandboxed frame): keep it in memory and let the status say reload will not keep it
    w.calcrunStateIn = { v: 1, p: params };
    if (persisted) {
      persisted = false;
      publish();
    }
  }
}

/** Write any pending state now. */
export function flushUrlState(): void {
  writeState(false);
}

function scheduleWrite(): void {
  if (!stateWindow()) return;
  if (writeTimer !== null) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => writeState(false), STATE_WRITE_DEBOUNCE_MS);
}

function slugFromPath(w: StateWindow): string {
  return w.location.pathname.split('/').filter(Boolean).pop() ?? 'home';
}

function scheduleArrivalEvent(): void {
  if (!arrivalPending) return;
  if (eventTimer !== null) clearTimeout(eventTimer);
  eventTimer = setTimeout(() => {
    eventTimer = null;
    const w = stateWindow();
    if (!w || !arrivalPending) return;
    arrivalPending = false;
    // A figure that did not carry over is a failed transfer even when every bound field restored:
    // a link key no field binds, or a token that could not be parsed at all.
    const worst = arrivalWorst;
    const outcome: StateTransferOutcome =
      unusedArrivalKeys().length > 0 || arrivalDropped > 0 || worst === 'none' ? 'failed' : worst;
    trackStateTransfer(toolSlug ?? slugFromPath(w), outcome);
  }, ARRIVAL_EVENT_DELAY_MS);
}

/** Link keys from the current arrival that no field has bound (yet). */
function unusedArrivalKeys(): string[] {
  return Array.from(arrivalKeys).filter((k) => !consumed.has(k));
}

function setOutcome(outcome: RestoreOutcome): void {
  outcomes.set(outcome.key, outcome);
  if (arrivalPending && WORST_ORDER[outcome.status] > (arrivalWorst === 'none' ? -1 : WORST_ORDER[arrivalWorst])) {
    arrivalWorst = outcome.status;
  }
  publish();
}

function restoreField(reg: UrlFieldRegistration): void {
  const { key } = reg;
  if (consumed.has(key)) return; // a remounted input keeps the parent's state
  consumed.add(key);
  const raw = stash.get(key);
  if (raw === undefined) return;
  const label = reg.label ?? key;
  const decoded = reg.decode(raw);
  if (decoded.status === 'failed') {
    setOutcome({ key, label, status: 'failed' });
  } else {
    reg.apply(decoded.value);
    // The field's own state updates on the next render; until then the restored value is the owned one
    // (an anchor-click write or a Share between the two must not see the pre-restore value).
    if (decoded.status === 'restored') owned.set(key, raw);
    setOutcome(
      decoded.status === 'adjusted'
        ? { key, label, status: 'adjusted', original: decoded.original, adjusted: decoded.adjusted }
        : { key, label, status: 'restored' },
    );
  }
}

/** A new arrival (hashchange, or the boot's event): re-read the state and re-apply it to every bound field. */
function onArrival(w: StateWindow): void {
  const arrived = readStash(w);
  stash = new Map(arrived.pairs);
  lastWritten = serialiseStateFragment(stash);
  arrivalPending = true;
  arrivalDropped = arrived.dropped;
  arrivalKeys = new Set(stash.keys());
  arrivalWorst = 'none';
  arrivalHandledAt = Date.now();
  consumed.clear();
  outcomes.clear();
  publish();
  for (const list of registrations.values()) for (const reg of list) restoreField(reg);
  scheduleArrivalEvent();
}

/** A fragment navigation fires `popstate` first: take any state out of the address as early as possible. */
function onPopState(): void {
  const w = stateWindow();
  if (w && ingestLocationFragment(w)) onArrival(w);
}

function onHashChange(): void {
  const w = stateWindow();
  if (!w) return;
  if (ingestLocationFragment(w)) {
    onArrival(w);
    return;
  }
  // The popstate before this hashchange already handled an arrival (and wrote its state into the new
  // entry); writing the owned values now would put the PRE-arrival values back until React re-renders.
  if (Date.now() - arrivalHandledAt < ARRIVAL_HASHCHANGE_WINDOW_MS) return;
  writeState(true); // an anchor click opened a new history entry: carry the state into it
}

function init(): void {
  const w = stateWindow();
  if (!w || initialised) return;
  initialised = true;
  if (ingestLocationFragment(w) || w.calcrunStateArrived === true) arrivalPending = true;
  const arrived = readStash(w);
  stash = new Map(arrived.pairs);
  lastWritten = serialiseStateFragment(stash);
  if (arrivalPending) {
    arrivalDropped = arrived.dropped;
    arrivalKeys = new Set(stash.keys());
  }
  w.addEventListener('pagehide', flushUrlState);
  w.addEventListener('popstate', onPopState);
  w.addEventListener('hashchange', onHashChange);
  w.addEventListener(URL_STATE_ARRIVE_EVENT, () => onArrival(w));
}

/**
 * Bind one input to the store: restore it from the link or history.state (once
 * per page life), and keep its current value available to Share links and
 * history.state. Returns the unregister function. Hooks use this; so do tests.
 */
export function registerUrlField(reg: UrlFieldRegistration): () => void {
  const w = stateWindow();
  if (!w) return () => {};
  init();
  if (reg.toolSlug) toolSlug = reg.toolSlug;
  const list = registrations.get(reg.key) ?? [];
  list.push(reg);
  registrations.set(reg.key, list);
  const current = reg.current();
  if (current !== null) owned.set(reg.key, current);
  restoreField(reg);
  scheduleArrivalEvent();
  return () => {
    const remaining = (registrations.get(reg.key) ?? []).filter((r) => r !== reg);
    if (remaining.length > 0) {
      registrations.set(reg.key, remaining);
      return;
    }
    registrations.delete(reg.key);
    // Fold the last value into the arrival state so a remount (or the next write) is not stale
    const last = owned.get(reg.key);
    if (last !== undefined && !isUnresolved(reg.key)) stash.set(reg.key, last);
    owned.delete(reg.key);
  };
}

/** Tell the store a bound field's value changed (encoded explicitly; null = cannot be encoded). */
export function reportUrlFieldValue(key: string, encoded: string | null): void {
  if (encoded === null) {
    if (owned.delete(key)) scheduleWrite();
    return;
  }
  if (owned.get(key) === encoded) return;
  owned.set(key, encoded);
  scheduleWrite();
}

/** The visitor corrected this field: its restore outcome no longer applies. */
export function acknowledgeUrlField(key: string): void {
  if (outcomes.delete(key)) {
    publish();
    scheduleWrite();
  }
}

/** Forget every restore outcome (call from a Reset button: the page is back at its stated start). */
export function clearRestoreOutcomes(): void {
  if (outcomes.size === 0) return;
  outcomes.clear();
  publish();
  scheduleWrite();
}

/**
 * True when the link or history.state carried a value for this key (restored,
 * adjusted or failed) and it has not been corrected yet. SliderInput uses it to
 * ignore the range thumb's pre-hydration position, a coarse proxy that the
 * browser's own form restoration on Back would otherwise apply over the exact
 * value from history.state.
 */
export function hasRestoreOutcome(key: string): boolean {
  return outcomes.has(key);
}

/**
 * Keys in the arrival state that no field has bound (diagnostics; not shown to
 * visitors). A link key nobody binds means a figure did not carry over, so the
 * arrival event counts it as `failed`; W3-CTA tests assert this is empty.
 */
export function getUnusedStateKeys(): string[] {
  return Array.from(stash.keys()).filter((k) => !consumed.has(k));
}

/**
 * The link to share for the current page: origin + path + `#` + every param
 * owned by an enabled URL-state hook, values equal to defaults included.
 * Identical to the bare page URL (no query, no fragment) while URL state is
 * disabled. Pair it with SHARE_LINK_NOTICE.
 */
export function getShareableUrl(): string {
  const w = stateWindow();
  if (!w) return '';
  flushUrlState();
  const base = `${w.location.origin}${w.location.pathname}`;
  const params = initialised ? shareParams() : [];
  return params.length > 0 ? `${base}#${serialiseStateFragment(params)}` : base;
}

/** Test support: forget everything and detach from the page. Not for production code. */
export function resetUrlStateForTests(): void {
  if (writeTimer !== null) clearTimeout(writeTimer);
  if (eventTimer !== null) clearTimeout(eventTimer);
  writeTimer = null;
  eventTimer = null;
  initialised = false;
  persisted = true;
  arrivalPending = false;
  arrivalDropped = 0;
  arrivalKeys = new Set();
  arrivalWorst = 'none';
  arrivalHandledAt = 0;
  toolSlug = undefined;
  stash = new Map();
  lastWritten = '';
  owned.clear();
  registrations.clear();
  consumed.clear();
  outcomes.clear();
  listeners.clear();
  snapshot = EMPTY_STATUS;
}

/* -- Provider ------------------------------------------------ */

interface UrlStateContextValue {
  enabled: boolean;
  toolSlug?: string;
}

const UrlStateContext = createContext<UrlStateContextValue>({ enabled: false });

export interface UrlStateProviderProps {
  /** Default false: hooks inside behave exactly like useState and never touch history. */
  enabled?: boolean;
  /** Tool slug for the GA4 `state_transfer` event; defaults to the last path segment. */
  toolSlug?: string;
  children?: ReactNode;
}

export function UrlStateProvider({ enabled = false, toolSlug: slug, children }: UrlStateProviderProps) {
  const value = useMemo(() => ({ enabled, toolSlug: slug }), [enabled, slug]);
  return createElement(UrlStateContext.Provider, { value }, children);
}

/** True inside an enabled UrlStateProvider. */
export function useUrlStateEnabled(): boolean {
  return useContext(UrlStateContext).enabled;
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/* -- Hooks --------------------------------------------------- */

interface ParamCodec<T> {
  decode: (raw: string) => DecodedParam<T>;
  encode: (value: T) => string | null;
}

function useUrlParam<T>(
  key: string,
  defaultValue: T,
  codec: ParamCodec<T>,
  meta: UrlFieldMeta | undefined,
): [T, (next: SetStateAction<T>) => void] {
  const ctx = useContext(UrlStateContext);
  const enabled = ctx.enabled;
  const [value, setValue] = useState<T>(defaultValue);
  const codecRef = useRef(codec);
  codecRef.current = codec;
  const valueRef = useRef(value);
  valueRef.current = value;
  const settled = useRef(false);

  // Register and restore once after hydration (layout effect: before paint, before passive effects).
  useIsoLayoutEffect(() => {
    if (!enabled) return undefined;
    return registerUrlField({
      key,
      label: meta?.label,
      toolSlug: ctx.toolSlug,
      decode: (raw) => codecRef.current.decode(raw),
      apply: (v) => setValue(v as T),
      current: () => codecRef.current.encode(valueRef.current),
    });
    // Mount-only per key by design; the label and slug are read once.
  }, [enabled, key]);

  // Keep the explicit current value available to Share links and history.state.
  useEffect(() => {
    if (!enabled) return;
    reportUrlFieldValue(key, codecRef.current.encode(value));
  }, [enabled, key, value]);

  // Calling the setter after mount is the visitor (or a Reset) correcting the field.
  useEffect(() => {
    settled.current = true;
    return () => {
      settled.current = false;
    };
  }, []);

  const set = useCallback(
    (next: SetStateAction<T>) => {
      if (enabled && settled.current) acknowledgeUrlField(key);
      setValue(next);
    },
    [enabled, key],
  );

  return [value, set];
}

/** useState for a number, mirrored into the fragment state. Clamped to [min, max]; clamping is reported as `adjusted`. */
export function useUrlNumber(
  key: string,
  defaultValue: number,
  options: NumberCodecOptions = {},
  meta?: UrlFieldMeta,
): [number, (next: SetStateAction<number>) => void] {
  return useUrlParam(key, defaultValue, { decode: (raw) => decodeNumberDetailed(raw, options), encode: encodeNumber }, meta);
}

/** useState for one of a fixed set of values. A value outside the set is `failed`. */
export function useUrlEnum<T extends string | number>(
  key: string,
  defaultValue: T,
  allowed: readonly T[],
  meta?: UrlFieldMeta,
): [T, (next: SetStateAction<T>) => void] {
  return useUrlParam(key, defaultValue, { decode: (raw) => exact(decodeEnum(raw, allowed)), encode: encodeEnum }, meta);
}

/** useState for a boolean, carried as `1` / `0`. Anything else is `failed`. */
export function useUrlBool(
  key: string,
  defaultValue: boolean,
  meta?: UrlFieldMeta,
): [boolean, (next: SetStateAction<boolean>) => void] {
  return useUrlParam(key, defaultValue, { decode: (raw) => exact(decodeBool(raw)), encode: encodeBool }, meta);
}

/**
 * useState for structured data (e.g. a list of debts), carried as JSON.
 * `validate` turns parsed JSON into a clean value or null (null = `failed`).
 */
export function useUrlJson<T>(
  key: string,
  defaultValue: T,
  validate: (value: unknown) => T | null,
  meta?: UrlFieldMeta,
): [T, (next: SetStateAction<T>) => void] {
  return useUrlParam(key, defaultValue, { decode: (raw) => exact(decodeJson(raw, validate)), encode: encodeJson }, meta);
}

/**
 * Two-way sync for a value whose state lives elsewhere (SliderInput uses it
 * with its `id`). No-op outside an enabled provider or when `key` is falsy.
 * Returns `markEdited`: call it when the visitor commits a valid value (even
 * one equal to the current value) so a restore outcome for this field clears.
 */
export function useUrlNumberSync(
  key: string | false | null | undefined,
  value: number,
  apply: (next: number) => void,
  options: NumberCodecOptions = {},
  meta?: UrlFieldMeta,
): () => void {
  const ctx = useContext(UrlStateContext);
  const activeKey = ctx.enabled && key ? key : null;
  const valueRef = useRef(value);
  valueRef.current = value;
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useIsoLayoutEffect(() => {
    if (activeKey === null) return undefined;
    return registerUrlField({
      key: activeKey,
      label: meta?.label,
      toolSlug: ctx.toolSlug,
      decode: (raw) => decodeNumberDetailed(raw, optionsRef.current),
      apply: (v) => {
        if (!Object.is(v, valueRef.current)) applyRef.current(v as number);
      },
      current: () => encodeNumber(valueRef.current),
    });
    // Mount-only per key by design.
  }, [activeKey]);

  useEffect(() => {
    if (activeKey === null) return;
    reportUrlFieldValue(activeKey, encodeNumber(value));
  }, [activeKey, value]);

  return useCallback(() => {
    if (activeKey !== null) acknowledgeUrlField(activeKey);
  }, [activeKey]);
}

/* -- Pre-hydration DOM reconcile ----------------------------- */

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * The value the server rendered for a control, from its default state
 * (value attribute / selected option / defaultChecked).
 */
export function serverRenderedValue(el: FormControl): string {
  if (el instanceof HTMLSelectElement) {
    const def = Array.from(el.options).find((o) => o.defaultSelected) ?? el.options[0];
    return def ? def.value : '';
  }
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
    return el.defaultChecked ? 'on' : 'off';
  }
  return el.defaultValue;
}

/** The control's live value in the same shape as serverRenderedValue(). */
export function liveValue(el: FormControl): string {
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
    return el.checked ? 'on' : 'off';
  }
  return el.value;
}

/**
 * Once, straight after hydration: if the control's live DOM value differs
 * from what the server rendered (typed before hydration, or restored by the
 * browser on Back), call `apply(liveValue)`. For checkboxes/radios the value
 * is 'on' or 'off'. Must be called in the component that renders the control.
 */
export function useHydrationReconcile<E extends FormControl>(ref: RefObject<E | null>, apply: (live: string) => void): void {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const live = liveValue(el);
    if (live !== serverRenderedValue(el)) applyRef.current(live);
    // Mount-only by design.
  }, []);
}

/** Stable callback that always calls the latest `fn` (for effects and timers). */
export function useLatestCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}
