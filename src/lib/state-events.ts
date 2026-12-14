/**
 * The one GA4 event for the "figures carried over" feature (plan W3-STATE,
 * external review follow-up 14 Dec 2026).
 *
 *   gtag('event', 'state_transfer', { tool_slug: 'salary-uk', outcome: 'adjusted' })
 *
 * It is a diagnostic: it counts arrivals whose link carried calculator state,
 * split by the WORST per-field outcome (failed > adjusted > restored), so a
 * broken transfer shows up as a count of `failed`. The end-to-end tests stay
 * the evidence.
 *
 * Privacy contract (the privacy page says GA4 "never receives the numbers you
 * type into a calculator"):
 * - the payload is exactly a tool slug and one of three words, nothing else;
 * - the slug must look like a slug (starts with a letter, lower-case letters,
 *   digits and hyphens, at most 60 characters), so a number or a value copied
 *   from a field cannot be passed through by mistake;
 * - nothing is sent unless Google Analytics is actually loaded and not
 *   declined, the same condition the other events use.
 * Event names follow the existing taxonomy (snake_case, `tool_slug` parameter).
 */
export type StateTransferOutcome = 'restored' | 'adjusted' | 'failed';

export const STATE_TRANSFER_EVENT = 'state_transfer';

const SLUG = /^[a-z][a-z0-9-]{0,59}$/;
const OUTCOMES: readonly string[] = ['restored', 'adjusted', 'failed'];

type Gtag = (...args: unknown[]) => void;

interface ConsentState {
  id?: string;
  choice?: string | null;
  loaded?: boolean;
  off?: boolean;
  embed?: boolean;
}

/** True when analytics is loaded and the visitor has not declined it. */
export function analyticsIsActive(): boolean {
  if (typeof window === 'undefined' || typeof (window as unknown as { gtag?: unknown }).gtag !== 'function') return false;
  const c = (window as unknown as { calcrunConsent?: ConsentState }).calcrunConsent;
  if (!c) return true; // gtag exists without the consent API (a test page): it is the loader's job to have gated it
  if (c.off || c.embed || c.choice === 'declined' || c.loaded === false) return false;
  // Google's own opt-out flag, set by the banner's Decline
  if (c.id && (window as unknown as Record<string, unknown>)[`ga-disable-${c.id}`] === true) return false;
  return true;
}

/**
 * Send the event. Returns true when it was handed to gtag, false when it was
 * not sent (analytics off or declined, or an argument that is not a slug or
 * an outcome).
 */
export function trackStateTransfer(toolSlug: string, outcome: StateTransferOutcome): boolean {
  if (!SLUG.test(toolSlug) || !OUTCOMES.includes(outcome)) return false;
  if (!analyticsIsActive()) return false;
  (window as unknown as { gtag: Gtag }).gtag('event', STATE_TRANSFER_EVENT, { tool_slug: toolSlug, outcome });
  return true;
}
