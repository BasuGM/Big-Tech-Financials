# BigTechFinancials — Project overview

## 1. Product vision

BigTechFinancials is a static, interactive financial encyclopedia for the largest technology companies. It explains how each business earns revenue, incurs expenses and retains profit through readable, interactive Sankey diagrams and complementary financial visualizations. The experience should feel like a premium editorial publication crossed with an approachable financial exploration studio, not a stock-trading terminal or generic dashboard.

**Core proposition:** Follow the money behind Big Tech. Understand business models, revenue composition, profitability and historical changes without needing an accounting background.

- Project name: **BigTechFinancials** (preserve this capitalization).
- Audience: curious readers, students, software professionals and financially interested users.
- Scope: educational financial exploration, not stock-price tracking, investment advice or forecasts.
- Hosting: free static deployment, suitable for GitHub Pages. No running backend, external data service, accounts or AI model.

## 2. Required reference files

Read all three files in full before planning or implementation. Preserve their original filenames in the project root.

| File | Role |
| --- | --- |
| `BigTechFinancials-reference.json` | **Sole financial dataset and single source of truth**; inspect actual schema and availability before building. |
| `loom-design-system.md` | Loom visual tokens, typography, colors, component recipes and visual identity. |
| `loom-layout-guide.md` | Practical application of the design system: spacing, density, page width, grid, typography and interaction rules. |

This overview defines product-specific requirements and adaptations. The layout guide governs application of the raw design tokens. Financial accuracy and accessibility override decorative choices. Do not reproduce Loom's marketing site verbatim.

## 3. Data contract — non-negotiable

The supplied JSON is the **only required financial dataset**. Use it unchanged as the initial source of truth. No additional JSON/CSV financial datasets, API calls, scraping, live financial feeds, database, API keys or data collection during implementation or runtime. Do not fetch original filing links to populate missing values. Original URLs are provided for attribution and optional user navigation only. Educational copy, UI configuration, derived in-memory indexes and locally bundled visual assets are not additional financial datasets.

### Actual seed coverage

Inspection of the supplied schema v1.0.0 shows seven companies, 21 annual records and 21 precomputed Sankey datasets; USD millions. The dataset identifies itself as a historical reference seed compiled on 2026-12-16, not the latest available financials.

| Company ID | Display name | Annual fiscal labels |
| --- | --- | --- |
| apple | Apple | 2023–2025 |
| microsoft | Microsoft | 2023–2025 |
| alphabet | Alphabet | 2023–2025 |
| amazon | Amazon | 2023–2025 |
| meta | Meta | 2023–2025 |
| nvidia | NVIDIA | 2024–2026 |
| tesla | Tesla | 2023–2025 |

Do not hardcode these counts, names, years or financial values into UI components. Derive them from the file. Display the latest **included** fiscal period for each company, not a claim of latest published financials. The file is intended to be manually replaceable/expandable later with compatible records; generate routes and options from its contents, rebuilding static output when it changes.

### Schema and semantics

```text
BigTechFinancials-reference.json
  schemaVersion, project, datasetType, compiledOn, currency, unit
  scope, methodology
  companies[]
    id, name, ticker, sources[], notes[]
    periods[]
      fiscalYear, periodType, periodEnd, sourceIds[]
      incomeStatement
        revenue, costOfRevenue, grossProfit
        operatingExpenses[] { label, amount }
        operatingIncome, nonOperatingIncomeNet, pretaxIncome
        incomeTaxExpense, postTaxAdjustmentsNet, netIncome
        netIncomeAttributableToParent
      revenueBreakdown { classification, items[] { label, amount } }
      operatingSegments[] | null
        { label, revenue, operatingIncome, isReconciliation }
      derivedMetrics { grossMarginPct, operatingMarginPct, netMarginPct }
      sankey { nodes[] { name, category }, links[] { source, target, value } }
      validation
```

