/**
 * The pre-paint "arrival" script for calculator state carried in the URL
 * fragment, as a classic-script string for BaseLayout's head boot.
 *
 * Why it runs in the head, before Google Analytics can load (plan W3-STATE /
 * W3-GA-URL, external review follow-up 14 Dec 2026): a link such as
 * `/tools/.../salary-uk/#salary=41237&pension=0` carries the visitor's figures.
 * A fragment is never sent to the server and never appears in a Referer or
 * `document.referrer`, but page scripts can read it, and a history-based GA4
 * page view reads the live address. So the fragment is moved out of the
 * address into `history.state` BEFORE gtag.js is even requested (this script
 * runs before the consent script in the head), so the address that analytics
 * and any later history listener can read is clean.
 *
 * What this does NOT hide: the browser keeps the original navigation URL, with
 * the fragment, in `performance.getEntriesByType('navigation')[0].name` for the
 * life of the page, and no script can clear it. A script that goes looking
 * there (an analytics or bot-detection script) could read the figures. None is
 * known to; `document.URL`, `location`, `document.referrer` and
 * `navigation.currentEntry.url` are clean. Do not claim more than this.
 *
 * Contract
 * - A fragment is split on `&`. A token with `=` is STATE, whether or not it
 *   parses, and EVERY such token is removed from the address (a malformed
 *   token such as `=41237` or `%ZZ=41237` must not keep its figure in the
 *   address). A token with `=`, a non-empty key that decodes, and a first-seen
 *   key becomes a pair (key and value percent-decoded; an undecodable value is
 *   kept raw, so the strict decoders later report it as a failed field). Every
 *   other `=` token is counted in `d` (dropped): empty or undecodable key,
 *   repeated key, or past the 200-pair cap.
 * - A token without `=` is a section anchor and is left alone, as is a token
 *   starting `:~:` (a text-fragment directive). A fragment with no `=` token
 *   at all (`#faq`, `#:~:text=...`) is untouched.
 * - The pairs go to `history.state.calcrunState = { v: 1, p: [[key, value], ...] }`
 *   plus `d: <count>` when anything was dropped (other history.state members
 *   are preserved), the state tokens are removed from the address with
 *   `history.replaceState` (anchor tokens stay), and
 *   `window.calcrunStateArrived` is set to true.
 * - If `replaceState` is refused (sandboxed frame), the state is kept in
 *   `window.calcrunStateIn` for this page life instead; the address is left as is.
 * - `popstate` and `hashchange` are handled the same way (a share link pasted
 *   into the address bar of an already open tool, or clicked on its page), then
 *   `calcrun:statearrive` is dispatched so bound calculators re-read their
 *   state. Browsers fire `popstate` BEFORE `hashchange` for a fragment
 *   navigation, so listening to `popstate` too is what keeps the figures out of
 *   the address before a later-registered analytics history listener runs
 *   (listeners run in registration order, and this script registers first).
 * - Nothing is written to localStorage or sessionStorage, and nothing throws.
 *
 * src/lib/url-state.ts implements the same split in TypeScript for the
 * fallback path (pages without this boot) and for the tests; the unit tests
 * run both over the same inputs and require identical results.
 * Keep this ES5 and dependency-free: it runs before anything else on the page.
 */
export const URL_STATE_KEY = 'calcrunState';
export const URL_STATE_ARRIVE_EVENT = 'calcrun:statearrive';
export const URL_STATE_MAX_PAIRS = 200;

export const URL_STATE_INLINE_JS =
  '(function(){var K="' + URL_STATE_KEY + '",MAX=' + URL_STATE_MAX_PAIRS + ';' +
  // decodeURIComponent throws on a malformed escape: null tells the caller
  'function dec(s){try{return decodeURIComponent(s)}catch(e){return null}}' +
  'function take(){var h=location.hash;if(h.length<2||h.indexOf("=")<0)return false;' +
  'var parts=h.slice(1).split("&"),pairs=[],rest=[],seen=Object.create(null),drop=0,i,t,e,k,v;' +
  'for(i=0;i<parts.length;i++){t=parts[i];e=t.indexOf("=");' +
  'if(e<0||t.slice(0,3)===":~:"){rest.push(t);continue}' +
  // every other token with "=" leaves the address; those that cannot become a pair are counted
  'if(e===0){drop++;continue}' +
  'k=dec(t.slice(0,e));if(k===null||seen[k]){drop++;continue}seen[k]=1;' +
  'v=dec(t.slice(e+1));if(v===null)v=t.slice(e+1);' +
  'if(pairs.length<MAX)pairs.push([k,v]);else drop++}' +
  'if(!pairs.length&&!drop)return false;' +
  'var st=history.state,o={},p,s={v:1,p:pairs};if(drop)s.d=drop;' +
  'if(st&&typeof st==="object"&&!Array.isArray(st))for(p in st)if(Object.prototype.hasOwnProperty.call(st,p))o[p]=st[p];' +
  'o[K]=s;window.calcrunStateArrived=true;' +
  // replaceState can throw SecurityError in sandboxed frames: keep the state in memory instead
  'try{history.replaceState(o,"",location.pathname+location.search+(rest.length?"#"+rest.join("&"):""))}' +
  'catch(x){window.calcrunStateIn=s}' +
  'return true}' +
  'function fire(){try{window.dispatchEvent(new Event("' + URL_STATE_ARRIVE_EVENT + '"))}' +
  'catch(e){var ev=document.createEvent("Event");ev.initEvent("' + URL_STATE_ARRIVE_EVENT + '",false,false);window.dispatchEvent(ev)}}' +
  'function on(){if(take())fire()}' +
  'take();window.addEventListener("popstate",on);window.addEventListener("hashchange",on)})();';
