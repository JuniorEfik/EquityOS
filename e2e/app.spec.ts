import { expect, test } from "@playwright/test";

const fixtureAssets = [
  { contractAddress: "0x0000000000000000000000000000000000000001", symbol: "ALPHAc", name: "Alpha Infrastructure", description: null, decimals: 8, iconUrl: null, totalSupply: 100, isin: null, adgmIsin: null, multiplier: 1, pausedFeatures: [], navPrice: null, navUpdatedAt: null, firstMintDate: null },
  { contractAddress: "0x0000000000000000000000000000000000000002", symbol: "BETAc", name: "Beta Robotics", description: null, decimals: 8, iconUrl: null, totalSupply: 100, isin: null, adgmIsin: null, multiplier: 1, pausedFeatures: [], navPrice: null, navUpdatedAt: null, firstMintDate: null },
];

test("landing presents the product without fabricated activity", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Build your own market/ })).toBeVisible();
  await expect(page.getByText("Non-custodial by design")).toBeVisible();
  await expect(page.getByText("Illustrative draft · not published")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("landing.png"), fullPage: true });
});

test("live stock discovery searches by contract and opens its asset @live", async ({ page, request }, testInfo) => {
  const response = await request.get("/api/stocks");
  expect(response.ok()).toBeTruthy();
  const collection = await response.json();
  expect(collection.assets.length).toBeGreaterThan(0);
  expect(collection.servedFromStaleCache).not.toBe(true);
  const asset = collection.assets[0];
  await page.goto("/stocks");
  await page.getByPlaceholder("Search name, symbol, or contract address").fill(asset.contractAddress);
  await expect(page.getByText(asset.name, { exact: true })).toBeVisible({ timeout: 45_000 });
  if (asset.iconUrl) {
    const icon = page.locator("tbody img").first();
    await expect(icon).toBeVisible();
    await expect.poll(() => icon.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath("stock-discovery.png"), fullPage: true });
  await page.locator("a").filter({ hasText: asset.name }).first().click();
  await expect(page.getByRole("heading", { name: asset.symbol, exact: true })).toBeVisible();
  await expect(page.getByText(asset.contractAddress, { exact: true })).toBeVisible();
  await expect(page.getByText("Total-return reference only. Not a quote, market price, or trading service.")).toBeVisible();
});

test("live builder creates and restores a valid local draft without broadcasting @live", async ({ page, request }) => {
  const response = await request.get("/api/stocks");
  expect(response.ok()).toBeTruthy();
  const collection = await response.json();
  expect(collection.assets.length).toBeGreaterThan(1);
  const [first, second] = collection.assets;
  await page.goto("/create");
  await page.getByPlaceholder("e.g. AI Infrastructure Index").fill("E2E AI Infrastructure");
  await page.getByRole("button", { name: /Select your first constituent/ }).click();
  await page.getByPlaceholder("Search supported assets").fill(first.contractAddress);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel(`Allocation for ${first.symbol}`).fill("60");
  await page.getByRole("button", { name: "Add stock", exact: true }).click();
  await page.getByPlaceholder("Search supported assets").fill(second.contractAddress);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel(`Allocation for ${second.symbol}`).fill("40");
  await expect(page.getByText("Ready: allocations total exactly 100%.")).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.reload();
  await expect(page.getByPlaceholder("e.g. AI Infrastructure Index")).toHaveValue("E2E AI Infrastructure");
  await expect(page.getByLabel(`Allocation for ${first.symbol}`)).toHaveValue("60");
  await expect(page.getByText("Registry not configured.")).toBeVisible();
});

test("failed stock requests show an honest error and no replacement prices", async ({ page }) => {
  await page.route("**/api/stocks", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Unavailable" }) }));
  await page.goto("/stocks");
  await expect(page.getByRole("alert").filter({ hasText: "couldn’t load live stock data" })).toBeVisible();
  await expect(page.getByText("No substitute prices or assets are shown.")).toBeVisible();
});

test("navigation and builder stay within the viewport @responsive", async ({ page }, testInfo) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  if (page.viewportSize()!.width < 640) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await expect(page.getByRole("link", { name: "Stock Discovery", exact: true })).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath("responsive-landing.png"), fullPage: true });
  await page.route("**/api/stocks", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ assets: fixtureAssets, fetchedAt: new Date().toISOString(), rejectedRecords: 0 }) }));
  await page.goto("/create");
  await page.getByRole("button", { name: /Select your first constituent/ }).click();
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await expect(page.getByLabel("Allocation for ALPHAc")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("responsive-builder.png"), fullPage: true });
});