- Values are in **USD millions**; format as $M or $B for readability, with consistent units and exact source values in the inspector. Convert millions to billions by dividing by 1,000. Keep precision until display; use tabular numerals.
- `null` means not included, not zero and not necessarily undisclosed. Guard undefined values, zero denominators and invalid or unavailable calculations. Show N/A for individual missing metrics, omit unsupported sections where appropriate.
- Use consolidated net income consistently; parent-attributable net income is a different measure. Respect positive-expense convention and signed adjustments. Never allocate profit to a product or business without actual corresponding segment data.
- Preserve company-specific accounting labels, classifications and notes. Product categories, sales categories, end markets and reportable operating segments are not interchangeable. Amazon's technology and infrastructure expense is not automatically R&D. Recast data and different fiscal year ends must be explained.
- Reconciliation rows are not businesses. Display them separately, never as normal positive treemap tiles or artificial business segments. Negative operating results remain signed; show losses honestly.
- `sourceIds` resolve to the company's source records. Show original URLs, fiscal year, period end, dataset compilation date and methodology in the UI. Mark calculated metrics and hypothetical results distinctly.
- No additional quarterly, geographic, cash-flow, CapEx, buyback, employee or balance-sheet data exists as dedicated coverage in this seed. Omit features dependent on those fields rather than estimating them. R&D comparisons only when a comparable R&D expense is explicitly present. Do not infer a granular breakdown beneath a revenue category.

### Validation and calculation rules

Validate the input with Zod and meaningful cross-field checks rather than merely trusting stored validation flags. All 21 current records pass the following arithmetic checks on the supplied file (not an independent audit of the original filings):

```text
sum(revenueBreakdown.items.amount) = revenue
revenue - costOfRevenue = grossProfit
grossProfit - sum(operatingExpenses.amount) = operatingIncome
operatingIncome + nonOperatingIncomeNet = pretaxIncome
pretaxIncome - incomeTaxExpense + postTaxAdjustmentsNet = netIncome
```

Check unique company IDs, unique company-period keys, finite numeric values, dates, source ID resolution, unique Sankey node names, valid link endpoints, nonnegative link values and conservation of flow at every intermediate Sankey node. Validate included segment reconciliations using their signed adjustment rows and nullable revenue fields. Use appropriate numeric tolerance if a future dataset contains decimal amounts; do not silently fix invalid data. Provide a clear build-time error if the dataset fails validation.

Derive margin as profit / revenue × 100; YoY only for consecutive fiscal periods with comparable definitions and nonzero base; CAGR only for valid positive endpoints over the actual elapsed fiscal-year interval. Do not interpolate gaps or compare different segment classifications as though identical. Use fiscal year and period end labels, not assumed calendar years. Default comparison/ranking to a common included fiscal label (currently FY2025); offer a clearly labeled latest-included-per-company view if desired. Never imply a matched fiscal year label means calendar-aligned periods. For FY2023 or FY2026, show only companies with matching data or indicate missing records.

Per-second economics are historical annual averages, not live earnings; use a clearly stated time convention (365-day illustrative year, or actual period duration if available). Revenue concentration can use largest positive business stream and share of revenue, with signed reconciliation shown separately and methodology explained. Avoid representing overlapping segments and revenue categories as additive.

## 4. Information architecture

| Route | Purpose |
| --- | --- |
| `/` | Editorial landing page and financial overview |
| `/companies/` | Search, sort and browse companies |
| `/companies/[id]/` | Detailed financial explorer, generated from dataset IDs |
| `/compare/` | Compare up to three companies |
| `/history/` | Financial time machine, rankings and historical trends |
| `/simulator/` | Educational what-if scenarios |
| `/learn/` | Financial concepts, interactive learning and methodology |

All navigation must lead to implemented pages. Prefer an uncluttered shared header rather than a permanent sidebar. Use a responsive mobile menu. Footer includes navigation, sources/methodology, dataset coverage, educational disclaimer and repository link if configured. Do not create fake links to an unknown repository or deployment URL.

### 4.1 Home — `/`

A welcoming, low-density editorial landing page. Use a high-quality, real dataset-backed Sankey visualization as the hero/product preview (not generic stock imagery or Loom video content). Avoid a control-heavy dashboard on entry.

Sections in order:
1. Hero: wordmark, headline “Follow the money behind Big Tech.”, short description and primary Explore financials action.
2. Financial anatomy preview: a representative company's real flow, clearly labeled with company, fiscal year and units; CTA into the full explorer.
3. Dataset overview: dynamic counts and coverage.
4. Explore companies: accessible links for all dataset companies, with restrained, consistent company cards.
5. Big Tech leaderboard: revenue and profitability snapshot, with clearly identified comparison period.
6. For every $100 earned: normalized financial comparison, including an explanation of adjustments where applicable.
7. Discover the tools: previews of Compare, History and Simulator.
8. Data transparency: source and methodology links, historical-reference disclaimer.

### 4.2 Companies directory — `/companies/`

