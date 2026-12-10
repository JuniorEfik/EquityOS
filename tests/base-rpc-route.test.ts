import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/base-rpc/route";

vi.mock("server-only", () => ({}));

const privateUrl = "https://rpc.example.test/v2/example-private-rpc-key";
const registry = "0x0000000000000000000000000000000000000001";
const upstream = vi.fn();

function request(method: string, params: unknown[] = []) {
  return new Request("https://equityos.example.test/api/base-rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

beforeEach(() => {
  upstream.mockReset();
  vi.stubGlobal("fetch", upstream);
  vi.stubEnv("RPC_URL", privateUrl);
  vi.stubEnv("NEXT_PUBLIC_REGISTRY_ADDRESS", registry);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Base RPC route", () => {
  it("uses the runtime RPC URL and returns just the JSON-RPC result", async () => {
    upstream.mockResolvedValue(Response.json({ jsonrpc: "2.0", id: 1, result: "0x2105", provider: privateUrl }));
    const response = await POST(request("eth_chainId"));
    expect(upstream).toHaveBeenCalledWith(privateUrl, expect.objectContaining({ method: "POST", redirect: "error" }));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ jsonrpc: "2.0", id: 1, result: "0x2105" });
  });

  it("rejects transaction broadcasts before contacting the upstream", async () => {
    const response = await POST(request("eth_sendRawTransaction", ["0x00"]));
    expect(await response.json()).toMatchObject({ error: { code: -32601 } });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("bounds log reads to the registry and a 2,000-block range", async () => {
    const filter = { address: registry, fromBlock: "0x1", toBlock: "0x7d0" };
    upstream.mockResolvedValue(Response.json({ jsonrpc: "2.0", id: 1, result: [] }));
    expect(await (await POST(request("eth_getLogs", [filter]))).json()).toMatchObject({ result: [] });
    for (const invalid of [{ ...filter, toBlock: "0x7d1" }, { ...filter, address: undefined }]) {
      expect(await (await POST(request("eth_getLogs", [invalid]))).json()).toMatchObject({ error: { code: -32602 } });
    }
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("keeps upstream details out of RPC errors and headers", async () => {
    upstream.mockResolvedValue(new Response(
      JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: privateUrl, data: privateUrl } }),
      { headers: { "X-Provider-Url": privateUrl } },
    ));
    const response = await POST(request("eth_blockNumber"));
    expect(response.headers.has("X-Provider-Url")).toBe(false);
    expect(await response.json()).toEqual({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "Base RPC rejected the request." } });
  });
});
