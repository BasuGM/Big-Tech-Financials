"use client";

import { useEffect } from "react";
import { Chart } from "@/components/charts/Chart";
import { InvalidNote, fieldClass } from "@/components/layout/ui-bits";
import { heatmapOption, horizontalBarOption, lineOption, stackedBarOption } from "@/lib/charts/options";
import {
  defaultComparisonYear,
  fiscalLabels,
  getCompanies,
  getCompany,
  periodFor,
  periodsAscending,
} from "@/lib/data/selectors";
import type { Company, Period } from "@/lib/data/schema";
import { classificationLabel, formatFiscal, formatMillions, formatPercent, formatPeriodEnd } from "@/lib/finance/format";
import { margins, revenueYoy } from "@/lib/finance/metrics";
import { usePlayback } from "@/lib/playback";
import { historyMetrics, parseHistory, toQuery } from "@/lib/routing/query";
import { useRouteQuery } from "@/lib/routing/use-route-query";

const metricLabels: Record<(typeof historyMetrics)[number], string> = {
  revenue: "Revenue",
  netIncome: "Net income",
  grossMargin: "Gross margin",
  operatingMargin: "Operating margin",
  netMargin: "Net margin",
  yoy: "Revenue growth",
};

export function HistoryView() {
  const companies = getCompanies();
  const labels = fiscalLabels();
  const { search, write } = useRouteQuery();
  const parsed = parseHistory(search);
  const selected = parsed.value.companies.length > 0 ? parsed.value.companies : companies.map((company) => company.id);
  const year = parsed.value.year ?? defaultComparisonYear();
  const metric = parsed.value.metric;
  const focus = parsed.value.focus && selected.includes(parsed.value.focus) ? parsed.value.focus : selected[0];
  const playing = usePlayback((state) => state.playing);
  const speed = usePlayback((state) => state.speed);
  const pause = usePlayback((state) => state.pause);
  const toggle = usePlayback((state) => state.toggle);
  const setSpeed = usePlayback((state) => state.setSpeed);

  function commit(patch: Partial<typeof parsed.value> & { companies?: string[] }) {
    const nextCompanies = patch.companies ?? selected;
    const next = {
      metric,
      year,
      focus,
      ...patch,
      companies: nextCompanies,
    };
    const all = next.companies.length === companies.length;
    write(
      toQuery({
        metric: next.metric === "revenue" ? undefined : next.metric,
        year: next.year === defaultComparisonYear() ? undefined : next.year,
        companies: all ? undefined : next.companies.join(","),
        focus: next.focus === next.companies[0] ? undefined : next.focus,
      }),
    );
  }

  useEffect(() => {
    return () => pause();
  }, [pause]);

  useEffect(() => {
    if (!playing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pause();
      return;
    }
    const delay = speed >= 1.5 ? 550 : speed <= 0.75 ? 1400 : 900;
    const years = fiscalLabels();
    const id = window.setInterval(() => {
      const index = years.indexOf(year);
      const next = years[(index + 1) % years.length] ?? years[0];
      commit({ year: next });
    }, delay);
    const onHide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
    };
    // commit is recreated each render; the year dependency restarts the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, speed, year, pause]);

  const ranked = selected
    .flatMap((id) => {
      const company = getCompany(id);
      const period = company ? periodFor(company, year) : undefined;
      if (!company || !period) return [];
      return [{ company, period, value: metricValue(company, period, metric) }];
    })
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const missing = selected.filter((id) => {
    const company = getCompany(id);
    return company && !periodFor(company, year);
  });

  const lines = lineOption(
      labels.map((label) => formatFiscal(label)),
      selected.flatMap((id, index) => {
        const company = getCompany(id);
        if (!company) return [];
        return [
          {
            name: company.name,
            color: ["#163a5f", "#1f7a4d", "#0f6e6b", "#9a3412", "#2c6494", "#5e6a78", "#1868db"][index % 7],
            data: labels.map((label) => {
              const period = periodFor(company, label);
              return period ? metricValue(company, period, metric) : null;
            }),
          },
        ];
      }),
      metric === "revenue" || metric === "netIncome" ? "USD millions" : "Percent",
  );

  const heat = (() => {
    const format = metric === "revenue" || metric === "netIncome" ? formatMillions : (value: number) => formatPercent(value);
    const data: [number, number, number | null][] = [];
    selected.forEach((id, row) => {
      const company = getCompany(id);
      labels.forEach((label, column) => {
        const period = company ? periodFor(company, label) : undefined;
        data.push([column, row, company && period ? metricValue(company, period, metric) : null]);
      });
    });
    return heatmapOption(
      labels.map((label) => formatFiscal(label)),
      selected.map((id) => getCompany(id)?.name ?? id),
      data,
      format,
    );
  })();

  const focusCompany = focus ? getCompany(focus) : undefined;
  const focusPeriods = focusCompany ? periodsAscending(focusCompany) : [];
  const sameClass =
    focusPeriods.length > 0 &&
    focusPeriods.every((period) => period.revenueBreakdown.classification === focusPeriods[0].revenueBreakdown.classification);
  const composition = !focusCompany || !sameClass
    ? null
    : stackedBarOption(
        focusPeriods.map((period) => formatFiscal(period.fiscalYear)),
        [...new Set(focusPeriods.flatMap((period) => period.revenueBreakdown.items.map((item) => item.label)))].map(
          (name, index) => ({
            name,
            color: ["#163a5f", "#1e4e7a", "#2c6494", "#3e7aad", "#5b93be", "#7aadc9", "#97c0d6"][index % 7],
            data: focusPeriods.map((period) => period.revenueBreakdown.items.find((item) => item.label === name)?.amount ?? null),
          }),
        ),
      );

  return (
    <div className="shell py-14 md:py-16">
      <p className="meta">Time machine</p>
      <h1 className="page-title mt-3">History</h1>
      <p className="lead mt-4 max-w-[42rem]">
        Every step is a fiscal label that exists in the file. Playback pauses when you leave, and it stays still if you prefer reduced motion.
      </p>
      <InvalidNote show={parsed.invalid} />

      <div className="mt-8 flex flex-wrap items-end gap-3">
        <label>
          <span className="meta">Metric</span>
          <select className={fieldClass("mt-2 block")} value={metric} onChange={(event) => commit({ metric: event.target.value as typeof metric })}>
            {historyMetrics.map((item) => (
              <option key={item} value={item}>
                {metricLabels[item]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button type="button" className="h-11 rounded-full bg-surface px-4 text-sm" onClick={() => step(-1)}>
            Back
          </button>
          <button type="button" className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-white" onClick={() => toggle()}>
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" className="h-11 rounded-full bg-surface px-4 text-sm" onClick={() => step(1)}>
            Forward
          </button>
        </div>
        <label>
          <span className="meta">Speed</span>
          <select className={fieldClass("mt-2 block")} value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            <option value={0.75}>Slow</option>
            <option value={1}>Steady</option>
            <option value={1.5}>Fast</option>
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Companies">
        {companies.map((company) => {
          const on = selected.includes(company.id);
          return (
            <button
              key={company.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const next = on ? selected.filter((id) => id !== company.id) : [...selected, company.id];
                if (next.length === 0) return;
                commit({ companies: next, focus: next.includes(focus ?? "") ? focus : next[0] });
              }}
              className={`rounded-full px-3 py-1.5 text-sm ${on ? "bg-secondary font-bold text-heading" : "bg-surface text-body"}`}
            >
              {company.name}
            </button>
          );
        })}
      </div>

      <p className="mt-6 font-display text-[1.75rem] text-heading">{formatFiscal(year)}</p>
      {missing.length > 0 ? (
        <p className="meta mt-2">
          No {formatFiscal(year)} record for {missing.map((id) => getCompany(id)?.name).filter(Boolean).join(", ")}.
        </p>
      ) : null}

      <div className="mt-6">
        <Chart
          option={horizontalBarOption(
            ranked.map((row) => ({
              label: row.company.name,
              value: row.value ?? 0,
              color: "#163a5f",
            })),
            metric === "revenue" || metric === "netIncome" ? "USD millions" : "Percent",
          )}
          height={Math.max(240, ranked.length * 48)}
          label={`${metricLabels[metric]} ranking for ${formatFiscal(year)}`}
        />
      </div>

      <section className="mt-14">
        <h2 className="section-title">Across the included years</h2>
        <p className="meta mt-3">A gap in a line is a missing record, not a zero.</p>
        <div className="mt-4">
          <Chart option={lines} height={380} label="Historical lines" />
        </div>
      </section>

      <section className="mt-14">
        <h2 className="section-title">Heatmap</h2>
        <p className="meta mt-3">Empty cells are years the company does not have in this reference.</p>
        <div className="mt-4">
          <Chart option={heat} height={Math.max(280, selected.length * 48 + 80)} label="Financial heatmap" />
        </div>
      </section>

      {focusCompany ? (
        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="section-title">Composition</h2>
            <label>
              <span className="sr-only">Composition company</span>
              <select className={fieldClass()} value={focusCompany.id} onChange={(event) => commit({ focus: event.target.value })}>
                {selected.map((id) => (
                  <option key={id} value={id}>
                    {getCompany(id)?.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="meta mt-3">{classificationLabel(focusPeriods[0]?.revenueBreakdown.classification ?? "")}</p>
          {composition ? (
            <div className="mt-4">
              <Chart option={composition} height={360} label="Revenue composition" />
            </div>
          ) : (
            <p className="mt-4 text-sm">The classification changes across these years, so the series are not stacked together.</p>
          )}
          {focusCompany.notes.map((note) => (
            <p key={note} className="meta mt-3">
              {note}
            </p>
          ))}
        </section>
      ) : null}

      <section className="mt-14">
        <h2 className="section-title">Growth</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="meta">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 text-left font-normal">Company</th>
                {labels.map((label) => (
                  <th key={label} className="py-2 pr-4 text-right font-normal">
                    {formatFiscal(label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {selected.map((id) => {
                const company = getCompany(id);
                if (!company) return null;
                return (
                  <tr key={id} className="border-b border-line">
                    <td className="py-2.5 pr-4">{company.name}</td>
                    {labels.map((label) => (
                      <td key={label} className="nums py-2.5 pr-4 text-right">
                        {formatPercent(revenueYoy(company, label), true)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="section-title">{formatFiscal(year)} table</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="meta">
              <tr className="border-b border-line">
                <th className="py-2 text-left font-normal">Company</th>
                <th className="py-2 text-right font-normal">{metricLabels[metric]}</th>
                <th className="py-2 text-left font-normal">Period end</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((row) => (
                <tr key={row.company.id} className="border-b border-line">
                  <td className="py-2.5">{row.company.name}</td>
                  <td className="nums py-2.5 text-right">{formatMetric(row.value, metric)}</td>
                  <td className="py-2.5">{formatPeriodEnd(row.period.periodEnd)}</td>
                </tr>
              ))}
              {missing.map((id) => (
                <tr key={id} className="border-b border-line">
                  <td className="py-2.5">{getCompany(id)?.name}</td>
                  <td className="py-2.5 text-right">No record</td>
                  <td className="py-2.5">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  function step(direction: number) {
    const index = labels.indexOf(year);
    const next = labels[(index + direction + labels.length) % labels.length];
    pause();
    commit({ year: next });
  }
}

function metricValue(company: Company, period: Period, metric: (typeof historyMetrics)[number]) {
  const ratios = margins(period);
  switch (metric) {
    case "revenue":
      return period.incomeStatement.revenue;
    case "netIncome":
      return period.incomeStatement.netIncome;
    case "grossMargin":
      return ratios.gross;
    case "operatingMargin":
      return ratios.operating;
    case "netMargin":
      return ratios.net;
    case "yoy":
      return revenueYoy(company, period.fiscalYear);
  }
}

function formatMetric(value: number | null, metric: (typeof historyMetrics)[number]) {
  if (value == null) return "N/A";
  if (metric === "revenue" || metric === "netIncome") return formatMillions(value);
  return formatPercent(value, metric === "yoy");
}