- Heading and short explanation; company search by name/ticker; sort by revenue, net income, gross/operating/net margin or valid YoY growth. Fiscal scope control where useful.
- Grid/table view with company name, ticker, revenue, net income, margin, fiscal label and period end. Click a card or row to open the company explorer; accessible keyboard navigation.
- Revenue/profit leaderboard and comparison entry point. Search/sort state may be stored in URL. Handle empty filters gracefully.
- Desktop 2–3 column card grid, responsive single column on narrow screens. Table may use contained scrolling or mobile alternative; never overflow the whole page.

### 4.3 Company financial explorer — `/companies/[id]/`

Flagship product page. Allocate the most design and engineering attention here. Use an expansive chart workspace instead of squeezing charts into many little cards.

Sections in order:
1. Breadcrumb and company identity: name, ticker, fiscal year/period end, compare action and optional notes.
2. Key metrics: revenue, gross profit, operating income, net income, margin and valid YoY indicators.
3. Financial anatomy: dominant full-width Sankey with fiscal period, absolute/normalized value mode, legend, hover/focus inspection, expand/fullscreen and export controls.
4. Revenue composition: treemap and ranked table with amount and percentage of revenue. Use company-specific classifications.
5. Expense anatomy: cost of revenue, listed operating expenses, tax and other adjustments, with subtotals distinct from terminal outflows.
6. Business segments: disclosed revenue and operating profit where present. Signed losses and reconciliation rows shown separately. Hide if null.
7. Per-$100 explorer: normalized bar/flow and adjustable revenue amount (e.g. $100–$1,000) for historical proportional illustration.
8. Historical performance: available annual revenue, profit, margins and composition changes; no fabricated missing years.
9. Revenue concentration, per-second averages and R&D intensity where supported.
10. Data inspector: exact values, units, reported/derived distinction, source links, notes, reconciliation and limitations.

Optional anchored section navigation/tabs may jump to content, but must not hide essential data or create dead ends. On mobile, simplify chart labels, allow intentional scrolling within the chart region when needed, and provide an accessible table/text alternative.

### 4.4 Compare — `/compare/`

A dedicated workspace for selecting two or three companies and compatible fiscal periods. Prevent duplicate selections. Default to a common fiscal year, show actual period ends; permit independent period selection only with clear comparability warnings.

- Company selectors and fiscal controls; absolute USD, per-$100 revenue, percentage and growth comparison modes.
- Side-by-side Sankey diagrams on wide screens; stacked on mobile. Use shared monetary scale for absolute flow comparisons where practical, or clearly label independently scaled charts. Normalized views use consistent rules.
- Side-by-side metrics table, revenue composition, profitability, expense structure, historical growth and concentration; R&D comparison only for compatible reported labels.
- Keep chart legends, order, units and colors consistent; highlight differences without implying unreported product-level profit.

### 4.5 Financial Time Machine — `/history/`

Historical exploration based exclusively on available annual records.

- Metric selector (revenue, net income, margins, valid growth), company multiselect and fiscal timeline with play/pause, step and speed controls.
- Animated revenue/profit ranking bars, multi-company historical line charts, financial heatmap, revenue composition evolution and growth explorer.
- Generate time steps from actual available fiscal labels. No invented observations, missing-year interpolation or silent carry-forward. Pause playback when the view is left, and respect reduced-motion preferences.
- Provide accessible data tables and clear handling for missing company-period combinations. Segment classification changes should be annotated or incompatible series separated.

### 4.6 What-if simulator — `/simulator/`

An educational, deterministic client-side scenario tool, not an earnings forecast. Desktop: controls approximately one-third of the workspace, visualization two-thirds; mobile: stacked with controls before chart.

- Company and baseline period selector; adjustable total revenue and expense parameters, and individual positive revenue stream adjustments where possible.
- Scenario presets (e.g. +10% revenue, cost pressure), reset, before/after metrics, margin change and live simulated Sankey.
- Use a documented, internally consistent accounting model. Suggested implementation: scale positive revenue components by a global factor and optional component overrides (combine factors explicitly); keep signed reconciliation adjustments fixed; scale cost of revenue and operating expense lines with the expense control; hold signed non-operating income, tax expense/benefit and post-tax adjustments fixed unless explicitly adjustable. Recalculate gross, operating, pre-tax and net income. This is simplified, not a forecast or tax model. Explain these assumptions in the interface.
- Preserve baseline values immutably; zero changes reproduce the selected period exactly. Limit controls to meaningful finite ranges and handle negative profits/losses with explicit loss flows, not negative Sankey link values or clipped results. Keep the simulated graph balanced; if a scenario cannot be graphed accurately, show a clearly explained alternative and the numeric results. Never mutate reported data.
- Prominently label hypothetical data; avoid suggesting investment actions. Presets are input configurations, not additional financial datasets.

