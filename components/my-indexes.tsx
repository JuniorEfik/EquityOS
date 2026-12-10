"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useAccount } from "wagmi";
import { useRegistryIndexes } from "@/lib/use-registry";
import { IndexCard } from "@/components/index-card";
import { RegistryNotice } from "@/components/registry-notice";
import { EmptyState, LoadingRows } from "@/components/ui";

export function MyIndexes() {
  const { address } = useAccount();
  const { data, isLoading, error } = useRegistryIndexes();
  if (!data && !isLoading && !error) return <RegistryNotice />;
  if (!address) return <EmptyState title="Connect your wallet" description="My Indexes compares your address with creator and current-owner fields on Base. No address is inferred from drafts or browsing history." />;
  const normalized = address.toLowerCase();
  const owned = (data || []).filter((index) => index.owner.toLowerCase() === normalized);
  const created = (data || []).filter((index) => index.creator.toLowerCase() === normalized);
  return <div className="space-y-10">{isLoading && <LoadingRows />}{error && <EmptyState title="Could not verify ownership" description="The registry read failed. Your drafts and connected address are not treated as ownership proof." />}{data && owned.length === 0 && created.length === 0 && <EmptyState title="No indexes for this wallet" description="Publish an index or receive ownership from an existing creator to see it here." action={<Link className="button-primary" href="/create"><Plus size={14} />Create an index</Link>} />}{owned.length > 0 && <section><div className="mb-4 flex items-center justify-between"><div><p className="label">Current control</p><h2 className="mt-2 text-2xl font-medium">Owned indexes <span className="text-zinc-600">({owned.length})</span></h2></div><Link className="button-secondary" href="/create"><Plus size={14} />New index</Link></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{owned.map((index) => <IndexCard key={index.indexId.toString()} index={index} />)}</div></section>}{created.length > 0 && <section><div className="mb-4"><p className="label">Original publisher</p><h2 className="mt-2 text-2xl font-medium">Created indexes <span className="text-zinc-600">({created.length})</span></h2></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{created.map((index) => <IndexCard key={index.indexId.toString()} index={index} />)}</div></section>}</div>;
}
