"use client";

import Link from "next/link";
import { ArrowUpRight, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { StockAsset, StockCollection } from "@/lib/stocks";
import { getNavStatus } from "@/lib/stocks";
import { formatNav, formatNumber, shortenAddress } from "@/lib/format";
import { StockAvatar } from "@/components/stock-avatar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui";

type Filter = "all" | "positive" | "zero" | "nav";
const PAGE_SIZE = 24;

function NavValue({ asset }: { asset: StockAsset }) {
  const status = getNavStatus(asset);
  return <div><p className="font-mono text-sm text-zinc-200">{formatNav(asset.navPrice)}</p><p className={`mt-1 text-[10px] uppercase tracking-wider ${status === "fresh" ? "text-lime-300" : status === "stale" ? "text-amber-300" : "text-zinc-600"}`}>{status === "fresh" ? "Reference" : status === "stale" ? "Stale reference" : "No usable NAV"}</p></div>;
}

export function StockDiscovery() {
  const [collection, setCollection] = useState<StockCollection | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stocks", { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Request failed");
        setCollection(payload);
      })
      .catch((reason) => { if (reason.name !== "AbortError") setError(true); });
    return () => controller.abort();
  }, [attempt]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (collection?.assets || []).filter((asset) => {
      if (search && !`${asset.name} ${asset.symbol} ${asset.contractAddress}`.toLowerCase().includes(search)) return false;
      if (filter === "positive" && asset.totalSupply <= 0) return false;
      if (filter === "zero" && asset.totalSupply > 0) return false;
      if (filter === "nav" && getNavStatus(asset) === "unavailable") return false;
      return true;
    });
  }, [collection, query, filter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const updateQuery = (value: string) => { setQuery(value); setPage(1); };
  const updateFilter = (value: Filter) => { setFilter(value); setPage(1); };
  const assets = collection?.assets || [];
  const metrics: Array<[string, number]> = [["Supported assets", assets.length], ["Positive supply", assets.filter((asset) => asset.totalSupply > 0).length], ["Zero supply", assets.filter((asset) => asset.totalSupply === 0).length], ["NAV configured", assets.filter((asset) => asset.navPrice !== null).length]];

  return <div>
    <div className="mb-7 grid grid-cols-2 border border-white/10 sm:grid-cols-4">
      {metrics.map(([label, value]) => <div key={label} className="border-b border-r border-white/10 p-4 last:border-r-0 sm:border-b-0"><p className="label">{label}</p><p className="metric-value">{collection ? value : "—"}</p></div>)}
    </div>
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <label className="relative block max-w-xl flex-1"><span className="sr-only">Search tokenized stocks</span><Search className="absolute left-3.5 top-3.5 text-zinc-600" size={16} /><input className="field pl-10" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search name, symbol, or contract address" /></label>
      <div className="flex items-center gap-1 overflow-x-auto"><SlidersHorizontal size={15} className="mr-2 shrink-0 text-zinc-600" />{([["all", "All assets"], ["positive", "Positive supply"], ["zero", "Zero supply"], ["nav", "NAV available"]] as const).map(([value, label]) => <button key={value} onClick={() => updateFilter(value)} className={`whitespace-nowrap border px-3 py-2 text-xs ${filter === value ? "border-lime-300/50 bg-lime-300/[0.08] text-lime-200" : "border-white/10 text-zinc-500 hover:text-zinc-200"}`}>{label}</button>)}</div>
    </div>
    {collection && <div className="mb-3 flex justify-between gap-4 text-[11px] text-zinc-600"><span className={collection.servedFromStaleCache ? "text-amber-300" : ""}>{collection.servedFromStaleCache ? "Temporary cached fallback; live request failed" : "Live read-only data from Coinbase’s Tokenized Stocks API"}</span><span>Updated {new Date(collection.fetchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>}
    {!collection && !error && <div className="panel px-5"><LoadingRows count={8} /></div>}
    {error && <ErrorState onRetry={() => { setCollection(null); setError(false); setAttempt((value) => value + 1); }} />}
    {collection && !error && visible.length === 0 && <EmptyState title="No assets match" description="Try a different name, contract address, or supply filter." action={<button className="button-secondary" onClick={() => { setQuery(""); setFilter("all"); }}>Clear filters</button>} />}
    {visible.length > 0 && <div className="panel overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left"><thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.14em] text-zinc-600"><th className="px-5 py-4 font-medium">Asset</th><th className="px-4 py-4 font-medium">Contract</th><th className="px-4 py-4 text-right font-medium">Token supply</th><th className="px-4 py-4 text-right font-medium">Multiplier</th><th className="px-4 py-4 text-right font-medium">NAV / reference</th><th className="px-5 py-4"><span className="sr-only">Details</span></th></tr></thead><tbody className="divide-y divide-white/[0.07]">{visible.map((asset) => <tr key={asset.contractAddress} className="group transition-colors hover:bg-white/[0.025]"><td className="px-5 py-4"><Link href={`/stocks/${asset.contractAddress}`} className="flex items-center gap-3"><StockAvatar symbol={asset.symbol} name={asset.name} iconUrl={asset.iconUrl} /><span><span className="block max-w-[260px] truncate text-sm font-medium text-zinc-100 group-hover:text-lime-200">{asset.name}</span><span className="mt-1 block font-mono text-xs text-zinc-500">{asset.symbol} {asset.pausedFeatures.length > 0 && <span className="ml-2 text-amber-300">Paused feature</span>}</span></span></Link></td><td className="px-4 py-4 font-mono text-xs text-zinc-500">{shortenAddress(asset.contractAddress, 5)}</td><td className="px-4 py-4 text-right"><span className="font-mono text-sm text-zinc-300">{formatNumber(asset.totalSupply, 4)}</span>{asset.totalSupply === 0 && <span className="mt-1 block text-[10px] uppercase text-zinc-600">Zero supply</span>}</td><td className="px-4 py-4 text-right font-mono text-sm text-zinc-300">{asset.multiplier === null ? "—" : `${formatNumber(asset.multiplier, 6)}×`}</td><td className="px-4 py-4 text-right"><NavValue asset={asset} /></td><td className="px-5 py-4 text-right"><Link className="inline-flex text-zinc-600 hover:text-lime-300" href={`/stocks/${asset.contractAddress}`} aria-label={`View ${asset.name}`}><ArrowUpRight size={18} /></Link></td></tr>)}</tbody></table></div>}
    {filtered.length > PAGE_SIZE && <div className="mt-5 flex items-center justify-between"><p className="text-xs text-zinc-500">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</p><div className="flex gap-2"><button className="button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><button className="button-secondary" disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next page</button></div></div>}
    <p className="mt-6 max-w-4xl text-xs leading-5 text-zinc-600">NAV values are Chainlink-based total-return references, not live bids, asks, or executable prices. Feeds follow traditional market hours and may be stale during closures or corporate actions. Missing NAV never means a zero price.</p>
  </div>;
}
