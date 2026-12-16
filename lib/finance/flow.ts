import type { Period, ProfitBreakdown, SankeyLink, SankeyNode } from "@/lib/data/schema";
import { close } from "@/lib/finance/tolerance";

export const FLOW = {
  revenueBefore: "Revenue before adjustments",
  revenue: "Revenue",
  cost: "Cost of revenue",
  gross: "Gross profit",
  operating: "Operating income",
  pretax: "Pre-tax income",
  afterTax: "After-tax income",
  net: "Net income",
  nonOpIncome: "Non-operating income, net",
  nonOpExpense: "Non-operating expense, net",
  taxExpense: "Income tax expense",
  taxBenefit: "Income tax benefit",
} as const;

const STAGE = [
  FLOW.revenueBefore,
  FLOW.revenue,
  FLOW.gross,
  FLOW.operating,
  FLOW.pretax,
  FLOW.afterTax,
  FLOW.net,
] as const;

export type FlowNode = {
  name: string;
  category: string;
  depth: number;
  signedAmount?: number | null;
  per100?: number | null;
  signedShare?: number | null;
  profitStatus?: string | null;
  contribution?: "business" | "loss" | "reconciliation" | "pool" | "consolidated";
};
export type FlowLink = {
  source: string;
  target: string;
  value: number;
  signedAmount?: number | null;
  per100?: number | null;
  signedShare?: number | null;
};
export type FlowGraph = { nodes: FlowNode[]; links: FlowLink[] };

const STRUCTURAL = new Set<string>(STAGE);

export function assignDepths(nodes: SankeyNode[], links: SankeyLink[]): FlowNode[] {
  const present = new Set(nodes.map((node) => node.name));
  const depth = new Map<string, number>();
  let next = 1;
  for (const name of STAGE) {
    if (present.has(name)) {
      depth.set(name, next);
      next += 1;
    }
  }

  const category = new Map(nodes.map((node) => [node.name, node.category]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const link of links) {
      if (!depth.has(link.source) && depth.has(link.target)) {
        const incoming = links.some((row) => row.target === link.source);
        if (!incoming) {
          depth.set(link.source, Math.max(0, (depth.get(link.target) ?? 1) - 1));
          changed = true;
        }
      }
      if (depth.has(link.source) && !depth.has(link.target)) {
        depth.set(link.target, (depth.get(link.source) ?? 0) + 1);
        changed = true;
      }
    }
  }

  for (const node of nodes) {
    if (!depth.has(node.name)) depth.set(node.name, 0);
  }

  return nodes.map((node) => ({
    name: node.name,
    category: category.get(node.name) ?? "expense",
    depth: depth.get(node.name) ?? 0,
  }));
}

export function orderNodes(nodes: FlowNode[]): FlowNode[] {
  const rank = (node: FlowNode) => {
    if (node.category === "subtotal" || node.category === "profit" || node.category === "consolidated") return 0;
    if (node.category === "income") return 1;
    if (node.category === "revenue") return 2;
    return 3;
  };
  const original = new Map(nodes.map((node, index) => [node.name, index]));
  return [...nodes].sort((a, b) => {
    if (a.depth !== b.depth) return a.depth - b.depth;
    const role = rank(a) - rank(b);
    if (role !== 0) return role;
    return (original.get(a.name) ?? 0) - (original.get(b.name) ?? 0);
  });
}

export function prepareHistorical(period: Period, simplified: boolean): FlowGraph {
  const depthNodes = orderNodes(assignDepths(period.sankey.nodes, period.sankey.links));
  const links = period.sankey.links.map((link) => ({ ...link }));
  if (!simplified) return { nodes: depthNodes, links };
  const hidden = new Set(depthNodes.filter((node) => node.category === "revenue").map((node) => node.name));
  return {
    nodes: depthNodes.filter((node) => !hidden.has(node.name)),
    links: links.filter((link) => !hidden.has(link.source) && !hidden.has(link.target)),
  };
}

