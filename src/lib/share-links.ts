/**
 * What the Share control puts in links (plan W3-STATE, review S2 of 14 Dec 2026).
 *
 * - Copy link copies getShareableUrl(): the page URL plus, once URL state is
 *   enabled, the visitor's figures in the fragment. The control shows
 *   SHARE_LINK_NOTICE beside it whenever linkCarriesFigures() is true.
 * - The social buttons share the page only: origin + path, never the fragment.
 *   A provider's share dialog receives the URL in its own query string and the
 *   link then lives on that provider; the figures must not go there by a click.
 *   stripFragment() is applied here, not left to the caller.
 * With URL state disabled getShareableUrl() is the bare page URL, so every URL
 * built here is exactly what the control built before URL state existed.
 */
import { parseStateFragment } from './url-state';

export type SocialPlatform = 'twitter' | 'facebook' | 'linkedin' | 'reddit';

/** The URL without its fragment. */
export function stripFragment(url: string): string {
  const i = url.indexOf('#');
  return i < 0 ? url : url.slice(0, i);
}

/** True when the URL's fragment carries calculator figures (at least one `key=value` token). */
export function linkCarriesFigures(url: string): boolean {
  const i = url.indexOf('#');
  return i >= 0 && parseStateFragment(url.slice(i)).pairs.length > 0;
}

/** The four provider share URLs for a page. The page URL is always sent without its fragment. */
export function socialShareUrls(pageUrl: string, text: string): Record<SocialPlatform, string> {
  const url = encodeURIComponent(stripFragment(pageUrl));
  const title = encodeURIComponent(text);
  return {
    twitter: `https://twitter.com/intent/tweet?text=${title}&url=${url}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    reddit: `https://www.reddit.com/submit?url=${url}&title=${title}`,
  };
}
