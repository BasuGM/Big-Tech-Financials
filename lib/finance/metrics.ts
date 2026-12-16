import { priorPeriod } from "@/lib/data/selectors";
import type { Company, Period } from "@/lib/data/schema";

export const RD_LABEL = "Research and development";

export type Margins = {
  gross: number | null;
  operating: number | null;
  net: number | null;
};

export function margin(part: number, revenue: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(revenue) || revenue === 0) return null;
  return (part / revenue) * 100;
}

export function margins(period: Period): Margins {
  const income = period.incomeStatement;
  return {
    gross: margin(income.grossProfit, income.revenue),
    operating: margin(income.operatingIncome, income.revenue),
    net: margin(income.netIncome, income.revenue),
  };
}

export function yoyChange(current: number, prior: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(prior) || prior === 0) return null;
  return ((current - prior) / Math.abs(prior)) * 100;
}

export function revenueYoy(company: Company, year: number): number | null {
  const current = company.periods.find((period) => period.fiscalYear === year);
  const previous = priorPeriod(company, year);
  if (!current || !previous) return null;
  return yoyChange(current.incomeStatement.revenue, previous.incomeStatement.revenue);
}

export function metricYoy(company: Company, year: number, metric: "revenue" | "netIncome" | "grossProfit" | "operatingIncome") {
  const current = company.periods.find((period) => period.fiscalYear === year);
  const previous = priorPeriod(company, year);
  if (!current || !previous) return null;
  return yoyChange(current.incomeStatement[metric], previous.incomeStatement[metric]);
}

export function cagr(start: number, end: number, yearSpan: number): number | null {
  if (!(start > 0) || !(end > 0) || !(yearSpan > 0)) return null;
  return (Math.pow(end / start, 1 / yearSpan) - 1) * 100;
}

export function periodCagr(company: Company, metric: "revenue" | "netIncome") {
  const periods = [...company.periods].sort((a, b) => a.fiscalYear - b.fiscalYear);
  const first = periods[0];
  const last = periods.at(-1);
  if (!first || !last || first === last) return null;
  return cagr(first.incomeStatement[metric], last.incomeStatement[metric], last.fiscalYear - first.fiscalYear);
}

export function per100(amount: number, revenue: number): number | null {
  if (!Number.isFinite(amount) || !Number.isFinite(revenue) || revenue === 0) return null;
  return (amount / revenue) * 100;
}

export function concentration(period: Period) {
  const positive = period.revenueBreakdown.items.filter((item) => item.amount > 0);
  const top = positive.reduce<(typeof positive)[number] | null>((best, item) => {
    if (!best || item.amount > best.amount) return item;
    return best;
  }, null);
  if (!top) return null;
  return {
    label: top.label,
    amount: top.amount,
    share: margin(top.amount, period.incomeStatement.revenue),
    classification: period.revenueBreakdown.classification,
  };
}

export function signedRevenueItems(period: Period) {
  return period.revenueBreakdown.items.filter((item) => item.amount < 0);
}

export function rdExpense(period: Period): number | null {
  const line = period.incomeStatement.operatingExpenses.find((expense) => expense.label === RD_LABEL);
  return line ? line.amount : null;
}

export function rdIntensity(period: Period): number | null {
  const expense = rdExpense(period);
  if (expense == null) return null;
  return margin(expense, period.incomeStatement.revenue);
}

export function perSecondDollars(millions: number) {
  return (millions * 1_000_000) / (365 * 24 * 60 * 60);
}

export type SortKey = "revenue" | "netIncome" | "grossMargin" | "operatingMargin" | "netMargin" | "yoy";

export function sortValue(company: Company, year: number, key: SortKey): number | null {
  const period = company.periods.find((item) => item.fiscalYear === year);
  if (!period) return null;
  const ratios = margins(period);
  switch (key) {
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
      return revenueYoy(company, year);
  }
}
