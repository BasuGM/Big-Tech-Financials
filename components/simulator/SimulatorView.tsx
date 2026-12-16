"use client";

import { Chart } from "@/components/charts/Chart";
import { SankeyPanel } from "@/components/charts/SankeyPanel";
import { InvalidNote, fieldClass } from "@/components/layout/ui-bits";
import { Slider } from "@/components/ui/slider";
import { groupedBarOption } from "@/lib/charts/options";
import {
  defaultComparisonYear,
  getCompanies,
  getCompany,
  periodFor,
  periodsAscending,
} from "@/lib/data/selectors";
import { formatFiscal, formatMillions, formatPercent, formatPeriodEnd } from "@/lib/finance/format";
import { margins } from "@/lib/finance/metrics";
import { applyScenario, identityInput, presets, type ScenarioInput } from "@/lib/finance/scenario";
import { parseSimulator, toQuery } from "@/lib/routing/query";
import { useRouteQuery } from "@/lib/routing/use-route-query";

export function SimulatorView() {
  const companies = getCompanies();
  const { search, write } = useRouteQuery();
  const parsed = parseSimulator(search);
  const fallback = companies[0];
  const company = getCompany(parsed.value.company ?? fallback.id) ?? fallback;
  const year =
    parsed.value.year && periodFor(company, parsed.value.year)
      ? parsed.value.year
      : (periodFor(company, defaultComparisonYear())?.fiscalYear ?? periodsAscending(company).at(-1)!.fiscalYear);
  const period = periodFor(company, year)!;
  const input: ScenarioInput = {
    revenueFactor: parsed.value.revenueFactor,
    expenseFactor: parsed.value.expenseFactor,
    streamFactors: parsed.value.streamFactors,
    nonOperatingFactor: parsed.value.nonOperatingFactor,
    taxFactor: parsed.value.taxFactor,
    postTaxFactor: parsed.value.postTaxFactor,
  };
  const result = applyScenario(period, input);
  const baselineMargins = margins(period);
  const positive = period.revenueBreakdown.items.filter((item) => item.amount > 0);

  function commit(next: Partial<ScenarioInput> & { company?: string; year?: number }) {
    const merged: ScenarioInput = {
      ...input,
      ...next,
      streamFactors: next.streamFactors ?? input.streamFactors,
    };
    const companyId = next.company ?? company.id;
    const fiscal = next.year ?? year;
    const streams = Object.entries(merged.streamFactors)
      .filter(([, factor]) => factor !== 1)
      .map(([label, factor]) => `${encodeURIComponent(label)}:${factor}`)
      .join(",");
    write(
      toQuery({
        company: companyId === companies[0]?.id ? undefined : companyId,
        year: fiscal,
        rf: merged.revenueFactor === 1 ? undefined : merged.revenueFactor,
        ef: merged.expenseFactor === 1 ? undefined : merged.expenseFactor,
        nof: merged.nonOperatingFactor,
        tf: merged.taxFactor,
        ptf: merged.postTaxFactor,
        streams: streams || undefined,
      }),
    );
  }

  const fallbackChart = groupedBarOption(
        ["Revenue", "Gross profit", "Operating income", "Net income"],
        [
          {
            name: "Reported",
            color: "#94a3b3",
            data: [
              period.incomeStatement.revenue,
              period.incomeStatement.grossProfit,
              period.incomeStatement.operatingIncome,
              period.incomeStatement.netIncome,
            ],
          },
          {
            name: "Hypothetical",
            color: "#1868db",
            data: [
              result.statement.revenue,
              result.statement.grossProfit,
              result.statement.operatingIncome,
              result.statement.netIncome,
            ],
          },
        ],
      );

  return (
    <div className="shell py-14 md:py-16">
      <p className="meta">What-if</p>
      <h1 className="page-title mt-3">Simulator</h1>
      <p className="lead mt-4 max-w-[42rem]">
        A deterministic sketch of the selected year. Move the factors and the accounting identity is recalculated. Nothing here is a forecast.
      </p>
      <InvalidNote show={parsed.invalid} />
      <div className="mt-6 rounded-[12px] border border-[#c5d7f6] bg-secondary px-5 py-4 text-sm leading-6 text-body">
        Hypothetical illustration. Positive revenue lines scale by the revenue factor times any stream factor. Negative revenue adjustments stay fixed. Cost of revenue and operating expenses follow the expense factor. Non-operating items, tax, and post-tax adjustments stay at the reported amounts unless you open them below.
      </div>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="grid gap-4">
            <label>
              <span className="meta">Company</span>
              <select
                className={fieldClass("mt-2 w-full")}
                value={company.id}
                onChange={(event) => {
                  const next = getCompany(event.target.value)!;
                  const nextYear = periodFor(next, year)?.fiscalYear ?? periodsAscending(next).at(-1)!.fiscalYear;
                  commit({ ...identityInput(), company: next.id, year: nextYear, streamFactors: {} });
                }}
              >
                {companies.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="meta">Baseline year</span>
              <select className={fieldClass("mt-2 w-full")} value={year} onChange={(event) => commit({ year: Number(event.target.value), streamFactors: {} })}>
                {periodsAscending(company).map((item) => (
                  <option key={item.fiscalYear} value={item.fiscalYear}>
                    {formatFiscal(item.fiscalYear)} · {formatPeriodEnd(item.periodEnd)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => commit(preset.input)}
                className="rounded-full bg-surface px-3 py-1.5 text-sm text-body hover:bg-[#e4e6e9]"
              >
                {preset.label}
              </button>
            ))}
            <button type="button" onClick={() => commit(identityInput())} className="rounded-full px-3 py-1.5 text-sm font-bold text-primary">
              Reset
            </button>
          </div>

          <Factor
            label="Revenue factor"
            value={input.revenueFactor}
            onChange={(value) => commit({ revenueFactor: value })}
          />
          <Factor
            label="Expense factor"
            value={input.expenseFactor}
            onChange={(value) => commit({ expenseFactor: value })}
          />

          <div className="mt-8 space-y-5">
            <h2 className="text-sm font-bold text-heading">Positive revenue streams</h2>
            {positive.map((item) => (
              <Factor
                key={item.label}
                label={item.label}
                value={input.streamFactors[item.label] ?? 1}
                onChange={(value) => commit({ streamFactors: { ...input.streamFactors, [item.label]: value } })}
              />
            ))}
          </div>

          <details className="mt-8 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-bold text-heading">Signed items held constant</summary>
            <div className="mt-4 space-y-5">
              <OptionalFactor
                label="Non-operating factor"
                value={input.nonOperatingFactor}
                onChange={(value) => commit({ nonOperatingFactor: value })}
              />
              <OptionalFactor label="Tax factor" value={input.taxFactor} onChange={(value) => commit({ taxFactor: value })} />
              <OptionalFactor
                label="Post-tax factor"
                value={input.postTaxFactor}
                onChange={(value) => commit({ postTaxFactor: value })}
              />
            </div>
          </details>
        </div>

        <div className="lg:col-span-8">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            <CompareStat label="Revenue" before={period.incomeStatement.revenue} after={result.statement.revenue} />
            <CompareStat label="Gross profit" before={period.incomeStatement.grossProfit} after={result.statement.grossProfit} />
            <CompareStat label="Operating income" before={period.incomeStatement.operatingIncome} after={result.statement.operatingIncome} />
            <CompareStat label="Net income" before={period.incomeStatement.netIncome} after={result.statement.netIncome} />
          </div>
          <p className="meta mt-4">
            Net margin {formatPercent(baselineMargins.net)} reported, {formatPercent(result.margins.net)} hypothetical.
          </p>
          <div className="mt-6 rounded-[16px] border border-line bg-white p-4 shadow-[var(--shadow-card)] md:p-6">
            {result.graph ? (
              <SankeyPanel
                graph={result.graph}
                revenue={result.statement.revenue}
                mode="absolute"
                height={560}
                label="Hypothetical Sankey"
                exportTitle={`Hypothetical ${company.name} ${formatFiscal(year)}`}
                showExport
                showNodes
              />
            ) : (
              <div>
                <p className="text-sm leading-6">{result.graphNote}</p>
                <div className="mt-4">
                  <Chart option={fallbackChart} height={360} label="Hypothetical comparison bars" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Factor({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="mt-5 block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-body">{label}</span>
        <span className="nums text-heading">{value.toFixed(2)}×</span>
      </span>
      <Slider className="mt-3" min={0.5} max={1.5} step={0.01} value={[value]} onValueChange={(next) => onChange(round(Array.isArray(next) ? next[0] : next))} aria-label={label} />
    </label>
  );
}

function OptionalFactor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const enabled = value != null;
  return (
    <div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked ? 1 : null)} />
        Adjust {label.toLowerCase()}
      </label>
      {enabled ? <Factor label={label} value={value ?? 1} onChange={onChange} /> : <p className="meta mt-1">Held at the reported amount.</p>}
    </div>
  );
}

function CompareStat({ label, before, after }: { label: string; before: number; after: number }) {
  return (
    <div>
      <p className="meta">{label}</p>
      <p className="nums mt-2 text-lg text-heading">{formatMillions(after)}</p>
      <p className="nums meta mt-1">was {formatMillions(before)}</p>
    </div>
  );
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
