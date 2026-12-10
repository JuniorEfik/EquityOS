import type { Address } from "viem";
import type { RegistryIndex } from "@/lib/indexes";

export type RawRegistryIndex = {
  indexId: bigint;
  creator: Address;
  owner: Address;
  name: string;
  description: string;
  constituents: readonly Address[];
  weights: readonly number[];
  createdAt: bigint;
  updatedAt: bigint;
  version: bigint;
  active: boolean;
};

export function normalizeRegistryIndex(raw: RawRegistryIndex): RegistryIndex {
  return {
    indexId: raw.indexId,
    creator: raw.creator,
    owner: raw.owner,
    name: raw.name,
    description: raw.description,
    constituents: raw.constituents.map((tokenAddress, index) => ({ tokenAddress, weightBps: raw.weights[index] })),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    version: raw.version,
    active: raw.active,
  };
}
