import type { Period } from "@/lib/data/schema";
import { buildStatementGraph, postTaxLabel, type FlowGraph } from "@/lib/finance/flow";
import { margins } from "@/lib/finance/metrics";

export type ScenarioInput = {
  revenueFactor: number;
  expenseFactor: number;
  streamFactors: Record<string, number>;
  nonOperatingFactor: number | null;
  taxFactor: number | null;
  postTaxFactor: number | null;
};

export type ScenarioResult = {
  input: ScenarioInput;
  revenueItems: { label: string; amount: number; scaled: boolean }[];
  statement: Period["incomeStatement"];
  margins: ReturnType<typeof margins>;
  graph: FlowGraph | null;
  graphNote: string | null;
};

export const identityInput = (): ScenarioInput => ({
  revenueFactor: 1,
  expenseFactor: 1,
  streamFactors: {},
  nonOperatingFactor: null,
  taxFactor: null,
  postTaxFactor: null,
});

export const presets: { id: string; label: string; detail: string; input: ScenarioInput }[] = [
  {
    id: "baseline",
    label: "Reported baseline",
    detail: "Every factor is 1. The result matches the selected filing.",
    input: identityInput(),
  },
  {
    id: "revenue-up",
    label: "Revenue +10%",
    detail: "Positive revenue streams grow by 10%. Expenses and signed adjustments stay put.",
    input: { ...identityInput(), revenueFactor: 1.1 },
  },
  {
    id: "cost-pressure",
    label: "Cost pressure",
    detail: "Cost of revenue and operating expenses grow by 10%. Revenue stays put.",
    input: { ...identityInput(), expenseFactor: 1.1 },
  },
];

function clampFactor(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(3, Math.max(0, value));
}

export function applyScenario(period: Period, raw: ScenarioInput): ScenarioResult {
  const input: ScenarioInput = {
    revenueFactor: clampFactor(raw.revenueFactor),
    expenseFactor: clampFactor(raw.expenseFactor),
    streamFactors: Object.fromEntries(
      Object.entries(raw.streamFactors).map(([label, factor]) => [label, clampFactor(factor)]),
    ),
    nonOperatingFactor: raw.nonOperatingFactor == null ? null : clampFactor(raw.nonOperatingFactor),
    taxFactor: raw.taxFactor == null ? null : clampFactor(raw.taxFactor),
    postTaxFactor: raw.postTaxFactor == null ? null : clampFactor(raw.postTaxFactor),
  };
  const baseline = period.incomeStatement;
  const revenueItems = period.revenueBreakdown.items.map((item) => {
    if (item.amount <= 0) return { ...item, scaled: false };
    const stream = input.streamFactors[item.label] ?? 1;
    return { label: item.label, amount: item.amount * input.revenueFactor * stream, scaled: true };
  });
  const revenue = revenueItems.reduce((sum, item) => sum + item.amount, 0);
  const costOfRevenue = baseline.costOfRevenue * input.expenseFactor;
  const operatingExpenses = baseline.operatingExpenses.map((expense) => ({
    label: expense.label,
    amount: expense.amount * input.expenseFactor,
  }));
  const grossProfit = revenue - costOfRevenue;
  const operatingIncome = grossProfit - operatingExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const nonOperatingIncomeNet =
    input.nonOperatingFactor == null ? baseline.nonOperatingIncomeNet : baseline.nonOperatingIncomeNet * input.nonOperatingFactor;
  const pretaxIncome = operatingIncome + nonOperatingIncomeNet;
  const incomeTaxExpense = input.taxFactor == null ? baseline.incomeTaxExpense : baseline.incomeTaxExpense * input.taxFactor;
  const postTaxAdjustmentsNet =
    input.postTaxFactor == null ? baseline.postTaxAdjustmentsNet : baseline.postTaxAdjustmentsNet * input.postTaxFactor;
  const netIncome = pretaxIncome - incomeTaxExpense + postTaxAdjustmentsNet;
  const statement: Period["incomeStatement"] = {
    revenue,
    costOfRevenue,
    grossProfit,
    operatingExpenses,
    operatingIncome,
    nonOperatingIncomeNet,
    pretaxIncome,
    incomeTaxExpense,
    postTaxAdjustmentsNet,
    netIncome,
    netIncomeAttributableToParent: null,
  };
  const graph = buildStatementGraph(period, {
    ...statement,
    revenueItems,
    postTaxLabel: postTaxLabel(period),
  });
  return {
    input,
    revenueItems,
    statement,
    margins: margins({ ...period, incomeStatement: statement }),
    graph,
    graphNote: graph
      ? null
      : "This scenario pushes a subtotal below zero. A Sankey cannot show that loss without inventing a funding source, so the bars below carry the result instead.",
  };
}

export function sameStatement(a: Period["incomeStatement"], b: Period["incomeStatement"]) {
  const fields = [
    "revenue",
    "costOfRevenue",
    "grossProfit",
    "operatingIncome",
    "nonOperatingIncomeNet",
    "pretaxIncome",
    "incomeTaxExpense",
    "postTaxAdjustmentsNet",
    "netIncome",
  ] as const;
  return fields.every((field) => Math.abs(a[field] - b[field]) <= 0.01);
}
