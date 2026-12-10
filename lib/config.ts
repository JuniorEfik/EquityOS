import { base } from "viem/chains";
import { getAddress, isAddress, type Address } from "viem";

export const BASE_CHAIN = base;
export const NAV_STALE_AFTER_MS = 24 * 60 * 60 * 1000;
export const MAX_CONSTITUENTS = 20;
export const TOTAL_BASIS_POINTS = 10_000;
export const HISTORY_BLOCK_WINDOW = 2_000n;

export function getRegistryAddress(): Address | null {
  const value = process.env.NEXT_PUBLIC_REGISTRY_ADDRESS;
  return value && isAddress(value) ? getAddress(value) : null;
}

export function getRegistryDeploymentBlock(): bigint {
  const value = process.env.NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK || "0";
  return /^\d+$/.test(value) ? BigInt(value) : 0n;
}
