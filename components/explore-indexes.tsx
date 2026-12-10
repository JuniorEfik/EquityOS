"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useRegistryIndexes } from "@/lib/use-registry";
import { IndexCard } from "@/components/index-card";
import { RegistryNotice } from "@/components/registry-notice";
import { EmptyState, LoadingRows } from "@/components/ui";

export function ExploreIndexes() {
  const { data, isLoading, error } = useRegistryIndexes();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const [activeOnly, setActiveOnly] = useState(true);
  const indexes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return (data || []).filter((index) => {
      if (activeOnly && !index.active) return false;
      const searchable = `${index.name} ${index.description} ${index.creator} ${index.owner} ${index.constituents.map((item) => item.tokenAddress).join(" ")}`.toLowerCase();
      return !normalizedQuery || searchable.includes(normalizedQuery);
    }).sort((left, right) => {
      if (sort === "name") return left.name.localeCompare(right.name);
      if (sort === "constituents") return right.constituents.length - left.constituents.length;
      if (sort === "oldest") return left.createdAt < right.createdAt ? -1 : 1;
      return left.updatedAt > right.updatedAt ? -1 : 1;
    });
  }, [data, query, sort, activeOnly]);
  if (!data && !isLoading && !error) return <RegistryNotice />;
  return <div>
    <div className="mb-6 grid grid-cols-3 border border-white/10">{[["Registered", data?.length ?? "—"], ["Active", data?.filter((index) => index.active).length ?? "—"], ["Unique creators", data ? new Set(data.map((index) => index.creator.toLowerCase())).size : "—"]].map(([label, value]) => <div key={label} className="border-r border-white/10 p-4 last:border-r-0"><p className="label">{label}</p><p className="metric-value">{value}</p></div>)}</div>
    <div className="mb-6 flex flex-col gap-3 md:flex-row"><label className="relative flex-1"><span className="sr-only">Search published indexes</span><Search className="absolute left-3.5 top-3.5 text-zinc-600" size={16} /><input className="field pl-10" placeholder="Search methodology, creator, or token address" value={query} onChange={(event) => setQuery(event.target.value)} /></label><select className="field md:w-52" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort indexes"><option value="recent">Recently updated</option><option value="oldest">Oldest created</option><option value="name">Name A–Z</option><option value="constituents">Most constituents</option></select><label className="flex items-center gap-2 border border-white/10 px-4 text-xs text-zinc-400"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} className="accent-lime-300" />Active only</label></div>
    {isLoading && <LoadingRows count={5} />}{error && <EmptyState title="Registry data is unavailable" description="The Base RPC or configured registry could not be read. No cached leaderboard has been substituted." />}{data && indexes.length === 0 && <EmptyState title={data.length === 0 ? "No indexes published yet" : "No indexes match"} description={data.length === 0 ? "The configured registry currently has no index definitions. Create the first transparent methodology on Base." : "Try a different search or include inactive indexes."} />}{indexes.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{indexes.map((index) => <IndexCard key={index.indexId.toString()} index={index} />)}</div>}
  </div>;
}
