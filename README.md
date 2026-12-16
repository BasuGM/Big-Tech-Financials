# BigTechFinancials

![Node.js 22](https://img.shields.io/badge/Node.js-22-43853D?logo=nodedotjs&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-111827?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-0F766E?logo=tailwindcss&logoColor=white)
![Apache ECharts 6](https://img.shields.io/badge/Apache_ECharts-6-A91B60?logo=apacheecharts&logoColor=white)
[![Next.js CI](https://github.com/BasuGM/Big-Tech-Financials/actions/workflows/nextjs.yml/badge.svg)](https://github.com/BasuGM/Big-Tech-Financials/actions/workflows/nextjs.yml)

**Follow the money behind Big Tech.** BigTechFinancials is a static, educational reading of how seven large technology companies turn reported revenue into profit.

- **Read a filing as a flow.** Open a company and year, then follow revenue through cost, operating expenses, tax, and what remains.
- **Compare on one scale.** Place two or three companies side by side. Absolute and per-$100 Sankey views share one pixels-per-dollar scale, and the page says so.
- **Replay the years in the file.** Step through fiscal labels, or let the ranking play forward and stop.
- **Recalculate one reported year.** Move revenue and expense factors and watch the statement rebuild. The result is a hypothetical, not a forecast.

The published site is [BigTechFinancials on GitHub Pages](https://basugm.github.io/Big-Tech-Financials/).

![BigTechFinancials home page, with the headline Follow the money behind Big Tech and Apple’s FY2025 Sankey](docs/images/hero.jpg)

**Home.** The landing page introduces the reference and opens with Apple’s FY2025 income statement drawn as a flow.

## Quick start

Use Node.js 22 or later. Python 3.11 or later serves the static export locally.

```sh
npm ci
npm run dev
```

Open [BigTechFinancials in development](http://127.0.0.1:3000). Build and preview the production export with these commands.

```sh
npm run build
npm run serve
```

Open [the static preview](http://127.0.0.1:4173/). The build writes the site to `out/`. Use a static host that supports directory indexes, because every route ends with a trailing slash. Charts, the reference file, and the Manrope and DM Sans fonts are bundled. After the build, the site does not call a market-data API or a font CDN.

## Screens

![Company directory in a grid for FY2025, with search, sort, and cards for Amazon, Apple, and Alphabet](docs/images/directory.jpg)

**Companies.** Search by name or ticker, choose a fiscal label, and sort the included companies. A company that does not report that label stays in the list and is marked missing.

![Apple FY2025 explorer with margin figures and a full Sankey from product lines to net income](docs/images/explorer.jpg)

**Company explorer.** Revenue, profit, margins, and growth sit above the flow. Switch between absolute dollars and per $100, or between the full statement and a simplified one. PNG and SVG downloads are drawn in the browser from the chart on the page.

![Compare workspace with Apple FY2025, Amazon FY2025, and NVIDIA FY2026 selected, and a note that the fiscal labels differ](docs/images/compare.jpg)

**Compare.** Pick two or three companies and a fiscal year for each. When the labels do not match, the page says to read them as separate reporting periods. Flow thickness uses one shared scale: the same thickness is the same amount.

![History playback stopped on FY2025 revenue, with Amazon the longest bar and Tesla the shortest](docs/images/history.jpg)

**History.** Every step is a fiscal label that exists in the file. Playback pauses when you leave the page, and it stays still if you prefer reduced motion.

![Simulator for NVIDIA FY2026 with the revenue factor at 1.15× and reported margins beside the hypothetical result](docs/images/simulator.jpg)

**Simulator.** Start from a reported year. Positive revenue lines scale by the revenue factor and any per-stream factor. Resetting returns the filing. The callout states which lines stay fixed.

![Learn page opening with How the money moves and the path from revenue to net income](docs/images/learn.jpg)

**Learn.** A short reading of the income statement, a worked Sankey, business-model notes drawn from the file, a quiz generated from the same records, a glossary, and the methodology.

## Stack

| Area | Tools |
| --- | --- |
| Application | Next.js App Router, React, Node.js |
| Language and styling | TypeScript, Tailwind CSS, Manrope, DM Sans |
| Charts | Apache ECharts |
| Reference checks | Zod |
| Interactive state | Zustand, URL search params |
| Testing and delivery | ESLint, Vitest, Playwright, GitHub Actions, GitHub Pages |

Headings use Manrope and interface text uses DM Sans, both from Fontsource. Charlie Display and Charlie Text are not used.

## Architecture

The site is a static export. The reference file is validated when the bundle is built, then every page reads that in-memory dataset. Nothing is fetched at runtime.

```mermaid
flowchart LR
  seed["Reference JSON"] --> schema["Zod schema"]
  schema --> checks["Statement, segment, and flow checks"]
  checks --> data["In-memory dataset"]
  data --> pages["Static pages"]
  pages --> charts["ECharts in the browser"]
```

Company counts, fiscal labels, and coverage text are read from `BigTechFinancials-reference-v2.json`. The current seed is schema 1.1.0, compiled on 16 December 2026. Amounts are USD millions. It contains 7 companies, 21 annual records, 27 profit breakdown views, and no quarterly records.

```mermaid
flowchart TD
  home["Home"] --> directory["Companies"]
  directory --> explorer["Company explorer"]
  home --> compare["Compare"]
  home --> history["History"]
  home --> simulator["Simulator"]
  home --> learn["Learn"]
  explorer --> query["Year, scale, and detail in the URL"]
  compare --> query
  history --> query
  simulator --> query
```

Pages that read the query string are client components wrapped in `Suspense`, so the static export can prerender them.

### From a statement to a Sankey

```mermaid
flowchart TD
  lines["Income statement lines"] --> graph["Nodes and links"]
  graph --> columns["Column order"]
  columns --> mode{"Which view"}
  mode -->|"One diagram"| local["Thickness proportional inside that diagram"]
  mode -->|"Compare, absolute or per $100"| shared["One shared pixels-per-dollar scale"]
  mode -->|"A negative band would be required"| fallback["Numbers and bars"]
  local --> draw["Draw the flow"]
  shared --> draw
```

Flow thickness inside one diagram is proportional to that diagram. On Compare, absolute and per-$100 views share a scale found by fitting every diagram into the same plot height. Percentage and growth views do not draw flows. A statement that would need a negative band is shown as numbers and bars instead of a Sankey.

The simulator is a deterministic recalculation of one reported year. Cost of revenue and operating expenses follow the expense factor. Non-operating items, tax, and post-tax adjustments stay at the reported amounts unless an advanced factor is opened. Factors stay inside the slider range. Per-second figures use a stated 365-day year because the file does not include a period start.

### What the checks enforce

Null means the value was not included. It is not treated as zero. Apple and Tesla have no operating-segment block in the file, so that section is omitted. Amazon has no expense line named “Research and development”; Technology and infrastructure is not relabeled as R&D. Tesla’s parent-attributable net income, when present, is shown separately from consolidated net income.

A shared fiscal label is not a shared calendar year. NVIDIA’s FY2025 ends in January 2025, and the latest NVIDIA year in the file is FY2026. The default comparison year is the fiscal label shared by the most companies.

Quarterly results, cash flow, geography, employees, buybacks, the balance sheet, live prices, and forecasts are outside the file. The site does not invent them.

## Verification

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run test` checks the schema, the accounting identities, and that each Sankey agrees with the income statement underneath it. Playwright serves only `out/` on loopback. It opens the static routes, blocks non-local browser requests, and exercises search, compare, history, the simulator, the quiz, chart downloads, and the mobile menu.

## GitHub Actions and Pages

[Next.js CI](.github/workflows/nextjs.yml) runs lint, type checks, unit tests, the static build, and Chromium tests on pushes and pull requests to `main`. It verifies both an origin-root export and an export under `/Big-Tech-Financials`.

[Deploy Big Tech Financials to Pages](.github/workflows/pages.yml) builds `out/` with the base path configured for GitHub Pages and deploys it through the `github-pages` environment. It runs on pushes to `main` and can also be run manually from that branch. The repository’s Pages source is **Settings → Pages → Build and deployment → Source → GitHub Actions**. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

```mermaid
flowchart LR
  change["Push or pull request"] --> verify["Lint, types, and unit tests"]
  verify --> root["Build at the site root"]
  verify --> prefixed["Build under /Big-Tech-Financials"]
  root --> browser["Chromium smoke tests"]
  prefixed --> browser
  main["Push to main"] --> config["Read the Pages base path"]
  config --> artifact["Upload out/"]
  artifact --> live["basugm.github.io/Big-Tech-Financials"]
```

To preview the project-site export locally, pass the same path to the build and the server.

```sh
NEXT_PUBLIC_BASE_PATH=/Big-Tech-Financials npm run build
NEXT_PUBLIC_BASE_PATH=/Big-Tech-Financials npm run serve
```

Open [the project-site preview](http://127.0.0.1:4173/Big-Tech-Financials/). For an origin-root export, omit the variable from both commands. Set `FINANCIALS_PORT` to choose a different local preview port.

`next.config.ts` uses `output: "export"` and trailing slashes. `NEXT_PUBLIC_BASE_PATH` sets both `basePath` and `assetPrefix`. Leave it empty for a local `out/` directory served at the origin.
