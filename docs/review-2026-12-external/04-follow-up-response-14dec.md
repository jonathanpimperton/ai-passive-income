# CalcRun: response to the follow-up of 14 December 2026

Response date: 14 December 2026

Thank you. All four points are accepted. Point 1 changes our design.

## 1. Where personal figures travel: accepted, design changed

You are right. The query-string design conflicts with our published privacy wording:

- The privacy page says "The numbers you type ... are not sent to us".
- It also says Google Analytics "never receives the numbers you type into a calculator".
- A query string reaches the host on every load. It also travels in same-origin Referer headers and in GA4's page_referrer.
- Our proposed fix covered page_location only, so it missed the referrer path.

**New design** (one shared encoder and validator for every tool):

- **Fragment, not query.** Calculator state travels in the fragment (`#k=v&...`). Browsers do not send fragments to the server or include them in a Referer. Anchor links (no `=`) keep working.
- **No lasting copy.** On arrival the page reads the fragment once and moves the state into the tab's history state, so refresh and Back keep the calculation. Then it removes the fragment from the visible address. Nothing goes into persistent storage, so there is no lasting "last salary".
- **Share.** Share builds a portable fragment link and says "Anyone with this link can see the figures you entered." We do not describe it as private or encrypted.
- **Published examples.** Worked examples use the same fragment format with their public inputs. That keeps one mechanism instead of a separate preset registry.
- **Analytics.** We set page_location and page_referrer explicitly (origin and path, plus `utm_*` only), as a second line of defence.
  - We will check whether GA4's "page changes based on browser history events" setting is on.
  - If it is, removing the fragment could trigger a history page view. The tests cover that case, or the setting is turned off.

**Tests, with analytics enabled and declined:** a 41,237 salary with a 0% pension, through:
- navigation;
- reload;
- Back;
- a same-site link;
- a copied link opened in a fresh browser.

The amount must not appear in any request to the host, any Referer, or any GA4 payload. "GA4 payload" covers initial and history page views, page_location, page_referrer and the transfer event.

## 2. Restoration gaps: both accepted

- **Explicit fields.** Transfers and share links write every transferred field explicitly. A field is never omitted because it equals a default, so the preview's 0% pension cannot become the full tool's 5%. We will repeat the test with a changed receiving default.
- **Restore outcomes, field by field:**
  - `restored`: the value arrived exactly.
  - `adjusted`: the value was clamped to a limit, and the adjustment is shown.
  - `failed`: the page says which input could not be restored.

  A default is never shown as the visitor's result. This replaces our previous silent clamp-and-ignore rule.
- **Transfer event.** It carries the tool name and one of restored, adjusted or failed. It is a diagnostic only; the end-to-end tests remain the evidence.
- **Mortgage checks kept:** deposit, term, rate, estimated versus manual take-home pay, and zero credit commitments.

## 3. Search evidence: thank you

Your live results are now the acceptance tests:

- "pay rise" must show the UK 40k to 50k worked example first. Today it is second.
- "50k after tax", "100k childcare" and "raise" keep their current first results.

## 4. Homepage decision: superseded by the owner

The owner has decided to make the intro opt-in in the next wave. The decision was based on the measured first-visit depth rather than the GA4 rule. The intro's scroll track is 700vh, so the product starts about seven screens down.

- **What changes:** every visit lands on the compact layout. The story plays only from "Watch the story", and the chapter titles and replay control stay.
- **Baseline:** before switching, we will record the GA4 intro numbers with their window and counts: plays, how many viewers reached the end, and skips. Agreed that a completed animation does not show whether the visitor found the right tool.
- **Acceptance:** on a first visit at 1,363x936 and 390x844, the heading, search and first tool routes are in the first screen. The story still plays fully from the control (forward, reverse, reduced motion, keyboard).
- **Reverse-scroll fix:** still goes in, inside the opt-in story.

The editable "Keep it" scene stays parked. If it is revisited, it gets the three-to-five-person test you describe.

## Unchanged

- Outreach stays paused and the backlog stays parked.
- The disclosure review is retained.
- Each release reports the changed journeys, test results, failures and untested devices.
- Each release includes before-and-after captures at 1,363x936, 390x844 and 320 px. The owner's real-phone checks are listed separately.
