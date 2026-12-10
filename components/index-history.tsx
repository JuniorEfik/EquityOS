"use client";

import { ArrowUpRight, Clock3 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getAbiItem } from "viem";
import { base } from "viem/chains";
import { usePublicClient } from "wagmi";
import { getRegistryAddress, getRegistryDeploymentBlock, HISTORY_BLOCK_WINDOW } from "@/lib/config";
import { formatDate, shortenAddress } from "@/lib/format";
import { registryAbi } from "@/lib/registry-abi";

const HISTORY_BLOCK_WINDOW_LABEL = "2,000";
const historyEvents = [
  getAbiItem({ abi: registryAbi, name: "IndexCreated" }),
  getAbiItem({ abi: registryAbi, name: "IndexUpdated" }),
  getAbiItem({ abi: registryAbi, name: "IndexOwnershipTransferred" }),
  getAbiItem({ abi: registryAbi, name: "IndexStatusChanged" }),
];

export function IndexHistory({ indexId, currentVersion }: { indexId: bigint; currentVersion: bigint }) {
  const registryAddress = getRegistryAddress();
  const deploymentBlock = getRegistryDeploymentBlock();
  const publicClient = usePublicClient({ chainId: base.id });
  const { data, isLoading, error } = useQuery({
    queryKey: ["index-history", registryAddress, indexId.toString(), deploymentBlock.toString(), HISTORY_BLOCK_WINDOW.toString()],
    enabled: Boolean(registryAddress && publicClient && deploymentBlock > 0n),
    queryFn: async () => {
      if (!registryAddress || !publicClient) throw new Error("Registry reads are unavailable");
      const latestBlock = await publicClient.getBlockNumber();
      const earliestRecentBlock = latestBlock >= HISTORY_BLOCK_WINDOW - 1n ? latestBlock - HISTORY_BLOCK_WINDOW + 1n : 0n;
      const fromBlock = earliestRecentBlock > deploymentBlock ? earliestRecentBlock : deploymentBlock;
      if (fromBlock > latestBlock) return [];
      const logs = (await publicClient.getLogs({ address: registryAddress, events: historyEvents, fromBlock, toBlock: latestBlock, strict: true })).filter((log) => log.args.indexId === indexId);
      const created = logs.filter((log) => log.eventName === "IndexCreated");
      const updated = logs.filter((log) => log.eventName === "IndexUpdated");
      const ownership = logs.filter((log) => log.eventName === "IndexOwnershipTransferred");
      const status = logs.filter((log) => log.eventName === "IndexStatusChanged");
      const eventKey = (log: { args: { indexId: bigint; version: bigint }; transactionHash: string | null }) => `${log.args.indexId.toString()}:${log.transactionHash}:${log.args.version.toString()}`;
      const statusKeys = new Set(status.map(eventKey));
      const updatedByKey = new Map(updated.map((log) => [eventKey(log), log]));
      const rows = [
        ...created.map((log) => ({ kind: "Created", version: 1n, name: log.args.name, timestamp: log.args.timestamp, hash: log.transactionHash, block: log.blockNumber, logIndex: log.logIndex })),
        ...updated.filter((log) => !statusKeys.has(eventKey(log))).map((log) => ({ kind: "Definition updated", version: log.args.version, name: log.args.name, timestamp: log.args.timestamp, hash: log.transactionHash, block: log.blockNumber, logIndex: log.logIndex })),
        ...ownership.map((log) => ({ kind: "Ownership transferred", version: null, name: `${shortenAddress(log.args.previousOwner)} → ${shortenAddress(log.args.newOwner)}`, timestamp: null, hash: log.transactionHash, block: log.blockNumber, logIndex: log.logIndex })),
        ...status.map((log) => ({ kind: log.args.active ? "Index activated" : "Index deactivated", version: log.args.version, name: log.args.active ? "Publication status changed to active" : "Publication status changed to inactive", timestamp: updatedByKey.get(eventKey(log))?.args.timestamp ?? null, hash: log.transactionHash, block: log.blockNumber, logIndex: log.logIndex })),
      ].filter((row) => row.hash && row.block !== null).sort((left, right) => left.block === right.block ? right.logIndex - left.logIndex : left.block! > right.block! ? -1 : 1);
      return rows;
    },
  });
  return <section className="panel p-5 sm:p-7"><div className="flex items-center justify-between border-b border-white/10 pb-5"><div><p className="label">Base event history</p><h2 className="mt-2 text-xl font-medium">Recent version & transaction history</h2><p className="mt-2 text-xs leading-5 text-zinc-500">Latest {HISTORY_BLOCK_WINDOW_LABEL} blocks at most · older events are omitted · not a complete history</p></div><span className="tag">Current v{currentVersion.toString()}</span></div>
    {deploymentBlock === 0n && <div className="py-8 text-sm leading-6 text-zinc-500"><Clock3 className="mb-3 text-zinc-600" size={20} /><p>Recent event history requires <code>NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK</code> to avoid querying before the registry existed.</p></div>}
    {deploymentBlock > 0n && isLoading && <p role="status" className="py-8 text-sm text-zinc-500">Reading recent registry events from Base…</p>}
    {error && <p role="alert" className="py-8 text-sm leading-6 text-amber-200">The RPC could not retrieve the recent event window. Retry or inspect the registry on Basescan; no complete history is claimed.</p>}
    {data && data.length === 0 && <p className="py-8 text-sm text-zinc-500">No events for this index in the latest {HISTORY_BLOCK_WINDOW_LABEL}-block window. Older events are not shown.</p>}
    {data && data.length > 0 && <div className="divide-y divide-white/[0.08]">{data.map((row) => <div key={`${row.hash}-${row.logIndex}`} className="grid gap-3 py-4 sm:grid-cols-[100px_1fr_auto] sm:items-center"><div><p className="font-mono text-xs text-lime-300">{row.version ? `v${row.version.toString()}` : "Owner"}</p><p className="mt-1 text-[10px] text-zinc-600">Block {row.block?.toString()}</p></div><div><p className="text-sm text-zinc-200">{row.kind}</p><p className="mt-1 truncate text-xs text-zinc-500">{row.name}</p><p className="mt-1 text-[10px] text-zinc-600">{row.timestamp ? `${formatDate(Number(row.timestamp) * 1000, true)} UTC` : "See transaction timestamp on Basescan"}</p></div><a className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500 hover:text-lime-300" href={`https://basescan.org/tx/${row.hash}`} target="_blank" rel="noreferrer">{shortenAddress(row.hash!, 6)}<ArrowUpRight size={13} /></a></div>)}</div>}
  </section>;
}