export function prepareProfitGraph(breakdown: ProfitBreakdown, revenue: number): FlowGraph {
  const items = new Map(breakdown.items.map((item) => [item.label, item]));
  const pool = breakdown.sankey.nodes.find((node) => node.role === "subtotal");
  const consolidated = breakdown.sankey.nodes.find((node) => node.role === "profit" && !items.has(node.name));
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, number>();
  for (const link of breakdown.sankey.links) {
    outgoing.set(link.source, (outgoing.get(link.source) ?? 0) + 1);
    incoming.set(link.target, (incoming.get(link.target) ?? 0) + 1);
  }

  const perHundred = (amount: number | null) => (amount == null || !(revenue > 0) ? null : (amount / revenue) * 100);
  const shareOfConsolidated = (amount: number) =>
    breakdown.consolidatedProfit === 0 ? null : (amount / breakdown.consolidatedProfit) * 100;

  function describe(name: string) {
    const item = items.get(name);
    if (item) {
      return {
        signedAmount: item.profit,
        per100: perHundred(item.profit),
        signedShare: item.signedShareOfConsolidatedProfitPct,
        profitStatus: item.profitStatus,
      };
    }
    if (consolidated && name === consolidated.name) {
      return {
        signedAmount: breakdown.consolidatedProfit,
        per100: perHundred(breakdown.consolidatedProfit),
        signedShare: breakdown.consolidatedProfit === 0 ? null : 100,
        profitStatus: null,
      };
    }
    if (pool && name === pool.name) {
      return {
        signedAmount: breakdown.totalPositiveProfit,
        per100: perHundred(breakdown.totalPositiveProfit),
        signedShare: shareOfConsolidated(breakdown.totalPositiveProfit),
        profitStatus: null,
      };
    }
    return { signedAmount: null, per100: null, signedShare: null, profitStatus: null };
  }

  function contribution(node: ProfitBreakdown["sankey"]["nodes"][number]): FlowNode["contribution"] {
    if (node.role === "subtotal") return "pool";
    if (node.role === "reconciliation") return "reconciliation";
    if (node.role === "loss") return "loss";
    if (node.role === "profit" && !items.has(node.name)) return "consolidated";
    const item = items.get(node.name);
    if (item?.isReconciliation) return "reconciliation";
    if (item && item.profit < 0) return "loss";
    return "business";
  }

  function categoryFor(kind: FlowNode["contribution"]) {
    if (kind === "pool") return "subtotal";
    if (kind === "consolidated") return "consolidated";
    if (kind === "loss") return "loss";
    if (kind === "reconciliation") return "reconciliation";
    return "profit";
  }

  const nodes: FlowNode[] = breakdown.sankey.nodes.map((node) => {
    const kind = contribution(node);
    const info = describe(node.name);
    const inn = incoming.get(node.name) ?? 0;
    const out = outgoing.get(node.name) ?? 0;
    const depth = inn === 0 && out > 0 ? 0 : inn > 0 && out > 0 ? 1 : 2;
    return { name: node.name, category: categoryFor(kind), depth, contribution: kind, ...info };
  });

  const links: FlowLink[] = breakdown.sankey.links.map((link) => {
    const named = items.has(link.source)
      ? link.source
      : items.has(link.target)
        ? link.target
        : link.target === consolidated?.name || link.source === consolidated?.name
          ? consolidated?.name
          : pool?.name;
    const info = named ? describe(named) : describe("");
    return {
      source: link.source,
      target: link.target,
      value: link.value,
      signedAmount: info.signedAmount,
      per100: info.per100,
      signedShare: info.signedShare,
    };
  });

  return { nodes: orderNodes(nodes), links };
}

export function normalizeGraph(graph: FlowGraph, revenue: number): FlowGraph {
  if (!(revenue > 0)) return graph;
  return {
    nodes: graph.nodes,
    links: graph.links.map((link) => ({ ...link, value: (link.value / revenue) * 100 })),
  };
}

export function columnStats(graph: FlowGraph) {
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, number>();
  for (const link of graph.links) {
    outgoing.set(link.source, (outgoing.get(link.source) ?? 0) + link.value);
    incoming.set(link.target, (incoming.get(link.target) ?? 0) + link.value);
  }
  const columns = new Map<number, { sum: number; count: number }>();
  for (const node of graph.nodes) {
    const value = Math.max(incoming.get(node.name) ?? 0, outgoing.get(node.name) ?? 0);
    const column = columns.get(node.depth) ?? { sum: 0, count: 0 };
    column.sum += value;
    column.count += 1;
    columns.set(node.depth, column);
  }
  return [...columns.values()];
}

export function nodeValue(graph: FlowGraph, name: string) {
  const incoming = graph.links.filter((link) => link.target === name).reduce((sum, link) => sum + link.value, 0);
  const outgoing = graph.links.filter((link) => link.source === name).reduce((sum, link) => sum + link.value, 0);
  return Math.max(incoming, outgoing);
}

type Statement = Period["incomeStatement"] & {
  revenueItems: { label: string; amount: number }[];
  postTaxLabel: string;
};

function push(links: FlowLink[], source: string, target: string, value: number) {
  if (value > 0) links.push({ source, target, value });
}

export function postTaxLabel(period: Period) {
  const target = period.sankey.links.find((link) => link.source === FLOW.afterTax && link.target !== FLOW.net);
  return target?.target ?? "Post-tax adjustment";
}

export function canGraphStatement(statement: {
  revenue: number;
  costOfRevenue: number;
  grossProfit: number;
  operatingExpenses: { amount: number }[];
  operatingIncome: number;
  pretaxIncome: number;
  netIncome: number;
}) {
  return (
    statement.revenue >= -0.01 &&
    statement.costOfRevenue >= -0.01 &&
    statement.grossProfit >= -0.01 &&
    statement.operatingIncome >= -0.01 &&
    statement.pretaxIncome >= -0.01 &&
    statement.netIncome >= -0.01 &&
    statement.operatingExpenses.every((expense) => expense.amount >= -0.01)
  );
}

