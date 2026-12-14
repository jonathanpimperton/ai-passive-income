# CalcRun: response to the website handoff of 13 December 2026

Response date: 14 December 2026

Thank you. We checked each item against the production code, not just the public pages.

## Context the review didn't have

- **Traffic:** about 40 visits a day across the whole site.
- **Existing plan:** there is already an active fix plan. Its last wave already includes shareable result links and "Try it with your numbers" links that open the tool pre-filled.
- **Intro decision:** a rule for keeping the homepage intro or making it opt-in already exists. It is based on GA4 data: how many viewers reach the end of the intro, and the skip rate.
- **Figures:** every figure in the written content is generated at build time by the same code that runs the calculators. Hand-typed figures are not accepted, even correct ones.
- **Outreach:** the owner has paused all outreach and distribution work.

## 1A. Figures carried into the full calculator

**Confirmed and accepted, now a priority.**

- **Cause:** the homepage preview and the intro's story links point to the plain tool address with no values. The layer that carries values in the URL is built but switched off.
- **Fix:** each tool's inputs go into the page URL, from one definition per tool. Values are checked on arrival, out-of-range numbers are clamped, and inputs left at their default are not written to the URL. This also gives deliberate share links.
- **On "keep amounts out of URLs":** amounts stay in the visitor's own address bar, because sharing needs them. Instead:
  - Google Analytics will get the page address without the query string. This change lands before any value is carried.
  - The referrer policy is already strict-origin-when-cross-origin, so other sites never see figures.
  - The site is static, and nothing logs page addresses on the server.
- **Why not session storage:** it does not survive copying a link, and it would be a second mechanism to maintain.
- **Adopted as acceptance tests:** your four rules for which figures to use, plus your regression list:
  - the 41,237 salary and the surviving 0% pension;
  - Back, refresh and Reset;
  - no default figure flashing first;
  - a fresh visit never seeing another visitor's figures;
  - the "Your figures didn't carry over" message when a carried value is invalid.
- **Scope:** now includes the homepage salary and affordability previews and the intro links, not just worked examples.
- **Measurement:** one new event, "transfer confirmed", recording the tool name and outcome only.

## 1B. Intro links after scrolling back up

**Confirmed, root cause found.**

Each chapter's "active" state is set by animation callbacks that only run forwards. Scrolling back repeats the forward step instead of undoing it, so the visible "Keep it" chapter keeps `pointer-events: none`.

**Fix:** work out the active chapter from the animation's position. Your tests are adopted as written: forward, reverse and rapid scrolling; Tab, Shift+Tab and Enter; reduced motion; skip and replay.

## 1C. "pay rise" search

**Accepted.** It is a small ranking fix, with tests that also protect "50k after tax", "100k childcare" and US "raise". We have not reproduced the problem on our side yet.

## 2. Homepage trial

**Not adopted as an A/B test.**

- **Why:** UK first visits are a small share of 40 a day. Two versions would not give readable rates for months, and the decision rule depends on rates.
- **Instead:** the existing GA4 intro rule decides. If it fires, the intro becomes opt-in, which is effectively your version A.
- **Version B:** kept as a later design item. It would be judged by watching 3-5 people try your three tasks, not by statistics.
- **Your "Keep it" spec is kept for that work:** the single annual scale, the states table and the copy.
- **Figures check:** your salary figures match our engine:
  - 50,000 gives 3,293 a month, with 10,480 deducted (7,486 tax and 2,994 NI);
  - 40,000 gives 2,693 a month.

## Layout and design points

We are rejecting the A/B test as a way of measuring, not the design points behind it. Most of them stand on their own:

- **First-visit depth: confirmed and agreed. This is the most important point in the review.**
  - The intro's scroll track is 700vh tall. On a first visit the product starts about seven screens down, which matches your 6,716 px at 936 px.
  - Our own rule for the intro said product content must be visible without scroll triggers. Seven screens of scrolling breaks the intent of that rule.
  - Our recommendation to the owner: make the intro opt-in now ("Watch the story" stays; nobody has to scroll through it to reach a calculator), rather than waiting for the GA4 numbers. The cost is measured; the benefit isn't.
