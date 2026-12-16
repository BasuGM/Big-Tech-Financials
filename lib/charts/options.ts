import type { EChartsCoreOption } from "echarts/core";
import { SANKEY_NODE_GAP } from "@/lib/charts/scale";
import type { FlowGraph, FlowNode } from "@/lib/finance/flow";
import { formatMillions, formatPer100, formatPercent } from "@/lib/finance/format";
import { margin } from "@/lib/finance/metrics";

const REVENUE = ["#163a5f", "#1e4e7a", "#2c6494", "#3e7aad", "#5b93be", "#7aadc9", "#97c0d6"];
const EXPENSE = ["#3a4450", "#4e5966", "#5e6a78", "#6e7b89", "#8090a0", "#94a3b3"];

const PROFIT_SWATCHES = [
  { category: "profit", label: "Contribution", color: "#1f7a4d" },
  { category: "consolidated", label: "Consolidated profit", color: "#143d28" },
  { category: "loss", label: "Loss", color: "#9a3412" },
  { category: "reconciliation", label: "Reconciliation", color: "#6b5a45" },
] as const;

export function profitLegend(categories: string[]) {
  const present = new Set(categories);
  return PROFIT_SWATCHES.filter((item) => present.has(item.category)).map(({ label, color }) => ({ label, color }));
}

export function categoryColor(category: string, name: string, index: number) {
  const swatch = PROFIT_SWATCHES.find((item) => item.category === category);
  if (swatch) return swatch.color;
  if (category === "income") return "#0f6e6b";
  if (category === "subtotal") return "#243140";
  if (category === "revenue") return REVENUE[index % REVENUE.length];
  if (/loss|hedg|non-operating expense/i.test(name)) return "#9a3412";
  return EXPENSE[index % EXPENSE.length];
}

const NODE_GAP = SANKEY_NODE_GAP;

function profitReading(node: FlowNode | undefined, metric: string, fallback: number, normalized: boolean, revenue: number) {
  const dollars = formatMillions(node?.signedAmount ?? (normalized ? null : fallback));
  const per100 = node?.per100 ?? (normalized ? fallback : margin(fallback, revenue));
  const share = node?.signedShare == null ? "" : `<br/>${formatPercent(node.signedShare)} of consolidated ${metric}`;
  return `<b class="nums">${dollars}</b><br/>${formatPer100(per100)} per $100 of revenue${share}`;
}

function profitEndpoint(graph: FlowGraph, source?: string, target?: string) {
  const byName = new Map(graph.nodes.map((node) => [node.name, node]));
  const sourceNode = source ? byName.get(source) : undefined;
  const targetNode = target ? byName.get(target) : undefined;
  const item = (node: FlowNode | undefined) =>
    node?.contribution === "business" || node?.contribution === "loss" || node?.contribution === "reconciliation";
  if (item(sourceNode)) return sourceNode;
  if (item(targetNode)) return targetNode;
  if (targetNode?.contribution === "consolidated") return targetNode;
  if (sourceNode?.contribution === "consolidated") return sourceNode;
  return targetNode ?? sourceNode;
}

