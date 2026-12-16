"use client";

import Link from "next/link";
import { useMemo } from "react";
import { InvalidNote, fieldClass } from "@/components/layout/ui-bits";
import { defaultComparisonYear, fiscalLabels, getCompanies, periodFor } from "@/lib/data/selectors";
import { formatFiscal, formatMillions, formatPercent, formatPeriodEnd } from "@/lib/finance/format";
import { margins, revenueYoy, sortValue, type SortKey } from "@/lib/finance/metrics";
import { parseDirectory, toQuery } from "@/lib/routing/query";
import { useRouteQuery } from "@/lib/routing/use-route-query";

const sorts: { id: SortKey; label: string }[] = [
  { id: "revenue", label: "Revenue" },
  { id: "netIncome", label: "Net income" },
  { id: "grossMargin", label: "Gross margin" },
  { id: "operatingMargin", label: "Operating margin" },
  { id: "netMargin", label: "Net margin" },
  { id: "yoy", label: "Revenue growth" },
];

export function Directory() {
  const { search, write } = useRouteQuery();
  const parsed = parseDirectory(search);
  const year = parsed.value.year ?? defaultComparisonYear();
  const companies = getCompanies();

  const rows = useMemo(() => {
    const query = parsed.value.q.trim().toLowerCase();
    return companies
      .filter((company) => {
        if (!query) return true;
        return company.name.toLowerCase().includes(query) || company.ticker.toLowerCase().includes(query);
      })
      .map((company) => {
        const period = periodFor(company, year);
        return { company, period, sort: sortValue(company, year, parsed.value.sort) };
      })
      .sort((a, b) => {
        if (a.sort == null && b.sort == null) return a.company.name.localeCompare(b.company.name);
        if (a.sort == null) return 1;
        if (b.sort == null) return -1;
        return b.sort - a.sort;
      });
  }, [companies, parsed.value.q, parsed.value.sort, year]);

  function update(patch: Partial<typeof parsed.value>) {
    const next = { ...parsed.value, year, ...patch };
    write(
      toQuery({
        q: next.q,
        year: next.year,
        sort: next.sort === "revenue" ? undefined : next.sort,
        view: next.view === "grid" ? undefined : next.view,
      }),
    );
  }

  const leaders = [...rows].filter((row) => row.period).slice(0, 3);

  return (
    <div className="shell py-14 md:py-16">
      <p className="meta">Directory</p>
      <h1 className="page-title mt-3">Companies</h1>
      <p className="lead mt-4 max-w-[40rem]">
        Search by name or ticker, then sort the included fiscal year. A company without that year stays visible and is
        marked missing.
      </p>
      <InvalidNote show={parsed.invalid} />

      <div className="mt-8 flex flex-wrap gap-3">
        <label className="min-w-[16rem] flex-1">
          <span className="sr-only">Search companies</span>
          <input
            value={parsed.value.q}
            onChange={(event) => update({ q: event.target.value })}
            placeholder="Search name or ticker"
            className={fieldClass("w-full")}
          />
        </label>
        <label>
          <span className="sr-only">Fiscal year</span>
          <select value={year} onChange={(event) => update({ year: Number(event.target.value) })} className={fieldClass()}>
            {fiscalLabels().map((label) => (
              <option key={label} value={label}>
                {formatFiscal(label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort</span>
          <select
            value={parsed.value.sort}
            onChange={(event) => update({ sort: event.target.value as SortKey })}
            className={fieldClass()}
          >
            {sorts.map((sort) => (
              <option key={sort.id} value={sort.id}>
                Sort by {sort.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex rounded-full bg-surface p-1">
          {(["grid", "table"] as const).map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => update({ view })}
              className={`rounded-full px-4 py-2 text-sm capitalize ${parsed.value.view === view ? "bg-white font-bold text-heading shadow-[var(--shadow-card)]" : "text-body"}`}
              aria-pressed={parsed.value.view === view}
            >
              {view}
            </button>
          ))}
        </div>
      </div>

      {leaders.length > 1 ? (
        <p className="meta mt-8">
          Revenue leaders in {formatFiscal(year)}: {leaders.map((row) => row.company.name).join(", ")}.{" "}
          <Link
            href={`/compare/?a=${leaders[0]?.company.id}&ay=${year}&b=${leaders[1]?.company.id}&by=${year}`}
            className="font-bold text-primary"
          >
            Compare the first two
          </Link>
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-12 text-base">No companies match “{parsed.value.q}”.</p>
      ) : parsed.value.view === "grid" ? (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ company, period }) => {
            const ratios = period ? margins(period) : null;
            const growth = revenueYoy(company, year);
            return (
              <li key={company.id}>
                <Link
                  href={`/companies/${company.id}/${period ? `?year=${period.fiscalYear}` : ""}`}
                  className="block h-full rounded-[16px] border border-line bg-white p-6 shadow-[var(--shadow-card)] transition duration-200 hover:border-[#c5d7f6]"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="subhead">{company.name}</h2>
                    <span className="meta nums">{company.ticker}</span>
                  </div>
                  {period && ratios ? (
                    <>
                      <p className="meta mt-3">
                        {formatFiscal(period.fiscalYear)} · {formatPeriodEnd(period.periodEnd)}
                      </p>
                      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <dt className="meta">Revenue</dt>
                          <dd className="nums mt-1 text-base text-heading">{formatMillions(period.incomeStatement.revenue)}</dd>
                        </div>
                        <div>
                          <dt className="meta">Net income</dt>
                          <dd className="nums mt-1 text-base text-heading">{formatMillions(period.incomeStatement.netIncome)}</dd>
                        </div>
                        <div>
                          <dt className="meta">Net margin</dt>
                          <dd className="nums mt-1">{formatPercent(ratios.net)}</dd>
                        </div>
                        <div>
                          <dt className="meta">Revenue growth</dt>
                          <dd className="nums mt-1">{formatPercent(growth, true)}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <p className="mt-6 text-sm text-body">No {formatFiscal(year)} record in this reference.</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-[16px] border border-line">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="meta bg-surface">
              <tr>
                <th className="px-4 py-3 font-normal">Company</th>
                <th className="px-4 py-3 text-right font-normal">Revenue</th>
                <th className="px-4 py-3 text-right font-normal">Net income</th>
                <th className="px-4 py-3 text-right font-normal">Net margin</th>
                <th className="px-4 py-3 font-normal">Fiscal label</th>
                <th className="px-4 py-3 font-normal">Period end</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ company, period }) => (
                <tr key={company.id} className="border-t border-line">
                  <td className="px-4 py-3">
                    <Link href={`/companies/${company.id}/${period ? `?year=${year}` : ""}`} className="font-bold text-heading hover:text-primary">
                      {company.name}
                    </Link>
                    <span className="meta nums ml-2">{company.ticker}</span>
                  </td>
                  <td className="nums px-4 py-3 text-right">{period ? formatMillions(period.incomeStatement.revenue) : "N/A"}</td>
                  <td className="nums px-4 py-3 text-right">{period ? formatMillions(period.incomeStatement.netIncome) : "N/A"}</td>
                  <td className="nums px-4 py-3 text-right">{period ? formatPercent(margins(period).net) : "N/A"}</td>
                  <td className="px-4 py-3">{period ? formatFiscal(period.fiscalYear) : `No ${formatFiscal(year)}`}</td>
                  <td className="px-4 py-3">{period ? formatPeriodEnd(period.periodEnd) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
