import { z } from "zod";

const finite = z.number().finite();

export const sourceSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  type: z.string().min(1),
  sections: z.array(z.string()).optional(),
});

export const expenseSchema = z.object({
  label: z.string().min(1),
  amount: finite,
});

export const incomeStatementSchema = z.object({
  revenue: finite,
  costOfRevenue: finite,
  grossProfit: finite,
  operatingExpenses: z.array(expenseSchema),
  operatingIncome: finite,
  nonOperatingIncomeNet: finite,
  pretaxIncome: finite,
  incomeTaxExpense: finite,
  postTaxAdjustmentsNet: finite,
  netIncome: finite,
  netIncomeAttributableToParent: finite.nullable(),
});

export const revenueBreakdownSchema = z.object({
  classification: z.string().min(1),
  items: z.array(z.object({ label: z.string().min(1), amount: finite })).min(1),
});

export const segmentSchema = z.object({
  label: z.string().min(1),
  revenue: finite.nullable(),
  operatingIncome: finite,
  isReconciliation: z.boolean(),
});

export const sankeySchema = z.object({
  nodes: z.array(z.object({ name: z.string().min(1), category: z.string().min(1) })).min(1),
  links: z
    .array(
      z.object({
        source: z.string().min(1),
        target: z.string().min(1),
        value: finite.nonnegative(),
      }),
    )
    .min(1),
});

export const profitItemSchema = z.object({
  label: z.string().min(1),
  revenue: finite.nullable(),
  profit: finite,
  isReconciliation: z.boolean(),
  profitStatus: z.string().min(1),
  marginPct: finite.nullable(),
  shareOfPositiveProfitPct: finite.nullable(),
  signedShareOfConsolidatedProfitPct: finite.nullable(),
});

export const profitBreakdownSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  profitMetric: z.enum(["grossProfit", "operatingIncome"]),
  classification: z.string().min(1),
  sourceIds: z.array(z.string().min(1)).min(1),
  sourceSection: z.string().min(1),
  items: z.array(profitItemSchema).min(1),
  totalPositiveProfit: finite,
  totalLossesAndNegativeAdjustments: finite.nonnegative(),
  consolidatedProfit: finite,
  notes: z.array(z.string()),
  sankey: z.object({
    nodes: z.array(z.object({ name: z.string().min(1), role: z.string().min(1) })).min(1),
    links: z
      .array(
        z.object({
          source: z.string().min(1),
          target: z.string().min(1),
          value: finite.nonnegative(),
        }),
      )
      .min(1),
  }),
  validation: z.record(z.string(), z.boolean()).optional(),
});

export const periodSchema = z.object({
  fiscalYear: z.number().int(),
  periodType: z.string().min(1),
  periodEnd: z.string().min(1),
  sourceIds: z.array(z.string().min(1)).min(1),
  incomeStatement: incomeStatementSchema,
  revenueBreakdown: revenueBreakdownSchema,
  operatingSegments: z.array(segmentSchema).nullable(),
  derivedMetrics: z
    .object({
      grossMarginPct: finite,
      operatingMarginPct: finite,
      netMarginPct: finite,
    })
    .optional(),
  sankey: sankeySchema,
  validation: z.record(z.string(), z.boolean()).optional(),
  profitBreakdowns: z.array(profitBreakdownSchema).min(1),
});

export const companySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ticker: z.string().min(1),
  sources: z.array(sourceSchema).min(1),
  notes: z.array(z.string()),
  periods: z.array(periodSchema).min(1),
});

export const datasetSchema = z.object({
  schemaVersion: z.string().min(1),
  project: z.string().min(1),
  datasetType: z.string().min(1),
  compiledOn: z.string().min(1),
  currency: z.string().min(1),
  unit: z.string().min(1),
  scope: z.object({
    companies: z.number().int().nonnegative(),
    annualRecords: z.number().int().nonnegative(),
    quarterlyRecords: z.number().int().nonnegative(),
    description: z.string(),
    profitBreakdownViews: z.number().int().nonnegative(),
    profitCoveredAnnualRecords: z.number().int().nonnegative(),
  }),
  methodology: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  companies: z.array(companySchema).min(1),
});

export type Dataset = z.infer<typeof datasetSchema>;
export type Company = z.infer<typeof companySchema>;
export type Period = z.infer<typeof periodSchema>;
export type IncomeStatement = z.infer<typeof incomeStatementSchema>;
export type SankeyLink = Period["sankey"]["links"][number];
export type SankeyNode = Period["sankey"]["nodes"][number];
export type Segment = z.infer<typeof segmentSchema>;
export type ProfitBreakdown = z.infer<typeof profitBreakdownSchema>;