### 4.7 Learn and methodology — `/learn/`

Editorial reading layout with approachable explanations, small interactive illustrations and an optional local glossary search.

- Financial basics: revenue, cost of revenue, gross profit, operating income, taxes, net income and margins. Explain other terms only as educational context, not as unsupported measured metrics.
- Interactive walkthrough of reading a Sankey: widths, flows, subtotals, independent gains and adjustments.
- Big Tech business models explained using available categories, normalized comparisons and per-second historical averages.
- Financial quiz: generate questions and correct answers from available records (e.g. highest margin within a selected fiscal year); give feedback and explanation. No hardcoded financial facts.
- Dataset methodology, source index, accounting and comparability limitations, glossary and educational disclaimer.

## 5. Interactive visualization requirements

### Sankey — primary experience

Use the supplied `period.sankey.nodes` and `links` for historical views, mapped into ECharts options. Keep raw values unchanged. Link thickness proportional to values, consistent semantic colors, readable labels and tooltips, stable node layout across period changes where possible. Highlight connected paths on hover/focus/click; provide tap support and keyboard-accessible inspection via a table or controls. Show amounts, percentage of revenue, period and units. Expand/collapse only categories genuinely present; no invented drill-down. Simplified views must conserve flows. Fullscreen/expanded view should be dismissible and keyboard usable. Export PNG/SVG as supported by the chosen renderer; preserve title, units and reporting period.

Revenue → cost of revenue + gross profit → operating expenses + operating income → signed non-operating items + pre-tax income → taxes, signed post-tax items + net income. Independent income and tax benefits may enter as separate positive sources. Negative revenue adjustments/losses must be represented as outflows according to dataset methodology. Never sum all Sankey links to compute revenue (subtotals would be double-counted).

For normalized mode, each link = original value / consolidated revenue × 100. Independent positive sources may cause total system inflows to exceed $100; explain rather than forcing every stream into a 100% stack. For a simple two-part net profit/net cost illustration, net cost = revenue − net income (includes net effect of all other items). Use signed displays where necessary, and a different visualization if a stacked bar would misrepresent negative values.

### Complementary features

- Treemap: only positive revenue items; signed adjustments separate. Tooltips and accessible list; no assumption that revenue equals segment profit.
- Financial rankings and heatmap: dynamic metrics, actual years, sensible missing-data handling and reduced motion support.
- Historical charts: revenue/profit/margins with explicit unit and period; never connect across a missing year without indicating a gap.
- $100/adjustable revenue view: historical proportional calculation, not a prediction.
- Source inspector: exact values, formula definitions, data classification and links to original filings.
- Per-second economics, revenue concentration, compatible R&D comparison, and dataset-derived quiz.
- Shareable views: encode company IDs, periods, metrics, value mode and applicable scenario inputs in validated URL query parameters. Handle invalid parameters gracefully; browser back/forward should work. No server dependency or user accounts.
- Chart export: client-side downloads; no backend. Use ECharts export facilities or supported local SVG/PNG rendering, rather than adding an external service.

## 6. UI design — Loom-inspired, adapted to financial content

**Visual polish is a primary acceptance criterion, not an optional final pass.** Follow `loom-design-system.md` and `loom-layout-guide.md` throughout. Aim for friendly, light-first, product-forward design with a restrained blue accent and a visually sophisticated charting experience. No generic dashboard template, excessive decorative elements, gradients, thick shadows, card nesting or gratuitous animation.

### Color tokens

| Role | Value |
| --- | --- |
| Primary | `#1868DB` |
| Primary hover | `#1558BC` |
| Mid blue | `#4D8CED` |
| Heading | `#101214` |
| Body | `#292A2E` |
| Muted reference | `#7D818A` |
| Light surface | `#F0F1F2` |
| Secondary button | `#E9F2FE` |
| Canvas | `#FFFFFF` |

Use blue for primary UI, links and active states. Financial charts may use coordinated semantic blue for revenue, neutral/slate for expenses, green for profits, and restrained red/amber for losses or adjustments. Keep chart palette separate from UI accent palette, with accessible contrast and text/legend cues beyond color. Darken muted text where necessary for accessible reading. Avoid arbitrary rainbow charts and brand-colored UI for each company.

### Typography — especially important

