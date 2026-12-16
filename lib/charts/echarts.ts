"use client";

import * as echarts from "echarts/core";
import { BarChart, HeatmapChart, LineChart, SankeyChart, TreemapChart } from "echarts/charts";
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent, VisualMapComponent } from "echarts/components";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";

echarts.use([
  SankeyChart,
  BarChart,
  LineChart,
  TreemapChart,
  HeatmapChart,
  TooltipComponent,
  GridComponent,
  TitleComponent,
  LegendComponent,
  VisualMapComponent,
  CanvasRenderer,
  SVGRenderer,
]);

export { echarts };
export type { EChartsCoreOption };

function trigger(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export async function downloadChart(option: EChartsCoreOption, kind: "png" | "svg", filename: string) {
  const width = 1280;
  const height = 760;
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-12000px;top:0;width:${width}px;height:${height}px;background:#fff;`;
  document.body.appendChild(host);
  const chart = echarts.init(host, undefined, { renderer: kind === "svg" ? "svg" : "canvas", width, height });
  chart.setOption(option);
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  try {
    if (kind === "png") {
      const url = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#ffffff" });
      trigger(url, filename);
      return url.length > 32;
    }
    const svg = host.querySelector("svg");
    if (!svg) return false;
    if (!svg.getAttribute("xmlns")) svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    trigger(url, filename);
    return true;
  } finally {
    chart.dispose();
    host.remove();
  }
}
