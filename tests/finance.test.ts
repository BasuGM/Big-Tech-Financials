import { describe, expect, it } from "vitest";
import { getCompanies, getCompany, periodFor, defaultComparisonYear, coverage } from "@/lib/data/selectors";
import { dataset } from "@/lib/data/load";
import { validateDataset } from "@/lib/data/validate";
import { applyScenario, identityInput, sameStatement } from "@/lib/finance/scenario";
import { buildStatementGraph, prepareHistorical, prepareProfitGraph } from "@/lib/finance/flow";
import { concentration, rdExpense, revenueYoy, margins } from "@/lib/finance/metrics";
import { formatMillions, formatPer100, formatPercent } from "@/lib/finance/format";
import { parseExplorer, parseCompare } from "@/lib/routing/query";
import { columnStats } from "@/lib/finance/flow";
import { sharedPlotHeights } from "@/lib/charts/scale";

describe("dataset", () => {
  it("passes every arithmetic and Sankey check", () => {
    expect(validateDataset(dataset)).toEqual([]);
  });

  it("derives coverage instead of assuming a fixed roster", () => {
    const stats = coverage();
    expect(stats.companies).toBe(getCompanies().length);
    expect(stats.annualRecords).toBe(getCompanies().reduce((sum, company) => sum + company.periods.length, 0));
    expect(stats.companies).toBeGreaterThan(0);
  });

  it("picks the latest fiscal label shared by the most companies", () => {
    const year = defaultComparisonYear();
    const count = getCompanies().filter((company) => company.periods.some((period) => period.fiscalYear === year)).length;
    expect(count).toBe(getCompanies().length);
  });
});

describe("scenario", () => {
  const company = getCompanies()[0];
  const period = company.periods[0];

  it("reproduces the filing when every factor is unchanged", () => {
    const result = applyScenario(period, identityInput());
    expect(sameStatement(result.statement, period.incomeStatement)).toBe(true);
    expect(result.graph).not.toBeNull();
  });

  it("scales only positive revenue streams", () => {
    const hedging = getCompanies()
      .flatMap((item) => item.periods)
      .find((item) => item.revenueBreakdown.items.some((row) => row.amount < 0));
    expect(hedging).toBeTruthy();
    const result = applyScenario(hedging!, { ...identityInput(), revenueFactor: 1.1 });
    for (const item of hedging!.revenueBreakdown.items) {
      const next = result.revenueItems.find((row) => row.label === item.label);
      if (item.amount < 0) expect(next?.amount).toBeCloseTo(item.amount);
      else expect(next?.amount).toBeCloseTo(item.amount * 1.1);
    }
  });

  it("refuses a Sankey when a subtotal would be negative and keeps the numbers", () => {
    const result = applyScenario(period, { ...identityInput(), revenueFactor: 0.4, expenseFactor: 2 });
    expect(result.graph).toBeNull();
    expect(result.statement.grossProfit).toBeLessThan(0);
    expect(result.graphNote).toBeTruthy();
  });
});

describe("metrics", () => {
  it("formats large and small millions without dropping the sign", () => {
    expect(formatMillions(416161)).toMatch(/^\$\d/);
    expect(formatMillions(-321)).toBe("−$321M");
    expect(formatMillions(null)).toBe("N/A");
  });

  it("does not invent a year-over-year change without a prior fiscal year", () => {
    for (const company of getCompanies()) {
      const earliest = [...company.periods].sort((a, b) => a.fiscalYear - b.fiscalYear)[0];
      expect(revenueYoy(company, earliest.fiscalYear)).toBeNull();
    }
  });

  it("limits research and development to that exact line", () => {
    const missing = getCompanies().find((company) =>
      company.periods.every((period) => rdExpense(period) == null),
    );
    expect(missing).toBeTruthy();
    const present = getCompanies().find((company) => company.periods.some((period) => rdExpense(period) != null));
    expect(present).toBeTruthy();
  });

  it("measures concentration from the largest positive stream", () => {
    for (const company of getCompanies()) {
      for (const period of company.periods) {
        const top = concentration(period);
        expect(top).toBeTruthy();
        expect(top!.amount).toBeGreaterThan(0);
        expect(top!.share).toBeCloseTo((top!.amount / period.incomeStatement.revenue) * 100, 5);
      }
    }
  });

  it("recomputes margins from the income statement", () => {
    for (const company of getCompanies()) {
      for (const period of company.periods) {
        const ratios = margins(period);
        expect(ratios.net).toBeCloseTo((period.incomeStatement.netIncome / period.incomeStatement.revenue) * 100, 4);
      }
    }
  });
});

