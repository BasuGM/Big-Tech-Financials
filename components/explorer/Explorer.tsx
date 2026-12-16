"use client";

import Link from "next/link";
import { useState } from "react";
import { Chart } from "@/components/charts/Chart";
import { SankeyPanel } from "@/components/charts/SankeyPanel";
import { InvalidNote } from "@/components/layout/ui-bits";
import { SelectField } from "@/components/ui/select-field";
import { Slider } from "@/components/ui/slider";
import { getCompany, latestPeriod, periodFor, periodsAscending, priorPeriod, sourcesFor } from "@/lib/data/selectors";
import { defaultComparisonYear } from "@/lib/data/selectors";
import type { Period } from "@/lib/data/schema";
import { lineOption, profitLegend, stackedBarOption, treemapOption } from "@/lib/charts/options";
import {
  classificationLabel,
  formatExactMillions,
  formatFiscal,
  formatMillions,
  formatPercent,
  formatPeriodEnd,
  formatPerSecond,
} from "@/lib/finance/format";
import { normalizeGraph, prepareHistorical, prepareProfitGraph } from "@/lib/finance/flow";
import {
  concentration,
  margins,
  metricYoy,
  per100,
  periodCagr,
  rdExpense,
  rdIntensity,
  revenueYoy,
  signedRevenueItems,
} from "@/lib/finance/metrics";
import { parseExplorer, toQuery } from "@/lib/routing/query";
import { useRouteQuery } from "@/lib/routing/use-route-query";
import { useCompact } from "@/lib/use-compact";

