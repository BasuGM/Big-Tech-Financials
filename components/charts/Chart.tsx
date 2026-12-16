"use client";

import { useEffect, useRef } from "react";
import { echarts, type EChartsCoreOption } from "@/lib/charts/echarts";

type ClickPayload = {
  dataType?: string;
  name?: string;
  value?: number;
  data?: { source?: string; target?: string; value?: number; name?: string };
};

export function Chart({
  option,
  height,
  label,
  onItemClick,
}: {
  option: EChartsCoreOption;
  height: number;
  label: string;
  onItemClick?: (payload: ClickPayload) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof echarts.init> | null>(null);
  const optionRef = useRef(option);
  const click = useRef(onItemClick);

  useEffect(() => {
    optionRef.current = option;
  }, [option]);

  useEffect(() => {
    click.current = onItemClick;
  }, [onItemClick]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const instance = echarts.init(node, undefined, { renderer: "canvas" });
    chart.current = instance;
    const paint = () => {
      if (node.clientWidth < 20) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      instance.resize({ width: node.clientWidth, height: node.clientHeight });
      instance.setOption({ ...optionRef.current, animation: !reduced }, { notMerge: true });
    };
    const onClick = (payload: unknown) => click.current?.(payload as ClickPayload);
    instance.on("click", onClick);
    const observer = new ResizeObserver(() => paint());
    observer.observe(node);
    paint();
    return () => {
      observer.disconnect();
      instance.off("click", onClick);
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    const node = host.current;
    const instance = chart.current;
    if (!node || !instance || node.clientWidth < 20) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    instance.resize({ width: node.clientWidth, height: node.clientHeight });
    instance.setOption({ ...option, animation: !reduced }, { notMerge: true });
  }, [option, height]);

  return <div ref={host} style={{ height }} className="w-full min-w-0" role="img" aria-label={label} />;
}