describe("flow scale", () => {
  it("gives comparable diagrams the same pixels per unit", () => {
    const graphs = getCompanies().slice(0, 3).map((company) => {
      const period = company.periods[0];
      return prepareHistorical(period, false);
    });
    const { heights, shared, pixelsPerUnit } = sharedPlotHeights(graphs.map(columnStats));
    expect(shared).toBe(true);
    expect(pixelsPerUnit).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBeLessThanOrEqual(640);
    expect(Math.max(...heights)).toBeGreaterThan(500);
  });

  it("builds a balanced graph for an unchanged statement", () => {
    const period = getCompanies()[0].periods[0];
    const graph = buildStatementGraph(period, {
      ...period.incomeStatement,
      revenueItems: period.revenueBreakdown.items,
      postTaxLabel: "Post-tax adjustment",
    });
    expect(graph).not.toBeNull();
    expect(graph!.links.every((link) => link.value >= 0)).toBe(true);
  });
});

describe("profit sources", () => {
  it("keeps three columns and does not clamp signed shares", () => {
    const meta = getCompany("meta");
    const period = meta ? periodFor(meta, 2025) : undefined;
    const view = period?.profitBreakdowns[0];
    expect(view).toBeTruthy();
    const graph = prepareProfitGraph(view!, period!.incomeStatement.revenue);
    expect(new Set(graph.nodes.map((node) => node.depth))).toEqual(new Set([0, 1, 2]));
    const apps = graph.nodes.find((node) => node.name === "Family of Apps");
    const labs = graph.nodes.find((node) => node.name === "Reality Labs");
    expect(apps?.signedShare).toBeGreaterThan(100);
    expect(labs?.signedShare).toBeLessThan(0);
    expect(apps?.signedShare).toBeCloseTo(view!.items.find((item) => item.label === "Family of Apps")!.signedShareOfConsolidatedProfitPct!, 4);
    expect(formatPercent(apps!.signedShare)).toBe("123.0%");
    expect(formatPercent(labs!.signedShare)).toBe("−23.0%");
    expect(formatPer100(132.4)).toBe("$132.4");
    expect(formatPer100(-4.6)).toBe("−$4.6");
  });

  it("routes Apple corporate costs out of the operating-profit pool", () => {
    const apple = getCompany("apple");
    const period = apple ? periodFor(apple, 2025) : undefined;
    const view = period?.profitBreakdowns.find((item) => item.id === "regional-operating-profit");
    const graph = prepareProfitGraph(view!, period!.incomeStatement.revenue);
    const corporate = graph.nodes.find((node) => node.name.startsWith("Corporate"));
    expect(corporate?.category).toBe("reconciliation");
    expect(corporate?.signedAmount).toBeLessThan(0);
    expect(graph.links.some((link) => link.source === "Positive profit contributions" && link.target === corporate?.name)).toBe(true);
    expect(view?.consolidatedProfit).toBe(period?.incomeStatement.operatingIncome);
  });

  it("marks Tesla's derived services gross profit", () => {
    const tesla = getCompany("tesla");
    const period = tesla ? periodFor(tesla, 2025) : undefined;
    const view = period?.profitBreakdowns.find((item) => item.id === "category-gross-profit");
    const graph = prepareProfitGraph(view!, period!.incomeStatement.revenue);
    expect(graph.nodes.find((node) => node.name === "Services and other")?.profitStatus).toBe("derived");
    expect(view?.profitMetric).toBe("grossProfit");
  });
});

describe("query", () => {
  it("drops an unknown company and an unknown mode", () => {
    const params = new URLSearchParams("year=1999&mode=nope&detail=full");
    const company = getCompanies()[0];
    const parsed = parseExplorer(params, company.id);
    expect(parsed.invalid).toBe(true);
    expect(parsed.value.year).toBeUndefined();
    expect(parsed.value.mode).toBe("absolute");
    expect(parsed.value.detail).toBe("full");
    expect(parsed.value.chart).toBe("flow");
  });

  it("drops an unknown chart and an unknown profit breakdown", () => {
    const company = getCompanies().find((item) => item.id === "apple");
    const parsed = parseExplorer(new URLSearchParams("chart=both&profit=nope"), company!.id);
    expect(parsed.invalid).toBe(true);
    expect(parsed.value.chart).toBe("flow");
    expect(parsed.value.profit).toBeUndefined();
    const kept = parseExplorer(new URLSearchParams("chart=profit&profit=products-services-gross-profit"), company!.id);
    expect(kept.invalid).toBe(false);
    expect(kept.value.chart).toBe("profit");
    expect(kept.value.profit).toBe("products-services-gross-profit");
  });

  it("rejects a duplicated comparison company", () => {
    const id = getCompanies()[0].id;
    const parsed = parseCompare(new URLSearchParams(`a=${id}&b=${id}`));
    expect(parsed.invalid).toBe(true);
    expect(parsed.value.slots).toHaveLength(1);
  });
});
