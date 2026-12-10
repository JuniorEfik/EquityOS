"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { zeroAddress, type Address } from "viem";
import { base } from "viem/chains";
import { useAccount, useBlock, useReadContracts } from "wagmi";
import { b20Abi, formatTokenAmount, hasPendingMultiplier } from "@/lib/b20";
import { formatDate } from "@/lib/format";

export function B20AssetPanel({ tokenAddress, fallbackDecimals }: { tokenAddress: Address; fallbackDecimals: number }) {
  const { address, isConnected } = useAccount();
  const account = address || zeroAddress;
  const { data: block } = useBlock({ chainId: base.id });
  const { data, isLoading, isError, refetch, isRefetching } = useReadContracts({
    contracts: [
      { address: tokenAddress, abi: b20Abi, functionName: "decimals", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "totalSupply", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "totalSupplyUI", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "uiMultiplier", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "newUIMultiplier", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "effectiveAt", chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "balanceOf", args: [account], chainId: base.id },
      { address: tokenAddress, abi: b20Abi, functionName: "balanceOfUI", args: [account], chainId: base.id },
    ],
  });
  const readBigInt = (index: number) => {
    const result = data?.[index];
    return result?.status === "success" ? result.result as bigint : undefined;
  };
  const decimalsResult = data?.[0];
  const decimals = decimalsResult?.status === "success" ? Number(decimalsResult.result) : fallbackDecimals;
  const totalSupply = readBigInt(1);
  const totalSupplyUI = readBigInt(2);
  const multiplier = readBigInt(3);
  const newMultiplier = readBigInt(4);
  const effectiveAt = readBigInt(5);
  const rawBalance = readBigInt(6);
  const uiBalance = readBigInt(7);
  const pending = effectiveAt !== undefined && block ? hasPendingMultiplier(effectiveAt, block.timestamp) : false;
  const rows: Array<[string, string]> = [
    ["Raw total supply", totalSupply === undefined ? "Unavailable" : formatTokenAmount(totalSupply, decimals)],
    ["Share-equivalent supply", totalSupplyUI === undefined ? "Unavailable" : formatTokenAmount(totalSupplyUI, decimals)],
    ["Current UI multiplier", multiplier === undefined ? "Unavailable" : `${formatTokenAmount(multiplier, 18, 8)}×`],
  ];
  if (isConnected) {
    rows.push(["Your raw balance", rawBalance === undefined ? "Unavailable" : formatTokenAmount(rawBalance, decimals)]);
    rows.push(["Your share-equivalent UI balance", uiBalance === undefined ? "Unavailable" : formatTokenAmount(uiBalance, decimals)]);
  }
  return <section className="panel p-6"><div className="mb-4 flex items-center justify-between"><div><p className="label">Live B20 contract reads</p><p className="mt-2 text-xs text-zinc-500">Base block {block ? block.number.toString() : "loading…"}</p></div><button className="text-zinc-600 hover:text-lime-300" onClick={() => refetch()} aria-label="Refresh B20 reads"><RefreshCw size={15} className={isRefetching ? "animate-spin" : ""} /></button></div>
    {isLoading && <p role="status" className="py-6 text-xs text-zinc-500">Reading raw balances and multipliers from Base…</p>}
    {(isError || (data && data.slice(0, 6).some((result) => result.status === "failure"))) && <div role="alert" className="flex items-start gap-2 border border-amber-300/20 p-3 text-xs leading-5 text-amber-200"><AlertCircle size={15} className="mt-0.5 shrink-0" />Some B20 methods are unavailable from the current RPC. Values are not inferred from API metadata.</div>}
    <div className="divide-y divide-white/[0.08]">{rows.map(([label, value]) => <div key={label} className="flex items-start justify-between gap-4 py-3 text-xs"><span className="text-zinc-500">{label}</span><span className="break-all text-right font-mono text-zinc-200">{isLoading ? "…" : value}</span></div>)}</div>
    {!isConnected && <p className="mt-4 text-[11px] leading-5 text-zinc-600">Connect a wallet to read your actual raw and UI-adjusted positions. No wallet balance is assumed.</p>}
    {pending && newMultiplier !== undefined && effectiveAt !== undefined && <div className="mt-4 border border-sky-300/20 bg-sky-300/[0.04] p-3"><p className="text-xs font-medium text-sky-200">Scheduled multiplier update</p><p className="mt-2 font-mono text-xs text-zinc-300">{formatTokenAmount(newMultiplier, 18, 8)}×</p><p className="mt-1 text-[11px] text-zinc-500">Effective {formatDate(Number(effectiveAt) * 1000, true)} UTC</p></div>}
    <p className="mt-4 border-t border-white/10 pt-4 text-[11px] leading-5 text-zinc-600">Raw ERC-20 units remain the accounting base during corporate actions. UI values apply the current multiplier. A matured update may produce no new event; <code>effectiveAt</code> is evaluated against the latest Base block.</p>
  </section>;
}