- Target Charlie Display for headings (700) and Charlie Text for UI/body (400, 700 for primary CTAs), as described in both references. Use only legitimately available/redistributable font files; do not scrape proprietary Loom fonts or rely on runtime font CDN. If unavailable, select and document a visually close open-source pairing (e.g. locally bundled Manrope for headings and DM Sans for text, or one suitable family if more coherent). Verify actual glyphs, numeral widths, line heights and visual hierarchy.
- Suggested hierarchy: display 48–56px / 1.05–1.1 on desktop; H1 36–40px / 1.1; H2 28–32px / 1.15; H3 22–24px / 1.25; lead 18px / 1.5; body 16px / 1.5; metadata 14px / 1.4. Scale responsively. Avoid compressed marketing headlines on dense screens.
- Use tabular numerals (`font-variant-numeric: tabular-nums`) for metrics, charts and financial tables. Right-align numeric columns; avoid unnecessary decimal precision. Ensure tooltip and chart label fonts match the rest of the interface.

### Spacing, padding and layout — especially important

- Define reusable tokens: 4, 8, 16, 24, 32, 48, 64, 80px, with intermediate values only where justified.
- Max content width 1120–1200px (target 1200); horizontal padding 24px mobile to 48px desktop; 12-column desktop grid, 24px gutter. Adapt chart workspace intentionally; never clip data merely to preserve a fixed chart width.
- Hero vertical rhythm 80–120px desktop; standard editorial sections 64–80px; dense explorer sections 48–64px; tighter subsections 32–48px as appropriate. Reduce spacing thoughtfully on smaller viewports.
- Cards default to 24px internal padding; interactive containers generally at least 16px; controls use recipe-specific padding (primary button ~12px 24px, ghost/nav ~8px 16px). Consistent title/chart/legend separation, table cell alignment and comfortable touch targets.
- Let white space, type hierarchy and subtle dividers create structure. Avoid using cards for every section; design open, medium-density exploration pages.

### Border radius — especially important

Use a deliberate component-specific radius hierarchy. Do not apply one large radius everywhere.

| Element | Target |
| --- | --- |
| Chart bars/nodes | 0–4px, geometry appropriate |
| Tooltips and compact popovers | 8–12px |
| Inputs | 12px or pill when appropriate |
| Cards and chart containers | 12–16px |
| Large dialogs | 16px, optionally 20–24px if justified |
| Buttons, chips and compact nav controls | Full pill (`9999px`) |

Avoid over-rounding dense tables or financial chart surfaces; maintain clear geometry and data readability. Keep nested radius relationships visually consistent.

### Elevation — especially important

- Level 0: flat white/off-white page, open chart sections and typography.
- Level 1: card surfaces with a fine light border and/or subtle shadow (e.g. `0 4px 12px rgba(0,0,0,.05)`); avoid stacking both heavily.
- Level 2: tooltips, dropdowns and popovers with slightly stronger soft shadow.
- Level 3: dialogs/fullscreen overlays with a restrained backdrop and clear focus management.
- No exaggerated floating panels or heavy borders. Use consistent elevation tokens rather than random shadows.

### States and interaction polish

Primary blue pills, light-blue secondary actions, understated ghost actions; visible hover, active and keyboard focus states; approximately 150–200ms ease transitions. Provide accessible disabled states, empty results, missing data messages, validation errors and loading placeholders only when genuinely needed. Respect reduced motion; animations must support understanding rather than decoration. Ensure accessible contrast, label controls, focus management, touch targets and non-color encodings. Adapt shadcn/ui components to the design tokens instead of shipping their default appearance.

## 7. Technology and architecture

Recommended lean stack: Next.js App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui (selective accessible primitives), Apache ECharts (Sankey, treemap, bars, lines, heatmaps), Zustand for shared interactive state where justified, Zod for data/query validation, Lucide icons, Vitest and Playwright. Use local font packages/assets if required. No server-side runtime, LLM, Python extraction pipeline, runtime API routes or database. Prefer simple component composition and pure financial utilities.

### Static deployment

Use `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`, and a configurable `NEXT_PUBLIC_BASE_PATH` for project-site GitHub Pages deployments. Generate all dynamic company routes with `generateStaticParams` from the dataset, disallow unknown dynamic IDs, and use client components for interactive charts/controls. Ensure internal links, local fonts and asset URLs work under a base path. Use a GitHub Pages Actions workflow if deploying, with static output and `.nojekyll` where appropriate. No server actions, ISR, runtime API endpoints or server-only dynamic rendering. Do not assume a remote repository or push/deploy without user direction.

### Suggested structure (adapt to workspace)

