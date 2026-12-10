import "server-only";
import { fetchStockCollection, type StockCollection } from "@/lib/stocks";
import { requestJson } from "@/lib/server/http";

let cache: { value: StockCollection; expiresAt: number } | null = null;
let pending: Promise<StockCollection> | null = null;

export async function getStockCollection(forceRefresh = false): Promise<StockCollection> {
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) return cache.value;
  if (pending) return pending;
  pending = fetchStockCollection(requestJson, process.env.TOKENIZED_STOCKS_API_URL || undefined)
    .then((value) => {
      cache = { value, expiresAt: Date.now() + 60_000 };
      return value;
    })
    .catch((error) => {
      if (cache && Date.now() - Date.parse(cache.value.fetchedAt) < 15 * 60_000) return { ...cache.value, servedFromStaleCache: true };
      throw error;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
