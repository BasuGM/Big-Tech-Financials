import type { Dataset, Period, SankeyLink } from "@/lib/data/schema";
import { FLOW } from "@/lib/finance/flow";
import { close } from "@/lib/finance/tolerance";

function isUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function linkBetween(links: SankeyLink[], source: string, target: string) {
  return links.find((link) => link.source === source && link.target === target);
}

function sumInto(links: SankeyLink[], name: string) {
  return links.filter((link) => link.target === name).reduce((sum, link) => sum + link.value, 0);
}

function sumOut(links: SankeyLink[], name: string) {
  return links.filter((link) => link.source === name).reduce((sum, link) => sum + link.value, 0);
}

export function verifySankey(period: Period, label: string): string[] {
  const errors: string[] = [];
  const { nodes, links } = period.sankey;
  const names = new Set(nodes.map((node) => node.name));
  if (names.size !== nodes.length) errors.push(`${label}: duplicate Sankey node names`);

  for (const link of links) {
    if (!names.has(link.source) || !names.has(link.target)) {
      errors.push(`${label}: link ${link.source} -> ${link.target} has a missing endpoint`);
    }
    if (link.value < 0) errors.push(`${label}: negative Sankey link ${link.source} -> ${link.target}`);
  }

  for (const name of names) {
    const inflow = sumInto(links, name);
    const outflow = sumOut(links, name);
    if (inflow > 0 && outflow > 0 && !close(inflow, outflow)) {
      errors.push(`${label}: ${name} does not conserve flow (${inflow} in, ${outflow} out)`);
    }
  }

  const income = period.incomeStatement;
  const entry = names.has(FLOW.revenueBefore) ? FLOW.revenueBefore : FLOW.revenue;

  for (const item of period.revenueBreakdown.items) {
    if (item.amount > 0) {
      const link = linkBetween(links, item.label, entry);
      if (!link || !close(link.value, item.amount)) {
        errors.push(`${label}: revenue item ${item.label} does not match its Sankey inflow`);
      }
    } else if (item.amount < 0) {
      const link = links.find((row) => row.target === item.label && close(row.value, Math.abs(item.amount)));
      if (!link) errors.push(`${label}: negative revenue item ${item.label} has no matching outflow`);
    }
  }

  if (!close(sumInto(links, FLOW.revenue), income.revenue)) {
    errors.push(`${label}: flows into Revenue do not equal consolidated revenue`);
  }

  const cost = linkBetween(links, FLOW.revenue, FLOW.cost);
  const gross = linkBetween(links, FLOW.revenue, FLOW.gross);
  if (!cost || !close(cost.value, income.costOfRevenue)) {
    errors.push(`${label}: cost of revenue link does not match the income statement`);
  }
  if (!gross || !close(gross.value, income.grossProfit)) {
    errors.push(`${label}: gross profit link does not match the income statement`);
  }

  for (const expense of income.operatingExpenses) {
    const link = linkBetween(links, FLOW.gross, expense.label);
    if (expense.amount > 0) {
      if (!link || !close(link.value, expense.amount)) {
        errors.push(`${label}: operating expense ${expense.label} does not match the income statement`);
      }
    } else if (link && link.value > 0) {
      errors.push(`${label}: zero operating expense ${expense.label} still has a Sankey flow`);
    }
  }

  if (income.operatingIncome >= 0) {
    const operating = linkBetween(links, FLOW.gross, FLOW.operating);
    if (!operating || !close(operating.value, income.operatingIncome)) {
      errors.push(`${label}: operating income link does not match the income statement`);
    }
  }

  if (income.nonOperatingIncomeNet > 0) {
    const link = linkBetween(links, FLOW.nonOpIncome, FLOW.pretax);
    if (!link || !close(link.value, income.nonOperatingIncomeNet)) {
      errors.push(`${label}: non-operating income does not match the income statement`);
    }
  } else if (income.nonOperatingIncomeNet < 0) {
    const link = linkBetween(links, FLOW.operating, FLOW.nonOpExpense);
    if (!link || !close(link.value, Math.abs(income.nonOperatingIncomeNet))) {
      errors.push(`${label}: non-operating expense does not match the income statement`);
    }
  }

  if (!close(sumInto(links, FLOW.pretax), income.pretaxIncome)) {
    errors.push(`${label}: flows into pre-tax income do not match the income statement`);
  }

  if (income.incomeTaxExpense > 0) {
    const link = linkBetween(links, FLOW.pretax, FLOW.taxExpense);
    if (!link || !close(link.value, income.incomeTaxExpense)) {
      errors.push(`${label}: income tax expense does not match the income statement`);
    }
  } else if (income.incomeTaxExpense < 0) {
    const link = linkBetween(links, FLOW.taxBenefit, FLOW.net);
    if (!link || !close(link.value, Math.abs(income.incomeTaxExpense))) {
      errors.push(`${label}: income tax benefit does not match the income statement`);
    }
  }

  if (income.postTaxAdjustmentsNet < 0) {
    const outflow = sumOut(links, FLOW.afterTax) - sumInto(links, FLOW.net);
    const loss = links.find(
      (link) => link.source === FLOW.afterTax && link.target !== FLOW.net && close(link.value, Math.abs(income.postTaxAdjustmentsNet)),
    );
    if (!loss || !close(outflow, Math.abs(income.postTaxAdjustmentsNet))) {
      errors.push(`${label}: post-tax adjustment does not match the income statement`);
    }
  } else if (income.postTaxAdjustmentsNet > 0) {
    const extra = sumInto(links, FLOW.net) - sumOut(links, FLOW.pretax);
    if (!close(extra, income.postTaxAdjustmentsNet) && !close(sumInto(links, FLOW.net) - income.pretaxIncome + Math.max(income.incomeTaxExpense, 0), income.postTaxAdjustmentsNet)) {
      errors.push(`${label}: positive post-tax adjustment is not represented`);
    }
  }

  if (!close(sumInto(links, FLOW.net), income.netIncome)) {
    errors.push(`${label}: flows into net income do not match consolidated net income`);
  }

  return errors;
}

