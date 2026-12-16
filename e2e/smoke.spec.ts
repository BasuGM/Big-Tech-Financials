import { expect, test } from "@playwright/test";
import { sitePath } from "../lib/paths";

const companies = ["apple", "microsoft", "alphabet", "amazon", "meta", "nvidia", "tesla"];

test("static routes render the included companies", async ({ page }) => {
  const outside: string[] = [];
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (text.includes("404") || text.includes("ERR_CONNECTION_RESET")) return;
    failures.push(text);
  });
  page.on("request", (request) => {
    const host = new URL(request.url()).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") outside.push(request.url());
  });

  for (const path of ["/", "/companies/", "/compare/", "/history/", "/simulator/", "/learn/"]) {
    const response = await page.goto(sitePath(path));
    expect(response?.ok(), path).toBeTruthy();
  }
  await expect(page.getByRole("heading", { name: "How the money moves" })).toBeVisible();

  for (const id of companies) {
    const response = await page.goto(sitePath(`/companies/${id}/`));
    expect(response?.ok(), id).toBeTruthy();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  const missing = await page.goto(sitePath("/companies/not-a-company/"));
  expect(missing?.status()).toBe(404);

  expect(outside).toEqual([]);
  expect(failures).toEqual([]);
});

test("search, compare, history, simulator, and quiz respond", async ({ page }) => {
  await page.goto(sitePath("/companies/"));
  await page.getByPlaceholder("Search name or ticker").fill("nvda");
  await expect(page.getByRole("link", { name: /NVIDIA/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Apple/ })).toHaveCount(0);

  await page.goto(sitePath("/compare/?a=amazon&b=tesla&year=2025"));
  await expect(page.getByText("Flow thickness uses one shared scale")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Amazon" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tesla" }).first()).toBeVisible();

  await page.goto(sitePath("/history/"));
  const year = page.locator("p.font-display").filter({ hasText: /^FY20/ });
  await expect(year).toHaveText("FY2025");
  await page.getByRole("button", { name: "Forward" }).click();
  await expect(year).toHaveText("FY2026");

  await page.goto(sitePath("/simulator/"));
  await page.getByRole("button", { name: "Revenue +10%" }).click();
  await expect(page.getByText("1.10×").first()).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText("1.00×").first()).toBeVisible();

  await page.goto(sitePath("/learn/"));
  await page.getByRole("button", { name: "NVIDIA", exact: true }).click();
  await expect(page.getByText("That’s the record in this dataset")).toBeVisible();
});

test("PNG and SVG exports download from a company page", async ({ page }) => {
  await page.goto(sitePath("/companies/apple/?year=2025"));
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG" }).click();
  const pngFile = await png;
  expect(pngFile.suggestedFilename()).toMatch(/apple.*\.png$/);
  expect(Buffer.concat(await readable(await pngFile.createReadStream())).length).toBeGreaterThan(1000);

  const svg = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG" }).click();
  const svgFile = await svg;
  expect(svgFile.suggestedFilename()).toMatch(/apple.*\.svg$/);
  const body = Buffer.concat(await readable(await svgFile.createReadStream()));
  const text = body.toString("utf8");
  expect(text).toContain("<svg");
  expect(text).toContain("Apple");
  expect(text).toContain("FY2025");
});

test("profit sources share the anatomy chart", async ({ page }) => {
  await page.goto(sitePath("/companies/apple/?year=2025"));
  const chart = page.getByRole("img", { name: /revenue flow Sankey/ });
  const before = await chart.boundingBox();
  await page.getByRole("radio", { name: "Profit Sources" }).check();
  await expect(page.getByRole("radio", { name: "Profit Sources" })).toBeChecked();
  await expect(page.getByText("Operating profit", { exact: true })).toBeVisible();
  const profitChart = page.getByRole("img", { name: /operating profit Sankey/ });
  const after = await profitChart.boundingBox();
  expect(after?.height).toBe(before?.height);
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1);

  await page.getByLabel("Profit classification").click();
  await page.getByRole("option", { name: "Gross profit by Products and Services" }).click();
  await expect(page.getByText("Gross profit", { exact: true })).toBeVisible();
  const gross = page.getByRole("img", { name: /gross profit Sankey/ });
  const grossBox = await gross.boundingBox();
  expect(grossBox?.height).toBe(before?.height);

  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG" }).click();
  const file = await png;
  expect(file.suggestedFilename()).toMatch(/apple-fy2025-gross-profit-product-and-service-groups/);

  await page.goto(sitePath("/companies/meta/?year=2025&chart=profit"));
  await page.getByRole("option", { name: "Family of Apps" }).click();
  const reading = page.locator("p").filter({ hasText: "Family of Apps" }).last();
  await expect(reading).toContainText("per $100 of revenue");
  await expect(reading).toContainText("of consolidated operating profit");
  await expect(reading).toContainText("123.0%");

  await page.goto(sitePath("/companies/microsoft/?year=2025&chart=profit"));
  await expect(page.getByLabel("Profit classification")).toHaveCount(0);
  await expect(page.getByText("Operating profit", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sitePath("/companies/tesla/?year=2025&chart=profit"));
  await expect(page.getByText("Gross profit", { exact: true })).toBeVisible();
  await page.getByRole("option", { name: /Services and other/ }).click();
  await expect(page.getByText("Derived").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
});

test("the mobile menu opens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(sitePath("/"));
  await expect(page.getByText("Names are listed under the diagram")).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Learn" })).toBeVisible();
});

async function readable(stream: NodeJS.ReadableStream) {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return chunks;
}
