import { z } from "zod";
import { companyIds, fiscalLabels, getCompany } from "@/lib/data/selectors";

const years = () => fiscalLabels();
const ids = () => companyIds();

export const valueModes = ["absolute", "normalized"] as const;
export const chartModes = ["flow", "profit"] as const;
export const compareModes = ["absolute", "per100", "percent", "growth"] as const;
export const historyMetrics = ["revenue", "netIncome", "grossMargin", "operatingMargin", "netMargin", "yoy"] as const;
export const sortKeys = ["revenue", "netIncome", "grossMargin", "operatingMargin", "netMargin", "yoy"] as const;

function yearSchema() {
  return z.coerce.number().refine((year) => years().includes(year));
}

function idSchema() {
  return z.string().refine((id) => ids().includes(id));
}

export function readParam(params: URLSearchParams, key: string) {
  const value = params.get(key);
  return value == null || value === "" ? undefined : value;
}

export function parseDirectory(params: URLSearchParams) {
  const invalid = new Set<string>();
  const q = readParam(params, "q") ?? "";
  const yearResult = yearSchema().safeParse(readParam(params, "year"));
  const sortResult = z.enum(sortKeys).safeParse(readParam(params, "sort"));
  const viewResult = z.enum(["grid", "table"]).safeParse(readParam(params, "view"));
  if (readParam(params, "year") && !yearResult.success) invalid.add("year");
  if (readParam(params, "sort") && !sortResult.success) invalid.add("sort");
  if (readParam(params, "view") && !viewResult.success) invalid.add("view");
  return {
    invalid: invalid.size > 0,
    value: {
      q,
      year: yearResult.success ? yearResult.data : undefined,
      sort: sortResult.success ? sortResult.data : "revenue",
      view: viewResult.success ? viewResult.data : "grid",
    },
  };
}

export function parseExplorer(params: URLSearchParams, companyId: string) {
  const company = getCompany(companyId);
  const allowed = new Set(company?.periods.map((period) => period.fiscalYear) ?? []);
  const invalid = new Set<string>();
  const yearRaw = readParam(params, "year");
  const year = yearRaw ? Number(yearRaw) : undefined;
  if (yearRaw && (!Number.isInteger(year) || !allowed.has(year!))) invalid.add("year");
  const modeRaw = readParam(params, "mode");
  const mode = z.enum(valueModes).safeParse(modeRaw);
  if (modeRaw && !mode.success) invalid.add("mode");
  const detailRaw = readParam(params, "detail");
  const detail = z.enum(["full", "simplified"]).safeParse(detailRaw);
  if (detailRaw && !detail.success) invalid.add("detail");
  const chartRaw = readParam(params, "chart");
  const chart = z.enum(chartModes).safeParse(chartRaw);
  if (chartRaw && !chart.success) invalid.add("chart");
  const profitRaw = readParam(params, "profit");
  const knownProfit = new Set(company?.periods.flatMap((period) => period.profitBreakdowns.map((view) => view.id)) ?? []);
  if (profitRaw && !knownProfit.has(profitRaw)) invalid.add("profit");
  return {
    invalid: invalid.size > 0,
    value: {
      year: yearRaw && !invalid.has("year") ? year : undefined,
      mode: mode.success ? mode.data : "absolute",
      detail: detail.success ? detail.data : "full",
      chart: chart.success ? chart.data : "flow",
      profit: profitRaw && knownProfit.has(profitRaw) ? profitRaw : undefined,
    },
  };
}

export function parseCompare(params: URLSearchParams) {
  const invalid = new Set<string>();
  const slots = ["a", "b", "c"] as const;
  const picked: { id?: string; year?: number }[] = [];
  const seen = new Set<string>();
  for (const slot of slots) {
    const idRaw = readParam(params, slot);
    const yearRaw = readParam(params, `${slot}y`);
    if (idRaw && !idSchema().safeParse(idRaw).success) invalid.add(slot);
    const year = yearRaw ? Number(yearRaw) : undefined;
    const company = idRaw ? getCompany(idRaw) : undefined;
    if (yearRaw && (!company || !company.periods.some((period) => period.fiscalYear === year))) invalid.add(`${slot}y`);
    if (idRaw && !invalid.has(slot)) {
      if (seen.has(idRaw)) invalid.add(slot);
      else {
        seen.add(idRaw);
        picked.push({ id: idRaw, year: yearRaw && !invalid.has(`${slot}y`) ? year : undefined });
      }
    }
  }
  const modeRaw = readParam(params, "mode");
  const mode = z.enum(compareModes).safeParse(modeRaw);
  if (modeRaw && !mode.success) invalid.add("mode");
  return { invalid: invalid.size > 0, value: { slots: picked, mode: mode.success ? mode.data : "absolute" } };
}

export function parseHistory(params: URLSearchParams) {
  const invalid = new Set<string>();
  const metricRaw = readParam(params, "metric");
  const metric = z.enum(historyMetrics).safeParse(metricRaw);
  if (metricRaw && !metric.success) invalid.add("metric");
  const yearRaw = readParam(params, "year");
  const year = yearSchema().safeParse(yearRaw);
  if (yearRaw && !year.success) invalid.add("year");
  const list = (readParam(params, "companies") ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const companies = list.filter((id) => idSchema().safeParse(id).success);
  if (companies.length !== list.length) invalid.add("companies");
  const focusRaw = readParam(params, "focus");
  if (focusRaw && !idSchema().safeParse(focusRaw).success) invalid.add("focus");
  return {
    invalid: invalid.size > 0,
    value: {
      metric: metric.success ? metric.data : "revenue",
      year: year.success ? year.data : undefined,
      companies,
      focus: focusRaw && !invalid.has("focus") ? focusRaw : undefined,
    },
  };
}

export function parseSimulator(params: URLSearchParams) {
  const invalid = new Set<string>();
  const companyRaw = readParam(params, "company");
  if (companyRaw && !idSchema().safeParse(companyRaw).success) invalid.add("company");
  const company = companyRaw && !invalid.has("company") ? companyRaw : undefined;
  const yearRaw = readParam(params, "year");
  const year = yearRaw ? Number(yearRaw) : undefined;
  const record = company ? getCompany(company) : undefined;
  if (yearRaw && (!record || !record.periods.some((period) => period.fiscalYear === year))) invalid.add("year");
  const factor = (key: string) => {
    const raw = readParam(params, key);
    if (!raw) return undefined;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 3) {
      invalid.add(key);
      return undefined;
    }
    return value;
  };
  const streams: Record<string, number> = {};
  const streamRaw = readParam(params, "streams");
  if (streamRaw) {
    for (const part of streamRaw.split(",")) {
      const [label, amount] = part.split(":");
      const value = Number(amount);
      if (!label || !Number.isFinite(value) || value < 0 || value > 3) invalid.add("streams");
      else streams[decodeURIComponent(label)] = value;
    }
  }
  return {
    invalid: invalid.size > 0,
    value: {
      company,
      year: yearRaw && !invalid.has("year") ? year : undefined,
      revenueFactor: factor("rf") ?? 1,
      expenseFactor: factor("ef") ?? 1,
      nonOperatingFactor: factor("nof") ?? null,
      taxFactor: factor("tf") ?? null,
      postTaxFactor: factor("ptf") ?? null,
      streamFactors: streams,
    },
  };
}

export function toQuery(entries: Record<string, string | number | null | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (value == null || value === "") continue;
    params.set(key, String(value));
  }
  return params;
}