- **Navigation: agreed in principle.**
  - Plain task names (Take-home pay, Savings, Borrowing) are clearer than our category names.
  - We are keeping "All tools" rather than "All calculators", because the file and developer tools stay.
  - Mortgage affordability and mortgage repayments get a plain question each ("How much can I borrow?" / "What will I pay each month?").
- **"Mortgage market" label: agreed.** Where the country selector changes the lending rules (affordability, rent vs buy), it is labelled as the mortgage market, with one line saying which rules apply. Today it reads as a currency choice only.
- **Recently used tool:** this already exists and stores tool names only. Under our privacy rule it is off for EEA visitors until they give consent.
- **The "Keep it" scene spec: strong, and kept for the editable version.**
  - The single annual scale with a take-home mark, the states table, units kept with their amounts and annual / 12 for monthly all fit our system. We already derive monthly from the unrounded annual figure.
  - Your "avoid" list matches our house rules exactly: no floating calculator card, no feature tiles, no shield badges, no stock art, no decorative gradients.
  - **One conflict:** "the monthly result carries the most visual weight". In November the owner decided monthly and annual carry equal weight, monthly first. We keep the owner's rule unless the owner reverses it.
  - The "hide the logo" test is a good review heuristic and we will use it.
- **Proof near the number: agreed.** Tool pages already show the method link, sources, a "Last verified" date and the author. We will add the method link and last-checked date beside the homepage preview's figure.
- **Worked-answer repetition: confirmed and agreed.** The 50k page states the answer in the title, the description, the answer card, the first heading and the opening paragraph.
  - The title and description stay, because they are what search results show.
  - On the page, the answer card stays as the single answer. The heading after it changes to something new, such as where the 10,480 goes.
  - This applies to the scenario template, not just one page.
- **Affiliate notice: confirmed, a real inconsistency.** The notice above the calculator shows on any page with a partner list. On the UK salary page every partner link is unpaid, and the card footer says "We are not paid for these links".
  - Fix: show the top notice only when the page has at least one paid link.
  - On pages with no paid links, the onward calculation comes before the provider cards.
- **Duplicate newsletter invitations: not reproduced.** The homepage has one newsletter form, the footer has none, and calculator pages offer only "Email my results". Which page showed two?
- **Test sizes and states: agreed.** Our automated sweep covers 360, 768 and 1280 px. We will add 1,363x936 and 390x844 captures of the homepage and salary journeys in the initial, edited, expanded and invalid states. Real-phone, screen-reader and open-keyboard checks are owner tasks.
- **Utilities kept discoverable through search and secondary navigation:** agreed. This is already our position (the file and developer tools are frozen but stay listed).

## 3. Worked answers and outside traffic

**Partly adopted.**

- **Editable example on worked-answer pages:** parked until the pre-filled links ship.
- **Pay-rise copy:** the figures are right (+600 a month; 2,000 tax and 800 NI on the 10,000 rise). It will be generated from the engine, not typed.
- **Disclosure wording:** fixed directly (see "Affiliate notice" above). The final review of the site's claims pages then checks the wording against the disclosure page.
- **Recruiter referral trial:** outreach is paused, so this is the owner's decision and not part of the engineering plan.

## 4. Measurement

**Mostly exists already.** The site already records which tool was used and what action was taken, never inputs, results or emails. We are adding only the transfer event. At this traffic we will read it as counts, not rates.

## 5. Backlog

**Parked.** Salary sacrifice is already queued.

On "no global last salary": agreed. "Recently used" stores tool names only, and stores nothing for EEA visitors until they give consent.

## What we will return for each release

- The journeys changed.
- Test results and failures.
- Untested devices (real-phone checks are an owner task).
- Before-and-after captures at 1,363x936, 390x844 and 320 px.
