# CalcRun — AI Passive Income Project

## Read Order

Before building anything, read these files in order:

0. **`docs/plan-2026-11.md`** -- **START HERE.** The ACTIVE plan (November 2026), with the
   owner's process rules, decisions D1-D12, workstream file ownership, wave-by-wave tasks,
   gates, the tracker and a RESUME POINT (Section 0) saying exactly where work stopped.
   Companion: `docs/review-2026-11.md`, the independent review of 9 Nov 2026 (16 S1, about 60 S2).
   Its per-lens detail is in `docs/review-2026-11/<LENS>.md`, and small evidence files are in
   `docs/review-2026-11/evidence/`. Committed at plan step D1 (15 Nov 2026, after the Wave 1
   fixes went live); see "Public repo" under For New Claude Code Sessions.
0b. **`docs/plan-2026-07.md`** -- the July 2026 plan (Phases 1-3 shipped). It is history plus
   its "R2.1 PRODUCTION FACTS" homepage notes. Its companion is `docs/review-2026-07.md`.
   Several things it calls "fixed" were found broken in Nov 2026; trust `review-2026-11.md`
   over it.
1. **`docs/implementation-plan.md`** — the March 2026 plan (largely executed or superseded; useful history).
1b. **`docs/growth-plan.md`** — Revenue model, human action plan (Reddit, Product Hunt, HN), revenue projections.
2. **`docs/build-spec.md`** — Original spec: target audience, personas, value proposition, competitive positioning, customer journey, tools list, file structure, content schema, SEO, keyword targets, monetization, revenue targets, KPIs, post-launch operations. The sprint roadmap (Sprints 1-7) is complete — see growth-plan.md for what's next.
3. **`docs/design-system.md`** — How it looks: branding, colors, typography, calculator UI patterns, navigation, mobile, accessibility, visual polish.

Historical docs (exploration, market research, financial model, original strategy/plan-optimization) are archived in `docs/archive/` for reference only.

## Mission

Build a zero-investment online business that generates passive income, built entirely by AI (Claude Code). No upfront monetary investment — only free-tier services and tools.

## Tech Stack

- **Astro** + **TypeScript** — static site generation, zero JS by default, React islands for interactive tools
- **Tailwind CSS v4** — rapid UI development (CSS-based `@theme` config, NOT `tailwind.config.ts`)
- **React** — interactive calculator components (via Astro islands with `client:idle`)
- **recharts** — interactive chart visualization in calculator results
- **Lucide React** — consistent icon language across the site
- **Zod** — schema validation for email API endpoint (worker.ts)
- **Cloudflare Turnstile** — bot prevention on email endpoint (invisible CAPTCHA)
- **Cloudflare Workers + static assets** (free tier) -- hosting and CDN. `wrangler.toml`
  `[assets]` serves `dist/`, and `worker.ts` handles `/api/*` and delegates everything else to
  `env.ASSETS`. The deploy is Workers Builds from GitHub. (The site was originally on
  Cloudflare Pages; the old `calcrun.pages.dev` project no longer resolves.)
