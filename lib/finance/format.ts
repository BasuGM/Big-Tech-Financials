const YEAR_SECONDS = 365 * 24 * 60 * 60;

export function formatMillions(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "N/A";
  const sign = value < 0 ? "−" : "";
  const absolute = Math.abs(value);
  if (absolute >= 1000) {
    const billions = absolute / 1000;
    const digits = billions >= 100 ? 1 : 2;
    return `${sign}$${trim(billions, digits)}B`;
  }
  const digits = absolute >= 100 ? 0 : absolute >= 10 ? 1 : 2;
  return `${sign}$${trim(absolute, digits)}M`;
}

export function formatExactMillions(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "N/A";
  const sign = value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatPer100(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "N/A";
  const sign = value < 0 ? "−" : "";
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}`;
}

export function formatPercent(value: number | null | undefined, signed = false): string {
  if (value == null || !Number.isFinite(value)) return "N/A";
  const absolute = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (!signed) return `${value < 0 ? "−" : ""}${absolute}%`;
  if (value > 0) return `+${absolute}%`;
  if (value < 0) return `−${absolute}%`;
  return "0.0%";
}

export function formatPerSecond(millions: number | null | undefined): string {
  if (millions == null || !Number.isFinite(millions)) return "N/A";
  const dollars = (millions * 1_000_000) / YEAR_SECONDS;
  const sign = dollars < 0 ? "−" : "";
  const absolute = Math.abs(dollars);
  const digits = absolute >= 100 ? 0 : absolute >= 10 ? 1 : 2;
  return `${sign}$${absolute.toLocaleString("en-US", { maximumFractionDigits: digits })} per second`;
}

export function formatPeriodEnd(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatFiscal(year: number) {
  return `FY${year}`;
}

export function classificationLabel(classification: string) {
  const known: Record<string, string> = {
    product_and_service_categories: "product and service categories",
    product_and_service_groups: "product and service groups",
    operating_segments: "operating segments",
    reportable_segments: "reportable segments",
    geographic_reportable_segments: "geographic reportable segments",
    segments_with_hedging_adjustment: "segments with a hedging adjustment",
    sales_categories: "sales categories",
    end_markets: "end markets",
    revenue_categories: "revenue categories",
  };
  return known[classification] ?? classification.replaceAll("_", " ");
}

export function humanizeKey(key: string) {
  const spaced = key.replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function trim(value: number, digits: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export { YEAR_SECONDS };