export function buildStatementGraph(period: Period, statement: Statement): FlowGraph | null {
  if (!canGraphStatement(statement)) return null;
  const links: FlowLink[] = [];
  const nodes: SankeyNode[] = [];
  const add = (name: string, category: string) => {
    if (!nodes.some((node) => node.name === name)) nodes.push({ name, category });
  };

  const negatives = statement.revenueItems.filter((item) => item.amount < -0.01);
  const positives = statement.revenueItems.filter((item) => item.amount > 0.01);
  const entry = negatives.length > 0 ? FLOW.revenueBefore : FLOW.revenue;
  add(entry, "subtotal");
  add(FLOW.revenue, "subtotal");

  for (const item of positives) {
    add(item.label, "revenue");
    push(links, item.label, entry, item.amount);
  }
  if (negatives.length > 0) {
    for (const item of negatives) {
      add(item.label, "expense");
      push(links, entry, item.label, Math.abs(item.amount));
    }
    push(links, entry, FLOW.revenue, statement.revenue);
  }

  add(FLOW.cost, "expense");
  add(FLOW.gross, "subtotal");
  push(links, FLOW.revenue, FLOW.cost, statement.costOfRevenue);
  push(links, FLOW.revenue, FLOW.gross, statement.grossProfit);

  add(FLOW.operating, "subtotal");
  for (const expense of statement.operatingExpenses) {
    if (expense.amount > 0.01) {
      add(expense.label, "expense");
      push(links, FLOW.gross, expense.label, expense.amount);
    }
  }
  push(links, FLOW.gross, FLOW.operating, statement.operatingIncome);

  add(FLOW.pretax, "subtotal");
  if (statement.nonOperatingIncomeNet > 0.01) {
    add(FLOW.nonOpIncome, "income");
    push(links, FLOW.operating, FLOW.pretax, statement.operatingIncome);
    push(links, FLOW.nonOpIncome, FLOW.pretax, statement.nonOperatingIncomeNet);
  } else if (statement.nonOperatingIncomeNet < -0.01) {
    add(FLOW.nonOpExpense, "expense");
    push(links, FLOW.operating, FLOW.nonOpExpense, Math.abs(statement.nonOperatingIncomeNet));
    push(links, FLOW.operating, FLOW.pretax, statement.pretaxIncome);
  } else {
    push(links, FLOW.operating, FLOW.pretax, statement.pretaxIncome);
  }

  add(FLOW.net, "profit");
  const tax = statement.incomeTaxExpense;
  const post = statement.postTaxAdjustmentsNet;
  if (post < -0.01) {
    add(FLOW.afterTax, "subtotal");
    add(statement.postTaxLabel, "expense");
    if (tax > 0.01) {
      add(FLOW.taxExpense, "expense");
      push(links, FLOW.pretax, FLOW.taxExpense, tax);
      push(links, FLOW.pretax, FLOW.afterTax, statement.pretaxIncome - tax);
    } else if (tax < -0.01) {
      add(FLOW.taxBenefit, "income");
      push(links, FLOW.pretax, FLOW.afterTax, statement.pretaxIncome);
      push(links, FLOW.taxBenefit, FLOW.afterTax, Math.abs(tax));
    } else {
      push(links, FLOW.pretax, FLOW.afterTax, statement.pretaxIncome);
    }
    push(links, FLOW.afterTax, statement.postTaxLabel, Math.abs(post));
    push(links, FLOW.afterTax, FLOW.net, statement.netIncome);
  } else if (tax > 0.01) {
    add(FLOW.taxExpense, "expense");
    push(links, FLOW.pretax, FLOW.taxExpense, tax);
    push(links, FLOW.pretax, FLOW.net, statement.netIncome - Math.max(post, 0));
    if (post > 0.01) {
      add("Post-tax income", "income");
      push(links, "Post-tax income", FLOW.net, post);
    }
  } else if (tax < -0.01) {
    add(FLOW.taxBenefit, "income");
    push(links, FLOW.pretax, FLOW.net, statement.pretaxIncome);
    push(links, FLOW.taxBenefit, FLOW.net, Math.abs(tax));
    if (post > 0.01) {
      add("Post-tax income", "income");
      push(links, "Post-tax income", FLOW.net, post);
    }
  } else {
    push(links, FLOW.pretax, FLOW.net, statement.netIncome);
  }

  const balanced = links.every((link) => link.value >= 0) && conserves(links);
  if (!balanced) return null;
  if (!close(links.filter((link) => link.target === FLOW.net).reduce((sum, link) => sum + link.value, 0), statement.netIncome)) {
    return null;
  }
  const withDepth = orderNodes(assignDepths(nodes, links));
  return { nodes: withDepth, links };
}

function conserves(links: FlowLink[]) {
  const names = new Set(links.flatMap((link) => [link.source, link.target]));
  for (const name of names) {
    const inflow = links.filter((link) => link.target === name).reduce((sum, link) => sum + link.value, 0);
    const outflow = links.filter((link) => link.source === name).reduce((sum, link) => sum + link.value, 0);
    if (inflow > 0 && outflow > 0 && !close(inflow, outflow)) return false;
  }
  return true;
}

export function isStructural(name: string) {
  return STRUCTURAL.has(name);
}
