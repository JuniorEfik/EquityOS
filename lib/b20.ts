import { formatUnits, parseUnits } from "viem";

export const WAD = 10n ** 18n;

export function toUIAmount(rawAmount: bigint, multiplier: bigint) {
  if (rawAmount < 0n || multiplier <= 0n) throw new Error("Invalid B20 conversion input");
  return rawAmount * multiplier / WAD;
}

export function fromUIAmount(uiAmount: bigint, multiplier: bigint) {
  if (uiAmount < 0n || multiplier <= 0n) throw new Error("Invalid B20 conversion input");
  return uiAmount * WAD / multiplier;
}

export function parseTokenAmount(value: string, decimals: number): bigint | null {
  try {
    const normalized = value.trim();
    if (normalized.length > 256) return null;
    const match = /^(\d+)(?:\.(\d+))?$/.exec(normalized);
    if (!match || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) return null;
    if ((match[2]?.length || 0) > decimals) return null;
    return parseUnits(normalized, decimals);
  } catch {
    return null;
  }
}

export function formatTokenAmount(value: bigint, decimals: number, displayDecimals = 6) {
  const formatted = formatUnits(value, decimals);
  const [whole, fraction = ""] = formatted.split(".");
  const trimmed = fraction.slice(0, displayDecimals).replace(/0+$/, "");
  if (value > 0n && Number(whole) === 0 && !trimmed) return `<0.${"0".repeat(Math.max(0, displayDecimals - 1))}1`;
  return trimmed ? `${whole}.${trimmed}` : whole;
}

export function hasPendingMultiplier(effectiveAt: bigint, blockTimestamp: bigint) {
  return effectiveAt > blockTimestamp;
}

export const b20Abi = [
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "balanceOfUI", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "totalSupplyUI", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "uiMultiplier", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "newUIMultiplier", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "effectiveAt", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;
