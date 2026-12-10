import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/stocks/route";

const mocks = vi.hoisted(() => ({ getStockCollection: vi.fn() }));

vi.mock("@/lib/server/stocks", () => ({ getStockCollection: mocks.getStockCollection }));

beforeEach(() => mocks.getStockCollection.mockReset());

describe("stock route refresh", () => {
  it("forces an upstream refresh for retry requests", async () => {
    mocks.getStockCollection.mockResolvedValue({ assets: [], fetchedAt: new Date().toISOString(), rejectedRecords: 0 });
    const response = await GET(new Request("http://localhost/api/stocks?refresh=1"));
    expect(mocks.getStockCollection).toHaveBeenCalledWith(true);
    expect(response.headers.get("Cache-Control")).toContain("max-age=30");
  });

  it("never caches a stale fallback response", async () => {
    mocks.getStockCollection.mockResolvedValue({ assets: [], fetchedAt: new Date().toISOString(), rejectedRecords: 0, servedFromStaleCache: true });
    const response = await GET(new Request("http://localhost/api/stocks"));
    expect(mocks.getStockCollection).toHaveBeenCalledWith(false);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