export function validateDataset(data: Dataset): string[] {
  const errors: string[] = [];
  if (!isDate(data.compiledOn)) errors.push("compiledOn is not a real calendar date");

  const ids = new Set<string>();
  const periodKeys = new Set<string>();
  let periodCount = 0;

  for (const company of data.companies) {
    if (ids.has(company.id)) errors.push(`Duplicate company id ${company.id}`);
    ids.add(company.id);
    const sourceIds = new Set(company.sources.map((source) => source.id));
    for (const source of company.sources) {
      if (!isUrl(source.url)) errors.push(`${company.id}: source ${source.id} is not an http(s) URL`);
    }

    for (const period of company.periods) {
      periodCount += 1;
      const label = `${company.id} FY${period.fiscalYear}`;
      const key = `${company.id}:${period.fiscalYear}`;
      if (periodKeys.has(key)) errors.push(`Duplicate period ${key}`);
      periodKeys.add(key);
      if (!isDate(period.periodEnd)) errors.push(`${label}: periodEnd is not a real calendar date`);
      for (const sourceId of period.sourceIds) {
        if (!sourceIds.has(sourceId)) errors.push(`${label}: source ${sourceId} does not resolve`);
      }

      const income = period.incomeStatement;
      const revenueSum = period.revenueBreakdown.items.reduce((sum, item) => sum + item.amount, 0);
      if (!close(revenueSum, income.revenue)) errors.push(`${label}: revenue breakdown does not sum to revenue`);
      if (!close(income.revenue - income.costOfRevenue, income.grossProfit)) {
        errors.push(`${label}: gross profit identity failed`);
      }
      const opex = income.operatingExpenses.reduce((sum, item) => sum + item.amount, 0);
      if (!close(income.grossProfit - opex, income.operatingIncome)) {
        errors.push(`${label}: operating income identity failed`);
      }
      if (!close(income.operatingIncome + income.nonOperatingIncomeNet, income.pretaxIncome)) {
        errors.push(`${label}: pre-tax income identity failed`);
      }
      if (
        !close(
          income.pretaxIncome - income.incomeTaxExpense + income.postTaxAdjustmentsNet,
          income.netIncome,
        )
      ) {
        errors.push(`${label}: net income identity failed`);
      }

      if (period.operatingSegments) {
        const labels = new Set<string>();
        for (const segment of period.operatingSegments) {
          if (labels.has(segment.label)) errors.push(`${label}: duplicate segment ${segment.label}`);
          labels.add(segment.label);
        }
      }

      errors.push(...verifySankey(period, label));
    }
  }

  if (data.scope.companies !== data.companies.length) {
    errors.push("scope.companies does not match the company list");
  }
  if (data.scope.annualRecords !== periodCount) {
    errors.push("scope.annualRecords does not match the period list");
  }

  return errors;
}