export function sankeyOption(graph: FlowGraph, args: {
  revenue: number;
  mode: "absolute" | "normalized";
  compact: boolean;
  plotHeight: number;
  title?: string;
  profitMetricLabel?: string;
}): EChartsCoreOption {
  const revenueNames = graph.nodes.filter((node) => node.category === "revenue").map((node) => node.name);
  const expenseNames = graph.nodes.filter((node) => node.category === "expense").map((node) => node.name);
  const labelWidth = 156;
  const money = (value: number) => (args.mode === "normalized" ? formatPer100(value) : formatMillions(value));
  const share = (value: number) => {
    const base = args.mode === "normalized" ? value : margin(value, args.revenue);
    return formatPercent(base);
  };

  return {
    animationDuration: 400,
    animationDurationUpdate: 400,
    title: args.title
      ? {
          text: args.title,
          left: 16,
          top: 12,
          textStyle: { fontFamily: "Manrope, sans-serif", fontSize: 16, fontWeight: 700, color: "#101214" },
        }
      : undefined,
    tooltip: {
      trigger: "item",
      backgroundColor: "#ffffff",
      borderColor: "#e6e8eb",
      borderWidth: 1,
      padding: [10, 12],
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif", color: "#292a2e", fontSize: 13 },
      formatter: (params: unknown) => {
        const row = params as {
          dataType?: string;
          name?: string;
          data?: { source?: string; target?: string; value?: number; name?: string };
          value?: number;
        };
        if (args.profitMetricLabel) {
          const normalized = args.mode === "normalized";
          if (row.dataType === "edge") {
            const value = Number(row.data?.value ?? row.value ?? 0);
            const node = profitEndpoint(graph, row.data?.source, row.data?.target);
            return `${row.data?.source} → ${row.data?.target}<br/>${profitReading(node, args.profitMetricLabel, value, normalized, args.revenue)}`;
          }
          const value = Number(row.value ?? 0);
          const node = graph.nodes.find((item) => item.name === row.name);
          return `${row.name}<br/>${profitReading(node, args.profitMetricLabel, value, normalized, args.revenue)}`;
        }
        if (row.dataType === "edge") {
          const value = Number(row.data?.value ?? row.value ?? 0);
          return `${row.data?.source} → ${row.data?.target}<br/><b class="nums">${money(value)}</b><br/>${share(value)} of revenue`;
        }
        const value = Number(row.value ?? 0);
        return `${row.name}<br/><b>${money(value)}</b><br/>${share(value)} of revenue`;
      },
    },
    series: [
      {
        type: "sankey",
        left: 8,
        right: args.compact ? 12 : labelWidth + 12,
        top: args.title ? 52 : 16,
        bottom: 16,
        nodeAlign: "left",
        nodeWidth: args.compact ? 14 : 16,
        nodeGap: NODE_GAP,
        layoutIterations: 0,
        draggable: false,
        emphasis: { focus: "adjacency" },
        data: graph.nodes.map((node) => {
          const show = !args.compact;
          return {
            name: node.name,
            depth: node.depth,
            itemStyle: {
              color: categoryColor(
                node.category,
                node.name,
                node.category === "revenue" ? revenueNames.indexOf(node.name) : expenseNames.indexOf(node.name),
              ),
              borderRadius: 2,
              borderWidth: 0,
            },
            label: {
              show,
              position: "right",
              distance: 10,
              color: "#101214",
              fontFamily: "DM Sans, sans-serif",
              fontSize: args.compact ? 11 : 12,
              lineHeight: 16,
              width: labelWidth - 12,
              overflow: "break",
              backgroundColor: "rgba(255,255,255,0.94)",
              padding: [3, 6],
              borderRadius: 6,
              borderColor: "#e6e8eb",
              borderWidth: 1,
            },
          };
        }),
        links: graph.links.map((link) => ({
          source: link.source,
          target: link.target,
          value: link.value,
        })),
        lineStyle: { color: "gradient", opacity: 0.42, curveness: 0.5 },
        label: { fontFamily: "DM Sans, sans-serif" },
      },
    ],
  };
}

export function horizontalBarOption(rows: { label: string; value: number; color?: string }[], unit: string): EChartsCoreOption {
  return {
    animationDuration: 300,
    grid: { left: 8, right: 72, top: 8, bottom: 8, containLabel: true },
    tooltip: {
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif", color: "#292a2e" },
    },
    xAxis: { type: "value", axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, name: unit, splitLine: { lineStyle: { color: "#eef0f2" } } },
    yAxis: {
      type: "category",
      data: rows.map((row) => row.label),
      inverse: true,
      axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#292a2e", width: 120, overflow: "truncate" },
      axisTick: { show: false },
      axisLine: { show: false },
    },
    series: [
      {
        type: "bar",
        data: rows.map((row) => ({ value: row.value, itemStyle: { color: row.color ?? "#163a5f", borderRadius: [0, 2, 2, 0] } })),
        barMaxWidth: 18,
      },
    ],
  };
}

export function lineOption(
  labels: string[],
  series: { name: string; data: (number | null)[]; color: string }[],
  unit: string,
): EChartsCoreOption {
  return {
    animationDuration: 300,
    color: series.map((item) => item.color),
    grid: { left: 16, right: 16, top: 36, bottom: 28, containLabel: true },
    legend: { top: 0, textStyle: { fontFamily: "DM Sans, sans-serif", color: "#292a2e" } },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif" },
    },
    xAxis: { type: "category", data: labels, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, axisTick: { show: false } },
    yAxis: { type: "value", name: unit, nameTextStyle: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, splitLine: { lineStyle: { color: "#eef0f2" } } },
    series: series.map((item) => ({
      name: item.name,
      type: "line",
      data: item.data,
      connectNulls: false,
      showSymbol: true,
      symbolSize: 7,
      lineStyle: { width: 2 },
    })),
  };
}

