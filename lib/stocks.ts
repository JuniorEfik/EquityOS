import { getAddress, type Address } from "viem";
import { NAV_STALE_AFTER_MS } from "@/lib/config";

export type StockAsset = {
  contractAddress: Address;
  symbol: string;
  name: string;
  description: string | null;
  decimals: number;
  iconUrl: string | null;
  totalSupply: number;
  isin: string | null;
  adgmIsin: string | null;
  multiplier: number | null;
  pausedFeatures: number[];
  navPrice: number | null;
  navUpdatedAt: string | null;
  firstMintDate: string | null;
};

export type StockCollection = {
  assets: StockAsset[];
  fetchedAt: string;
  rejectedRecords: number;
  servedFromStaleCache?: boolean;
};

export type NavStatus = "fresh" | "stale" | "unavailable";

type JsonFetcher = (url: string) => Promise<unknown>;

function optionalString(value: unknown, maxLength = 256) {
  return typeof value === "string" && value.length > 0 ? value.slice(0, maxLength) : null;
}

function optionalDate(value: unknown) {
  const date = optionalString(value, 64);
  return date && Number.isFinite(Date.parse(date)) ? date : null;
}

function optionalPositiveNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function parseStockAsset(value: unknown): StockAsset {
  if (!value || typeof value !== "object") throw new Error("Invalid stock record");
  const record = value as Record<string, unknown>;
  if (typeof record.contract_address !== "string" || typeof record.symbol !== "string" || typeof record.name !== "string") {
    throw new Error("Missing required stock identity");
  }
  if (!record.symbol.trim() || !record.name.trim() || !Number.isInteger(record.decimals) || (record.decimals as number) < 0 || (record.decimals as number) > 36) {
    throw new Error("Invalid stock metadata");
  }
  const totalSupply = record.total_supply === undefined ? 0 : record.total_supply;
  if (typeof totalSupply !== "number" || !Number.isFinite(totalSupply) || totalSupply < 0) throw new Error("Invalid stock supply");
  const pausedFeatures = Array.isArray(record.paused_features)
    ? record.paused_features.filter((feature): feature is number => Number.isInteger(feature) && (feature as number) >= 0 && (feature as number) <= 3)
    : [];
  let iconUrl: string | null = null;
  if (typeof record.icon_url === "string") {
    try {
      const url = new URL(record.icon_url);
      if (url.protocol === "https:") iconUrl = url.toString();
    } catch {
      iconUrl = null;
    }
  }
  return {
    contractAddress: getAddress(record.contract_address),
    symbol: record.symbol.slice(0, 32),
    name: record.name.slice(0, 256),
    description: optionalString(record.description, 20_000),
    decimals: record.decimals as number,
    iconUrl,
    totalSupply,
    isin: optionalString(record.isin, 32),
    adgmIsin: optionalString(record.adgm_isin, 32),
    multiplier: optionalPositiveNumber(record.multiplier),
    pausedFeatures,
    navPrice: optionalPositiveNumber(record.nav_price),
    navUpdatedAt: optionalDate(record.nav_price_updated_at),
    firstMintDate: optionalDate(record.first_mint_date),
  };
}

export function getNavStatus(asset: Pick<StockAsset, "navPrice" | "navUpdatedAt">, now = Date.now()): NavStatus {
  if (!asset.navPrice || !asset.navUpdatedAt) return "unavailable";
  const timestamp = Date.parse(asset.navUpdatedAt);
  if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > now + 5 * 60 * 1000) return "unavailable";
  return now - timestamp > NAV_STALE_AFTER_MS ? "stale" : "fresh";
}

export async function fetchStockCollection(
  fetcher: JsonFetcher,
  endpoint = "https://api.coinbase.com/v1/tokenized-stocks",
): Promise<StockCollection> {
  const assets = new Map<string, StockAsset>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  let rejectedRecords = 0;
  for (let page = 0; page < 100; page += 1) {
    const url = new URL(endpoint);
    url.searchParams.set("page_size", "500");
    url.searchParams.set("include_zero_supply", "true");
    if (cursor) url.searchParams.set("page_token", cursor);
    const payload = await fetcher(url.toString());
    if (!payload || typeof payload !== "object" || !Array.isArray((payload as { tokens?: unknown }).tokens)) {
      throw new Error("The stock service returned an invalid response.");
    }
    const response = payload as { tokens: unknown[]; next_page_token?: unknown };
    for (const item of response.tokens) {
      try {
        const asset = parseStockAsset(item);
        assets.set(asset.contractAddress.toLowerCase(), asset);
      } catch {
        rejectedRecords += 1;
      }
    }
    if (typeof response.next_page_token !== "string" || !response.next_page_token) break;
    if (cursors.has(response.next_page_token)) throw new Error("The stock service returned a repeated pagination cursor.");
    cursors.add(response.next_page_token);
    cursor = response.next_page_token;
    if (page === 99) throw new Error("The stock service exceeded the pagination safety limit.");
  }
  return { assets: [...assets.values()], fetchedAt: new Date().toISOString(), rejectedRecords };
}
