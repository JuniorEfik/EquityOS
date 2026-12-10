"use client";

import { zeroAddress } from "viem";
import { useReadContract } from "wagmi";
import { getRegistryAddress } from "@/lib/config";
import { registryAbi } from "@/lib/registry-abi";
import { normalizeRegistryIndex } from "@/lib/registry";
import { IndexBuilder } from "@/components/index-builder";
import { RegistryNotice } from "@/components/registry-notice";
import { EmptyState, LoadingRows } from "@/components/ui";

export function EditIndexLoader({ indexId }: { indexId: bigint }) {
  const registryAddress = getRegistryAddress();
  const { data, isLoading, error } = useReadContract({ address: registryAddress || zeroAddress, abi: registryAbi, functionName: "getIndex", args: [indexId], query: { enabled: Boolean(registryAddress) } });
  if (!registryAddress) return <RegistryNotice />;
  if (isLoading) return <LoadingRows count={4} />;
  if (error || !data) return <EmptyState title="Index could not be loaded" description="Check the registry configuration and index ID. No local draft has been substituted for onchain data." />;
  return <IndexBuilder key={indexId.toString()} existingIndex={normalizeRegistryIndex(data)} />;
}
