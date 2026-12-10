"use client";

import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowUpRight, Layers3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { calculateConcentration } from "@/lib/analytics";
import { getRegistryAddress } from "@/lib/config";
import { formatBasisPoints, formatDate, shortenAddress } from "@/lib/format";
import { useRegistryIndex } from "@/lib/use-registry";
import type { StockCollection } from "@/lib/stocks";
import { AllocationDonut } from "@/components/allocation-donut";
import { IndexHistory } from "@/components/index-history";
import { IndexOwnerActions } from "@/components/index-owner-actions";
import { RebalancePreview } from "@/components/rebalance-preview";
import { RegistryNotice } from "@/components/registry-notice";
import { ShareIndex } from "@/components/share-index";
import { StockAvatar } from "@/components/stock-avatar";
import { EmptyState, LoadingRows } from "@/components/ui";

export function IndexDetails({ indexId }: { indexId: bigint }) {
  const registryAddress = getRegistryAddress();
  const { index, isLoading, error } = useRegistryIndex(indexId);
  const [collection, setCollection] = useState<StockCollection | null>(null);
  const [stockError, setStockError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stocks", { signal: controller.signal }).then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error("Stock metadata unavailable");
      setCollection(payload);
    }).catch((reason) => { if (reason.name !== "AbortError") setStockError(true); });
    return () => controller.abort();
  }, [attempt]);
  const assetMap = useMemo(() => new Map((collection?.assets || []).map((asset) => [asset.contractAddress.toLowerCase(), asset])), [collection]);
  const labels = useMemo(() => new Map((collection?.assets || []).map((asset) => [asset.contractAddress.toLowerCase(), asset.symbol])), [collection]);

  if (!registryAddress) return <RegistryNotice />;
  if (isLoading) return <LoadingRows count={5} />;
  if (error || !index) return <EmptyState title="Published index not found" description="The configured Base registry did not return this index. Check the ID and network; no offchain definition was substituted." />;
  const concentration = calculateConcentration(index.constituents);
  const createdAt = Number(index.createdAt) * 1000;
  const updatedAt = Number(index.updatedAt) * 1000;
  return <div>
    <Link href="/explore" className="inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-lime-300"><ArrowLeft size={14} />Explore indexes</Link>
    <div className="mt-7 flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-start"><div><div className="mb-3 flex flex-wrap items-center gap-2"><span className="tag">Index #{index.indexId.toString()}</span><span className={`tag ${index.active ? "text-lime-300" : "text-amber-300"}`}>{index.active ? "Active" : "Inactive"}</span><span className="tag">Base · 8453</span></div><h1 className="max-w-4xl text-4xl font-medium tracking-[-0.05em] sm:text-6xl">{index.name}</h1><p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-zinc-400">{index.description || "No methodology description was provided by the creator."}</p></div><div className="flex shrink-0 gap-2"><ShareIndex indexId={index.indexId} /></div></div>
    <div className="grid grid-cols-2 border-x border-b border-white/10 lg:grid-cols-4">{[["Constituents", index.constituents.length.toString()], ["Definition version", `v${index.version.toString()}`], ["Last updated", formatDate(updatedAt)], ["Current owner", shortenAddress(index.owner)]].map(([label, value]) => <div key={label} className="border-r border-white/10 p-4 last:border-r-0 sm:p-5"><p className="label">{label}</p><p className="mt-2 truncate font-mono text-sm text-zinc-200 sm:text-lg">{value}</p></div>)}</div>
    <div className="mt-6 flex items-start gap-3 border border-sky-300/15 bg-sky-300/[0.025] p-4 text-xs leading-5 text-sky-100/80"><Layers3 size={17} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">Target methodology, not proof of holdings.</strong> These weights are the creator’s onchain index definition. They do not show the creator’s portfolio, fund assets, performance, or profit and loss.</p></div>
    {stockError && <div className="mt-5 flex items-center gap-3 border border-amber-300/20 p-4 text-xs text-amber-100"><AlertCircle size={16} />Live stock metadata is unavailable; onchain weights remain visible but valuation previews are disabled.<button className="ml-auto underline" onClick={() => { setStockError(false); setAttempt((value) => value + 1); }}>Retry</button></div>}
    <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,.45fr)]">
      <div className="space-y-6">
        <section className="panel p-5 sm:p-7"><div className="flex flex-col justify-between gap-7 border-b border-white/10 pb-7 md:flex-row md:items-center"><div><p className="label">Target allocation</p><h2 className="mt-2 text-2xl font-medium tracking-[-0.04em]">Constituent methodology</h2><p className="mt-2 text-xs text-zinc-500">Exact integer basis points · {index.constituents.length} unique token contracts</p></div><AllocationDonut constituents={index.constituents} labels={labels} /></div><div className="divide-y divide-white/[0.08]">{index.constituents.map((constituent, position) => {
          const asset = assetMap.get(constituent.tokenAddress.toLowerCase());
          return <div key={constituent.tokenAddress} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4"><div className="flex min-w-0 items-center gap-3">{asset ? <StockAvatar symbol={asset.symbol} name={asset.name} iconUrl={asset.iconUrl} size={38} /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-white/5 font-mono text-xs">{position + 1}</span>}<div className="min-w-0"><p className="truncate text-sm font-medium">{asset?.symbol || "Unlisted token"}</p><p className="mt-1 truncate text-xs text-zinc-500">{asset?.name || shortenAddress(constituent.tokenAddress)}</p><a className="mt-1 block font-mono text-[10px] text-zinc-600 hover:text-lime-300" href={`https://basescan.org/address/${constituent.tokenAddress}`} target="_blank" rel="noreferrer">{shortenAddress(constituent.tokenAddress)}</a></div></div><div className="text-right"><p className="font-mono text-lg">{formatBasisPoints(constituent.weightBps)}</p><p className="mt-1 font-mono text-[10px] text-zinc-600">{constituent.weightBps.toString()} bps</p></div></div>;
        })}</div></section>
        <section className="panel p-5 sm:p-7"><p className="label">Concentration analysis</p><div className="mt-5 grid grid-cols-2 gap-px border border-white/10 bg-white/10 md:grid-cols-4">{[["HHI", (concentration.hhiScaled / 100_000_000).toFixed(3)], ["Effective assets", concentration.effectiveConstituents.toFixed(2)], ["Largest target", concentration.largest ? `${labels.get(concentration.largest.tokenAddress.toLowerCase()) || shortenAddress(concentration.largest.tokenAddress)} · ${formatBasisPoints(concentration.largest.weightBps)}` : "—"], ["Smallest target", concentration.smallest ? `${labels.get(concentration.smallest.tokenAddress.toLowerCase()) || shortenAddress(concentration.smallest.tokenAddress)} · ${formatBasisPoints(concentration.smallest.weightBps)}` : "—"]].map(([label, value]) => <div key={label} className="bg-[#101412] p-4"><p className="label">{label}</p><p className="mt-2 truncate font-mono text-sm text-zinc-200">{value}</p></div>)}</div><p className="mt-4 text-[11px] leading-5 text-zinc-600">HHI is the sum of squared target-weight fractions; effective assets is its reciprocal. These describe definition concentration, not risk or expected return. Sector distribution is unavailable because the official API does not provide reliable sector classifications.</p></section>
        <RebalancePreview index={index} assets={collection?.assets || []} />
        <IndexHistory indexId={index.indexId} currentVersion={index.version} />
      </div>
      <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
        <IndexOwnerActions index={index} />
        <section className="panel p-5"><p className="label">Onchain provenance</p><div className="mt-4 divide-y divide-white/[0.08]">{[["Creator", shortenAddress(index.creator)], ["Current owner", shortenAddress(index.owner)], ["Created", formatDate(createdAt, true)], ["Updated", formatDate(updatedAt, true)], ["Definition version", `v${index.version.toString()}`], ["Chain", "Base · 8453"]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-3 text-xs"><span className="text-zinc-500">{label}</span><span className="text-right font-mono text-zinc-300">{value}</span></div>)}</div><div className="mt-4 border-t border-white/10 pt-4"><p className="label">Creator address</p><a className="mt-2 flex items-center gap-1 break-all font-mono text-[10px] text-zinc-400 hover:text-lime-300" href={`https://basescan.org/address/${index.creator}`} target="_blank" rel="noreferrer">{index.creator}<ArrowUpRight size={11} /></a><p className="label mt-4">Configured registry</p><a className="mt-2 flex items-center gap-1 break-all font-mono text-[10px] text-zinc-400 hover:text-lime-300" href={`https://basescan.org/address/${registryAddress}`} target="_blank" rel="noreferrer">{registryAddress}<ArrowUpRight size={11} /></a></div></section>
        <p className="text-[11px] leading-5 text-zinc-600">Index IDs and versions are registry state. Creator is the original publisher; owner is the address currently authorized to modify the definition.</p>
      </aside>
    </div>
  </div>;
}
