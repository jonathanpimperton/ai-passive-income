# CalcRun website handoff

[CalcRun](https://www.calcrun.com/) · 13 December 2026 · Revised after independent design, engineering and visitor reviews

**Someone who enters £50,000 and sees £3,293 a month should see the same answer when they open the full calculator.** Fix that journey first. Then test whether making the existing artwork interactive helps people answer their own questions sooner.

This is the consolidated brief. It supersedes the earlier handoff and split-screen mock-up. Start from the live site’s components, typefaces and calculation engines. **Section 1 is the first release.** The next sections describe trials and later work.

## Delivery order

| Stage | Work | When to move on |
| --- | --- | --- |
| **First release** | Preserve figures across pages, fix unresponsive intro links and improve the “pay rise” search result. | The regression checks in section 1 pass. These fixes apply to everyone. |
| **Homepage trial** | Compare a shorter homepage with the same page featuring one editable UK salary example. | People can get a useful result without making mortgage, savings or return visits harder. |
| **Traffic trial** | Test one recruiter referral to an existing worked example. | Review visits and feedback before expanding to other publishers. Keep this trial separate from the homepage test. |
| **Later** | Choose from the backlog using evidence of demand. | New calculators, wider redesigns and recurring publishing commitments are separate decisions. |

**Evidence and limits.** The original walkthrough used public pages, sample figures and desktop Chrome at 1,363 × 936 CSS pixels. Three reviewers examined the brief independently. The review did not cover production code, phone testing, private analytics or Search Console data. The checkboxes below describe work to verify. Reproduce the issues against the current build before changing it.

## 1. First release

### 1A. Keep the visitor’s calculation intact

**Observed behaviour.** The full tools reopened with their own defaults. Re-entering the original figures and assumptions restored both answers. Start by tracing how values pass between pages. There is no evidence from these tests that the formulas need changing.

| Route to reproduce | Before opening the full tool | What appeared instead |
| --- | --- | --- |
| [Homepage](https://www.calcrun.com/) → take-home pay → UK → enter £50,000 → open [full salary calculator](https://www.calcrun.com/tools/income-and-planning/salary-uk/) | 0% pension, **£3,293 a month** | £35,000 salary, 5% pension on full pay, **£2,277 a month** |
| [£50k worked answer](https://www.calcrun.com/scenarios/50k-salary-uk-take-home/) → “Try it with your numbers” | £50,000 salary, 0% pension, **£3,293 a month** | The same £35,000 and 5% defaults |
| Homepage → UK affordability → enter £65,000 income and £30,000 deposit → open [full mortgage calculator](https://www.calcrun.com/tools/debt-and-loans/mortgage-affordability/) | **£300,155** maximum home price | £80,000 income, £40,000 deposit, **£358,865** maximum home price |

**Which figures to use**

1. If the current input is incomplete or invalid, clear the stale answer and prevent the old figures being transferred. Let the visitor correct the field.
2. For an edited calculation, carry the current valid values and assumptions together. Preserve explicit zeroes, including a 0% pension. For an untouched live preview, carry the example actually displayed.
3. For a published example, use its named preset unless the visitor has edited it. A specific edit takes precedence over the article’s starting values. A fresh, unrelated visit to the full tool can use clearly labelled defaults.
4. Resolve the values before displaying a result. If restoration fails, say “Your figures didn’t carry over. Please enter them again.” Suppress the result or clearly identify any example. Never pass a silent reset off as the visitor’s answer.

Recalculate from a shared definition of each tool’s inputs and assumptions. For example, transfer validated state once within the same tab and keep separate history state for Back. Avoid a global “last salary” value. Keep personal amounts out of URLs, referrers, analytics and logs. Preserve deliberate sharing, email and PDF actions and the [privacy commitments](https://www.calcrun.com/privacy/).

**Repeatable test cases**

Keep these inputs fixed in automated tests. Live rates and defaults can change.

| Case | Fixed assumptions | Expected result |
| --- | --- | --- |
| UK salary | [2026/27](https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027), England, Wales and Northern Ireland, tax code 1257L, one job, employee NI category A, no pension or student loan | £50,000 gross gives **£3,293 a month**. £40,000 gives **£2,693 a month**. |
| UK mortgage | One earner on £65,000, £4,021 monthly take-home as displayed, £30,000 deposit, no other credit payments. Term 25 years, rate 5.39%, stress rate 7.58%, payment ceiling 50% of take-home pay, income cap 4.5×. | **£300,155** maximum home price, including the deposit, using the reviewed rounding. |

**Regression checks**

- [ ] Run all three routes above. The first visible result, input fields, assumptions, graphic and breakdown agree. No default figure flashes before the transferred one.
- [ ] Repeat the salary transfer with **£41,237** so a hard-coded £50k preset cannot pass. Compare with the preview and verify the 0% pension survives.
- [ ] The mortgage transfer preserves the distinction between estimated and manually entered take-home pay. Changing income updates an automatic estimate and respects a manual override.
- [ ] Back returns to the edited source. Refresh retains the current calculation where supported. Reset restores the stated starting values for that page. A fresh visit or unrelated tab cannot pick up a previous person’s figures. Exercise unavailable storage and an expired transfer.
- [ ] Check the other existing preview links, including US pay, growth and retirement. Cover common handoff logic with automated tests. Record any additional calculator-specific defects separately.

### 1B. Restore the intro links after reverse scrolling

**Reproduction.** Start a fresh homepage visit or replay the introduction. Scroll from **Keep it** to **Owe it**, then back up to **Keep it**. Once the animation settles, click the £3,293/month amount. The click failed twice in the walkthrough. The same row responded when approached from above.

The visible `#chapter-keep` had `pointer-events: none`. The invisible `#chapter-owe` still accepted pointer events. Hit testing over the salary row found the opening headline in `#act-0`. Confirm what controls the active chapter in the source.

Keep visibility, hit testing, keyboard focus and assistive-technology exposure in sync. These checks apply to the **story links**. In the later interactive prototype, clicking the salary input must let the visitor edit it.

- [ ] Click or tap both the amount and its label after forward, reverse and rapid scrolling. The visible example opens its own prefilled calculation.
- [ ] Focus the salary link, scroll away and return. Test Tab, Shift+Tab and Enter. Hidden content is unreachable. If a focused element disappears, move focus to a meaningful visible control. Leave focus alone when its control remains visible.
- [ ] Repeat with reduced motion, keyboard only, skip and replay. Keep the fix in the optional story even if the compact homepage wins.

### 1C. Match site search to the question

In the walkthrough, **pay rise** returned four results headed by the childcare threshold article. **50k after tax** already surfaced a relevant answer.

- [ ] For UK “pay rise”, lead with the existing [£40k to £50k worked example](https://www.calcrun.com/scenarios/pay-rise-shock-uk/). Label it **Worked example**. Use a calculator label only once visitors can enter both salaries.
- [ ] Check that “£100k childcare” still finds the specific guide and “50k after tax” still finds the UK example. Test “raise” in the US context. Avoid replacing relevant local results with a UK default.
- [ ] Verify that the example’s onward link opens the salary and assumptions described by its label. Where a page compares two salaries, name the amount the link will open.

## 2. Homepage trial

### Give every visitor a direct route

On the tested desktop, the **Run your numbers** heading appeared about 6,716 px down on a first visit, roughly seven viewport heights. On a return visit after skipping the intro it appeared at 514 px. Even then, categories began around 2,429 px down. The existing header, search and skip link offered shortcuts. These measurements tell us how far the content was from the top. They cannot tell us how many visitors left or which calculator most people wanted.

Use the following navigation in **both versions**.

- Keep the masthead, visible **Find a calculator** search and **All calculators**. Use plain task names such as **Take-home pay**, **Savings** and **Borrowing**. Make **Mortgage affordability** and **Mortgage repayments** easy to distinguish. Keep retirement, comparisons, quick answers and calculation methods discoverable.
- Keep **Grow it**, **Keep it** and **Owe it** as chapter titles. Visitors can choose to watch the complete animated story. A new visitor can start calculating without playing or skipping it.
- Show a recently used tool when available. Remember its name without putting someone’s salary or deposit on the homepage. Keep existing UK, US and euro routes available. Where a selection changes the affordability model, label it **Mortgage market** and explain which rules apply.

**A · Short homepage.** Start from the compact experience currently used on return visits. Bring the direct routes above the first calculation. Keep the existing previews available.

**B · One editable scene.** Start from A. Bring the existing **Keep it** salary row into the opening and make it editable. Reuse the live salary engine and remove the duplicate salary preview below. Leave the other chapters as direct links.

Compare A and B only within the UK experience. Keep the country choice visible and leave routes outside the trial unchanged. Record a baseline after the fixes and before starting the trial.

### How “Keep it” should work

Retain the dark opening, typefaces, aligned figures, generous space and fine teal line. The salary amount is a visible, labelled input within the composition. Give it a clear focus state. The monthly result carries the most visual weight.

**Opening copy for the UK example**

> **Annual salary**  
> **£50,000**  
> Example · Change this amount
>
> Estimated take-home pay  
> **£3,293 a month** after income tax and National Insurance
>
> 2026/27 · England, Wales and Northern Ireland  
> Tax code 1257L · No pension or student loan
>
> **Where does the £10,480 a year go?**

**Make the line explain the answer.** Give it a single annual scale. Keep the monthly answer visible when the visitor opens the question.

| State | What the visitor sees |
| --- | --- |
| At rest | The line represents **£50,000 gross pay a year**. A mark at **£39,520** separates take-home pay from the **£10,480** deducted. |
| Working open | Keep the same line and divide the deduction portion into **£7,486 income tax** and **£2,994 National Insurance**. Label each amount. On a phone, set labels below the line if space is tight. Provide the same breakdown as readable text. |
| Salary changed | Remove the example cue. Update the answer, line, labels and question together. If deductions are zero, use “How is this worked out?” |
| Field cleared or invalid | Keep focus, show a specific hint beside the field and clear the old figures. Restore the answer when the input is valid. |
| Reduced motion | Switch directly between the same labelled states. The answer never depends on an animation finishing. |

Use the unrounded annual estimate divided by 12 for monthly pay. Round displayed amounts independently. Show the annual total in the working so the visitor can reconcile the numbers. Keep units attached to their amounts, including when a label wraps.

**The next action.** Place **Add my pension or student loan** by the assumptions. It opens the full tool with the current salary. The deductions question expands in place. Keep a pay-rise comparison button out of this trial.

**How to recognise a good result.** Hide the logo. The original typography, chapter treatment and line should still feel like CalcRun. Ask someone to show where the deductions come from. The line should make the proportions easier to grasp than reading four amounts in a list. Avoid a floating calculator card beside a generic headline, repeated feature tiles, shield badges, stock illustrations and decorative gradients. Keep the proof close to the number through the [method](https://www.calcrun.com/how-we-calculate/salary-uk/), actual source, last-checked date and [author](https://www.calcrun.com/author/).

### Test both versions

Use the original 1,363 × 936 desktop viewport, a 390 × 844 phone and a 320 px narrow layout. Check a real phone, the first-visit cookie notice, the open keyboard, zoom, dark and light modes, a screen reader and reduced motion. Capture the initial, edited, expanded and invalid states.

- [ ] In B, the first editable field, monthly result and breakdown control are visible together at the reference desktop size. Aim for the same on the phone. The expanded detail can extend below the screen. Check narrow layouts for clipping, overlap and horizontal scrolling.
- [ ] Clear the field, paste `£40,000`, then open the working using the keyboard. Expect **£2,693 a month** under the same assumptions. The error is associated with the field. The updated result is announced once the edit settles. The monthly answer, annual figures and graphic agree.
- [ ] In both versions, someone can reach a mortgage tool without interacting with salary. A returning visitor can reopen a recent tool without exposing old amounts.

Give visitors these tasks without telling them where to tap. Observe their first choice, where they pause and whether they can explain the answer.

1. “You earn £40,000. What would land in your account each month? Where does the rest go?”
2. “You’re looking at houses. Find out how much you could afford.”
3. “You used the mortgage tool yesterday. Open it again.”

## 3. Worked answers and traffic

### Keep the answer people searched for

The £50k page repeated the answer in its title, summary, next heading and opening paragraph. Keep one immediate, fixed answer to the published question. During the first release, fix its existing link. Trial an editable explanation on this page separately from the homepage experiment.

If the page gains an editable example, put the changed result under **Your estimate** with **Reset to £50,000**. Apply these checks then.

- [ ] Change £50,000 to £41,237. The published example stays at £50,000. The editable result and full calculator use £41,237 and 0% pension. Reset returns the example to £50,000. A fresh article visit starts with the published example.
- [ ] Generate repeated numbers from the same assumptions as the [salary table](https://www.calcrun.com/scenarios/uk-take-home-pay/) and full tool. Validate the links in both directions and repeat after rate changes. Keep well-performing URLs intact.

**Editorial example.** In the pay-rise guide, place the answer beside the 2026/27 UK salary assumptions from section 1A.

> Moving from £40,000 to £50,000 gives you about £600 more a month. Of the £10,000 rise, £2,000 goes to income tax and £800 to National Insurance. That leaves £7,200 more a year.

Give each guide a detail the reader could easily miss, such as the difference between a pension based on qualifying earnings and one based on full salary. If only the amount changes, add a table row. Keep the [About page](https://www.calcrun.com/about/) line “Financial calculators that show their working” as a short site description. Preserve the author’s editorial and AI disclosures and route for corrections.

The reviewed salary page showed a general affiliate notice above the inputs and identified the featured provider links as unpaid. Reconcile the wording with the [affiliate disclosure](https://www.calcrun.com/disclosure/), keep relevant notices prominent and state the relationship at the point of recommendation. Put the reader’s next calculation ahead of provider promotions.

### Test one source of new visitors

Check the pay-rise article and its route into the full calculator. Then try one relevant placement in a recruiter’s salary guide. Link directly to the worked example. Measure referral visits and onward use separately from organic search. Keep the trial outside the homepage comparison period so a change in audience does not obscure the result.

Use [Search Console](https://support.google.com/webmasters/answer/10268906) to check impressions, clicks, click-through rate and position for relevant queries and pages by country and device. Decide whether to extend the placement or build a comparison tool using observed demand and feedback. No keyword volumes or traffic gains have been established.

## 4. Decide what to keep

Check which actions the site already measures before adding events. Respect visitors’ privacy choices. Where permitted, record tool names, actions, version and outcomes. Compare restored values locally. Keep inputs, results, email addresses and free-text searches out of analytics.

| Decision | Measure |
| --- | --- |
| Can visitors get an answer? | **Primary measure.** Homepage visits with at least one valid result after a visitor edit in any calculator, divided by eligible homepage visits. Include tools opened directly from navigation. Report median time to that result alongside the rate. |
| Is the salary example getting in the way? | Visits starting a non-salary calculation divided by homepage visits, split by task. Check mortgage completion and the return-visit task on phones. |
| Do people want the full tool? | Visits that edit a preview and open its corresponding full tool, divided by visits that edit that preview. Count each visit once per tool. |
| Did the figures carry over? | Confirmed matching restorations divided by attempted transfers. Count each deliberate transfer once. Separate confirmed mismatches, explicit failures and missing confirmations. |
| Did the guide help? | Report worked-answer visits, subsequent edits, tool opens and referral sources separately. A reader who leaves with the answer may have succeeded. |

**Measurement check.** Ten visitors edit a preview. Four open the full calculator once each. Three transfers are confirmed correct. Onward use is **40%** and confirmed restoration is **75%**. Investigate the fourth transfer. The other six visitors never asked to transfer anything.

Count the first completed edit once per visit and tool. Exclude automatic defaults and technical retries. Compare like-for-like UK visits and keep a visitor on the same version on return where supported. Check mobile and desktop separately. With limited traffic, use comparable periods and observed tasks. Record other changes that may have affected the results.

**Decision rule.** Check both versions against the baseline. If both make common tasks harder, retain the corrected original and investigate. Prefer B only if it helps people reach a useful answer while preserving access to other tasks and reliable transfers. If A works well and B offers no clear advantage, keep A and try the editable design on the UK salary page. Investigate any confirmed wrong figures before expanding the rollout.

## 5. Backlog for later decisions

Keep these ideas available without building them into the first release. Choose the next item from real questions, search demand and the cost of keeping its assumptions accurate.

- **Pay and work.** A side-by-side pay-rise comparison is the first candidate if the guide attracts sustained interest. Keep both salaries editable under shared assumptions. Show monthly and annual changes and allow a comparison reset that leaves the original salary intact. The reverse question is “What salary would give me another £250 a month?” Other candidates include bonuses, two job offers, a four-day week and the £100k childcare threshold.
- **Pensions and saving.** Explore salary sacrifice, contribution relief, interest on savings, the impact of another £100 a month, investment fees or retiring earlier. A later **Grow it** scene could separate deposits from projected growth and show the assumed return.
- **Borrowing.** Explore mortgage overpayments, remortgage changes, student loan repayments, car finance and an extra £50 a month on a credit card. A later **Owe it** scene could show the changed payoff date or explain when payments fail to cover interest.
- **Connected tools.** Offer one relevant onward action, such as affordability to repayments or purchase taxes. Explain what will carry over and let the visitor choose. Individual salary and household income can differ.
- **Directory and distribution.** At review, the [directory](https://www.calcrun.com/tools/) held 23 financial, seven utility and 16 file tools. Keep utilities discoverable through search and secondary navigation. Preserve useful links and the analytics-free [embeds](https://www.calcrun.com/embed/). Test other publishers after reviewing the recruiter trial.
- **Returning readers.** Reuse strong examples in social posts with direct links. Consolidate duplicate newsletter invitations into one form with a sample edition. Promise a weekly schedule only if someone will maintain it.

## What to return with the work

For each release, list the journeys changed, test results and any failures or untested devices. Include before-and-after captures at the same sizes. For the homepage trial, add the visitor task findings, sample sizes and rate calculations for each version. State which version to keep, what evidence supports that choice and what remains uncertain.
