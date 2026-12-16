"use client";

import { Chart } from "@/components/charts/Chart";
import { SankeyPanel } from "@/components/charts/SankeyPanel";
import { InvalidNote, fieldClass } from "@/components/layout/ui-bits";
import { columnStats, normalizeGraph, prepareHistorical } from "@/lib/finance/flow";
import { sharedPlotHeights } from "@/lib/charts/scale";
import { horizontalBarOption } from "@/lib/charts/options";
import {
  defaultComparisonYear,
  getCompanies,
  getCompany,
  periodFor,
  periodsAscending,
} from "@/lib/data/selectors";
import {
  classificationLabel,
  formatFiscal,
  formatMillions,
  formatPercent,
  formatPeriodEnd,
} from "@/lib/finance/format";
import { concentration, margins, metricYoy, per100, rdExpense, rdIntensity } from "@/lib/finance/metrics";
import { compareModes, parseCompare, toQuery } from "@/lib/routing/query";
import { useRouteQuery } from "@/lib/routing/use-route-query";

type Slot = { id: string; year: number };

export function CompareView() {
  const companies = getCompanies();
  const { search, write } = useRouteQuery();
  const parsed = parseCompare(search);
  const fallbackYear = defaultComparisonYear();
  const defaults: Slot[] = companies.slice(0, 2).map((company) => ({
    id: company.id,
    year: periodFor(company, fallbackYear)?.fiscalYear ?? periodsAscending(company).at(-1)!.fiscalYear,
  }));
      const slots: Slot[] =
    parsed.value.slots.length > 0
      ? parsed.value.slots.map((slot) => {
          const company = getCompany(slot.id!)!;
          const year = slot.year ?? periodFor(company, fallbackYear)?.fiscalYear ?? periodsAscending(company).at(-1)!.fiscalYear;
          return { id: company.id, year };
        })
      : defaults;
  const mode = parsed.value.mode;
  const chosen = new Set(slots.map((slot) => slot.id));
  const records = slots.map((slot) => {
    const company = getCompany(slot.id)!;
    const period = periodFor(company, slot.year)!;
    return { company, period };
  });
  const yearsDiffer = new Set(records.map((record) => record.period.fiscalYear)).size > 1;
  const showFlow = mode === "absolute" || mode === "per100";
  const graphs = records.map((record) => {
    const historical = prepareHistorical(record.period, false);
    return mode === "per100" ? normalizeGraph(historical, record.period.incomeStatement.revenue) : historical;
  });
  const scale = sharedPlotHeights(graphs.map(columnStats));
  const rdCount = records.filter((record) => rdExpense(record.period) != null).length;

  function commit(next: Slot[], nextMode = mode) {
    const entries: Record<string, string | number | undefined> = {
      mode: nextMode === "absolute" ? undefined : nextMode,
    };
    const keys = ["a", "b", "c"] as const;
    next.forEach((slot, index) => {
      entries[keys[index]] = slot.id;
      entries[`${keys[index]}y`] = slot.year;
    });
    write(toQuery(entries));
  }

  return (
    <div className="shell py-14 md:py-16">
      <p className="meta">Workspace</p>
      <h1 className="page-title mt-3">Compare</h1>
      <p className="lead mt-4 max-w-[42rem]">
        Two or three companies, with the fiscal label and the period end both in view. The same label does not mean the same calendar year.
      </p>
      <InvalidNote show={parsed.invalid} />

      <div className="mt-8 flex flex-wrap gap-2">
        {compareModes.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={mode === item}
            onClick={() => commit(slots, item)}
            className={`h-9 rounded-full px-4 text-sm ${mode === item ? "bg-primary font-bold text-white" : "bg-surface text-body"}`}
          >
            {item === "per100" ? "Per $100" : item === "percent" ? "Percentage" : item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {slots.map((slot, index) => (
          <div key={`${slot.id}-${index}`} className="rounded-[16px] border border-line bg-white p-4 shadow-[var(--shadow-card)]">
            <label className="block">
              <span className="meta">Company</span>
              <select
                className={fieldClass("mt-2 w-full")}
                value={slot.id}
                onChange={(event) => {
                  const id = event.target.value;
                  const company = getCompany(id)!;
                  const year = periodFor(company, slot.year)?.fiscalYear ?? periodsAscending(company).at(-1)!.fiscalYear;
                  const next = slots.map((item, itemIndex) => (itemIndex === index ? { id, year } : item));
                  commit(next);
                }}
              >
                {companies.map((company) => (
                  <option key={company.id} value={company.id} disabled={chosen.has(company.id) && company.id !== slot.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="meta">Fiscal year</span>
              <select
                className={fieldClass("mt-2 w-full")}
                value={slot.year}
                onChange={(event) => {
                  const next = slots.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, year: Number(event.target.value) } : item,
                  );
                  commit(next);
                }}
              >
                {periodsAscending(getCompany(slot.id)!).map((period) => (
                  <option key={period.fiscalYear} value={period.fiscalYear}>
                    {formatFiscal(period.fiscalYear)} · {formatPeriodEnd(period.periodEnd)}
                  </option>
                ))}
              </select>
            </label>
            {slots.length > 2 ? (
              <button
                type="button"
                className="mt-3 text-sm text-body underline-offset-2 hover:underline"
                onClick={() => commit(slots.filter((_, itemIndex) => itemIndex !== index))}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}
        {slots.length < 3 ? (
          <button
            type="button"
            className="rounded-[16px] border border-dashed border-line px-4 py-8 text-sm font-bold text-primary"
            onClick={() => {
              const remaining = companies.find((company) => !chosen.has(company.id));
              if (!remaining) return;
              const year = periodFor(remaining, fallbackYear)?.fiscalYear ?? periodsAscending(remaining).at(-1)!.fiscalYear;
              commit([...slots, { id: remaining.id, year }]);
            }}
          >
            Add a company
          </button>
        ) : null}
      </div>

      <p className={`mt-6 text-sm leading-6 ${yearsDiffer ? "text-warning" : "text-muted"}`}>
        {yearsDiffer
          ? "These selections use different fiscal labels. Read them as separate reporting periods."
          : `${formatFiscal(records[0]?.period.fiscalYear ?? fallbackYear)} is a fiscal label. Check the period ends before treating the companies as contemporaries.`}
      </p>

      {showFlow ? (
        <section className="mt-10">
          <h2 className="section-title">Flows</h2>
          <p className="meta mt-3">
            {scale.shared
              ? "Flow thickness uses one shared scale. The same thickness means the same amount."
              : "Each diagram is scaled to its own flows. Compare the numbers, not the thickness."}
          </p>
          <div className="mt-6 grid items-start gap-8">
            {records.map((record, index) => (
              <div key={record.company.id} className="rounded-[16px] border border-line bg-white p-5 shadow-[var(--shadow-card)] md:p-6">
                <h3 className="subhead">{record.company.name}</h3>
                <p className="meta mt-1">
                  {formatFiscal(record.period.fiscalYear)} · {formatPeriodEnd(record.period.periodEnd)}
                </p>
                <div className="mt-4">
                  <SankeyPanel
                    graph={graphs[index]}
                    revenue={mode === "per100" ? 100 : record.period.incomeStatement.revenue}
                    mode={mode === "per100" ? "normalized" : "absolute"}
                    height={(scale.heights[index] ?? 520) + 24}
                    label={`${record.company.name} comparison flow`}
                    exportTitle={`${record.company.name} ${formatFiscal(record.period.fiscalYear)} comparison`}
                    showExport
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="meta mt-8">
          Percentage and growth views compare ratios. The flow diagrams stay on the absolute and per-$100 views, where thickness has a money meaning.
        </p>
      )}

      <section className="mt-14">
        <h2 className="section-title">{mode === "growth" ? "Growth" : mode === "percent" ? "Margins and mix" : "Side by side"}</h2>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="meta">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 text-left font-normal">Measure</th>
                {records.map((record) => (
                  <th key={record.company.id} className="py-2 pr-4 text-right font-normal">
                    {record.company.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metricRows(records, mode).map((row) => (
                <tr key={row.label} className="border-b border-line">
                  <td className="py-2.5 pr-4">{row.label}</td>
                  {row.values.map((value, index) => (
                    <td key={`${row.label}-${index}`} className="nums py-2.5 pr-4 text-right">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
              {rdCount >= 2 ? (
                <tr className="border-b border-line">
                  <td className="py-2.5 pr-4">Research and development</td>
                  {records.map((record) => (
                    <td key={record.company.id} className="nums py-2.5 pr-4 text-right">
                      {rdExpense(record.period) == null ? "Not in this reference" : formatPercent(rdIntensity(record.period))}
                    </td>
                  ))}
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {rdCount === 1 ? (
          <p className="meta mt-3">Research and development is hidden because only one selected company reports that exact line.</p>
        ) : null}
      </section>

      <section className="mt-14 grid gap-10 lg:grid-cols-2">
        {records.map((record) => {
          const items = record.period.revenueBreakdown.items.filter((item) => item.amount > 0);
          return (
            <div key={`${record.company.id}-mix`}>
              <h3 className="subhead">{record.company.name}</h3>
              <p className="meta mt-1">{classificationLabel(record.period.revenueBreakdown.classification)}</p>
              <div className="mt-4">
                <Chart
                  option={horizontalBarOption(
                    items.map((item) => ({
                      label: item.label,
                      value: mode === "percent" || mode === "per100" ? per100(item.amount, record.period.incomeStatement.revenue) ?? 0 : item.amount,
                      color: "#163a5f",
                    })),
                    mode === "absolute" || mode === "growth" ? "USD millions" : "Share of revenue",
                  )}
                  height={Math.max(220, items.length * 36)}
                  label={`${record.company.name} revenue mix`}
                />
              </div>
              <p className="meta mt-3">
                Largest positive line: {concentration(record.period)?.label ?? "N/A"}.
                {record.company.notes[0] ? ` ${record.company.notes[0]}` : ""}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function metricRows(
  records: { company: { id: string }; period: NonNullable<ReturnType<typeof periodFor>> }[],
  mode: (typeof compareModes)[number],
) {
  const money = (value: number) => formatMillions(value);
  const lines: { label: string; pick: (period: NonNullable<ReturnType<typeof periodFor>>, companyId: string) => string }[] = [
    {
      label: "Revenue",
      pick: (period, companyId) => display(period.incomeStatement.revenue, mode, period, companyId, "revenue"),
    },
    {
      label: "Gross profit",
      pick: (period, companyId) => display(period.incomeStatement.grossProfit, mode, period, companyId, "grossProfit"),
    },
    {
      label: "Operating income",
      pick: (period, companyId) => display(period.incomeStatement.operatingIncome, mode, period, companyId, "operatingIncome"),
    },
    {
      label: "Net income",
      pick: (period, companyId) => display(period.incomeStatement.netIncome, mode, period, companyId, "netIncome"),
    },
    { label: "Gross margin", pick: (period) => formatPercent(margins(period).gross) },
    { label: "Operating margin", pick: (period) => formatPercent(margins(period).operating) },
    { label: "Net margin", pick: (period) => formatPercent(margins(period).net) },
    {
      label: "Cost of revenue",
      pick: (period) =>
        mode === "percent" || mode === "per100"
          ? formatPercent(per100(period.incomeStatement.costOfRevenue, period.incomeStatement.revenue))
          : money(period.incomeStatement.costOfRevenue),
    },
  ];
  return lines.map((line) => ({
    label: line.label,
    values: records.map((record) => line.pick(record.period, record.company.id)),
  }));
}

function display(
  value: number,
  mode: (typeof compareModes)[number],
  period: NonNullable<ReturnType<typeof periodFor>>,
  companyId: string,
  metric: "revenue" | "netIncome" | "grossProfit" | "operatingIncome",
) {
  if (mode === "growth") {
    const company = getCompany(companyId);
    if (!company) return "N/A";
    return formatPercent(metricYoy(company, period.fiscalYear, metric), true);
  }
  if (mode === "percent" || mode === "per100") return formatPercent(per100(value, period.incomeStatement.revenue));
  return formatMillions(value);
}