export function Explorer({ id }: { id: string }) {
  const company = getCompany(id);
  const { search, write } = useRouteQuery();
  const parsed = parseExplorer(search, id);
  const compact = useCompact();
  const [dollars, setDollars] = useState(100);
  if (!company) return null;

  const fallback = periodFor(company, defaultComparisonYear()) ?? latestPeriod(company);
  const period = (parsed.value.year ? periodFor(company, parsed.value.year) : undefined) ?? fallback;
  const previous = priorPeriod(company, period.fiscalYear);
  const ratios = margins(period);
  const mode = parsed.value.mode;
  const detail = parsed.value.detail;
  const chart = parsed.value.chart;
  const historical = prepareHistorical(period, detail === "simplified");
  const breakdowns = period.profitBreakdowns;
  const breakdown = breakdowns.find((view) => view.id === parsed.value.profit) ?? breakdowns[0];
  if (!breakdown) return null;
  const revenueGraph = mode === "normalized" ? normalizeGraph(historical, period.incomeStatement.revenue) : historical;
  const profitBase = prepareProfitGraph(breakdown, period.incomeStatement.revenue);
  const profitGraph = mode === "normalized" ? normalizeGraph(profitBase, period.incomeStatement.revenue) : profitBase;
  const graph = chart === "profit" ? profitGraph : revenueGraph;
  const income = period.incomeStatement;
  const positiveItems = period.revenueBreakdown.items.filter((item) => item.amount > 0);
  const signed = signedRevenueItems(period);
  const segments = period.operatingSegments;
  const businesses = segments?.filter((segment) => !segment.isReconciliation) ?? [];
  const reconciliations = segments?.filter((segment) => segment.isReconciliation) ?? [];
  const anchors = [
    ["flow", "Flow"],
    ["revenue", "Revenue"],
    ["expenses", "Expenses"],
    ...(segments ? [["segments", "Segments"] as const] : []),
    ["scaled", "Per $100"],
    ["history", "History"],
    ["sources", "Sources"],
  ];

  const update = (patch: Partial<typeof parsed.value>) => {
    const next = { ...parsed.value, year: period.fiscalYear, ...patch };
    const nextPeriod = periodFor(company, next.year) ?? period;
    const views = nextPeriod.profitBreakdowns;
    const chosen = views.some((view) => view.id === next.profit) ? next.profit : undefined;
    write(
      toQuery({
        year: next.year,
        mode: next.mode === "absolute" ? undefined : next.mode,
        detail: next.detail === "full" ? undefined : next.detail,
        chart: next.chart === "flow" ? undefined : next.chart,
        profit: next.chart === "profit" && chosen && chosen !== views[0]?.id ? chosen : undefined,
      }),
    );
  };

  const metricTitle = breakdown.profitMetric === "grossProfit" ? "Gross profit" : "Operating profit";
  const metricPhrase = breakdown.profitMetric === "grossProfit" ? "gross profit" : "operating profit";
  const chartHeight = compact ? 460 : 600;
  const exportTitle =
    chart === "profit"
      ? `${company.name} ${formatFiscal(period.fiscalYear)} · ${metricTitle} · ${classificationLabel(breakdown.classification)} · ended ${formatPeriodEnd(period.periodEnd)} · ${mode === "normalized" ? "per $100 of revenue" : "USD"}`
      : `${company.name} ${formatFiscal(period.fiscalYear)} · ended ${formatPeriodEnd(period.periodEnd)} · ${mode === "normalized" ? "per $100 of revenue" : "USD"}`;
  const anatomyCopy =
    chart === "profit"
      ? breakdown.profitMetric === "grossProfit"
        ? "Gross profit comes before operating expenses. A signed share of this profit is not the same as profit per $100 of revenue."
        : "Operating profit comes after operating expenses, before interest and tax. A signed share of this profit is not profit per $100 of revenue."
      : mode === "normalized"
        ? "Each flow is the original amount divided by consolidated revenue, times 100. Other income can push inflows above $100."
        : "Thickness is proportional inside this diagram. Do not add every flow together. Subtotals would be counted twice.";

  return (
    <div className="shell py-10 md:py-14">
      <nav className="meta" aria-label="Breadcrumb">
        <Link href="/companies/" className="hover:text-primary">
          Companies
        </Link>
        <span aria-hidden> / </span>
        <span className="text-heading">{company.name}</span>
      </nav>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="meta nums">{company.ticker}</p>
          <h1 className="page-title mt-2">{company.name}</h1>
          <p className="meta mt-3">
            {formatFiscal(period.fiscalYear)} · year ended {formatPeriodEnd(period.periodEnd)} · consolidated figures
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <SelectField
            label="Fiscal year"
            value={period.fiscalYear}
            onValueChange={(next) => update({ year: next })}
            options={periodsAscending(company).map((item) => ({
              value: item.fiscalYear,
              label: `${formatFiscal(item.fiscalYear)} · ${formatPeriodEnd(item.periodEnd)}`,
            }))}
          />
          <Link
            href={`/compare/?a=${company.id}&ay=${period.fiscalYear}`}
            className="inline-flex h-11 items-center rounded-full bg-secondary px-5 text-sm font-bold text-heading"
          >
            Compare
          </Link>
        </div>
      </div>
      {company.notes.length > 0 ? (
        <ul className="mt-6 max-w-[46rem] space-y-2">
          {company.notes.map((note) => (
            <li key={note} className="text-sm leading-6 text-body">
              {note}
            </li>
          ))}
        </ul>
      ) : null}
      <InvalidNote show={parsed.invalid} />

      <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Revenue" value={formatMillions(income.revenue)} change={metricYoy(company, period.fiscalYear, "revenue")} />
        <Metric label="Gross profit" value={formatMillions(income.grossProfit)} change={metricYoy(company, period.fiscalYear, "grossProfit")} />
        <Metric label="Operating income" value={formatMillions(income.operatingIncome)} change={metricYoy(company, period.fiscalYear, "operatingIncome")} />
        <Metric label="Net income" value={formatMillions(income.netIncome)} change={metricYoy(company, period.fiscalYear, "netIncome")} />
        <Metric label="Net margin" value={formatPercent(ratios.net)} />
        <Metric label="Revenue growth" value={formatPercent(revenueYoy(company, period.fiscalYear), true)} hint={previous ? `vs ${formatFiscal(previous.fiscalYear)}` : "No prior year"} />
      </dl>

      <nav className="sticky top-16 z-30 -mx-6 mt-10 border-y border-line bg-white/95 px-6 backdrop-blur md:top-[72px]" aria-label="Sections">
        <ul className="flex gap-2 overflow-x-auto py-3">
          {anchors.map(([href, label]) => (
            <li key={href}>
              <a href={`#${href}`} className="inline-flex rounded-full px-3 py-1.5 text-sm text-body hover:bg-surface">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="flow" className="anchor pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[42rem]">
            <h2 className="section-title">Financial anatomy</h2>
            <p className="mt-3 min-h-[4.5rem] text-sm leading-6 text-body">{anatomyCopy}</p>
          </div>
          <SegmentedControl
            label="Financial anatomy chart"
            value={chart}
            onChange={(next) => update({ chart: next })}
            options={[
              { value: "flow", label: "Revenue Flow" },
              { value: "profit", label: "Profit Sources" },
            ]}
          />
        </div>
        <div className="mt-6 min-w-0 rounded-[8px] border border-line bg-white p-4 shadow-[var(--shadow-card)] md:p-6">
          <div className="mb-4 flex h-11 min-w-0 items-center justify-between gap-3 overflow-x-auto">
            <div className="flex h-11 shrink-0 items-center gap-2">
              {chart === "profit" ? (
                <>
                  <span
                    className={`inline-flex h-9 items-center rounded-full px-3 text-sm font-bold whitespace-nowrap ${
                      breakdown.profitMetric === "grossProfit" ? "bg-surface text-heading" : "bg-secondary text-heading"
                    }`}
                  >
                    {metricTitle}
                  </span>
                  {breakdowns.length > 1 ? (
                    <SelectField
                      label="Profit classification"
                      value={breakdown.id}
                      onValueChange={(next) => update({ profit: next })}
                      className="h-11 max-w-[15rem] md:max-w-[22rem]"
                      options={breakdowns.map((view) => ({ value: view.id, label: view.label }))}
                    />
                  ) : (
                    <span className="text-sm whitespace-nowrap text-body">{sentenceCase(classificationLabel(breakdown.classification))}</span>
                  )}
                </>
              ) : (
                <>
                  <Pill pressed={detail === "full"} onClick={() => update({ detail: "full" })}>Detail</Pill>
                  <Pill pressed={detail === "simplified"} onClick={() => update({ detail: "simplified" })}>Simplified</Pill>
                </>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <Pill pressed={mode === "absolute"} onClick={() => update({ mode: "absolute" })}>Absolute</Pill>
              <Pill pressed={mode === "normalized"} onClick={() => update({ mode: "normalized" })}>Per $100</Pill>
            </div>
          </div>
          <SankeyPanel
            graph={graph}
            revenue={mode === "normalized" ? 100 : income.revenue}
            mode={mode}
            height={chartHeight}
            label={
              chart === "profit"
                ? `${company.name} ${formatFiscal(period.fiscalYear)} ${metricPhrase} Sankey`
                : `${company.name} ${formatFiscal(period.fiscalYear)} revenue flow Sankey`
            }
            exportTitle={exportTitle}
            showExport
            showNodes
            allowFullscreen
            legend={chart === "profit" ? profitLegend(graph.nodes.map((node) => node.category)) : undefined}
            profitMetricLabel={chart === "profit" ? metricPhrase : undefined}
          />
          {chart === "profit" && breakdown.notes.length > 0 ? (
            <ul className="mt-4 max-w-[46rem] space-y-2 border-t border-line pt-4">
              {breakdown.notes.map((note) => (
                <li key={note} className="text-sm leading-6 text-body">
                  {note}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <section id="revenue" className="anchor pt-16">
        <h2 className="section-title">Revenue composition</h2>
        <p className="mt-3 max-w-[42rem] text-sm leading-6">
          Classified as {classificationLabel(period.revenueBreakdown.classification)}. These categories are not the same thing as operating profit.
        </p>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Chart
              option={treemapOption(positiveItems.map((item) => ({ label: item.label, amount: item.amount })))}
              height={compact ? 320 : 420}
              label="Revenue treemap of positive items"
            />
          </div>
          <div className="overflow-x-auto lg:col-span-5">
            <table className="w-full text-sm">
              <thead className="meta">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 text-left font-normal">Item</th>
                  <th className="py-2 pr-3 text-right font-normal">Amount</th>
                  <th className="py-2 text-right font-normal">Share</th>
                </tr>
              </thead>
              <tbody>
                {[...period.revenueBreakdown.items]
                  .sort((a, b) => b.amount - a.amount)
                  .map((item) => (
                    <tr key={item.label} className="border-b border-line">
                      <td className="py-2.5 pr-3">{item.label}</td>
                      <td className="nums py-2.5 pr-3 text-right">{formatMillions(item.amount)}</td>
                      <td className="nums py-2.5 text-right">{formatPercent(per100(item.amount, income.revenue))}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {signed.length > 0 ? (
              <p className="meta mt-3">Signed adjustments are listed in the table and kept out of the treemap.</p>
            ) : null}
          </div>
        </div>
      </section>

      <section id="expenses" className="anchor pt-16">
        <h2 className="section-title">Expense anatomy</h2>
        <p className="mt-3 max-w-[42rem] text-sm leading-6">
          Subtotals are checkpoints. The lines beneath them are the flows that leave or enter.
        </p>
        <Statement period={period} />
      </section>

      {segments ? (
        <section id="segments" className="anchor pt-16">
          <h2 className="section-title">Business segments</h2>
          <p className="mt-3 max-w-[42rem] text-sm leading-6">
            Operating profit is shown only where this reference includes it. A loss stays negative. Reconciliation rows are not businesses.
          </p>
          <SegmentTable rows={businesses} />
          {reconciliations.length > 0 ? (
            <div className="mt-8">
              <h3 className="subhead">Reconciliation</h3>
              <SegmentTable rows={reconciliations} />
            </div>
          ) : null}
        </section>
      ) : null}

      <section id="scaled" className="anchor pt-16">
        <h2 className="section-title">Per-$100 explorer</h2>
        <p className="mt-3 max-w-[42rem] text-sm leading-6">
          Scale the historical mix to an amount between $100 and $1,000. This restates the same year. It does not predict the next one.
        </p>
        <div className="mt-6 max-w-md">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-sm text-body">Illustrative revenue</span>
            <span className="nums text-lg text-heading">${dollars.toLocaleString("en-US")}</span>
          </div>
          <Slider
            value={[dollars]}
            min={100}
            max={1000}
            step={50}
            onValueChange={(value) => setDollars(Array.isArray(value) ? value[0] : value)}
            aria-label="Illustrative revenue"
          />
        </div>
        <ul className="mt-8 max-w-xl space-y-3">
          {scaledRows(period, dollars).map((row) => (
            <li key={row.label} className="grid grid-cols-[1fr_auto] gap-4 border-b border-line py-2 text-sm">
              <span>{row.label}</span>
              <span className="nums">{row.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <HistoryBlock companyId={company.id} />

      <section className="anchor pt-16">
        <h2 className="section-title">A few readings</h2>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          <Reading
            title="Revenue concentration"
            body={concentrationText(period)}
          />
          <Reading
            title="Per-second average"
            body={`${formatPerSecond(income.revenue)} of revenue and ${formatPerSecond(income.netIncome)} of net income. This uses a 365-day year and is a historical average, not a live rate.`}
          />
          <Reading title="R&D intensity" body={rdText(period)} />
        </div>
        {periodCagr(company, "revenue") != null ? (
          <p className="meta mt-6">
            Revenue CAGR from the first included year to the last is {formatPercent(periodCagr(company, "revenue"))}. The span is the difference in fiscal labels, with no missing year filled in.
          </p>
        ) : null}
      </section>

      <section id="sources" className="anchor pt-16">
        <h2 className="section-title">Data inspector</h2>
        <p className="mt-3 max-w-[42rem] text-sm leading-6">
          Exact source values are USD millions. Margins on this page are calculated as profit divided by revenue.
        </p>
        <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
          {inspectorRows(period).map((row) => (
            <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-[16rem_1fr_8rem] sm:items-baseline">
              <dt className="text-heading">{row.label}</dt>
              <dd className="meta">{row.kind}</dd>
              <dd className="nums sm:text-right">{row.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 space-y-4">
          {sourcesFor(company, period).map((source) => (
            <p key={source.id} className="text-sm">
              <a href={source.url} className="font-bold text-primary" target="_blank" rel="noreferrer">
                {source.type.replaceAll("_", " ")}
              </a>
              {source.sections?.length ? <span className="meta"> · {source.sections.join(", ")}</span> : null}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value, change, hint }: { label: string; value: string; change?: number | null; hint?: string }) {
  return (
    <div>
      <dt className="meta">{label}</dt>
      <dd className="nums mt-2 font-display text-[1.75rem] leading-none text-heading">{value}</dd>
      {change != null ? (
        <dd className={`nums mt-2 text-sm ${change > 0 ? "text-profit" : change < 0 ? "text-loss" : "text-muted"}`}>
          {formatPercent(change, true)}
        </dd>
      ) : null}
      {hint ? <dd className="meta mt-2">{hint}</dd> : null}
    </div>
  );
}

function sentenceCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function SegmentedControl({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: "flow" | "profit";
  onChange: (value: "flow" | "profit") => void;
  options: { value: "flow" | "profit"; label: string }[];
}) {
  return (
    <fieldset className="shrink-0">
      <legend className="sr-only">{label}</legend>
      <div className="inline-flex rounded-full bg-surface p-1">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <label
              key={option.value}
              className={`segment-option relative cursor-pointer rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                selected ? "bg-white font-bold text-heading shadow-[var(--shadow-card)]" : "text-body hover:text-heading"
              }`}
            >
              <input
                type="radio"
                name={label}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only outline-none"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Pill({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`h-9 rounded-full px-4 text-sm transition-colors duration-200 ${pressed ? "bg-primary font-bold text-white" : "bg-surface text-body hover:bg-[#e4e6e9]"}`}
    >
      {children}
    </button>
  );
}

function Statement({ period }: { period: Period }) {
  const income = period.incomeStatement;
  const share = (amount: number) => formatPercent(per100(amount, income.revenue));
  const rows: { label: string; amount: number; kind: "line" | "subtotal" | "total" }[] = [
    { label: "Revenue", amount: income.revenue, kind: "subtotal" },
    { label: "Cost of revenue", amount: income.costOfRevenue, kind: "line" },
    { label: "Gross profit", amount: income.grossProfit, kind: "subtotal" },
    ...income.operatingExpenses.map((expense) => ({ label: expense.label, amount: expense.amount, kind: "line" as const })),
    { label: "Operating income", amount: income.operatingIncome, kind: "subtotal" },
    { label: "Non-operating income, net", amount: income.nonOperatingIncomeNet, kind: "line" },
    { label: "Pre-tax income", amount: income.pretaxIncome, kind: "subtotal" },
    { label: income.incomeTaxExpense < 0 ? "Income tax benefit" : "Income tax expense", amount: income.incomeTaxExpense, kind: "line" },
  ];
  if (income.postTaxAdjustmentsNet !== 0) {
    rows.push({ label: "Post-tax adjustments, net", amount: income.postTaxAdjustmentsNet, kind: "line" });
  }
  rows.push({ label: "Net income", amount: income.netIncome, kind: "total" });
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[28rem] text-sm">
        <thead className="meta">
          <tr className="border-b border-line">
            <th className="py-2 text-left font-normal">Line</th>
            <th className="py-2 text-right font-normal">USD millions</th>
            <th className="py-2 text-right font-normal">Share of revenue</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className={row.kind === "line" ? "border-b border-line/70" : "border-b border-line"}>
              <td className={`py-2.5 ${row.kind === "line" ? "pl-4" : "font-bold text-heading"}`}>{row.label}</td>
              <td className="nums py-2.5 text-right">{formatExactMillions(row.amount)}</td>
              <td className="nums py-2.5 text-right">{share(row.amount)}</td>
            </tr>
          ))}
          {income.netIncomeAttributableToParent != null ? (
            <tr>
              <td className="py-2.5 pl-4">Net income attributable to parent</td>
              <td className="nums py-2.5 text-right">{formatExactMillions(income.netIncomeAttributableToParent)}</td>
              <td className="meta py-2.5 text-right">Different measure</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function SegmentTable({ rows }: { rows: NonNullable<Period["operatingSegments"]> }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[32rem] text-sm">
        <thead className="meta">
          <tr className="border-b border-line">
            <th className="py-2 text-left font-normal">Segment</th>
            <th className="py-2 text-right font-normal">Revenue</th>
            <th className="py-2 text-right font-normal">Operating income</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-line">
              <td className="py-2.5 pr-4">{row.label}</td>
              <td className="nums py-2.5 text-right">{row.revenue == null ? "N/A" : formatMillions(row.revenue)}</td>
              <td className={`nums py-2.5 text-right ${row.operatingIncome < 0 ? "text-loss" : ""}`}>
                {formatMillions(row.operatingIncome)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function scaledRows(period: Period, dollars: number) {
  const income = period.incomeStatement;
  const money = (amount: number) => {
    const value = (amount / income.revenue) * dollars;
    const sign = value < 0 ? "−" : "";
    return `${sign}$${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  };
  return [
    ...period.revenueBreakdown.items.map((item) => ({ label: item.label, value: money(item.amount) })),
    { label: "Cost of revenue", value: money(income.costOfRevenue) },
    { label: "Operating income", value: money(income.operatingIncome) },
    { label: "Net income", value: money(income.netIncome) },
  ];
}

function HistoryBlock({ companyId }: { companyId: string }) {
  const company = getCompany(companyId)!;
  const periods = periodsAscending(company);
  const labels = periods.map((period) => formatFiscal(period.fiscalYear));
  const sameClass = periods.every((period) => period.revenueBreakdown.classification === periods[0]?.revenueBreakdown.classification);
  const names = [...new Set(periods.flatMap((period) => period.revenueBreakdown.items.map((item) => item.label)))];
  const line = lineOption(
    labels,
    [
      { name: "Revenue", color: "#163a5f", data: periods.map((period) => period.incomeStatement.revenue) },
      { name: "Gross profit", color: "#2c6494", data: periods.map((period) => period.incomeStatement.grossProfit) },
      { name: "Operating income", color: "#0f6e6b", data: periods.map((period) => period.incomeStatement.operatingIncome) },
      { name: "Net income", color: "#1f7a4d", data: periods.map((period) => period.incomeStatement.netIncome) },
    ],
    "USD millions",
  );
  const marginChart = lineOption(
    labels,
    [
      { name: "Gross margin", color: "#2c6494", data: periods.map((period) => margins(period).gross) },
      { name: "Operating margin", color: "#0f6e6b", data: periods.map((period) => margins(period).operating) },
      { name: "Net margin", color: "#1f7a4d", data: periods.map((period) => margins(period).net) },
    ],
    "Percent",
  );
  const stack = sameClass
    ? stackedBarOption(
        labels,
        names.map((name, index) => ({
          name,
          color: ["#163a5f", "#1e4e7a", "#2c6494", "#3e7aad", "#5b93be", "#7aadc9", "#97c0d6"][index % 7],
          data: periods.map((period) => period.revenueBreakdown.items.find((item) => item.label === name)?.amount ?? null),
        })),
      )
    : null;

  return (
    <section id="history" className="anchor pt-16">
      <h2 className="section-title">Historical performance</h2>
      <p className="mt-3 max-w-[42rem] text-sm leading-6">
        Only the years included for {company.name}. Lines stop where a year is absent.
      </p>
      <div className="mt-6">
        <Chart option={line} height={360} label="Historical profit lines" />
      </div>
      <div className="mt-8">
        <Chart option={marginChart} height={320} label="Historical margins" />
      </div>
      {stack ? (
        <div className="mt-8">
          <h3 className="subhead">Composition</h3>
          <div className="mt-4">
            <Chart option={stack} height={360} label="Revenue composition over time" />
          </div>
        </div>
      ) : (
        <p className="meta mt-6">The revenue classification changes across these years, so the composition is not drawn as one series.</p>
      )}
    </section>
  );
}

function Reading({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="subhead">{title}</h3>
      <p className="mt-3 text-sm leading-6">{body}</p>
    </div>
  );
}

function concentrationText(period: Period) {
  const top = concentration(period);
  if (!top || top.share == null) return "A concentration share is not available for this period.";
  return `${top.label} is the largest positive line in the ${classificationLabel(top.classification)}, at ${formatMillions(top.amount)}, or ${formatPercent(top.share)} of revenue.`;
}

function rdText(period: Period) {
  const expense = rdExpense(period);
  const intensity = rdIntensity(period);
  if (expense == null) {
    return "This period has no operating expense labeled Research and development, so R&D intensity is not shown. Other cost lines are not treated as a substitute.";
  }
  return `${formatMillions(expense)} of research and development, ${formatPercent(intensity)} of revenue.`;
}

function inspectorRows(period: Period) {
  const income = period.incomeStatement;
  const rows = [
    ["Revenue", "Reported", income.revenue],
    ["Cost of revenue", "Reported", income.costOfRevenue],
    ["Gross profit", "Revenue minus cost of revenue", income.grossProfit],
    ...income.operatingExpenses.map((expense) => [expense.label, "Reported operating expense", expense.amount] as const),
    ["Operating income", "Gross profit minus operating expenses", income.operatingIncome],
    ["Non-operating income, net", "Reported, signed", income.nonOperatingIncomeNet],
    ["Pre-tax income", "Operating income plus non-operating income", income.pretaxIncome],
    ["Income tax expense", "Reported, signed. A negative figure is a benefit.", income.incomeTaxExpense],
    ["Post-tax adjustments, net", "Reported, signed", income.postTaxAdjustmentsNet],
    ["Net income", "Consolidated", income.netIncome],
  ] as const;
  return rows.map(([label, kind, amount]) => ({
    label,
    kind,
    value: formatExactMillions(amount),
  }));
}
