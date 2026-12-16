import raw from "@/BigTechFinancials-reference.json";
import { datasetSchema, type Dataset } from "@/lib/data/schema";
import { validateDataset } from "@/lib/data/validate";

const parsed = datasetSchema.parse(raw);
const errors = validateDataset(parsed);

if (errors.length > 0) {
  throw new Error(
    `BigTechFinancials-reference.json failed validation:\n${errors.map((error) => `- ${error}`).join("\n")}`,
  );
}

export const dataset: Dataset = parsed;
