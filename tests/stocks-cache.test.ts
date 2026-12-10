import { describe, expect, it, vi } from "vitest";
import { getStockCollection } from "@/lib/server/stocks";

const mocks = vi.hoisted(() => ({ fetchStockCollection: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/stocks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stocks")>();
  return { ...actual, fetchStockCollection: mocks.fetchStockCollection };
});

describe("stock collection refresh", () => {
  it("bypasses a valid cache only when refresh is explicit", async () => {
    const first = { assets: [], fetchedAt: "2026-12-10T00:00:00.000Z", rejectedRecords: 0 };
    const second = { assets: [], fetchedAt: "2026-12-10T00:01:00.000Z", rejectedRecords: 0 };
    mocks.fetchStockCollection.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await expect(getStockCollection()).resolves.toBe(first);
    await expect(getStockCollection()).resolves.toBe(first);
    expect(mocks.fetchStockCollection).toHaveBeenCalledTimes(1);
    await expect(getStockCollection(true)).resolves.toBe(second);
    expect(mocks.fetchStockCollection).toHaveBeenCalledTimes(2);
  });
});
