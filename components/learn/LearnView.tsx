"use client";

import { useMemo, useState } from "react";
import { SankeyPanel } from "@/components/charts/SankeyPanel";
import { fieldClass } from "@/components/layout/ui-bits";
import { dataset } from "@/lib/data/load";
import {
  companiesInYear,
  defaultComparisonYear,
  fiscalLabels,
  getCompanies,
  latestPeriod,
  periodFor,
} from "@/lib/data/selectors";
import { classificationLabel, formatFiscal, formatMillions, formatPercent, formatPeriodEnd, formatPerSecond, humanizeKey } from "@/lib/finance/format";
import { prepareHistorical } from "@/lib/finance/flow";
import { concentration, margins, rdExpense, rdIntensity } from "@/lib/finance/metrics";

const glossary = [
  ["Revenue", "The money a company recorded from its customers in the period, before the costs on the income statement."],
  ["Cost of revenue", "The direct cost of delivering what was sold. It is not the full set of operating costs."],
  ["Gross profit", "Revenue minus cost of revenue."],
  ["Operating income", "Gross profit minus the operating expenses listed for that company."],
  ["Pre-tax income", "Operating income plus signed non-operating income."],
  ["Net income", "What remains after tax and post-tax adjustments. This site uses the consolidated figure."],
  ["Margin", "A profit divided by revenue. A missing or zero revenue figure becomes N/A."],
  ["Sankey", "A flow diagram. The thickness of a band is its amount. Bands that meet at a subtotal should balance."],
  ["Reconciliation", "A row that makes segment totals match the consolidated statement. It is not a business."],
  ["Fiscal year", "The company’s own reporting year. The label FY2025 can end in different months for different companies."],
  ["Year over year", "The change from the previous fiscal label, only when that previous year is in the file and the base is not zero."],
  ["Normalization", "Restating each amount as a share of revenue, often per $100. Extra income can still make the inflows exceed $100."],
];

