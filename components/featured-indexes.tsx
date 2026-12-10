"use client";

import { useRegistryIndexes } from "@/lib/use-registry";
import { IndexCard } from "@/components/index-card";

export function FeaturedIndexes() {
  const { data } = useRegistryIndexes();
  const featured = (data || []).filter((index) => index.active).sort((left, right) => left.updatedAt > right.updatedAt ? -1 : 1).slice(0, 3);
  if (!featured.length) return null;
  return <div className="site-container pb-20"><div className="mb-5"><p className="label text-lime-300">Featured onchain indexes</p><p className="mt-2 text-xs text-zinc-500">Most recently updated active definitions, not a return-based ranking.</p></div><div className="grid gap-4 md:grid-cols-3">{featured.map((index) => <IndexCard key={index.indexId.toString()} index={index} />)}</div></div>;
}
