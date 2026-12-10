import "server-only";
import { BASE_CHAIN, getRegistryAddress, HISTORY_BLOCK_WINDOW } from "@/lib/config";

const MAX_REQUEST_BYTES = 16 * 1024;
const READ_METHODS = new Set([
  "eth_blockNumber",
  "eth_call",
  "eth_chainId",
  "eth_getBlockByHash",
  "eth_getBlockByNumber",
  "eth_getLogs",
  "eth_getTransactionByHash",
  "eth_getTransactionBySenderAndNonce",
  "eth_getTransactionReceipt",
]);

type RpcId = number | string;

function rpcResponse(body: object, status = 200) {
  return Response.json({ jsonrpc: "2.0", ...body }, { status, headers: { "Cache-Control": "no-store" } });
}

function rpcError(id: RpcId | null, code: number, message: string, status = 200) {
  return rpcResponse({ id, error: { code, message } }, status);
}

function isRecentRegistryFilter(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const { address, fromBlock, toBlock, blockHash } = value as Record<string, unknown>;
  const registry = getRegistryAddress();
  const blockNumber = /^0x[0-9a-f]{1,16}$/i;
  if (!registry || typeof address !== "string" || address.toLowerCase() !== registry.toLowerCase() || blockHash !== undefined) return false;
  if (typeof fromBlock !== "string" || typeof toBlock !== "string" || !blockNumber.test(fromBlock) || !blockNumber.test(toBlock)) return false;
  const range = BigInt(toBlock) - BigInt(fromBlock);
  return range >= 0n && range < HISTORY_BLOCK_WINDOW;
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return rpcError(null, -32600, "Expected an application/json request.", 415);
  }
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) {
    return rpcError(null, -32600, "RPC request is too large.", 413);
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > MAX_REQUEST_BYTES) return rpcError(null, -32600, "RPC request is too large.", 413);
    payload = JSON.parse(body);
  } catch {
    return rpcError(null, -32700, "Invalid JSON.", 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return rpcError(null, -32600, "Expected a single JSON-RPC request.", 400);
  }
  const { jsonrpc, id, method, params } = payload as Record<string, unknown>;
  if (jsonrpc !== "2.0" || !(typeof id === "string" || (typeof id === "number" && Number.isSafeInteger(id))) || typeof method !== "string") {
    return rpcError(null, -32600, "Invalid JSON-RPC request.", 400);
  }
  if (!READ_METHODS.has(method)) return rpcError(id, -32601, "RPC method is unavailable.");
  if (params !== undefined && !Array.isArray(params)) return rpcError(id, -32602, "Invalid RPC parameters.");
  if (method === "eth_getLogs" && (params?.length !== 1 || !isRecentRegistryFilter(params[0]))) {
    return rpcError(id, -32602, "Log requests require a bounded registry block range.");
  }

  try {
    const upstream = await fetch(process.env.RPC_URL || BASE_CHAIN.rpcUrls.default.http[0], {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc, id, method, params }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (upstream.ok) {
      const response = await upstream.json();
      if (response && typeof response === "object" && response.jsonrpc === "2.0" && response.id === id) {
        if (Number.isInteger(response.error?.code)) {
          return rpcError(id, response.error.code, "Base RPC rejected the request.");
        }
        if (Object.hasOwn(response, "result")) return rpcResponse({ id, result: response.result });
      }
    }
  } catch {
    // Provider errors can contain the upstream URL.
  }
  return rpcError(id, -32000, "Base RPC is temporarily unavailable.", 502);
}