- **MailerLite** (free tier) — email capture, 500 subscribers, automations included, 12K emails/mo. Upgrade to Growing Business ($10/mo) at 500+ subs.
- **Google Search Console / Analytics** — SEO tracking (free)
- **Satori + Sharp** — build-time OG image generation
- **jsPDF + html-to-image** — client-side PDF export of calculator results (html-to-image replaced html2canvas which crashed on Tailwind v4's oklab() colors)

> **Why Astro over Next.js?** This is a static tools site — we use ~10% of Next.js's features. Astro ships zero JS by default (better Core Web Vitals = better SEO), Cloudflare acquired Astro's company (first-class support), and React components work natively as islands.

## Site Identity

- **Name:** CalcRun
- **Domain:** `www.calcrun.com` (via Cloudflare Registrar). All canonical URLs use `www.`. The apex 301s to www. `calcrun.pages.dev` is NXDOMAIN as of
  Nov 2026: the Pages project appears to be deleted (owner item O-9 in plan-2026-11).
- **Logo:** SVG wordmark — navy "Calc" + blue "Run" (built in code, no external tools)
- **Tagline:** "See your numbers instantly — no signup, no ads." (USP; see build-spec.md Value Proposition section)

## Project Stages

### Stage 1: Exploration (Complete)
Evaluated 6 business models. Decision: **Free Online Tools Site**.

### Stage 2: Detailed Plan (Complete)
Market research, competitor analysis, financial model, and strategy defined.

**Chosen approach:**
- 14 financial calculators + 4 utility tools (18 MVP) + 13 file converters (31 total)
- File converters built as traffic acquisition (not a rebrand — financial calculators remain the core identity)
- Affiliate-first monetization (not ad-dependent)
- Email capture ("email me my results") → automated drip → affiliate conversions
- Embeddable calculator widgets for passive backlinks
- Deep educational content per tool for E-E-A-T
- FTC-compliant affiliate disclosures on every page

### Stage 3: Plan Optimization + Design (Complete)
MVP expanded from 15 to 18 focused tools (14 financial + 4 utility).
Switched from Next.js to Astro. Dropped simple tools that AI Overviews replace.
Full design system defined: branding, colors, typography, calculator UI, navigation, accessibility.

### Stage 4: Build, Test & Launch (Complete — Live at www.calcrun.com)

**Sprint 1 — Foundation + Visual Polish (Complete):**
- Astro 5 + TypeScript + Tailwind CSS v4 + React scaffold
- Design system: all color/typography/spacing tokens, self-hosted Inter + JetBrains Mono fonts
- Content architecture: Zod-validated content collection (glob loader), 31 tool markdown files with full frontmatter
- Page templates: BaseLayout, ToolPageLayout (breadcrumbs, tool icon, H1, affiliate disclosure, section backgrounds, worked examples, FAQ, related tools)
- 39 pages: homepage, tools index, 31 tool pages, embed, about, privacy, terms, disclosure, 404
- **Visual polish pass:** Every page upgraded to premium quality:
  - Homepage: animated gradient hero with floating orbs, trust indicators, gradient text, dual CTAs
  - All tool cards: Lucide icons with hover icon-fill animation, gradient bottom accent on hover
  - Navigation: frosted glass header (backdrop-blur), icons in dropdown + mobile menu, slide animation
  - Tools index: dark gradient page header, gradient dividers between categories
  - About page: mission card, 2×2 feature grid with icons, visual hierarchy
  - Legal pages (privacy, terms, disclosure): card-based sections with icons, dark gradient headers
  - 404 page: decorative illustration with concentric circles, accent dots
  - Footer: trust badges, gradient divider, arrow icons
  - FAQ section: styled chevron badges, hidden disclosure markers, gradient dividers
  - Related tools: gradient background, icon cards with hover accents
  - Placeholder calculator: two-column skeleton with shimmer animation (matches real calculator dimensions)
  - Category filter: smooth fade/scale animation (not display:none)
  - Mobile menu: slide-in panel with backdrop blur, animated open/close
  - Tool page layout: section background differentiation (white/neutral-50/primary-50)
- `ToolIcon.astro` component: 30+ Lucide SVG icons rendered as inline SVG in Astro components
- Shimmer animation in global CSS for skeleton loading states
- Enhanced shadows (softer default, more pronounced hover)
- `::selection` color, `:focus-visible` ring, `scroll-behavior: smooth`
- Financial math library: compound interest, loan amortization, savings goal (81 unit tests passing)
- SEO: WebApplication, FAQPage, BreadcrumbList, WebSite structured data schemas
- Static assets: SVG favicon, PNG icons, manifest, robots.txt, sitemap

**Sprint 2 — Core Calculators + Utilities (Complete):**
- 6 core financial calculators: compound interest, loan amortization, investment return, retirement savings, debt payoff, savings goal
- Compound interest + loan: collapsible year-group schedule tables (not raw 120-row dumps)
- Investment + retirement: "Solve for X" multi-tab pattern (solve for end amount, contribution, return rate, starting amount, or time)
- QR code generator + password generator

**Sprint 3 — Secondary Calculators + Utilities (Complete):**
- 8 secondary calculators: US salary, UK salary, mortgage payment, inflation, ROI, net worth, rent vs buy, emergency fund
- Percentage calculator + JSON formatter
- UK salary: HMRC tax code parsing (1257L, BR, D0, D1, NT, K codes)
- US salary: 401(k) pre-tax contribution with IRS $23,500 cap

**Sprint 4 — SEO + Content + Monetization (Complete):**
- SEO: meta descriptions ≤160 chars, keywords, structured data on all tools
- Educational content: 500-1000 words per tool, comparison tables, key terms
- 5+ FAQ items per tool with substantive answers
- 3 worked examples per tool with realistic scenarios
- Affiliate programs on financial tools — geography-relevant (US: Betterment, SoFi, Wealthfront, LendingTree, Ally; UK: Nutmeg, InvestEngine; Security: NordPass, NordVPN). See Sprint 14 for current partner status.
- Utility tools correctly exclude affiliates (no forced product fits)
- Slider QA: fixed min/max ranges across 9 calculators (17 sliders)
- Accessibility: aria-label/aria-controls/role attributes on all interactive elements

**Sprint 5 — Client-Side File Converters (Complete):**
- 13 client-side file converters as traffic acquisition strategy:
  - Image tools: compress, resize, format convert, SVG→PNG, HEIC→JPG, images→PDF
  - Document tools: CSV↔JSON, Markdown↔HTML, Excel→PDF
  - PDF tools: compress, merge, split, PDF→image
- PDF→Word removed — requires server-side OCR/layout reconstruction for acceptable quality
- Word→PDF removed — client-side docx-preview + html2canvas cannot reliably match Word's page breaks. Orphaned deps (`pdfmake`, `html-to-pdfmake`, `docx-preview`) cleaned up.
- PDF Compressor fix: replaced `doc.embedJpg()` (which duplicated objects, making files bigger) with in-place `PDFRawStream` replacement via `context.assign()`
- All processing client-side — "Your files never leave your device" privacy positioning
- Cross-promotion links from converter pages to financial calculators
- NOT a rebrand — financial calculators remain the core identity, homepage hero, and primary revenue driver

**Sprint 6 — Polish & Launch (Complete):**
- OG image generation: Satori + Sharp, build-time PNG for all 37 tools + default (1200×630px, category-colored)
- PDF export: jsPDF with branded template, ExportPdfButton on all 14 financial calculators (lazy-loaded)
- Embeddable widgets: `?embed` strips chrome, "Powered by CalcRun" attribution, `/embed` page with code generator
- Bundle analysis: all heavy deps (heic-to, xlsx, pdf-lib, jsPDF) properly code-split and page-specific

**Sprint 7 — PDF Export Fix (Complete):**
- Replaced html2canvas with html-to-image (html2canvas crashed on Tailwind v4's oklab() colors)
- Scrollbar artifacts fixed: overflow/sticky styles neutralised before capture, restored in `finally` block
- Section-aware page breaks: `data-pdf-section` attributes on 59 visual blocks across all 14 calculators; chunking loop breaks at section boundaries instead of raw pixel slicing
- Row-level break points: `<tbody> <tr>` tops collected as additional candidates — tables never sliced mid-row
- Mortgage toggle button hidden in PDF via `data-pdf-hide`
- Amortization schedule always included in PDF via `data-pdf-force-show` (renders in DOM but hidden with inline style when toggle off; force-shown during capture)
- Break points measured AFTER hiding `data-pdf-hide` elements and neutralising styles so positions match captured canvas
- Playwright test suite: all 14 calculators verified producing valid multi-page PDFs

**Sprint 8 — Security + URL Canonicalization (Complete):**
- SVG sanitization in SvgToPngConverter (strips script/style/iframe/foreignObject, removes on* attributes and javascript: URLs)
- Security headers via `public/_headers` (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
- Switched all canonical URLs from `calcrun.com` to `www.calcrun.com` across 8 files (astro.config, robots.txt, BaseLayout, seo.ts, embed, ToolPageLayout, QrCodeGenerator, CLAUDE.md)
- Fixed mobile hamburger menu (CSS spec: backdrop-filter on header created containing block for position:fixed children)
- Updated contact email from privacy@calcrun.com to hello@calcrun.com on privacy page

**Sprint 9 — Affiliate Links + Revenue Engine (Complete):**
- `src/lib/affiliate-data.ts` — 9 affiliate partners with UTM URL builder + tracked CJ links (Betterment, Wealthfront, SoFi, LendingTree, Ally, NordPass, NordVPN, Nutmeg, InvestEngine). Removed dead partners (Marcus, Vanguard, Moneybox, 1Password, LendingClub — no affiliate programs or declined)
- `src/components/ui/AffiliateLinks.astro` — Partner cards with icon, name, tagline, category badge, "Learn more" CTA. Links use `rel="noopener sponsored"` for FTC compliance
- Wired into ToolPageLayout directly below calculator (highest-intent placement). Only renders on pages with `affiliatePrograms` in frontmatter (15 of 37 tools — removed forced affiliates from 5 image tools)
- FTC-compliant: AffiliateDisclosure banner above calculator + inline note below cards + full `/disclosure` page

**Sprint 10 — Navigation Polish (Complete):**
- Desktop dropdown: expanded from 2-column "Calculators" to 3-column "Tools" (740px) with Utility and File Tools sections
- "View all 37+ tools" link in dropdown
- Mobile menu: added all utility tools (7) and file tools (15) sections
- All 37 tools now discoverable from navigation

**Sprint 11 — Google Analytics 4 (Complete):**
- GA4 measurement ID `G-K0ZB3P48QG` integrated in BaseLayout `<head>` via `is:inline` scripts
- Tracks all page views and events site-wide

**Sprint 12 — Email Capture + MailerLite Integration (Complete):**
- `worker.ts` — Cloudflare Worker entry point: handles `POST /api/subscribe` (MailerLite proxy, CORS, honeypot), delegates all other requests to static assets via `ASSETS` binding
- `EmailCapture.tsx` rewritten: real `/api/subscribe` POST, honeypot field, `variant` prop (`tool` | `newsletter`), GA4 `email_signup` event, specific error messages
- EmailCapture rendered on all 14 financial/economic tool pages (saving-and-growth, debt-and-loans, income-and-planning, economic categories) between calculator and affiliate links via `client:visible`
- Homepage newsletter signup section between Popular Tools and All Tools
- MailerLite group ID `180838346043426395` ("Calculator Results"), `calculator_slug` custom field for segmentation
- `.env.example` documenting `MAILERLITE_API_KEY`

**Sprint 12b — Email My Results + MailerSend (Complete):**
- `EmailResultsButton.tsx` — inline "Email my results" button with expandable email form, honeypot, GA4 `email_results` event, `data-pdf-hide`
- `src/lib/email-types.ts` — shared `ResultItem` + `EmailResultsBody` interfaces
- `worker.ts` — added `/api/email-results` POST route: validates input, builds branded HTML email via `buildResultsEmail()`, sends via MailerSend API, also subscribes user to MailerLite drip
- Branded HTML email template: CalcRun header, inputs summary, highlighted results, quick tip per calculator, CTA button
- `getResults()` callback added to all 14 financial calculators, returning key computed values as `ResultItem[]`
- `EmailResultsButton` rendered next to `ExportPdfButton` on all 14 financial calculators
- MailerSend free tier: 500 emails/month (adequate for early stage)
- Quick tips map: 14 calculator-specific financial tips included in results emails

**Sprint 13 — Content + Growth + Launch (Complete):**
- `ShareButton.tsx` — dropdown popover with 5 share options (Copy Link, Twitter/X, Facebook, LinkedIn, Reddit). Matches ExportPdfButton styling, `data-pdf-hide`, GA4 `share_tool` event, outside click + Escape close, `aria-expanded`/`role="menu"` accessibility
- ShareButton integrated into all 14 financial calculators (first child in button row)
- 15 programmatic scenario pages for long-tail SEO (`src/data/scenarios/`):
  - Content collection with Zod schema in `content.config.ts`
  - 15 markdown files with frontmatter (title, slug, description, keywords, toolSlug, toolCategory, inputs, resultSummary) + 500-600 words educational content
  - Dynamic route `src/pages/scenarios/[scenario].astro` — dark gradient header, answer card with big result number + input pills, "Try it yourself" CTA, prose content, sidebar with parent calculator + related scenarios
  - Index page `src/pages/scenarios/index.astro` — grouped by parent tool, 3-column grid
  - `ScenarioLinks.astro` — renders related scenarios on tool pages (between FAQ and Related Tools)
  - Navigation updated with "Scenarios" link in dropdown
- Email results logo fixed: icon-192.png image in branded HTML email header
- Affiliate push improved: 2 partner recommendations per calculator in email (was 1), custom CTAs, redesigned blue container card layout
- `AffiliateLinks.astro` enhanced: category badges, larger icon containers, hover lift effects, shadow on CTA buttons
- Launch prep docs: `docs/launch/product-hunt.md`, `docs/launch/reddit-posts.md`, `docs/launch/devto-article.md`
- 61 pages total (37 tools + 15 scenarios + 9 static pages)

**Sprint 14 — Affiliate Registration + Partner Cleanup (Complete):**
- Researched all 14 original affiliate partners — found Marcus, Vanguard, Moneybox have NO affiliate programs
- Removed 5 dead partners from `affiliate-data.ts`: Marcus, Vanguard, Moneybox, 1Password (CJ declined), LendingClub (not on CJ)
- Removed forced NordPass/NordVPN affiliates from 5 image tool pages (no natural product fit)
- Added `tracked?: boolean` flag to `AffiliatePartner` interface — tracked links skip UTM param appending
- NordPass LIVE: CJ tracking link `https://go.nordpass.io/aff_c?offer_id=490&aff_id=34741&url_id=25686`
- NordVPN LIVE: CJ tracking link `https://go.nordvpn.net/aff_c?aff_id=2495&offer_id=312&url_id=2584`
- Updated all 10 affected tool markdown frontmatter files with replacement partners
- Updated `worker.ts` email affiliate recommendations (replaced all dead partner references)
- Updated `disclosure.astro` partner list
- Added Impact.com site verification meta tag to `BaseLayout.astro`
- CJ publisher ID: NordPass=34741, NordVPN=2495

**Remaining Sprint 14 work:** All complete. Scenarios scaled to 102 (Sprint 25). Comparisons expanded to 15 (Sprint 24). Affiliate placements expanded (Sprint 23).

**Sprint 15 — Security Hardening + Critical UX Bugs (Complete):**
- **15A Security:** Cloudflare Turnstile bot prevention on `/api/email-results` (front-end invisible widget + server-side token verification). Zod schema validation for all email request fields (email, toolSlug, inputs, results, turnstileToken). Request size cap (20KB) before JSON parse. Server-side tool name derivation from `TOOL_REGISTRY` (client `toolName` ignored). `sanitizeText()` strips non-printable chars, CRLF, collapses whitespace, HTML-escapes. Honeypot field. `maxLength` attributes on client-side email inputs.
- **15B SliderInput fix:** Added `isEditing`/`editingValue` local state pattern. During focus, shows raw user input (no formatting). On blur, parses, clamps to min/max, formats. Supports pasted values with commas/currency symbols. Enter key commits. No more backspace bug, no reformatting during typing.
- **15C Mobile fixes:** `touch-action: pan-y` on range inputs prevents horizontal scroll. `overflow-x: hidden` on calculator containers. Result numbers use `clamp()` font sizing. Stat cards responsive grid. Input `text-base` (16px) prevents iOS zoom-on-focus.
- **15D Raised input limits:** Principal 1M→10M, monthly contribution 10K→50K, time 50→100yr, salary caps raised to 1M across all 14 calculators.

**Sprint 16 — Trust, Typography, Color & Currency (Complete):**
- **16A Typography:** Libre Baskerville (serif, headings H1-H2) + DM Sans (sans, body/UI). Self-hosted woff2 in `public/fonts/`, preloaded in BaseLayout. `font-display: swap`. Inter removed. `tabular-nums lining-nums` on financial figures. All inputs 16px minimum.
- **16B Color palette:** Deep teal primary (#0B6E6E), warm coral accent (#E8604C), off-white background (#FAFAF8), navy-tinted text (#1A1A2E). Full `@theme` token system in global.css with semantic tokens (bg, surface, surface-alt). Chart colors updated from blue/green to teal/green across all calculators.
- **16D Trust signals:** `src/lib/uk-rates.ts` central rates module (2025/26 tax year — income tax, NI, state pension 230.25/week, student loans, Scottish tax). UK Salary calculator imports from central module. "Updated for 2025/26" badge on calculator pages. "How this is calculated" expandable section. Source links to GOV.UK.
- **16E Currency selector:** `useCurrency()` hook + `CurrencySelector` component (USD/GBP/EUR pill selector). `formatCurrency()` accepts currency code. Persists in localStorage. Locked to GBP on UK Salary, USD on US Salary. Applied to all 11 generic financial calculators.

**Sprint 17 — Content De-AI-ification (Complete):**
- **17C:** All 14 financial calculator descriptions rewritten — specific, under 160 chars, no AI-slop phrases ("delve", "seamless", "game-changer" etc.). Example: compound-interest.md → "See growth over time — monthly contributions, compounding frequency, and a year-by-year table."

**Sprint 18 — Card Design & Layout (Complete):**
- **18A Card refinement:** `rounded-2xl` → `rounded-lg` on major cards. `hover:-translate-y-1` → `hover:-translate-y-0.5`. Removed gradient bottom accent lines from tool cards. Sparkles icon → arrow-up-right on affiliate cards.
- **18B Sticky results:** `lg:sticky lg:top-20 lg:self-start` on results panels across all 14 financial calculators.
- **18D Anti-AI signals removed:** Simplified 404 illustration (removed concentric circles/accent dots). Gradient accent lines removed from card hovers.

**Sprint 19 — Dark Mode + Accessibility (Complete):**
- **19A Dark mode:** Full dark theme via `[data-theme="dark"]` CSS custom property overrides in global.css. `ThemeToggle.astro` sun/moon button in header (desktop + mobile). FOUC prevention via inline `<script>` in `<head>` reading localStorage before paint. Respects `prefers-color-scheme`. Persists in `calcrun.theme` localStorage key. Dark tokens: bg #121418, surface #1E2128, surface-alt #282C34, lifted teal primary, same coral family for accent.
- **19B Accessibility:** Focus ring upgraded to 3px coral via `color-mix()`. `scroll-padding-top: 80px` for sticky header focus occlusion (WCAG 2.4.11). Dark mode overrides for all text/border/input/card elements maintain WCAG AA contrast.

**Sprint 20 — QA Automation (Complete):**
- 53 new Playwright E2E tests across 3 files:
  - `tests/calculators.spec.ts` (16 tests): All 14 financial calculator interaction tests + currency selector + share/email/export buttons
  - `tests/pages.spec.ts` (29 tests): Homepage, tools index, 14 calculator SEO (h1, JSON-LD, meta desc, og:image), 3 scenarios, static pages, navigation dropdown, dark mode toggle + persistence
  - `tests/accessibility.spec.ts` (8 tests): axe-core WCAG AA on homepage, 3 calculator pages, scenarios index, dark mode (homepage + calculator)
- `@axe-core/playwright` dev dependency added
- `playwright.config.ts` updated with `webServer` config to auto-start dev server
- Known issues found: Rent vs Buy page missing JSON-LD structured data, 14 color-contrast violations on homepage (text-neutral-400, bg-accent-600, bg-primary-500 with white text all below 4.5:1)
- Total test count: 215 unit (vitest) + 70 E2E (playwright) = 285 tests

**Sprint 21 — Homepage Redesign + Data Fixes + Trust + Copy Cleanup (Complete):**
- **21A UK Data Fix (CRITICAL):** Student loan thresholds in `uk-rates.ts` updated to 2025/26 values (Plan 1: £26,065, Plan 2: £28,470, Plan 4: £32,745). State Pension £221.20→£230.25 in `salary-uk.md`. All worked examples, FAQ answers, and 2 scenario pages (`30k-salary-uk-student-loan.md`, `40k-salary-uk-take-home.md`) recalculated with correct figures.
- **21B Trust Badge Fix:** `ToolPageLayout.astro` — replaced category-based badge logic with tool-specific whitelist (`TAX_DEPENDENT_TOOLS: salary-uk, salary-us, inflation`). Tax year badge only on those 3 tools; other tools show "Last updated {date}" instead. Homepage trust strip: "Updated for 2025/26 tax year" → "Tax rates verified for 2025/26".
- **21C Homepage Restructure:** Reordered sections: Hero → Trust → Popular → Questions → All Tools (grouped) → Newsletter. All Tools section now grouped by category with 1 featured card + compact single-line list per category. Removed category filter pills and associated JS. All 3 CTA scenario cards now have descriptions. "Try it free" → "Try this calculator".
- **21D "Free" Language Removal (~28 files):** Removed "free", "no signup", "no upload", "private" suffixes from: meta titles (`index.astro`, `tools/index.astro`), trust strip, `BaseLayout.astro` default description, `seo.ts` site description, `about.astro`, 23 tool `.md` description fields, `tools-data.ts` entries.
- **21E Footer + Email Copy:** Footer tagline simplified, removed "Private"/"Instant" trust badges. `EmailCapture.tsx`: "Get free financial tips" → "Get financial tips", "Get free tips" → "Get tips". `EmailResultsButton.tsx`: "Also send me free financial tips" → "Also send me financial tips".

**Sprint 22 — Curated Directory + Comparison Articles + Performance (Complete):**
- **22A Directory redesign:** Homepage and tools index rebuilt with two-column category layout (info left, card grid right). Uniform medium-sized cards for all tools. Progressive disclosure for File Tools (show 8, toggle rest). Staggered entrance animations via IntersectionObserver. Category taglines and accent colors in `tools-data.ts`.
- **22B Dark mode fix:** ScenarioLinks box gradient `to-white` didn't dark-mode override — replaced with solid `bg-neutral-50` class that has proper global override. Added `.scenario-box` border override in global.css.
- **22C Comparison articles:** 7 articles with content collection schema, dynamic route `[comparison].astro`, index page. Articles: 15yr vs 30yr mortgage, Roth vs 401k, snowball vs avalanche, rent vs buy 2026, index vs active funds, HYSA vs CDs, ISA vs general investment. Each has comparison table, verdict card, ~500-800 words educational content, related calculator sidebar, cross-links to other comparisons.
- **22D Performance:** All 37 tool components switched from `client:load` to `client:idle` — defers React hydration until browser idle for better Core Web Vitals.
- **22E Navigation:** Comparisons link added to desktop dropdown and mobile menu.
- 111 pages total. 215 unit tests + 69 E2E = 284 tests (1 known flaky HEIC test).

**Sprint 23 — Affiliate Placement Expansion (Complete):**
- **23A:** Affiliate sections added to all 7 comparison articles (AffiliateLinks.astro component, geography-relevant partners per article)
- **23B:** "Take the Next Step" affiliate CTAs on 57 scenario pages (contextual partner recommendations by scenario type)
- **23C:** `ResultAffiliate.tsx` — inline affiliate cards in 8 calculator result panels, shown after user interaction. Config maps tool slugs to partner cards with contextual CTAs.

**Sprint 24 — More Comparison Articles (Complete):**
- 8 new comparison articles (total 15): Pay Off Debt vs Invest, Fixed vs Variable Rate Mortgage, Lump Sum vs DCA, LISA vs Regular ISA, Pension vs ISA (UK), Cash ISA vs Savings Account, Emergency Fund Savings vs Money Market, Roth IRA vs Roth 401(k)
- Each with comparison table, verdict card, affiliate section, 500-800 words

**Sprint 25 — Scale Scenario Pages to 100+ (Complete):**
- 45 new scenario pages (total 102): UK salary every £5K (£20K-£95K), US salary every $10K ($40K-$200K), mortgage amounts $150K-$750K at 6.5%, investment growth at common amounts/timeframes
- All with calculated results, input pills, educational content, affiliate CTAs where relevant

**Sprint 26 — Smart OG Images + Methodology Pages (Complete):**
- **26A:** Custom OG images for all scenario and comparison pages (Satori + Sharp, build-time). Tool OG images updated: removed "Free" tagline, replaced with "calcrun.com".
- **26B:** 14 methodology/"How We Calculate" pages at `/how-we-calculate/[tool]`. Content collection with Zod schema (formula, variables, assumptions, limitations, dataSources). 3-column layout, monospace formula card, variable pills, sidebar with CTA + data sources.

**Sprint 28 — MailerLite Drip Automation (Partially Complete):**
- `worker.ts` updated: `subscribeToMailerLite()` accepts `signupSource` param ('newsletter' | 'results') for conditional automation branching
- `scripts/setup-mailerlite-drip.ts` — one-command setup: creates custom fields, automation drafts, verifies group
- `docs/mailerlite-drip-setup.md` — full guide with branded HTML templates for 10-email sequence
- MailerLite API limitation: cannot add email steps/delays programmatically — draft creation + manual email paste in UI required

**Sprint 29A — Scroll Email Capture (Complete):**
- `ScrollEmailBar.tsx` — fixed bottom bar on financial calculator pages, appears after 60% scroll depth
- Dismissible, localStorage persistence, honeypot spam protection, GA4 tracking
- QA fixes: error message display, division-by-zero guard, z-index conflict with back-to-calc button resolved

**Sprint 27 — New High-Value Calculators (Complete):**
- 3 new financial calculators: Mortgage Affordability ("How much house can I afford?"), Credit Card Payoff (minimum payment trap), Investment Fee (expense ratio drag)
- All follow full calculator pattern: SliderInput, real-time results, recharts charts, currency selector, PDF export, email results, share button, ResultAffiliate inline cards
- 3 new methodology pages: `/how-we-calculate/mortgage-affordability`, `/how-we-calculate/credit-card-payoff`, `/how-we-calculate/investment-fee`
- Wired into all integration points: [tool].astro, tools-data.ts, ResultAffiliate.tsx, worker.ts (TOOL_REGISTRY, QUICK_TIPS, AFFILIATE_RECS)
- 184 pages total (40 tools, 17 financial calculators)

**Sprint 30 — Data Accuracy (Complete):**
- UK employer NI rate corrected: 13.8% above £9,100 → 15% above £5,000 (HMRC 2025/26)
- US tax brackets updated to 2025 (10% band $11,925, SS wage base $176,100)
- Created `src/lib/us-rates.ts` — central US tax rates module (mirrors `uk-rates.ts` pattern)
- Tax year badges on UK/US salary calculator result panels
- All 31 salary scenario pages verified consistent with calculator math
- 13 regression tests added in `tax-rates.test.ts`

**Sprint 31 — Trust Layer (Complete):**
- About page: "Who built this" section with ACA-qualified accountant credentials
- Source quality strengthened on money pages (GOV.UK, IRS, SSA links verified)
- Contextual affiliate disclosures: investment pages get "Capital at risk", loan pages get repossession warning

**Sprint 32 — Affiliate Flow (Complete):**
- "Best for" labels on affiliate partner cards (e.g., "Best for beginners", "Best for low fees")
- Scenario page layout reordered: answer → CTA → content → affiliate (natural flow)
- UK comparison pages monetised: cash-isa-vs-savings-account, lisa-vs-regular-isa, emergency-fund-savings-vs-money-market

**Sprint 33 — Homepage & Nav Coherence (Complete):**
- UK salary CTA hook added to homepage ("How much of your salary goes to HMRC?")
- CTA grid changed from 3-col to 2-col (4 hooks in 2×2 layout)
- Visual separation for non-financial tools: "Developer & File Tools" header, distinct dividers

**Sprint 36 — Measurement (Complete):**
- GA4 event taxonomy: 6 privacy-preserving events (calculator_interaction, affiliate_click, scenario_try_it_click, email_capture_submit, pdf_export_click, scroll_depth)
- `data-affiliate-partner` and `data-affiliate-placement` attributes on all affiliate links
- Affiliate click attribution in AffiliateLinks.astro and ResultAffiliate.tsx

**Affiliate network accounts:**
- **CJ Affiliate** — Active. NordPass approved, NordVPN approved, 1Password declined, Ally declined. Pending: LendingTree, Barclays US Online Savings, Experian, Axos Bank, BMO Harris Bank
- **Impact.com** — Marketplace application DECLINED (low traffic, new site). Can apply directly to brands via their Impact signup pages. Reapply to marketplace once traffic grows.
- **Awin** — Application submitted, pending review. Once approved, apply to Nutmeg (advertiser ID 15889) for UK investing pages.
- **Pro Affiliate Partner** — Signed up (manages Betterment's affiliate program). Pending review.

**Current affiliate partner status in `affiliate-data.ts` (9 partners):**
| Partner | Status | Network | Tracked Link |
|---------|--------|---------|-------------|
| Betterment | Pending | Pro Affiliate Partner | No |
| Wealthfront | Not yet applied | Unknown (try Impact direct) | No |
| SoFi | Not yet applied | Impact.com (direct) | No |
| LendingTree | Pending approval | CJ Affiliate | No |
| Ally | Declined (CJ) | Reapply later | No |
| NordPass | **LIVE** | CJ Affiliate | Yes |
| NordVPN | **LIVE** | CJ Affiliate | Yes |
| Nutmeg | Pending Awin approval | Awin (advertiser 15889) | No |
| InvestEngine | Not yet applied | Direct (investengine.com/affiliate) | No |

**External blockers (require manual action by owner):**
- **Awin → Nutmeg** — Once Awin approves, search for Nutmeg (advertiser ID 15889) and apply
- **InvestEngine** — Apply directly at investengine.com/affiliate
- **Wealthfront** — Find affiliate program (try Impact.com direct signup or contact partnerships)
- **SoFi** — Apply via Impact.com direct (not marketplace)
- **CJ pending approvals** — Wait for LendingTree, Barclays, Experian, Axos, BMO decisions
- **Pro Affiliate Partner → Betterment** — Awaiting review
- **Update `affiliate-data.ts`** — As each partner approves, add their tracked URL and set `tracked: true`
- **MailerLite drip automation** — Run `scripts/setup-mailerlite-drip.ts` to create drafts, then paste HTML from `docs/mailerlite-drip-setup.md` in MailerLite UI (API cannot add email steps)
- **Cloudflare redirect rule** — Add redirect from `calcrun.com/*` to `https://www.calcrun.com/$1` in Cloudflare dashboard
- **Product Hunt launch** — Use `docs/launch/product-hunt.md` content. Schedule for Tuesday-Thursday morning
- **Reddit posts** — Use `docs/launch/reddit-posts.md` content. Post to r/personalfinance, r/financialindependence, r/sideproject. Also: r/UKPersonalFinance, r/FIREUK, r/povertyfinance, r/firsttimehomebuyer, r/StudentLoans (answer existing questions with calculator as source, don't just self-promote)
- **Dev.to article** — Write full article from `docs/launch/devto-article.md` outline
- **Hacker News** — "Show HN: Financial calculators with real-time results, no signup"
- **Quora** — Answer financial calculation questions, link to scenario pages
- **Pinterest** — Create shareable infographics from comparison articles

**Resolved blockers:**
- ~~MailerLite custom field~~ — `calculator_slug` created
- ~~Google Search Console~~ — Indexing requested on top pages
- ~~Cloudflare env vars~~ — `MAILERLITE_API_KEY` + `MAILERSEND_API_KEY` added
- ~~MailerSend domain verification~~ — `calcrun.com` sender domain verified (DNS records added)
- ~~Affiliate partner research~~ — All 14 original partners researched, dead ones removed, replacements decided
- ~~CJ Affiliate account~~ — Active, NordPass + NordVPN approved and live
- ~~Impact.com site verification~~ — Meta tag added to BaseLayout.astro
- ~~Affiliate code cleanup~~ — Dead partners removed, tracked links added, tool pages updated

## Design Quality Standards (MANDATORY for All Sprints)

**REWRITTEN July 2026 for the "Precision Instrument" design system** (see
`docs/plan-2026-07.md` Phase 2). The pre-July rules mandated gradient dividers, dark
gradient page headers, and icon-chip-on-every-card — those patterns are now BANNED;
they read as AI-generated. Every new component/page MUST follow the rules below.

### Precision Instrument system
- **Type:** Space Grotesk (via `--font-display`; h1/h2 automatic) for display; DM Sans
  for body/UI; **JetBrains Mono for EVERY financial figure** — any money/number display
  gets `.tabular-nums` (which sets the mono face globally). This is the brand signature.
- **Color:** ink `#14161A` on paper `#FCFCFA`; deep teal (`primary-*`) is the SOLE
  accent — interactive elements, focus, primary data series. Semantic money colors:
  gains/money-kept = `success-600`, costs/tax/interest-paid = `red-600`. Coral
  (`accent-*`) must NEVER appear on numeric data; at most one coral CTA per page.
- **Surfaces:** 1px borders (`border border-neutral-200/80`) over drop shadows;
  `rounded-lg` on cards, `rounded-lg`/`rounded-xl` max elsewhere; solid hairline
  dividers (`bg-neutral-200/80` or `border-t`) — NO gradient dividers, NO gradient
  text, NO aurora/radial glows, NO dark hero bands on interior pages.
- **Page headers:** compact LIGHT headers on all interior pages (breadcrumb, H1,
  one-line description, optional quiet meta row) — the site is one light product.
- **Charts:** always through `useChartTheme()` (`src/lib/useChartTheme.ts`): solid
  low-ink grid (no dashes), series1 = theme.series1 (teal, 2px), comparison series =
  theme.series2 (neutral), gains/costs = theme.gain/theme.cost, mono axis ticks +
  tooltip values, no default legend on 2-series charts — label directly or rely on
  stat cards. Donuts use theme.segments and put a KPI in the center.
- **Icons:** small, purposeful, sparse. No icon-in-teal-rounded-square chip on every
  card/heading; a card earns an icon only when it aids recognition (tool cards).

### Calculator UI (Sprint 2+)
- Two-column layout: inputs (40%) left, results (60%) right. Stacked on mobile.
- Every numeric input gets **both** a slider and text field, synced together.
- Results update in **real-time** — no submit button (key differentiator vs Calculator.net). `aria-live="polite"` on results.
- Big number result: 30px+ font, bold, prominent. Context line below explaining what it means.
- Charts always go through `useChartTheme()` — see the Precision Instrument Charts rule above (design-system.md is superseded).
- Progressive disclosure: 3–5 essential inputs visible, advanced collapsed behind toggle.
- **"Solve for X" tabs** on investment + retirement calculators (user picks which variable to solve for).
- **Collapsible schedule tables**: year-by-year default, click to expand monthly detail. Sticky headers, zebra striping. Never dump 120+ raw rows.
- **Contribution timing toggle**: beginning/end of period (on compound interest, investment return).
- Skeleton shimmer (`.shimmer-line` class) while React islands hydrate.

### Typography & Spacing
- **Fonts:** Space Grotesk (display, H1-H2 via `--font-display`), DM Sans (body/UI), JetBrains Mono (every financial figure via `.tabular-nums`). Libre Baskerville woff2 remains in public/fonts/ only for OG generation — not wired to headings.
- `rounded-lg` on major cards, `rounded-xl` on smaller elements, `rounded-lg` on inputs/buttons.
- Generous padding: `p-6` minimum on cards, `py-16 sm:py-20` on sections.
- Body text never below 16px. Descriptions use `leading-relaxed`.
- Headings use `tracking-[-0.02em]`. Financial numbers use `tabular-nums`.

### Animations & Transitions
- `transition-all duration-200` on interactive elements. `duration-150` for simple color changes.
- All animations respect `prefers-reduced-motion` (already handled in global CSS).
- Menu/modal open/close: slide + fade with backdrop blur.
- Filter/sort: fade out (`opacity-0 scale-95`) then hide, show then fade in.

### Accessibility
- WCAG AA contrast minimum on all text. Use `accent-600` (not `accent-500`) for text on white.
- Every interactive element reachable via Tab with visible `:focus-visible` ring.
- All icons are `aria-hidden="true"` (decorative) or have accessible labels.
- Form inputs have visible `<label>` elements, not just placeholders.

### What NOT to Do
- No gradient text, gradient dividers, aurora glows, or dark interior hero bands
  (the pre-July-2026 house style — now reads as AI-generated).
- No coral/red on positive money figures; no decorative color on data.
- No proportional-font numerals on money — every figure gets `.tabular-nums` (mono).
- No default recharts styling (dashed grid, default legend dots, per-series tooltip
  text colors) — always `useChartTheme()`.
- No new badge/pill variants — one badge component, two variants max (neutral meta,
  accent highlight).
- No `display: none` toggling — always animate transitions.
- No flat/borderless cards — `border border-neutral-200/80`, shadow optional and subtle.
- No generic placeholder states — use shimmer skeletons matching real component dimensions.
- More than one email-capture module per page is banned; affiliate cards never
  interrupt the results flow (they sit after the user has their answer).

## Constraints

- **$0 budget** -- free tiers only (Cloudflare Workers + static assets, MailerLite, GA4, etc.)
- **AI-built** — Claude Code does all development
- **Low maintenance** — should run mostly unattended once live
- **Legal/ethical** — no scraped content, no spam, proper attribution, FTC-compliant affiliate disclosures

## For New Claude Code Sessions

When starting a new session on this project:

1. **Check you're on the default branch** — all completed work is merged here. Do NOT continue on old `claude/*` branches from previous sessions.
2. **Read this file first**, then `docs/plan-2026-11.md` (the ACTIVE plan; start at its
   Section 0 RESUME POINT), then `docs/review-2026-11.md`. Use `docs/build-spec.md` as needed.
   `plan-2026-07.md`, `growth-plan.md` and `design-system.md` are history only.
2b. **Current status (10 Nov 2026):**
   - The site has run unattended since the 7 Jul 2026 deploy (about 40 visitors/day).
   - An independent 11-lens review (9 Nov 2026, `docs/review-2026-11.md`) found that the
     calculation engines are exact and the July SEO restructure worked. It also found 16 S1s,
     among them:
     - blank live 404s;
     - "50,000" read as 50 in every calculator;
     - input/result desync before hydration;
     - UK student-loan and Scottish-code errors;
     - rent-vs-buy, affordability and card-payoff logic errors;
     - a frozen tab on the Investment Return Time tab;
     - HEIC broken in production since March (CSP);
     - encrypted PDFs giving corrupt output;
     - about 1 in 3 hand-written content figures wrong;
     - a pre-ticked marketing opt-in.
   - Facts have also moved: UK Budget 28 Oct 2026, BoE 4.00% on 5 Nov 2026, IRS TY2027 on
     5 Nov 2026.
   - The rates freshness guard passes after W1-TAX. It fails from 6 Apr 2027 until a UK 2027/28
     dataset is added (by design).
   - The fix plan is `docs/plan-2026-11.md`. **Status (13 Nov 2026, end of day): Waves 0 and 1
     DONE and LIVE (pushed `4d4fb8d..55d60bc`, 16:32 13 Nov).** **Wave 2 LIVE (16 Nov, pushed
     `55d60bc..ddf6216`):** figure tokens from the engines on all content, monthly = annual
     take-home headline, UK payslip match, homepage engine, scenarios/hubs, comparisons,
     methodologies, Markdown conversion in a terminable worker. **Maintenance fix (16 Nov, live
     `f743b5e`):** 2027 401(k) limits from IRS Notice 2026-66.
   - **Session 8 (24 Nov 2026): W2-FOLLOWUPS and the Freshness fix are LIVE (pushed
     `272ca0d..c60cf85`, owner OK).**
     - Live checks are 30/30, plus title and figure spot checks.
     - The 2027 IRA limits are published ($7,500 / $1,100, IR-2026-136).
     - The UK title is "UK Salary Calculator 2026/27: Monthly Take-Home" (a Fable decision).
     - Freshness now fails only when a fact is due, overdue or inside its per-row `lead`; facts
       within 30 days are warnings. The dispatch run on `c60cf85` was green.
     - Next steps were in the plan's Section 0 session 8 block (now see the 1 Dec block below).
   - **Search Console (26 Nov 2026, owner-approved actions in GSC; no code change):**
     - Two GSC properties exist: the URL-prefix `https://www.calcrun.com/` and the domain
       property `calcrun.com`. Each sends its own copy of every alert email.
     - Root problem found: Google had never read `sitemap-0.xml`. `sitemap-index.xml` was
       last read on 5 Mar 2026 with 0 pages discovered and 0 child sitemaps read. 24 sitemap
       pages were "URL is unknown to Google", including mortgage-payment, salary-us and
       investment-return. The live sitemap itself is valid (141 www URLs).
     - Fixed 26 Nov:
       - resubmitted `sitemap-index.xml` and submitted `sitemap-0.xml` directly; it was read
         at once with 141 pages discovered;
       - removed the stale apex `https://calcrun.com/sitemap-index.xml` entry from the domain
         property;
       - requested indexing for 10 URLs.
     - Baseline on 26 Nov: 69 indexed. "Crawled - currently not indexed" holds 75 URLs, 49 of
       them real sitemap pages (17 methodologies, 25 scenarios including both take-home hubs,
       5 comparisons, `/author/`, base64). Most were last crawled before the Wave 2 content
       rebuild. Next step: check the indexed count rises; request indexing for more pages
       (about 10 a day) if pages are still unknown after 2-3 weeks.
     - **noindex is intentional; do not "fix" it.** It is on:
       - `/embed/<tool>/` (EmbedLayout);
       - legacy `/tools/...?embed` URLs, whose inline script in `ToolPageLayout.astro`
         `location.replace()`s to `/embed/<tool>/`. The served HTML has no noindex, but Google
         renders the script and reports it;
       - `/404`, which returns 200 with noindex because the 404 page is reachable as a URL.
         Real missing URLs return status 404.
     - GSC's "Excluded by noindex" (7), "Alternate page with proper canonical" (4), "Not found
       (404)" (9) and "Page with redirect" (67) buckets were all checked live on 26 Nov, and
       every entry was expected. The 9 "404s" are old slashless scenario URLs from August that
       now 301 to the hubs.
     - Known, low priority: live pages requested without the trailing slash get a 307 from the
       Workers asset layer (`auto-trailing-slash`), not a 301. PL-2 gave 301s only to the
       retired scenario URLs.
   - **Maintenance (1 Dec 2026): Ofgem cap for Jan-Mar 2027 is LIVE (pushed `c60cf85..7f661d1`,
     owner OK). Live was `7f661d1` then; since 14 Dec live is `f62ed7c` (see Session 9 below).**
     - Trigger: the Freshness run on Mon 30 Nov failed (`ofgem-price-cap` overdue).
     - The UK solar default tariff is now 32.69p/kWh (Ofgem, Direct Debit, excluding VAT; it
       was 26.32p). Electricity is VAT-free until 30 Jun 2027. The UK default payback is
       16 years 8 months.
     - In the same commit:
       - the solar results-email tip was corrected;
       - the LISA comment in `uk-rates.ts` now cites the policy paper.
     - The two docs commits `48718b4` and `4700272` went out with this push, after an opus
       public-safety review.
     - CI and a Freshness dispatch run were green, and the live pages were checked.
     - Freshness will fail next on Mon 7 Dec (Scottish Budget, 3 Dec) and on Mon 21 Dec (BoE,
       17 Dec) unless those rows are done first.
     - Next steps are in the plan's Section 0, 1 Dec block.
   - **Session 9 (14 Dec 2026): an external (ChatGPT) review was triaged into the plan, and the
     order was revised.** See the plan's Section 0, session 9 block, which supersedes the 1 Dec
     next steps. The review files are in `docs/review-2026-12-external/`.
     - Owner decision: the homepage intro becomes opt-in (reverses D2/J).
     - Calculator figures will travel in the URL fragment, not the query (privacy page promise).
     - New W3 tasks: W3-INTRO (opt-in + reverse-scroll fix), W3-SEARCH, W3-STATE, W3-GA-URL,
       W3-AFF-NOTICE, W3-NAV-LABELS, W3-SCEN-ANSWER, UK-ROLLOVER. W3-ROLL/W3-CTA moved up and
       W3-CTA's scope was widened.
     - LIVE (14 Dec): batch 1 (Scottish Budget row + Decision B rollover + docs, `d868878`) and
       Decision G (workers.dev and preview URLs off, `f62ed7c`). Both verified live.
     - Batch 2 (w3-small, w3-intro, w3-state) is merged locally and post-merge approved, but NOT pushed:
       its gate on `711f3a5` was red on `engine.spec.ts:150` only (a pre-existing DecisionEngine race;
       1/3 alone).
     - Session 10 (15 Dec): w3-nav-labels (with the race fix) was fixed, re-reviewed (APPROVE) and merged
       locally as `0175e58`; the post-merge review of the merge is APPROVE. Its gate was stopped by a
       machine memory shortage part-way through E2E (all earlier steps green; see the plan's Section 0
       SESSION 10 block for exactly what remains). Push still needs the owner's OK.
       Resume at the plan's Section 0 top block (SESSION 10, then SESSION 9 WRAP's QUICK START).
     - **Homepage intro (true once w3-intro is pushed):** opt-in. There is no autoplay, and
       `calcrun.introSeen` is removed (the 3 Jul "plays ONCE per browsing session" text below is history).
       The control is "Watch the story", and GA4 `story_start` replaces `story_replay`.
   - **Session 7 (20 Nov 2026), history (superseded by session 8 above):** paused at a safe point;
     live was then `272ca0d`.
     - `nov26/w2-followups` was rebased onto `272ca0d`, with 3 conflicts resolved by the
       orchestrator. Item 12 is done (exact hub test). The tip is `251776b`.
     - It is NOT reviewed yet. An opus review was started, then stopped for time.
     - `_handoff/gate.sh` now builds before npm test.
     - Pinned results: decided, restore with a fit guard, in W3.
     - Owner calls A-K were decided by a Fable sub-agent. Its decision A, letting reviewed and
       gated branches be pushed without per-push approval, is only a PROPOSAL until the owner
       confirms it directly. Until then, ask the owner before every push.
     - **Next steps, in order, are in the plan's Section 0 session 7 block ("NEXT STEPS").**
   - Never push `nov26/*` or `backup/*` branches (old refs hold a pre-rewrite docs commit with
     personal data).
   - Sub-agent models (owner, 13 Nov): implementers `sonnet`, reviewers `opus`.
2c. **Process rules (owner, 10 Nov 2026), binding for plan-2026-11:**
   - Use parallel sub-agents (worktree per workstream, disjoint file ownership).
   - Before anything goes live, it must be reviewed by a different sub-agent than the one that
     wrote it.
   - When the plan is complete, a single Fable sub-agent checks completeness, appropriateness
     and effectiveness.
   - Details are in plan Sections 2, 9 and 11.
   - (Owner, 20 Nov 2026) Decisions that need a human go to a Fable sub-agent, which decides for
     the owner. Its rulings are recorded in the plan's Section 0. It cannot act for the owner where
     that needs credentials, dashboards or a legal opinion; those stay on the owner's list.
   - (Owner, 20 Nov 2026) Under a stated time limit, start only work that finishes inside it. A
     full review or gate run takes 30+ minutes; checkpoint Section 0 first.
2d. **Claims in this file found FALSE in Nov 2026** (the sprint log below is a historical record
   and is not edited):
   - Sprint 15B: SliderInput does NOT correctly accept pasted values with commas (S1-2).
   - Sprint 8: the SVG sanitiser strips `<style>`, so Illustrator SVGs render black (FILES-07).
   - Sprint 20 / accessibility statement: there is no per-commit axe CI, and 7 calculators have
     no data table beside their charts.
   - "Known npm vulnerabilities: build-time only": `xlsx` IS shipped to users in the Excel->PDF
     tool (FILES-21).
   - "lazy recharts" was never done.
   - `calcrun.pages.dev` no longer redirects (NXDOMAIN).
3. **Status as of July 2026 (historical):** Site live at `https://www.calcrun.com`, running the
   July 2026 overhaul (deployed 2 July 2026). A comprehensive review
   (`docs/review-2026-07.md`) drove a multi-phase overhaul tracked in
   `docs/plan-2026-07.md` — read its Session Handoff State + RESUME POINT before doing
   anything. **Phase 1 complete:** UK 2026/27 + US 2026 verified tax data with a
   freshness-guard test wired into every build (rates-freshness.test.ts fails on tax-year
   rollover), all review bugs fixed, trailing-slash migration, methodology pages
   de-orphaned, full content sweep. **Phase 2 complete ("Precision Instrument" design):**
   Space Grotesk display + JetBrains Mono on all financial figures (.tabular-nums sets
   the mono face globally), ink/paper palette, semantic money colors (gain=green,
   cost=red), light page chrome site-wide, chart system with crossover annotations,
   quiet affiliate rows, homepage rebuilt (take-home tab, trust strip, instant answers),
   type-set logo, brand OG images, light footer, TOC rail, and a perf pass (React
   removed from all non-island pages via vanilla CookieBanner.astro, hero at
   client:idle, Turnstile deferred, nav SVG sprite, Astro prefetch).
   **R2 complete ("Number Theater" homepage, 3 Jul 2026):** the production
   homepage is a scroll-driven cinematic opening (obsidian theater →
   Grow/Keep/Owe chapters told by one morphing glowing line → warm dawn →
   light product: live engine, decision board, bento, discovery, newsletter,
   trust close). The intro plays ONCE per browsing session (sessionStorage
   `calcrun.introSeen`, pre-paint head script adds `.intro-seen` to <html>;
   returning navigations land directly in daylight; "Watch the intro again"
   control replays). GSAP + ScrollTrigger, homepage-only bundle; dark-mode
   aware; reduced-motion renders settled; no-JS collapses to daylight;
   /labs/story 301s to /. Load-bearing: ScrollTrigger.refresh() fires via
   MutationObserver when the engine's SSR skeleton collapses on hydration —
   read plan doc "R2.1 PRODUCTION FACTS" before touching homepage scroll
   logic. **PHASE 3 COMPLETE (7 Jul 2026):** SEO restructure — 68 doorway
   scenarios 301'd (public/_redirects, anchor-targeted) into 4 build-time
   computed hub pages (/scenarios/uk-take-home-pay/, us-take-home-pay/,
   mortgage-payments-by-amount/, investment-growth/ — figures from the pure
   libs, pinned by tax-values-crosscheck.test.ts + hub-figures-spotcheck.test.ts);
   E-E-A-T layer (Byline + Article/FAQPage JSON-LD, required
   datePublished/dateModified on scenarios+comparisons, sources[] on
   comparisons, /author/ page); 46 tool meta descriptions rewritten
   keyword-first; 8 new high-intent pages; cannibal-pair content folded into
   comparisons with figures recomputed. **GEO-AWARE CALCULATORS (7 Jul):**
   region keyed off the currency selector (USD/GBP/EUR) — mortgage,
   affordability, rent-vs-buy (US tax-deduction math bug fixed for GBP),
   retirement milestones (UK_PENSION_AGES in uk-rates.ts), label tier;
   ResultAffiliate has usOnly flag (LendingTree hidden for GBP/EUR).
   **GA4 FIXED (7 Jul):** CSP had blocked region1.google-analytics.com since
   March (UK/EU hits lost); consent default now GRANTED with Decline opt-out
   (owner decision — plan doc table #3 reversed); /tools/* stacked-CSP bug
   fixed with `!` detach syntax (embeds work again). Site is 142 pages.
   New QA gate: `node scripts/qa-link-check.mjs` after every build (link +
   anchor + redirect-destination integrity — must exit 0). **Next:** Phase 5
   flagship calculators (debt-vs-invest, UK salary sacrifice), post-deploy
   maintenance list (CalculatorShell dedup, lazy recharts), open owner calls
   (CarFinanceCalc US positioning, author-page LinkedIn, email currency field).
   `docs/design-system.md` is SUPERSEDED (banner added) — design rules live in this
   file's Design Quality Standards section. **Responsive QA gate:**
   `scripts/qa-responsive-sweep.mjs` checks every page at 360/768/1280 (must exit 0;
   run after UI changes with `npx astro preview --port 4399` serving dist) +
   `scripts/qa-shot-matrix.mjs` for visual-review captures. Authoritative take-home
   tables: `docs/tax-values-2026.json`. Owner has deferred distribution + revenue work.
   Sprint log above (1-36) is historical record. Tests: 365 unit + 75 E2E
   (incl. 59 tax-values cross-checks + 4 built-HTML hub spot-checks).
4. **Git workflow:** Work on `claude/master`. Pushing auto-deploys to production via
   the GitHub → Cloudflare (Workers Builds) integration — deploys landed in
   **~2-5 minutes** on both 7 Jul 2026 pushes (older docs claimed 20-30 min;
   that no longer matches observation). Still allow ~30 min before diagnosing a
   "failed deploy" — CF build queueing varies. Local wrangler is NOT
   authenticated (deploys happen CF-side only). Get owner approval before
   pushing unless a standing instruction says otherwise. Local checkpoint commits
   at milestones are approved practice. The build runs `npm run build`, whose
   prebuild hook is the dependency-free `scripts/check-rates-freshness.mjs` guard.
   **Public repo:**
   - `origin` is `https://github.com/jonathanpimperton/ai-passive-income`, and it is PUBLIC.
     Its default branch is `claude/master`.
   - Never commit or push vulnerability details (review docs, exploit payloads, repro steps for
     unfixed security bugs) before the fix is live.
   - Security-fix commit messages stay neutral.
   - The Nov 2026 review docs were committed at plan step D1 (15 Nov 2026), after the fixes
     they describe were live; runnable payloads were redacted from the public copy.
5. **Contact email:** hello@calcrun.com (only email account — don't reference other addresses).
6. **Known npm vulnerabilities:**
   - 5 moderate lodash issues deep in the `@astrojs/check` dependency chain (build-time only;
     the fix requires a breaking change).
   - `xlsx` (shipped in the Excel->PDF tool) was upgraded in plan-2026-11 Wave 0 to the vendored
     SheetJS CE 0.20.3 (`vendor/xlsx-0.20.3.tgz`), which covers both known CVEs.
   - 6 advisories deferred in Wave 0 (astro, esbuild, satori, sharp, zod): each needs a major
     migration and runs only at build/dev time over first-party content (plan Section 12.1).

## Growth Roadmap

**ACTIVE ROADMAP (Nov 2026): `docs/plan-2026-11.md`.**
- Wave 0: foundation.
- Wave 1: 14 parallel fix workstreams covering every S1/S2.
- Wave 2: content regenerated from the engines through build-time figure tokens.
- Wave 3: shareable result URLs and final truth/regression passes.
- Then a single Fable completeness check.

It absorbs the July plan's unfinished items: lazy recharts, the UK salary-sacrifice/£100k job
(as UK-4), and author-page credentials (as owner item O-3).

**SUPERSEDED (Jul 2026): the roadmap below is the March 2026 plan from
`docs/implementation-plan.md`, kept for history. The July roadmap was
`docs/plan-2026-07.md` (its "Phase 3" is the July SEO restructure, a different
thing from the March "Phase 3" below).** Where things stood in July 2026:

- **Done and live (7 Jul 2026):** July-plan Phases 1-3 (data correctness,
  Precision Instrument redesign + R2.1 homepage, SEO restructure with hub
  consolidation + 301s + E-E-A-T + geo-aware calculators). GA4 collection
  fixed the same day (CSP region1 block + consent default reversed to granted).
  The March plan's Sprint 34 intent (high-intent scenarios) shipped inside the
  July Phase 3 (60% tax trap, pay-rise shock, childcare cliff, Plan 5, etc.).
- **Next queued (July plan):** Phase 5 flagship calculators — Sprint 35's
  salary-sacrifice + debt-vs-invest calculators live on there — and the
  post-deploy maintenance list (CalculatorShell dedup, lazy recharts).
- **Owner-manual next steps:** GSC — request indexing on the 4 hub pages + 8
  new pages (last known GSC state, 3 Mar 2026: 3 pages indexed, near-zero
  impressions; the doorway consolidation existed to fix exactly this); watch
  GA4 recover over 48h; check affiliate dashboards (CJ, Awin, Pro Affiliate
  Partner) for approvals; decide on distribution deferral once hubs index.
- **Deferred by owner:** Phase 4 revenue plumbing + all distribution work
  (decision 7, 2 Jul 2026).

March-2026 phase log (historical): Phase 1 sprints 30/31/36 complete; Phase 2
sprints 32/33 complete; decision gate items done except affiliate-dashboard
check; Sprint 34 absorbed into July Phase 3; Sprint 35 moved to July Phase 5.

## Running

```bash
# Install dependencies
npm install

# Dev server
npm run dev

# Build
npm run build

# Run unit tests (vitest -- 2,675 tests + 2 skipped on 1 Dec 2026, incl. tax-values cross-checks,
# hub spot-checks and figure-token pins; run `npm run build` first, as _handoff/gate.sh does)
npm test

# Link/anchor/redirect integrity over the built site (run after npm run build; must exit 0)
node scripts/qa-link-check.mjs

# Responsive sweep — every page at 360/768/1280 (requires `npx astro preview --port 4399` serving dist; must exit 0)
node scripts/qa-responsive-sweep.mjs

# Run E2E tests (playwright -- 330 tests at the 24 Nov 2026 gate, auto-starts dev server)
# NOTE: runs against the DEV server, so it cannot see public/_headers, _redirects or
# 404 handling. That gap is why production-only breakage shipped (review RC3). Only one
# process may run this at a time (fixed dev port). Parallel agents must use their own
# preview port instead. plan-2026-11 PL-3 adds `npm run test:prod`
# (scripts/serve-prod.mjs + playwright.prod.config.ts), which emulates production config.
npx playwright test

# Run specific E2E test suites
npx playwright test calculators   # calculator interaction tests
npx playwright test pages         # page load/SEO/nav/dark mode tests
npx playwright test accessibility # axe-core WCAG AA tests (mortgage-payment test can flake once; passes on re-run)
npx playwright test file-converters # file converter tests
```

## Pre-Commit QA Checklist (MANDATORY)

Every session that writes code MUST run through this checklist before committing. These checks come from recurring QA issues found across multiple sprints — skipping them guarantees rework.

### 1. Build & Tests
- [ ] `npm run build` — 0 errors, all pages generated
- [ ] `npm test` — all tests passing
- [ ] `node scripts/qa-link-check.mjs` — 0 findings (validates every internal link, anchor target, and `_redirects` destination against the built dist; catches dead links, wrong tool categories, and redirect-to-404 before they ship)
- [ ] No new `[WARN]` messages in build output (investigate any that appear)

### 2. SEO (every tool markdown file)
- [ ] **Meta descriptions ≤160 chars** — Google truncates beyond this. Count characters for every new/edited `description` field in `src/data/tools/*.md`. This has been wrong on multiple tools before.
- [ ] **`affiliateContext` + `affiliatePrograms`** — Add to every tool where there's a natural product fit (financial tools → investment/savings platforms). Don't force affiliates on utility tools (QR code, JSON formatter) with no natural fit.
- [ ] **FAQ array** — 5+ questions per tool, substantive answers
- [ ] **`relatedTools` array** — 4-7 cross-references, all slugs valid
- [ ] **`workedExamples`** — 3 realistic scenarios per tool

### 3. Accessibility (every new component)
- [ ] **WCAG AA contrast** — Never use `accent-500` or `primary-500` for text on white backgrounds. Use `accent-600`/`primary-600` minimum. This has been wrong multiple times.
- [ ] **`aria-hidden="true"`** on ALL decorative icons/SVGs
- [ ] **`aria-expanded`** synced on all toggleable elements (dropdowns, collapsibles)
- [ ] **`aria-live="polite"`** on dynamic content regions (calculator results)
- [ ] **Keyboard navigation** — Every interactive element reachable via Tab, toggleable via Enter/Space, dismissible via Escape
- [ ] **Focus management** — Focus traps in modals/menus, focus returns to trigger on close
- [ ] **Visible `<label>` elements** on all form inputs (not just `aria-label` — use `aria-label` only when a visual label is genuinely impractical)
- [ ] **Skip-to-content link** in BaseLayout (already exists — don't remove it)

### 4. Design System (every new component/page)
- [ ] **No duplicate icons** — Check `src/lib/tools-data.ts` before assigning a Lucide icon. Emergency Fund and Password Generator had the same icon once.
- [ ] **Every card has**: `border border-neutral-200/80` (shadow optional and subtle) + hover effects (`hover:-translate-y-0.5`, shadow). Icons are SPARSE — a card earns an icon only when it aids recognition (tool cards); no icon chip on every card/heading.
- [ ] **Section dividers** — solid hairlines (`bg-neutral-200/80` or `border-t`). Gradient dividers are BANNED (pre-July-2026 style, reads as AI-generated).
- [ ] **No `display: none` in JS** — Use CSS classes for show/hide. Animate with opacity/transform first, then apply a `.card-hidden` class if needed for layout collapse.
- [ ] **No inline styles in JS** — Use CSS classes toggled via `classList.add/remove`, not `el.style.x = y`
- [ ] **Rounded corners** — `rounded-lg` on cards and inputs; `rounded-xl` is the maximum anywhere; `rounded-2xl` is banned (pre-July-2026 style)
- [ ] **Section backgrounds alternate** — white → neutral-50 → primary-50. Never two adjacent sections with the same background.

### 5. Tailwind v4 Tokens
- [ ] **Every color used in a utility class MUST be defined in `@theme`** in `src/styles/global.css`. Tailwind v4 only generates utilities for explicitly defined tokens. If you use `bg-neutral-400` but `--color-neutral-400` isn't in `@theme`, it silently fails. This has broken styling before.

### 6. Assets & Meta
- [ ] **OG image URLs are absolute** — Must start with `https://www.calcrun.com/`, not relative paths
- [ ] **Favicon/manifest references** point to files that actually exist in `public/`
- [ ] **No hardcoded URLs** in components — Use helper functions (`getToolPath()`, etc.)

### 7. Runtime Error Handling (every component with async operations)

This section exists because a PDF export bug shipped where `html2canvas` failure left the Export PDF button permanently hidden (`display: none`) with no user feedback. The root cause: DOM state was modified before an async operation, but restore code wasn't in a `finally` block. Silent `catch {}` blocks hid the failure from users entirely.

- [ ] **DOM/style mutations before async ops use `try/finally`** — If you set `el.style.display = 'none'` or modify classList before an `await`, the restore MUST be in a `finally` block. Never rely on code after the `await` for cleanup — it won't run if the `await` throws.
- [ ] **No silent `catch {}` blocks** — Every `catch` must either: (a) set an error state that's shown to the user, or (b) re-throw. `catch { /* silent */ }` is banned. The PDF export bug shipped because the catch swallowed the error and the user saw nothing. If you genuinely want to degrade gracefully, still set state that lets the user know something fell back.
- [ ] **Dynamic `import()` calls have `.catch()` or are in `try/catch`** — If a lazy import of a library fails (network error, CDN down), the component must show an error, not silently hang with "Loading..." forever. Every `import('lib').then(...)` needs a `.catch(...)`. Every `await import('lib')` needs to be in `try/catch`.
- [ ] **`Image` elements have `onerror` handlers** — `new Image()` with `onload` but no `onerror` means a corrupt/missing image silently hangs the UI. Always add `img.onerror`.
- [ ] **`FileReader` elements have `onerror` handlers** — Same pattern. `reader.onload` without `reader.onerror` means a failed read silently hangs.
- [ ] **Batch operations report ALL errors, not just the last** — If processing N files in a loop and setting `setError(msg)` on each failure, only the last error survives. Collect errors into an array and display a summary (e.g., "3 of 5 files failed").
- [ ] **`Promise.allSettled` rejections are surfaced** — If you use `Promise.allSettled` and filter to `fulfilled` results, you MUST also check `rejected` results and tell the user which items failed and why.
- [ ] **Loading/processing state always resets on error** — If `setProcessing(true)` is called, verify that every code path (success, error, early return) calls `setProcessing(false)`. A stuck spinner is as bad as a disappearing button.
- [ ] **Object URLs are revoked on error paths** — `URL.createObjectURL()` leaks memory if not revoked. Verify revocation happens in both success and error paths.

### 8. Code Quality
- [ ] **No unused imports** — Remove any imports that aren't referenced
- [ ] **No `console.log`** — Remove before committing
- [ ] **No invalid CSS class names** — Verify Tailwind classes exist (e.g., `text-negative-500` is not a valid class — use `text-red-600`)
- [ ] **CSS classes referenced in JS exist in CSS** — If JS adds `classList.add('hiding')`, verify `.hiding` is defined in a `<style>` block or global CSS