export function treemapOption(items: { label: string; amount: number }[]): EChartsCoreOption {
  return {
    tooltip: {
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif" },
      formatter: (params: unknown) => {
        const row = params as { name?: string; value?: number };
        return `${row.name}<br/>${formatMillions(Number(row.value ?? 0))}`;
      },
    },
    series: [
      {
        type: "treemap",
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        itemStyle: { borderColor: "#ffffff", borderWidth: 3, gapWidth: 3 },
        label: {
          fontFamily: "DM Sans, sans-serif",
          color: "#ffffff",
          fontSize: 13,
          lineHeight: 18,
          overflow: "break",
        },
        data: items.map((item, index) => ({
          name: item.label,
          value: item.amount,
          itemStyle: { color: REVENUE[index % REVENUE.length] },
        })),
      },
    ],
  };
}

export function heatmapOption(
  x: string[],
  y: string[],
  data: [number, number, number | null][],
  format: (value: number) => string = formatMillions,
): EChartsCoreOption {
  const values = data.map((row) => row[2]).filter((value): value is number => value != null);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  return {
    animationDuration: 300,
    grid: { left: 16, right: 16, top: 16, bottom: 48, containLabel: true },
    tooltip: {
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif" },
    },
    xAxis: { type: "category", data: x, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, axisTick: { show: false } },
    yAxis: { type: "category", data: y, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#292a2e" }, axisTick: { show: false } },
    visualMap: {
      min,
      max,
      orient: "horizontal",
      left: "center",
      bottom: 0,
      textStyle: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" },
      inRange: { color: ["#e7eef6", "#8fb4e4", "#1868db", "#163a5f"] },
    },
    series: [
      {
        type: "heatmap",
        data: data.map((row) => ({ value: row, itemStyle: row[2] == null ? { color: "#f0f1f2" } : undefined })),
        label: { show: true, fontFamily: "DM Sans, sans-serif", fontSize: 11, color: "#101214", formatter: (params: unknown) => {
          const value = (params as { value?: [number, number, number | null] }).value?.[2];
          return value == null ? "—" : format(value);
        } },
      },
    ],
  };
}

export function groupedBarOption(
  categories: string[],
  series: { name: string; data: number[]; color: string }[],
): EChartsCoreOption {
  return {
    animationDuration: 300,
    grid: { left: 16, right: 16, top: 36, bottom: 8, containLabel: true },
    legend: { top: 0, textStyle: { fontFamily: "DM Sans, sans-serif" } },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif" },
    },
    xAxis: { type: "category", data: categories, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" }, axisTick: { show: false } },
    yAxis: { type: "value", axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b", formatter: (value: number) => formatMillions(value) }, splitLine: { lineStyle: { color: "#eef0f2" } } },
    series: series.map((item) => ({
      name: item.name,
      type: "bar",
      data: item.data,
      itemStyle: { color: item.color, borderRadius: 2 },
      barMaxWidth: 28,
    })),
  };
}

export function stackedBarOption(labels: string[], series: { name: string; data: (number | null)[]; color: string }[]): EChartsCoreOption {
  return {
    animationDuration: 300,
    grid: { left: 16, right: 16, top: 36, bottom: 8, containLabel: true },
    legend: { top: 0, textStyle: { fontFamily: "DM Sans, sans-serif" } },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#fff",
      borderColor: "#e6e8eb",
      extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.08);",
      textStyle: { fontFamily: "DM Sans, sans-serif" },
    },
    xAxis: { type: "category", data: labels, axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b" } },
    yAxis: { type: "value", axisLabel: { fontFamily: "DM Sans, sans-serif", color: "#5c616b", formatter: (value: number) => formatMillions(value) }, splitLine: { lineStyle: { color: "#eef0f2" } } },
    series: series.map((item) => ({
      name: item.name,
      type: "bar",
      stack: "revenue",
      data: item.data,
      itemStyle: { color: item.color, borderRadius: 2 },
      barMaxWidth: 42,
    })),
  };
}
