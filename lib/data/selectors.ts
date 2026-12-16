import { dataset } from "@/lib/data/load";
import type { Company, Period } from "@/lib/data/schema";

export function getDataset() {
  return dataset;
}

export function getCompanies(): Company[] {
  return dataset.companies;
}

export function getCompany(id: string): Company | undefined {
  return dataset.companies.find((company) => company.id === id);
}

export function companyIds() {
  return dataset.companies.map((company) => company.id);
}

export function periodsAscending(company: Company): Period[] {
  return [...company.periods].sort((a, b) => a.fiscalYear - b.fiscalYear);
}

export function latestPeriod(company: Company): Period {
  return periodsAscending(company).at(-1)!;
}

export function periodFor(company: Company, fiscalYear: number): Period | undefined {
  return company.periods.find((period) => period.fiscalYear === fiscalYear);
}

export function fiscalLabels(): number[] {
  return [...new Set(dataset.companies.flatMap((company) => company.periods.map((period) => period.fiscalYear)))].sort(
    (a, b) => a - b,
  );
}

export function defaultComparisonYear(): number {
  const counts = new Map<number, number>();
  for (const company of dataset.companies) {
    for (const period of company.periods) {
      counts.set(period.fiscalYear, (counts.get(period.fiscalYear) ?? 0) + 1);
    }
  }
  let bestYear = fiscalLabels()[0] ?? 0;
  let bestCount = -1;
  for (const [year, count] of counts) {
    if (count > bestCount || (count === bestCount && year > bestYear)) {
      bestYear = year;
      bestCount = count;
    }
  }
  return bestYear;
}

export function companiesInYear(year: number) {
  return dataset.companies.filter((company) => periodFor(company, year));
}

export function priorPeriod(company: Company, year: number): Period | undefined {
  const current = periodFor(company, year);
  if (!current) return undefined;
  const previous = periodFor(company, year - 1);
  if (!previous) return undefined;
  if (previous.revenueBreakdown.classification !== current.revenueBreakdown.classification) return undefined;
  return previous;
}

export function coverage() {
  const years = fiscalLabels();
  return {
    companies: dataset.companies.length,
    annualRecords: dataset.companies.reduce((sum, company) => sum + company.periods.length, 0),
    quarterlyRecords: dataset.scope.quarterlyRecords,
    compiledOn: dataset.compiledOn,
    currency: dataset.currency,
    unit: dataset.unit,
    description: dataset.scope.description,
    firstYear: years[0],
    lastYear: years.at(-1),
    project: dataset.project,
    datasetType: dataset.datasetType,
  };
}

export function sourcesFor(company: Company, period: Period) {
  return period.sourceIds
    .map((id) => company.sources.find((source) => source.id === id))
    .filter((source): source is Company["sources"][number] => Boolean(source));
}
