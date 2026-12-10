"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base } from "viem/chains";
import { usePublicClient, useReadContract } from "wagmi";
import { getRegistryAddress } from "@/lib/config";
import { normalizeRegistryIndex } from "@/lib/registry";
import { registryAbi } from "@/lib/registry-abi";

export function useRegistryIndexes() {
  const registryAddress = getRegistryAddress();
  const publicClient = usePublicClient({ chainId: base.id });
  return useQuery({
    queryKey: ["registry-indexes", registryAddress],
    enabled: Boolean(registryAddress && publicClient),
    queryFn: async () => {
      if (!registryAddress || !publicClient) throw new Error("Registry reads are unavailable");
      const count = await publicClient.readContract({ address: registryAddress, abi: registryAbi, functionName: "indexCount" });
      if (count > 100_000n) throw new Error("Registry exceeds the client enumeration safety limit");
      const indexes = [];
      for (let offset = 0n; offset < count; offset += 25n) {
        const page = await publicClient.readContract({ address: registryAddress, abi: registryAbi, functionName: "getIndexes", args: [offset, 25n] });
        indexes.push(...page.map(normalizeRegistryIndex));
      }
      return indexes;
    },
  });
}

export function useRegistryIndex(indexId: bigint) {
  const registryAddress = getRegistryAddress();
  const query = useReadContract({ address: registryAddress || "0x0000000000000000000000000000000000000000", abi: registryAbi, functionName: "getIndex", args: [indexId], chainId: base.id, query: { enabled: Boolean(registryAddress && indexId > 0n) } });
  const index = useMemo(() => query.data ? normalizeRegistryIndex(query.data) : null, [query.data]);
  return { ...query, index };
}
