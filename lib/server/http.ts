import dns from "node:dns";
import type { IncomingMessage } from "node:http";
import https, { type RequestOptions } from "node:https";

const MAX_RESPONSE_BYTES = 12 * 1024 * 1024;
const MAX_ICON_RESPONSE_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DNS_FALLBACK_HOSTS = new Set(["api.coinbase.com", "metadata.coinbase.com"]);
const DNS_CACHE_TTL_MS = 5 * 60 * 1000;
const dnsCache = new Map<string, { address: string; expiresAt: number }>();
const pendingDnsResolutions = new Map<string, Promise<string>>();

class HttpError extends Error {
  constructor(message: string, public status?: number, public retryAfter?: number) {
    super(message);
  }
}

function resolveDnsFallback(hostname: string): Promise<string> {
  const cached = dnsCache.get(hostname);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.address);
  const pending = pendingDnsResolutions.get(hostname);
  if (pending) return pending;
  const resolution = fetch(`https://dns.google/resolve?name=${hostname}&type=A`, { signal: AbortSignal.timeout(4_000) })
    .then((response) => response.json())
    .then((payload: { Answer?: Array<{ type: number; data: string }> }) => {
      const address = payload.Answer?.find((answer) => answer.type === 1)?.data;
      if (!address) throw new Error("DNS fallback returned no address");
      dnsCache.set(hostname, { address, expiresAt: Date.now() + DNS_CACHE_TTL_MS });
      return address;
    })
    .finally(() => pendingDnsResolutions.delete(hostname));
  pendingDnsResolutions.set(hostname, resolution);
  return resolution;
}

function fallbackLookup(hostname: string, options: dns.LookupOneOptions, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void) {
  if (!DNS_FALLBACK_HOSTS.has(hostname)) {
    dns.lookup(hostname, options, callback);
    return;
  }
  resolveDnsFallback(hostname).then((address) => callback(null, address, 4)).catch((error) => callback(error, "", 4));
}

function requestOnce(url: string, useDnsFallback: boolean, responseType: "json" | "icon" = "json"): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let activeResponse: IncomingMessage | null = null;
    let settled = false;
    const resolveOnce = (value: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      resolve(value);
    };
    const rejectOnce = (error: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      reject(error instanceof Error ? error : new Error("Stock service request failed."));
    };
    const options = {
      headers: { Accept: responseType === "icon" ? "image/png" : "application/json", "User-Agent": "EquityOS/0.1" },
      autoSelectFamily: false,
      ...(useDnsFallback ? { lookup: fallbackLookup as RequestOptions["lookup"] } : {}),
    } as RequestOptions & { autoSelectFamily: boolean };
    const request = https.get(url, options, (response) => {
      activeResponse = response;
      const chunks: Buffer[] = [];
      let bytes = 0;
      const maxResponseBytes = responseType === "icon" ? MAX_ICON_RESPONSE_BYTES : MAX_RESPONSE_BYTES;
      response.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > maxResponseBytes) {
          rejectOnce(new Error(responseType === "icon" ? "Stock icon exceeded the size limit." : "Stock response exceeded the size limit."));
          request.destroy();
          response.destroy();
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => {
        if (settled) return;
        const status = response.statusCode || 0;
        if (status < 200 || status >= 300) {
          rejectOnce(new HttpError(`Stock service returned HTTP ${status}.`, status, Number(response.headers["retry-after"]) || undefined));
          return;
        }
        const body = Buffer.concat(chunks);
        if (responseType === "icon") {
          if (!body.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
            rejectOnce(new Error("Stock service returned an invalid PNG icon."));
            return;
          }
          resolveOnce(body);
          return;
        }
        try {
          resolveOnce(JSON.parse(body.toString("utf8")));
        } catch {
          rejectOnce(new Error("Stock service returned malformed JSON."));
        }
      });
      response.on("error", rejectOnce);
      response.on("aborted", () => rejectOnce(new Error("Stock service closed the response prematurely.")));
      response.on("close", () => {
        if (!response.readableEnded) rejectOnce(new Error("Stock service closed the response prematurely."));
      });
    });
    const deadline = setTimeout(() => {
      const error = new Error("Stock service request timed out.");
      rejectOnce(error);
      request.destroy(error);
      activeResponse?.destroy(error);
    }, 10_000);
    request.on("error", rejectOnce);
  });
}

function isDnsError(error: unknown) {
  const code = (error as { code?: string })?.code;
  return code === "EAI_AGAIN" || code === "ENOTFOUND" || code === "ETIMEOUT";
}

async function requestWithRetries<T>(url: string, retries: number, responseType: "json" | "icon"): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await requestOnce(url, attempt > 0 || responseType === "icon", responseType) as T;
    } catch (error) {
      lastError = error;
      if (attempt === 0 && isDnsError(error)) {
        try {
          return await requestOnce(url, true, responseType) as T;
        } catch (fallbackError) {
          lastError = fallbackError;
        }
      }
      const status = (lastError as HttpError)?.status;
      if (status && status < 500 && status !== 429) break;
      if (attempt < retries) {
        const delay = Math.min(1_000 * 2 ** attempt, 4_000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Stock service request failed.");
}

export function requestJson(url: string, retries = 2): Promise<unknown> {
  return requestWithRetries(url, retries, "json");
}

export function requestIcon(url: string, retries = 2): Promise<Buffer> {
  return requestWithRetries<Buffer>(url, retries, "icon");
}
