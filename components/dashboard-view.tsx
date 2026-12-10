"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileEdit, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { useRegistryIndexes } from "@/lib/use-registry";
import { formatDate, shortenAddress } from "@/lib/format";
import type { IndexDraft } from "@/lib/indexes";
import { IndexCard } from "@/components/index-card";
import { RegistryNotice } from "@/components/registry-notice";
import { EmptyState, LoadingRows } from "@/components/ui";

export function DashboardView() {
  const { address } = useAccount();
  const { data, isLoading, error } = useRegistryIndexes();
  const [draft, setDraft] = useState<IndexDraft | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem("equityos:draft:v1");
        if (!stored) return;
        const candidate = JSON.parse(stored) as IndexDraft;
        if (typeof candidate.name !== "string" || typeof candidate.description !== "string" || !Array.isArray(candidate.constituents) || typeof candidate.updatedAt !== "string") {
          setDraft(null);
          return;
        }
        setDraft(candidate);
      } catch {
        setDraft(null);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const normalized = address?.toLowerCase();
  const owned = normalized ? (data || []).filter((index) => index.owner.toLowerCase() === normalized) : [];
  const created = normalized ? (data || []).filter((index) => index.creator.toLowerCase() === normalized) : [];
  const recent = [...(data || [])].sort((left, right) => left.updatedAt > right.updatedAt ? -1 : 1).slice(0, 5);
  return <div className="space-y-8">
    {!data && !isLoading && !error && <RegistryNotice />}
    <div className="grid grid-cols-2 border border-white/10 lg:grid-cols-4">{[["Owned indexes", address ? owned.length : "—"], ["Created indexes", address ? created.length : "—"], ["Local drafts", draft ? 1 : 0], ["Registry indexes", data?.length ?? "—"]].map(([label, value]) => <div key={label} className="border-r border-white/10 p-5 last:border-r-0"><p className="label">{label}</p><p className="metric-value">{value}</p></div>)}</div>
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="panel p-5 sm:p-7"><div className="mb-5 flex items-center justify-between"><div><p className="label">Onchain activity</p><h2 className="mt-2 text-2xl font-medium">Recently updated indexes</h2></div><Link href="/explore" className="text-xs text-lime-300">View all →</Link></div>{isLoading && <LoadingRows count={4} />}{error && <EmptyState title="Registry unavailable" description="Recent activity cannot be read from Base right now." />}{data && recent.length === 0 && <EmptyState title="No onchain activity yet" description="Published creations and definition updates will appear here directly from registry state." />}{recent.length > 0 && <div className="divide-y divide-white/[0.08]">{recent.map((index) => <Link key={index.indexId.toString()} href={`/indexes/${index.indexId.toString()}`} className="group grid grid-cols-[1fr_auto] items-center gap-4 py-4"><div><p className="text-sm font-medium group-hover:text-lime-200">{index.name}</p><p className="mt-1 text-xs text-zinc-500">v{index.version.toString()} · {index.constituents.length} constituents · by {shortenAddress(index.creator)}</p></div><div className="flex items-center gap-3 text-xs text-zinc-600"><span>{formatDate(Number(index.updatedAt) * 1000)}</span><ArrowUpRight size={15} /></div></Link>)}</div>}</section>
      <aside className="space-y-5"><section className="panel p-5"><p className="label">Quick create</p><h2 className="mt-3 text-xl font-medium tracking-[-0.03em]">Turn a thesis into a public methodology.</h2><Link className="button-primary mt-5 w-full" href="/create"><Plus size={15} />Create an index</Link></section>{draft && <section className="panel p-5"><FileEdit size={19} className="text-lime-300" /><p className="label mt-4">Local draft</p><h2 className="mt-2 truncate text-lg font-medium">{draft.name || "Untitled index"}</h2><p className="mt-2 text-xs text-zinc-500">{draft.constituents?.length || 0} constituents · saved {formatDate(draft.updatedAt)}</p><Link className="button-secondary mt-4 w-full" href="/create">Resume draft<ArrowRight size={14} /></Link><p className="mt-3 text-[10px] leading-4 text-zinc-600">Stored only in this browser. Not published or ownership proof.</p></section>}</aside>
    </div>
    {address && owned.length > 0 && <section><div className="mb-4"><p className="label">Your wallet</p><h2 className="mt-2 text-2xl font-medium">Indexes you control</h2></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{owned.slice(0, 3).map((index) => <IndexCard key={index.indexId.toString()} index={index} />)}</div></section>}
  </div>;
}
