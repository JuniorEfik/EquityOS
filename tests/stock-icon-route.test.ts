import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/stock-icon/[hash]/route";

const mocks = vi.hoisted(() => ({ requestIcon: vi.fn() }));

vi.mock("@/lib/server/http", () => ({ requestIcon: mocks.requestIcon }));

const hash = "a".repeat(64);

beforeEach(() => mocks.requestIcon.mockReset());

describe("stock icon route", () => {
  it("serves validated Coinbase PNG data with explicit caching", async () => {
    const body = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    mocks.requestIcon.mockResolvedValue(body);
    const response = await GET(new Request(`http://localhost/api/stock-icon/${hash}`), { params: Promise.resolve({ hash }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toContain("stale-while-revalidate");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(body);
    expect(mocks.requestIcon).toHaveBeenCalledWith(`https://metadata.coinbase.com/equity_icons/${hash}.png`);
  });

  it("rejects malformed hashes without making an upstream request", async () => {
    const response = await GET(new Request("http://localhost/api/stock-icon/invalid"), { params: Promise.resolve({ hash: "invalid" }) });
    expect(response.status).toBe(400);
    expect(mocks.requestIcon).not.toHaveBeenCalled();
  });
});
