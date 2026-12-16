import type { Dataset, Period, ProfitBreakdown, SankeyLink } from "@/lib/data/schema";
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

function verifyProfitBreakdown(view: ProfitBreakdown, income: Period["incomeStatement"], sourceIds: Set<string>, label: string): string[] {
  const errors: string[] = [];
  const viewLabel = `${label} ${view.id}`;
  for (const sourceId of view.sourceIds) {
    if (!sourceIds.has(sourceId)) errors.push(`${viewLabel}: source ${sourceId} does not resolve`);
  }

  const itemLabels = new Set<string>();
  let positive = 0;
  let losses = 0;
  for (const item of view.items) {
    if (itemLabels.has(item.label)) errors.push(`${viewLabel}: duplicate item ${item.label}`);
    itemLabels.add(item.label);
    if (item.profit > 0) positive += item.profit;
    else if (item.profit < 0) losses += Math.abs(item.profit);
    if (item.revenue != null && item.revenue !== 0 && item.marginPct != null) {
      if (!close((item.profit / item.revenue) * 100, item.marginPct)) {
        errors.push(`${viewLabel}: ${item.label} margin does not match profit and revenue`);
      }
    }
    if (view.consolidatedProfit !== 0 && item.signedShareOfConsolidatedProfitPct != null) {
      const share = (item.profit / view.consolidatedProfit) * 100;
      if (!close(share, item.signedShareOfConsolidatedProfitPct)) {
        errors.push(`${viewLabel}: ${item.label} signed share does not match its profit`);
      }
    }
    if (item.profit > 0 && view.totalPositiveProfit !== 0 && item.shareOfPositiveProfitPct != null) {
      const share = (item.profit / view.totalPositiveProfit) * 100;
      if (!close(share, item.shareOfPositiveProfitPct)) {
        errors.push(`${viewLabel}: ${item.label} positive share does not match its profit`);
      }
    }
  }

  if (!close(positive, view.totalPositiveProfit)) errors.push(`${viewLabel}: positive contributions do not match the total`);
  if (!close(losses, view.totalLossesAndNegativeAdjustments)) errors.push(`${viewLabel}: losses do not match the total`);
  if (!close(positive - losses, view.consolidatedProfit)) errors.push(`${viewLabel}: profit does not reconcile to the consolidated total`);
  const reported = view.profitMetric === "grossProfit" ? income.grossProfit : income.operatingIncome;
  if (!close(view.consolidatedProfit, reported)) {
    errors.push(`${viewLabel}: consolidated profit does not match ${view.profitMetric}`);
  }
  const revenueSum = view.items.reduce((sum, item) => sum + (item.revenue ?? 0), 0);
  if (!close(revenueSum, income.revenue)) errors.push(`${viewLabel}: item revenue does not sum to consolidated revenue`);

  const { nodes, links } = view.sankey;
  const names = new Set(nodes.map((node) => node.name));
  if (names.size !== nodes.length) errors.push(`${viewLabel}: duplicate Sankey node names`);
  const pools = nodes.filter((node) => node.role === "subtotal");
  if (pools.length !== 1) errors.push(`${viewLabel}: expected one profit pool`);
  const pool = pools[0]?.name;
  const consolidated = nodes.filter((node) => node.role === "profit" && !itemLabels.has(node.name));
  if (consolidated.length !== 1) errors.push(`${viewLabel}: expected one consolidated profit node`);

  for (const link of links) {
    if (!names.has(link.source) || !names.has(link.target)) {
      errors.push(`${viewLabel}: link ${link.source} -> ${link.target} has a missing endpoint`);
    }
    if (link.value < 0) errors.push(`${viewLabel}: negative Sankey link ${link.source} -> ${link.target}`);
  }
  for (const name of names) {
    const inflow = links.filter((link) => link.target === name).reduce((sum, link) => sum + link.value, 0);
    const outflow = links.filter((link) => link.source === name).reduce((sum, link) => sum + link.value, 0);
    if (inflow > 0 && outflow > 0 && !close(inflow, outflow)) {
      errors.push(`${viewLabel}: ${name} does not conserve flow (${inflow} in, ${outflow} out)`);
    }
  }

  for (const item of view.items) {
    const node = nodes.find((entry) => entry.name === item.label);
    if (!node) {
      errors.push(`${viewLabel}: ${item.label} has no Sankey node`);
      continue;
    }
    if (item.profit > 0 && !item.isReconciliation && node.role !== "profit") {
      errors.push(`${viewLabel}: ${item.label} should be a profit contribution`);
    }
    if (item.profit < 0 && !item.isReconciliation && node.role !== "loss") {
      errors.push(`${viewLabel}: ${item.label} should be a loss`);
    }
    if (item.isReconciliation && node.role !== "reconciliation") {
      errors.push(`${viewLabel}: ${item.label} should be a reconciliation node`);
    }
    if (!pool) continue;
    if (item.profit > 0) {
      const link = links.find((row) => row.source === item.label && row.target === pool);
      if (!link || !close(link.value, item.profit)) errors.push(`${viewLabel}: ${item.label} does not flow into the pool`);
    } else if (item.profit < 0) {
      const link = links.find((row) => row.source === pool && row.target === item.label);
      if (!link || !close(link.value, Math.abs(item.profit))) errors.push(`${viewLabel}: ${item.label} does not leave the pool`);
    }
  }

  if (pool && consolidated[0]) {
    const link = links.find((row) => row.source === pool && row.target === consolidated[0].name);
    if (!link || !close(link.value, view.consolidatedProfit)) {
      errors.push(`${viewLabel}: consolidated profit link does not match the total`);
    }
  }

  return errors;
}

export function validateDataset(data: Dataset): string[] {
  const errors: string[] = [];
  if (!isDate(data.compiledOn)) errors.push("compiledOn is not a real calendar date");

  const ids = new Set<string>();
  const periodKeys = new Set<string>();
  let periodCount = 0;
  let profitViews = 0;
  let profitCovered = 0;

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

      const viewIds = new Set<string>();
      if (period.profitBreakdowns.length > 0) profitCovered += 1;
      for (const view of period.profitBreakdowns) {
        profitViews += 1;
        if (viewIds.has(view.id)) errors.push(`${label}: duplicate profit breakdown ${view.id}`);
        viewIds.add(view.id);
        errors.push(...verifyProfitBreakdown(view, income, sourceIds, label));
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
  if (data.scope.profitBreakdownViews !== profitViews) {
    errors.push("scope.profitBreakdownViews does not match the profit breakdown list");
  }
  if (data.scope.profitCoveredAnnualRecords !== profitCovered) {
    errors.push("scope.profitCoveredAnnualRecords does not match periods with a profit breakdown");
  }

  return errors;
}
