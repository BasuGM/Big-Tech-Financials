import Link from "next/link";
import { SankeyPanel } from "@/components/charts/SankeyPanel";
import { buttonVariants } from "@/components/ui/button";
import { coverage, defaultComparisonYear, getCompanies, periodFor } from "@/lib/data/selectors";
import { formatFiscal, formatMillions, formatPercent, formatPeriodEnd } from "@/lib/finance/format";
import { prepareHistorical } from "@/lib/finance/flow";
import { margins } from "@/lib/finance/metrics";

export function HomePage() {
  const companies = getCompanies();
  const year = defaultComparisonYear();
  const stats = coverage();
  const previewCompany = companies.find((company) => periodFor(company, year)) ?? companies[0];
  const previewPeriod = periodFor(previewCompany, year) ?? previewCompany.periods[0];
  const graph = prepareHistorical(previewPeriod, false);
  const ranked = companies
    .flatMap((company) => {
      const period = periodFor(company, year);
      return period ? [{ company, period, margins: margins(period) }] : [];
    })
    .sort((a, b) => b.period.incomeStatement.revenue - a.period.incomeStatement.revenue);
  const ends = ranked.map((row) => row.period.periodEnd).sort();
  const stacks = ranked.map((row) => {
    const income = row.period.incomeStatement;
    const opex = income.operatingExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const scale = (amount: number) => (amount / income.revenue) * 100;
    return {
      ...row,
      cost: scale(income.costOfRevenue),
      opex: scale(opex),
      net: scale(income.netIncome),
      other: scale(income.revenue - income.costOfRevenue - opex - income.netIncome),
    };
  });
  const canStack = stacks.every((row) => row.cost >= 0 && row.opex >= 0 && row.net >= 0 && row.other >= -0.05);

  return (
    <div>
      <section className="pt-16 pb-12 md:pt-24 md:pb-20">
        <div className="shell">
          <p className="meta">Historical reference · compiled {formatPeriodEnd(stats.compiledOn)}</p>
          <h1 className="display mt-4 max-w-[14ch]">Follow the money behind Big Tech.</h1>
          <p className="lead mt-6 max-w-[40rem]">
            See how each business turns revenue into profit. The diagrams stay with the filings included in this
            dataset, without a stock ticker or a forecast.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/companies/" className={buttonVariants()}>
              Explore financials
            </Link>
            <Link href="/learn/" className={buttonVariants({ variant: "secondary" })}>
              How to read a flow
            </Link>
          </div>
        </div>
      </section>

      <section className="pb-16 md:pb-20">
        <div className="shell">
          <div className="max-w-[40rem]">
            <h2 className="section-title">Financial anatomy</h2>
            <p className="mt-4 text-base leading-7 text-body">
              {previewCompany.name} in {formatFiscal(previewPeriod.fiscalYear)}, year ended{" "}
              {formatPeriodEnd(previewPeriod.periodEnd)}. Amounts are USD millions in the source file. Thickness is
              proportional inside this one diagram.
            </p>
          </div>
          <div className="mt-8 rounded-[8px] border border-line bg-white p-5 shadow-[var(--shadow-card)] md:p-8">
            <SankeyPanel
              graph={graph}
              revenue={previewPeriod.incomeStatement.revenue}
              mode="absolute"
              height={560}
              label={`${previewCompany.name} ${formatFiscal(previewPeriod.fiscalYear)} revenue flow`}
              exportTitle={`${previewCompany.name} ${formatFiscal(previewPeriod.fiscalYear)} flow`}
            />
          </div>
          <Link
            href={`/companies/${previewCompany.id}/?year=${previewPeriod.fiscalYear}`}
            className="mt-6 inline-flex text-[15px] font-bold text-primary"
          >
            Open the full {previewCompany.name} explorer
          </Link>
        </div>
      </section>

      <section className="border-t border-line py-16 md:py-20">
        <div className="shell">
          <h2 className="section-title">What this reference covers</h2>
          <p className="mt-4 max-w-[40rem] text-base leading-7">{stats.description}</p>
          <dl className="mt-10 grid gap-8 border-y border-line py-8 sm:grid-cols-3">
            <div>
              <dt className="meta">Companies</dt>
              <dd className="nums mt-2 font-display text-[2.5rem] leading-none text-heading">{stats.companies}</dd>
            </div>
            <div>
              <dt className="meta">Annual records</dt>
              <dd className="nums mt-2 font-display text-[2.5rem] leading-none text-heading">{stats.annualRecords}</dd>
            </div>
            <div>
              <dt className="meta">Fiscal labels</dt>
              <dd className="nums mt-2 font-display text-[2.5rem] leading-none text-heading">
                {stats.firstYear}–{stats.lastYear}
              </dd>
            </div>
          </dl>
          <p className="meta mt-6">Values are {stats.currency} {stats.unit}. Quarterly records included: {stats.quarterlyRecords}.</p>
        </div>
      </section>

      <section className="pb-16 md:pb-20">
        <div className="shell">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="section-title">Explore companies</h2>
            <Link href="/companies/" className="text-sm font-bold text-primary">
              Browse and sort
            </Link>
          </div>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => {
              const period = periodFor(company, year) ?? company.periods[0];
              return (
                <li key={company.id}>
                  <Link
                    href={`/companies/${company.id}/?year=${period.fiscalYear}`}
                    className="block h-full rounded-[8px] border border-line bg-white p-6 shadow-[var(--shadow-card)] transition duration-200 hover:border-[#c5d7f6]"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="subhead">{company.name}</h3>
                      <span className="meta nums">{company.ticker}</span>
                    </div>
                    <p className="meta mt-3">
                      {formatFiscal(period.fiscalYear)} · ended {formatPeriodEnd(period.periodEnd)}
                    </p>
                    <dl className="mt-6 grid grid-cols-2 gap-4">
                      <div>
                        <dt className="meta">Revenue</dt>
                        <dd className="nums mt-1 text-lg text-heading">{formatMillions(period.incomeStatement.revenue)}</dd>
                      </div>
                      <div>
                        <dt className="meta">Net income</dt>
                        <dd className="nums mt-1 text-lg text-heading">{formatMillions(period.incomeStatement.netIncome)}</dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="border-t border-line py-16 md:py-20">
        <div className="shell">
          <h2 className="section-title">Big Tech leaderboard</h2>
          <p className="mt-4 max-w-[42rem] text-base leading-7">
            Ranked by revenue in {formatFiscal(year)}. Period ends run from {formatPeriodEnd(ends[0] ?? "")} to{" "}
            {formatPeriodEnd(ends.at(-1) ?? "")}. A shared fiscal label is not a shared calendar year.
          </p>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="meta">
                <tr className="border-b border-line">
                  <th className="py-3 pr-4 font-normal">Company</th>
                  <th className="py-3 pr-4 text-right font-normal">Revenue</th>
                  <th className="py-3 pr-4 text-right font-normal">Net income</th>
                  <th className="py-3 pr-4 text-right font-normal">Net margin</th>
                  <th className="py-3 font-normal">Period end</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((row) => (
                  <tr key={row.company.id} className="border-b border-line">
                    <td className="py-3.5 pr-4">
                      <Link href={`/companies/${row.company.id}/?year=${year}`} className="font-bold text-heading hover:text-primary">
                        {row.company.name}
                      </Link>
                      <span className="meta nums ml-2">{row.company.ticker}</span>
                    </td>
                    <td className="nums py-3.5 pr-4 text-right">{formatMillions(row.period.incomeStatement.revenue)}</td>
                    <td className="nums py-3.5 pr-4 text-right">{formatMillions(row.period.incomeStatement.netIncome)}</td>
                    <td className="nums py-3.5 pr-4 text-right">{formatPercent(row.margins.net)}</td>
                    <td className="py-3.5 text-muted">{formatPeriodEnd(row.period.periodEnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="pb-16 md:pb-20">
        <div className="shell">
          <h2 className="section-title">For every $100 earned</h2>
          <p className="mt-4 max-w-[42rem] text-base leading-7">
            The bar is consolidated net income kept from each $100 of {formatFiscal(year)} revenue. The table splits
            the same $100 into cost of revenue, operating expenses, and everything else — tax, non-operating items, and
            post-tax adjustments together.
          </p>
          <ul className="mt-8 space-y-5">
            {stacks.map((row) => (
              <li key={row.company.id}>
                <div className="mb-2 flex items-baseline justify-between gap-4">
                  <span className="text-sm font-bold text-heading">{row.company.name}</span>
                  <span className="nums meta">{formatPercent(row.net)} kept</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-[2px] bg-surface" aria-hidden>
                  <span className="block h-full rounded-[2px] bg-profit" style={{ width: `${Math.min(Math.max(row.net, 0), 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {canStack ? null : (
            <p className="meta mt-6">
              One company has a negative adjustment, so cost, expenses, and profit do not add to $100. The table keeps that sign.
            </p>
          )}
          <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="meta">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-4 text-left font-normal">Company</th>
                    <th className="py-2 pr-4 text-right font-normal">Cost</th>
                    <th className="py-2 pr-4 text-right font-normal">Operating expenses</th>
                    <th className="py-2 pr-4 text-right font-normal">Other</th>
                    <th className="py-2 text-right font-normal">Net income</th>
                  </tr>
                </thead>
                <tbody>
                  {stacks.map((row) => (
                    <tr key={row.company.id} className="border-b border-line">
                      <td className="py-2.5 pr-4">{row.company.name}</td>
                      <td className="nums py-2.5 pr-4 text-right">${row.cost.toFixed(1)}</td>
                      <td className="nums py-2.5 pr-4 text-right">${row.opex.toFixed(1)}</td>
                      <td className="nums py-2.5 pr-4 text-right">${row.other.toFixed(1)}</td>
                      <td className="nums py-2.5 text-right">${row.net.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 md:py-20">
        <div className="shell">
          <h2 className="section-title">Discover the tools</h2>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {[
              {
                href: "/compare/",
                title: "Compare",
                body: "Place two or three companies beside each other and keep the fiscal labels honest.",
              },
              {
                href: "/history/",
                title: "History",
                body: "Step through the years that are actually in the file. Missing years stay missing.",
              },
              {
                href: "/simulator/",
                title: "Simulator",
                body: "Change revenue or costs and watch the accounting identity move. It is a sketch, not a forecast.",
              },
            ].map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="block rounded-[8px] border border-line bg-white p-6 shadow-[var(--shadow-card)] transition duration-200 hover:border-[#c5d7f6]"
              >
                <h3 className="subhead">{tool.title}</h3>
                <p className="mt-3 text-sm leading-6 text-body">{tool.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="shell max-w-[760px]">
          <h2 className="section-title">Data transparency</h2>
          <p className="mt-4 text-base leading-7">
            This is a historical reference seed compiled on {formatPeriodEnd(stats.compiledOn)}. Original filing links
            are there for attribution. The site does not download new financials, and it does not fill gaps.
          </p>
          <Link href="/learn/#methodology" className="mt-6 inline-flex text-[15px] font-bold text-primary">
            Read the methodology
          </Link>
        </div>
      </section>
    </div>
  );
}
