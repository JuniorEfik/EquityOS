import { describe, expect, it } from "vitest";
import { fetchStockCollection, getNavStatus, parseStockAsset } from "@/lib/stocks";

const firstAddress = "0x0000000000000000000000000000000000000001";
const secondAddress = "0x0000000000000000000000000000000000000002";
const record = {
  contract_address: firstAddress,
  symbol: "TESTc",
  name: "Test Equity",
  decimals: 8,
  total_supply: 125.5,
  multiplier: 1.25,
  nav_price: 42.5,
  nav_price_updated_at: "2026-12-09T12:00:00Z",
};

describe("stock response parsing", () => {
  it("uses contract identity and preserves explicit zero supply", () => {
    const asset = parseStockAsset({ ...record, total_supply: undefined, nav_price: undefined, nav_price_updated_at: undefined });
    expect(asset.contractAddress).toBe(firstAddress);
    expect(asset.totalSupply).toBe(0);
    expect(asset.navPrice).toBeNull();
    expect(getNavStatus(asset)).toBe("unavailable");
  });

  it("rejects malformed identities and unsafe icon URLs", () => {
    expect(() => parseStockAsset({ ...record, contract_address: "not-an-address" })).toThrow();
    expect(parseStockAsset({ ...record, icon_url: "javascript:alert(1)" }).iconUrl).toBeNull();
  });

  it("distinguishes fresh, stale, missing, and future-dated NAV", () => {
    const now = Date.parse("2026-12-09T13:00:00Z");
    expect(getNavStatus(parseStockAsset(record), now)).toBe("fresh");
    expect(getNavStatus(parseStockAsset({ ...record, nav_price_updated_at: "2026-12-07T12:00:00Z" }), now)).toBe("stale");
    expect(getNavStatus(parseStockAsset({ ...record, nav_price_updated_at: "2026-12-09T14:00:00Z" }), now)).toBe("unavailable");
    expect(getNavStatus(parseStockAsset({ ...record, nav_price: 0 }), now)).toBe("unavailable");
  });
});

describe("stock pagination", () => {
  it("follows cursors and deduplicates by contract address", async () => {
    const requested: string[] = [];
    const collection = await fetchStockCollection(async (url) => {
      requested.push(url);
      if (!new URL(url).searchParams.has("page_token")) return { tokens: [record], next_page_token: "next" };
      return { tokens: [{ ...record, contract_address: secondAddress }, record] };
    });
    expect(requested).toHaveLength(2);
    expect(new URL(requested[1]).searchParams.get("page_token")).toBe("next");
    expect(collection.assets).toHaveLength(2);
  });

  it("rejects repeated cursors and malformed pages", async () => {
    await expect(fetchStockCollection(async () => ({ tokens: [], next_page_token: "same" }))).rejects.toThrow("repeated pagination cursor");
    await expect(fetchStockCollection(async () => ({}))).rejects.toThrow("invalid response");
  });
});
