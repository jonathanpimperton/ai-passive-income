/**
 * A hand-made browser for the URL-state unit tests (the repo has no jsdom):
 * a location that parses real URLs, a history whose `state` is structured-cloned
 * like a browser's, and window-level events. Test support only; nothing in the
 * site imports this file.
 */
export class FakeLocation {
  private url: URL;
  constructor(href: string) {
    this.url = new URL(href);
  }
  get href(): string {
    return this.url.href;
  }
  get origin(): string {
    return this.url.origin;
  }
  get pathname(): string {
    return this.url.pathname;
  }
  get search(): string {
    return this.url.search;
  }
  get hash(): string {
    return this.url.hash;
  }
  /** Set the address without any event (what history.replaceState does). */
  setSilently(relative: string): void {
    this.url = new URL(relative, this.url);
  }
}

export interface ReplaceCall {
  state: unknown;
  /** The url argument as passed, or undefined when the URL was left alone. */
  url: string | undefined;
}

export class FakeHistory {
  state: unknown;
  readonly replaceCalls: ReplaceCall[] = [];
  /** Set to make replaceState throw, like a sandboxed frame. */
  throwOnReplace: Error | null = null;
  constructor(
    private readonly loc: FakeLocation,
    state: unknown = null,
  ) {
    this.state = state === null ? null : structuredClone(state);
  }
  replaceState(state: unknown, _title: string, url?: string): void {
    if (this.throwOnReplace) throw this.throwOnReplace;
    this.state = structuredClone(state);
    this.replaceCalls.push({ state: this.state, url });
    if (url !== undefined) this.loc.setSilently(url);
  }
}

export interface FakeBrowser {
  window: Record<string, unknown> & {
    location: FakeLocation;
    history: FakeHistory;
    addEventListener: EventTarget['addEventListener'];
    dispatchEvent: EventTarget['dispatchEvent'];
  };
  location: FakeLocation;
  history: FakeHistory;
  /** Same-document navigation to a URL that differs only in its fragment: sets it, then fires `popstate` and `hashchange` (in that order, as browsers do). */
  navigateHash(hash: string): void;
}

/** A page at `href`, optionally with an existing history entry state (a reload keeps it). */
export function createFakeBrowser(href: string, state: unknown = null): FakeBrowser {
  const location = new FakeLocation(href);
  const history = new FakeHistory(location, state);
  const target = new EventTarget();
  const window = {
    location,
    history,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
    document: {},
    Event,
  } as FakeBrowser['window'];
  window.window = window;
  return {
    window,
    location,
    history,
    navigateHash(hash: string) {
      location.setSilently(`${location.pathname}${location.search}${hash}`);
      // A fragment navigation starts a new history entry with no state
      history.state = null;
      target.dispatchEvent(new Event('popstate'));
      target.dispatchEvent(new Event('hashchange'));
    },
  };
}
