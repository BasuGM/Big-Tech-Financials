"use client";

import { useMemo, useState } from "react";
import { Chart } from "@/components/charts/Chart";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { downloadChart } from "@/lib/charts/echarts";
import { sankeyOption } from "@/lib/charts/options";
import { formatMillions, formatPer100, formatPercent } from "@/lib/finance/format";
import { nodeValue, type FlowGraph, type FlowNode } from "@/lib/finance/flow";
import { margin } from "@/lib/finance/metrics";
import { useCompact } from "@/lib/use-compact";

const revenueLegend = [
  { label: "Revenue", color: "#163a5f" },
  { label: "Expense", color: "#3a4450" },
  { label: "Profit", color: "#1f7a4d" },
  { label: "Other income", color: "#0f6e6b" },
];

export function SankeyPanel({
  graph,
  revenue,
  mode,
  label,
  exportTitle,
  height,
  showExport = false,
  showNodes = false,
  allowFullscreen = false,
  legend = revenueLegend,
  profitMetricLabel,
}: {
  graph: FlowGraph;
  revenue: number;
  mode: "absolute" | "normalized";
  label: string;
  exportTitle: string;
  height: number;
  showExport?: boolean;
  showNodes?: boolean;
  allowFullscreen?: boolean;
  legend?: { label: string; color: string }[];
  profitMetricLabel?: string;
}) {
  const compact = useCompact();
  const [selected, setSelected] = useState("");
  const [open, setOpen] = useState(false);
  const active = graph.nodes.find((node) => node.name === selected) ?? graph.nodes[0];
  const option = useMemo(
    () => sankeyOption(graph, { revenue, mode, compact, plotHeight: Math.max(height - 32, 240), title: undefined, profitMetricLabel }),
    [graph, revenue, mode, compact, height, profitMetricLabel],
  );
  const amount = active ? nodeValue(graph, active.name) : 0;
  const money = mode === "normalized" ? formatPer100(amount) : formatMillions(amount);
  const share = mode === "normalized" ? formatPercent(amount) : formatPercent(margin(amount, revenue));

  async function exportAs(kind: "png" | "svg") {
    const titled = sankeyOption(graph, { revenue, mode, compact: false, plotHeight: 692, title: exportTitle, profitMetricLabel });
    const slug = exportTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await downloadChart(titled, kind, `${slug}.${kind}`);
  }

  return (
    <div>
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {legend.map((item) => (
            <li key={item.label} className="meta flex items-center gap-2">
              <span className="size-2.5 rounded-[2px]" style={{ background: item.color }} />
              {item.label}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          {allowFullscreen ? (
            <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
              Expand
            </Button>
          ) : null}
          {showExport ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => exportAs("png")}>
                PNG
              </Button>
              <Button variant="ghost" size="sm" onClick={() => exportAs("svg")}>
                SVG
              </Button>
            </>
          ) : null}
        </div>
      </div>
      <Chart
        option={option}
        height={height}
        label={label}
        onItemClick={(payload) => {
          if (payload.dataType === "node" && payload.name) setSelected(payload.name);
          if (payload.dataType === "edge" && payload.data?.source) setSelected(payload.data.source);
        }}
      />
      {compact ? (
        <p className="meta mt-3">Names are listed under the diagram on a narrow screen. Tap a band to read its amount.</p>
      ) : null}
      {active ? (
        <p className="mt-4 min-h-6 text-sm leading-6 text-body">
          <NodeReading node={active} money={money} share={share} profitMetricLabel={profitMetricLabel} />
        </p>
      ) : (
        <p className="mt-4 min-h-6" />
      )}
      {showNodes ? (
        <div className="mt-4 flex flex-wrap gap-2" role="listbox" aria-label="Flow nodes">
          {graph.nodes.map((node) => {
            const pressed = node.name === active?.name;
            return (
              <button
                key={node.name}
                type="button"
                role="option"
                aria-selected={pressed}
                onClick={() => setSelected(node.name)}
                className={`rounded-full px-3 py-1.5 text-sm transition-colors duration-200 ${
                  pressed ? "bg-secondary font-bold text-heading" : "bg-surface text-body hover:bg-[#e4e6e9]"
                }`}
              >
                {node.name}
                {node.profitStatus === "derived" ? <span className="font-normal text-muted"> · Derived</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
      <details className="mt-5 border-t border-line pt-4">
        <summary className="cursor-pointer text-sm text-heading">View the flows as a table</summary>
        <div className="mt-4 overflow-x-auto">
          <table className={`w-full text-left text-sm ${profitMetricLabel ? "min-w-[44rem]" : "min-w-[32rem]"}`}>
            <caption className={profitMetricLabel ? "mb-3 text-left text-sm leading-6 text-body" : "sr-only"}>
              {profitMetricLabel
                ? `Per $100 of revenue divides the signed contribution by consolidated revenue. Signed share divides that same contribution by consolidated ${profitMetricLabel}. Neither figure is capped at 100%.`
                : label}
            </caption>
            <thead className="meta">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 font-normal">From</th>
                <th className="py-2 pr-4 font-normal">To</th>
                <th className="py-2 pr-4 text-right font-normal">Amount</th>
                {profitMetricLabel ? (
                  <>
                    <th className="py-2 pr-4 text-right font-normal">Per $100 of revenue</th>
                    <th className="py-2 text-right font-normal">Signed share of {profitMetricLabel}</th>
                  </>
                ) : (
                  <th className="py-2 text-right font-normal">Share of revenue</th>
                )}
              </tr>
            </thead>
            <tbody>
              {graph.links.map((link) => (
                <tr key={`${link.source}-${link.target}`} className="border-b border-line/80">
                  <td className="py-2.5 pr-4">{link.source}</td>
                  <td className="py-2.5 pr-4">{link.target}</td>
                  <td className="nums py-2.5 pr-4 text-right">
                    {profitMetricLabel
                      ? formatMillions(link.signedAmount)
                      : mode === "normalized"
                        ? formatPer100(link.value)
                        : formatMillions(link.value)}
                  </td>
                  {profitMetricLabel ? (
                    <>
                      <td className="nums py-2.5 pr-4 text-right">{formatPer100(link.per100)}</td>
                      <td className="nums py-2.5 text-right">{formatPercent(link.signedShare)}</td>
                    </>
                  ) : (
                    <td className="nums py-2.5 text-right">
                      {mode === "normalized" ? formatPercent(link.value) : formatPercent(margin(link.value, revenue))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="h-[min(900px,calc(100%-2rem))] w-[min(1180px,calc(100%-2rem))] max-w-none overflow-auto rounded-[8px] bg-white p-6 shadow-[var(--shadow-dialog)] sm:max-w-none">
          <DialogTitle className="font-display text-[1.375rem] leading-[1.25]">{exportTitle}</DialogTitle>
          <div className="mt-4">
            <Chart option={option} height={Math.max(height, 560)} label={label} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NodeReading({
  node,
  money,
  share,
  profitMetricLabel,
}: {
  node: FlowNode;
  money: string;
  share: string;
  profitMetricLabel?: string;
}) {
  if (!profitMetricLabel) {
    return (
      <>
        <span className="font-bold text-heading">{node.name}</span>
        <span className="nums"> · {money}</span>
        <span> · {share} of revenue</span>
      </>
    );
  }
  const status = node.profitStatus && node.profitStatus !== "reported" ? (node.profitStatus === "derived" ? "Derived" : node.profitStatus) : null;
  return (
    <>
      <span className="font-bold text-heading">{node.name}</span>
      {status ? <span> · {status}</span> : null}
      <span className="nums"> · {formatMillions(node.signedAmount)}</span>
      <span className="nums"> · {formatPer100(node.per100)} per $100 of revenue</span>
      <span className="nums"> · {formatPercent(node.signedShare)} of consolidated {profitMetricLabel}</span>
    </>
  );
}
