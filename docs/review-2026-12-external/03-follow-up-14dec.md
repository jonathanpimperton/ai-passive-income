# CalcRun | Follow-up on the implementation plan

14 December 2026 · Response to the production review of the 13 December handoff

**Keep the existing fix plan. Resolve how personal figures travel between pages before turning on prefilled links.** The intro fix and search change can proceed independently. This note reviews the proposed approach. It does not certify a deployment.

## 1. Use one format for calculator inputs and protect the values

The proposed shared input definitions are a good fit. The open question is where the browser puts the values. [CalcRun’s privacy notice](https://www.calcrun.com/privacy/) says calculator inputs stay in the browser, with an exception when someone emails results.

A URL such as `/calculator/?salary=41237` sends the query to the host on navigation or reload. The same applies when a recipient opens a copied link. Even if no logs are kept, the host receives the request. The proposed referrer policy also allows the query in same-origin referrers. Removing it from GA4’s page address alone leaves both issues unresolved.

**Recommended change.** Reuse the shared encoder and validator. For published examples, an identifier for the public preset is sufficient. For personal values, use a client-read fragment such as `/calculator/#salary=41237` if the link needs to carry them. The two paths here illustrate URL syntax only. Preserve existing section links.

- During ordinary navigation, read the fragment locally and remove it from the visible address once the destination can preserve the calculation through refresh and Back. Avoid a permanent record of the last salary.
- Create a portable link when the visitor chooses **Share**. State “Anyone with this link can see the figures you entered.” A fragment is readable by page scripts and by anyone holding the link. It is not encryption.
- Before enabling the feature, test a synthetic salary of **£41,237** with a **0% pension**. Check navigation, reload, Back, a same-site link and opening a copied link in a fresh browser. Verify the amount is absent from requests to the host, referrers and analytics payloads. Include initial and history-driven page views, page location, page referrer and the transfer event. Test with analytics enabled and declined.
- If the design still uses queries for personal amounts, document exactly who receives them and reconcile the public privacy wording before launch. The proposed behaviour is the concern here. No current leak has been established.

## 2. Close two gaps in restoration

| Test | Pass condition |
| --- | --- |
| Preview starts at 0% pension. Full tool normally starts at 5%. | The full tool opens at 0% on its first visible result. Only omit a field if the receiving tool will reconstruct the same value. Repeat with a changed receiving default. |
| A link contains an invalid or out-of-range amount. | The visitor is told which input could not be restored. If a limit is applied, show the adjustment and distinguish it from an exact restoration. A rejected link cannot silently display an unrelated default as the visitor’s result. |

For the single transfer event, use the tool name and an outcome such as `restored`, `adjusted` or `failed`. Count those separately. A destination-only event cannot count a navigation that never arrived. Use the counts as a diagnostic and retain the end-to-end tests.

Keep the existing checks for the mortgage deposit, term, rate, estimated versus manually entered take-home pay and zero credit commitments. Generate published figures from the calculator engine. The values in these notes are test inputs.

## 3. Search evidence from the live site

Retested on 14 December in desktop Chrome using the [homepage](https://www.calcrun.com/) header search. The preview showed UK selected. Enter each phrase without quotes and read the suggestions before pressing Enter.

| Query | First result observed | Requested behaviour |
| --- | --- | --- |
| `pay rise` | £100k childcare cliff | Promote the [UK £40k to £50k worked example](https://www.calcrun.com/scenarios/pay-rise-shock-uk/), which appeared second on both attempts. |
| `50k after tax` | UK £50k after-tax example | Preserve first place. |
| `100k childcare` | £100k childcare cliff | Preserve first place. |
| `raise` | US $75k to $100k raise | Preserve first place. |

## 4. Keep the homepage decision small

At the reported traffic level, use the existing GA4 intro rule and defer the A/B test. Record the rule’s thresholds, observation window, eligible first visits and actual counts when making the decision. A completed animation alone cannot establish whether the visitor found the right tool.

If the editable **Keep it** scene is revisited, watch three to five people change a salary, find mortgage affordability and reopen a recent tool. Keep the original typography and the teal line that reveals deductions. Check that people can reach a different calculator without touching the salary example.

Keep outreach paused and the wider backlog parked. Retain the planned disclosure review. For each release, return the changed journeys, test results, failures and untested devices, plus before-and-after captures at 1,363 × 936, 390 × 844 and 320 px wide. List the owner’s real-phone checks separately.

### Technical references

- [HTTP request targets, RFC 9112 §3.2.1](https://www.rfc-editor.org/rfc/rfc9112.html#section-3.2.1)
- [MDN on URI fragments](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) and [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy)
- [Google Analytics configuration fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config) and [automatic page views](https://developers.google.com/analytics/devguides/collection/ga4/views)