```text
BigTechFinancials-reference.json
loom-design-system.md
loom-layout-guide.md
BigTechFinancials-Overview.md
app/
  page.tsx
  companies/page.tsx
  companies/[id]/page.tsx
  compare/page.tsx
  history/page.tsx
  simulator/page.tsx
  learn/page.tsx
components/
  layout/  ui/  financial/  charts/  explorer/  comparison/  simulator/  learning/
lib/
  data/          # schema, validation, immutable dataset access/selectors
  finance/       # calculations, reconciliation, formatting, scenario model
  charts/        # chart option builders and normalized flows
  routing/       # validated query state
styles/          # tokens and global styles (or app/globals.css)
public/          # local static visual assets, not additional datasets
tests/          # minimal unit and browser smoke tests
```

Use a single import/access layer for the reference JSON; build-time validation and reusable selectors. Avoid loading separate financial files or hardcoding numbers, company-specific chart paths or years. Static build can use the dataset; client-side logic uses only the required subset or bundled data. Keep chart modules client-only as needed and tree-shake ECharts features where practical. Handle chart resizing and disposal; lazy-load heavier charts when useful. Prefer maintainable code over unnecessary abstractions. Use URL state for shareable views; use Zustand only for state shared by multiple interactive components, not to duplicate immutable financial data.

## 8. Implementation stages

These stages organize implementation; they are not exclusions from final scope.

1. **Foundation / P0:** inspect workspace, confirm references and data schema; scaffold static Next app; validate dataset; create design tokens and accessible global shell; implement home, directory and flagship company explorer with accurate Sankey.
2. **Interaction / P1:** comparison workspace, historical explorer, animation, treemaps, heatmaps, normalized views and simulator; shared chart and financial utilities.
3. **Refinement / P2:** learning page, glossary, quiz, source inspector, exports, shareable URLs, chart labels, responsive design and cohesive visual polish. Review every route as a finished product.
4. **Basic QA and production build:** verify essential calculations, functionality and responsiveness; static export/base-path smoke test; concise README documenting local commands, dataset scope and deployment configuration.

## 9. Basic QA — required, deliberately lightweight

Use focused Vitest tests and Playwright smoke tests, not exhaustive coverage, elaborate mocks or an enterprise test suite. Run type checking, available lint checks and production build. Review screenshots/rendered layouts, not only DOM assertions. Fix meaningful issues before considering the project complete.

**Functional checks:** navigation and routes; all seven company pages (or all IDs in the current dataset); fiscal selectors and missing-period states; Sankey rendering, hover/click/tap inspection, normalization and export; company search/sort and comparison; timeline playback, ranking and metric filters; simulator reset, baseline equality, signed adjustments and loss cases; quiz and source links; URL state/back/forward; no browser runtime errors or broken controls. Validate arithmetic and graph conservation against the sole JSON; check no runtime financial requests. Test static export and base path with actual assets and links.

**Responsive checks:** representative viewport widths 375, 430, 768, 1280, 1440 and 1920px. Use a small smoke matrix rather than testing every interaction at every width. Review all major layouts at mobile and desktop and key chart-heavy pages at tablet. Ensure no page-level horizontal overflow, clipped controls, overlapping labels, unreadable charts, inaccessible menus or broken alignment. Contained chart/table scrolling is acceptable if intentional, discoverable and complemented by readable alternatives.

**Visual QA:** inspect heading/body font pairing and numeral alignment, page rhythm, padding, gutters, radius consistency, subtle elevation, chart geometry, label contrast, responsiveness and interaction states. Remove generic component-library defaults, inconsistent spacing, excessive rounding and card clutter. Check keyboard focus, accessible contrast, reduced motion and readable financial data without hover.

## 10. Definition of done

- Seven routes (including dynamic company explorer) implemented, linked and functional; all companies and periods generated from the JSON.
- Accurate, balanced Sankey charts and complementary visualizations; clear fiscal labels, source attribution, availability and simulated-vs-reported distinctions.
- Only the supplied financial JSON is required; no external data calls, hardcoded financial values or fabricated data.
- Loom-derived visual language with precise font selection, spacing, padding, radius, elevation and overall visual polish.
- All feasible interactive features work using available data; unsupported metrics are omitted with transparent limitations.
- Basic functional, responsive and financial calculation checks pass; production static export succeeds with GitHub Pages-compatible routing and assets.
- Document the actual font choice, supported dataset scope, simulation assumptions, any omitted features, QA results and remaining limitations honestly. Do not claim unperformed tests or deployment.