export function LearnView() {
  const [query, setQuery] = useState("");
  const companies = getCompanies();
  const year = defaultComparisonYear();
  const sampleCompany = companies.find((company) => periodFor(company, year)) ?? companies[0];
  const sample = periodFor(sampleCompany, year) ?? latestPeriod(sampleCompany);
  const graph = prepareHistorical(sample, false);
  const terms = glossary.filter(([term, body]) => `${term} ${body}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="shell py-14 md:py-16">
      <p className="meta">Guide</p>
      <h1 className="page-title mt-3 max-w-[16ch]">How the money moves</h1>
      <p className="lead mt-5 max-w-[40rem]">
        A short reading of the income statement, the flow diagram, and the limits of this reference. The numbers in the examples come from the included filings.
      </p>

      <article className="mt-14 max-w-[44rem] space-y-12">
        <section>
          <h2 className="section-title">From revenue to net income</h2>
          <div className="mt-5 space-y-4 text-base leading-7">
            <p>Revenue is the top of the statement. Cost of revenue comes off first, and what remains is gross profit.</p>
            <p>Operating expenses are the listed costs of running the business. Subtract them from gross profit and you have operating income. Companies do not use identical labels. A line called technology and infrastructure is left as that line.</p>
            <p>Non-operating items, tax, and post-tax adjustments come next. They can be gains or costs, so they keep their sign. Net income on this site is the consolidated total. When a parent-attributable figure is stored, it is shown separately because it is a different measure.</p>
            <p>A margin is that profit divided by revenue. It is calculated here. It is not taken on trust from a stored flag.</p>
          </div>
        </section>

        <section>
          <h2 className="section-title">Reading a Sankey</h2>
          <p className="mt-5 text-base leading-7">
            Start at the left. Product, service, or segment lines feed a revenue subtotal. That subtotal splits into cost and gross profit, then into operating expenses and operating income, then into tax and what is left. A band’s width is its amount. Hover, tap, or choose a node to read the figure without relying on color alone.
          </p>
          <p className="mt-4 text-base leading-7">
            Some money does not come from revenue. A tax benefit or non-operating gain enters from the side. A loss or a negative revenue adjustment leaves as its own outflow. Adding every band together would count the subtotals twice, so the diagram is not a sum of its links.
          </p>
          <div className="mt-6 rounded-[16px] border border-line bg-white p-4 shadow-[var(--shadow-card)] md:p-6">
            <p className="meta">
              {sampleCompany.name} · {formatFiscal(sample.fiscalYear)} · ended {formatPeriodEnd(sample.periodEnd)}
            </p>
            <div className="mt-4">
              <SankeyPanel
                graph={graph}
                revenue={sample.incomeStatement.revenue}
                mode="absolute"
                height={480}
                label={`Walkthrough flow for ${sampleCompany.name}`}
                exportTitle={`${sampleCompany.name} walkthrough`}
                showNodes
              />
            </div>
          </div>
        </section>

        <section>
          <h2 className="section-title">Business models in this file</h2>
          <div className="mt-5 space-y-6">
            {companies.map((company) => {
              const period = periodFor(company, year) ?? latestPeriod(company);
              const top = concentration(period);
              return (
                <div key={company.id}>
                  <h3 className="subhead">{company.name}</h3>
                  <p className="mt-2 text-sm leading-6">
                    In {formatFiscal(period.fiscalYear)} the included breakdown is {classificationLabel(period.revenueBreakdown.classification)}:{" "}
                    {period.revenueBreakdown.items.map((item) => item.label).join(", ")}.
                    {top?.share != null ? ` The largest positive line, ${top.label}, is ${formatPercent(top.share)} of revenue.` : ""}
                    {period.incomeStatement.revenue > 0
                      ? ` On a 365-day average, revenue was ${formatPerSecond(period.incomeStatement.revenue)}.`
                      : ""}
                  </p>
                  {company.notes.map((note) => (
                    <p key={note} className="meta mt-2">
                      {note}
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      </article>

      <Quiz />

      <section id="methodology" className="mt-16 max-w-[44rem] scroll-mt-28">
        <h2 className="section-title">Methodology</h2>
        <p className="meta mt-3">
          {dataset.datasetType.replaceAll("_", " ")} · schema {dataset.schemaVersion} · compiled {formatPeriodEnd(dataset.compiledOn)}
        </p>
        <div className="mt-6 space-y-6">
          {Object.entries(dataset.methodology).map(([key, value]) => (
            <div key={key}>
              <h3 className="subhead">{humanizeKey(key)}</h3>
              {Array.isArray(value) ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
                  {value.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-6">{value}</p>
              )}
            </div>
          ))}
        </div>
        <h3 className="subhead mt-10">Sources</h3>
        <ul className="mt-4 space-y-4">
          {companies.flatMap((company) =>
            company.sources.map((source) => (
              <li key={`${company.id}-${source.id}`} className="text-sm leading-6">
                <span className="font-bold text-heading">{company.name}. </span>
                <a href={source.url} className="text-primary" target="_blank" rel="noreferrer">
                  {source.type.replaceAll("_", " ")}
                </a>
                {source.sections?.length ? <span className="meta"> · {source.sections.join(", ")}</span> : null}
              </li>
            )),
          )}
        </ul>
      </section>

      <section className="mt-16 max-w-[44rem]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="section-title">Glossary</h2>
          <label>
            <span className="sr-only">Search glossary</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search terms" className={fieldClass("w-56")} />
          </label>
        </div>
        {terms.length === 0 ? <p className="mt-6 text-sm">No terms match “{query}”.</p> : null}
        <dl className="mt-6 space-y-6">
          {terms.map(([term, body]) => (
            <div key={term}>
              <dt className="font-display text-[1.25rem] text-heading">{term}</dt>
              <dd className="mt-2 text-sm leading-6">{body}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-sm leading-6 text-body">
          Educational reference only. The dataset is a historical seed, not the latest filing, and not a reason to buy or sell anything.
        </p>
      </section>
    </div>
  );
}

function Quiz() {
  const years = fiscalLabels();
  const [year, setYear] = useState(defaultComparisonYear());
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const questions = useMemo(() => buildQuestions(year), [year]);
  const question = questions[index % Math.max(questions.length, 1)];

  return (
    <section className="mt-16 max-w-[44rem]">
      <h2 className="section-title">A question from the filings</h2>
      <label className="mt-4 block">
        <span className="meta">Fiscal label</span>
        <select
          className={fieldClass("mt-2")}
          value={year}
          onChange={(event) => {
            setYear(Number(event.target.value));
            setIndex(0);
            setChoice(null);
          }}
        >
          {years.map((item) => (
            <option key={item} value={item}>
              {formatFiscal(item)}
            </option>
          ))}
        </select>
      </label>
      {question ? (
        <div className="mt-6">
          <p className="text-base leading-7">{question.prompt}</p>
          <ul className="mt-4 space-y-2">
            {question.choices.map((item) => {
              const picked = choice === item;
              const correct = choice && item === question.answer;
              const wrong = picked && item !== question.answer;
              return (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => setChoice(item)}
                    className={`w-full rounded-[12px] border px-4 py-3 text-left text-sm ${
                      correct ? "border-[#1f7a4d] bg-[#f3faf6]" : wrong ? "border-[#9a3412] bg-[#fdf6f3]" : "border-line hover:border-[#c5d7f6]"
                    }`}
                  >
                    {item}
                  </button>
                </li>
              );
            })}
          </ul>
          {choice ? (
            <p className="mt-4 text-sm leading-6" role="status">
              {choice === question.answer ? "That’s the record in this dataset. " : "Not this one. "}
              {question.explanation}
            </p>
          ) : null}
          <button
            type="button"
            className="mt-4 text-sm font-bold text-primary"
            onClick={() => {
              setIndex((value) => value + 1);
              setChoice(null);
            }}
          >
            Another question
          </button>
        </div>
      ) : (
        <p className="mt-4 text-sm">This fiscal label does not have enough companies to pose a question.</p>
      )}
    </section>
  );
}

function buildQuestions(year: number) {
  const rows = companiesInYear(year).map((company) => {
    const period = periodFor(company, year)!;
    return { company, period, margins: margins(period) };
  });
  if (rows.length < 2) return [];
  const byNet = [...rows].sort((a, b) => (b.margins.net ?? -Infinity) - (a.margins.net ?? -Infinity));
  const byRevenue = [...rows].sort((a, b) => b.period.incomeStatement.revenue - a.period.incomeStatement.revenue);
  const streams = rows
    .map((row) => ({ row, top: concentration(row.period) }))
    .filter((item): item is { row: (typeof rows)[number]; top: NonNullable<ReturnType<typeof concentration>> } => Boolean(item.top));
  const biggest = [...streams].sort((a, b) => b.top.amount - a.top.amount)[0];
  const rd = rows
    .map((row) => ({ row, intensity: rdIntensity(row.period), expense: rdExpense(row.period) }))
    .filter((item) => item.expense != null && item.intensity != null)
    .sort((a, b) => (b.intensity ?? 0) - (a.intensity ?? 0));

  const questions = [
    {
      prompt: `Which company kept the largest share of revenue as consolidated net income in ${formatFiscal(year)}?`,
      choices: rows.map((row) => row.company.name),
      answer: byNet[0].company.name,
      explanation: `${byNet[0].company.name} reported a ${formatPercent(byNet[0].margins.net)} net margin. The year ended ${formatPeriodEnd(byNet[0].period.periodEnd)}. Other companies with this label may have ended on a different date.`,
    },
    {
      prompt: `Which company reported the most revenue in ${formatFiscal(year)}?`,
      choices: rows.map((row) => row.company.name),
      answer: byRevenue[0].company.name,
      explanation: `${byRevenue[0].company.name} reported ${formatMillions(byRevenue[0].period.incomeStatement.revenue)} of revenue.`,
    },
  ];
  if (biggest) {
    questions.push({
      prompt: `Which single positive revenue line was the largest amount in ${formatFiscal(year)}?`,
      choices: streams.map((item) => `${item.row.company.name} — ${item.top.label}`),
      answer: `${biggest.row.company.name} — ${biggest.top.label}`,
      explanation: `${biggest.top.label} at ${biggest.row.company.name} was ${formatMillions(biggest.top.amount)}.`,
    });
  }
  if (rd.length >= 2) {
    questions.push({
      prompt: `Among companies with a line named Research and development, who spent the largest share of revenue on it in ${formatFiscal(year)}?`,
      choices: rd.map((item) => item.row.company.name),
      answer: rd[0].row.company.name,
      explanation: `${rd[0].row.company.name} is at ${formatPercent(rd[0].intensity)}. Companies without that exact label are not in the question.`,
    });
  }
  return questions;
}
