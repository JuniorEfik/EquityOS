import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ExternalLink } from "lucide-react";
import { isAddress } from "viem";
import { getStockCollection } from "@/lib/server/stocks";
import { getNavStatus } from "@/lib/stocks";
import { formatDate, formatNav, formatNumber, safeHttpsUrl, shortenAddress } from "@/lib/format";
import { StockAvatar } from "@/components/stock-avatar";
import { CopyText } from "@/components/copy-text";
import { B20AssetPanel } from "@/components/b20-asset-panel";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ address: string }> };

async function getAsset(address: string) {
  if (!isAddress(address)) return null;
  const collection = await getStockCollection();
  return collection.assets.find((asset) => asset.contractAddress.toLowerCase() === address.toLowerCase()) || null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  try {
    const asset = await getAsset(address);
    return { title: asset ? `${asset.symbol} — ${asset.name}` : "Asset not found" };
  } catch {
    return { title: "Stock asset" };
  }
}

export default async function AssetPage({ params }: Props) {
  const { address } = await params;
  let asset;
  try { asset = await getAsset(address); } catch {
    return <main className="site-container py-20"><Link href="/stocks" className="text-sm text-lime-300">← Stock discovery</Link><div className="mt-8 border border-red-400/20 p-8"><h1 className="text-2xl">Live asset data is unavailable</h1><p className="mt-3 text-sm text-zinc-400">Retry shortly. EquityOS does not replace unavailable records with fixture data.</p></div></main>;
  }
  if (!asset) notFound();
  const navStatus = getNavStatus(asset);
  const explorer = `https://basescan.org/address/${asset.contractAddress}`;
  const prospectus = safeHttpsUrl(`https://api.coinbase.com/v1/tokenized-stocks/prospectus/${encodeURIComponent(asset.symbol)}`);
  const pausedNames = ["Transfer", "Mint", "Burn", "Seize"];
  const facts: Array<[string, string | number]> = [["Normalized token supply", formatNumber(asset.totalSupply, 8)], ["Token multiplier", asset.multiplier === null ? "Unavailable" : `${formatNumber(asset.multiplier, 8)}×`], ["Token decimals", asset.decimals], ["Underlying ISIN", asset.isin || "Unavailable"], ["ADGM ISIN", asset.adgmIsin || "Unavailable"], ["First mint", formatDate(asset.firstMintDate)], ["Paused features", asset.pausedFeatures.length ? asset.pausedFeatures.map((feature) => pausedNames[feature]).join(", ") : "None reported"]];
  return <main className="site-container py-10 sm:py-14">
    <Link href="/stocks" className="inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-lime-300"><ArrowLeft size={14} />Back to discovery</Link>
    <div className="mt-8 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
      <section>
        <div className="flex items-start gap-5"><StockAvatar symbol={asset.symbol} name={asset.name} iconUrl={asset.iconUrl} size={64} /><div><div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl font-medium tracking-[-0.05em]">{asset.symbol}</h1><span className="tag">Base · B20</span>{asset.totalSupply === 0 && <span className="tag">Zero supply</span>}</div><p className="mt-2 text-lg text-zinc-400">{asset.name}</p></div></div>
        <div className="mt-10 border-y border-white/10 py-8"><p className="label mb-4">About this tokenized stock</p>{asset.description ? asset.description.split("\n\n").map((paragraph, index) => <p key={index} className="mb-4 max-w-3xl text-sm leading-7 text-zinc-400">{paragraph}</p>) : <p className="text-sm text-zinc-500">No description is available from the issuer.</p>}</div>
        <div className="mt-8"><p className="label mb-4">Official resources</p><div className="flex flex-wrap gap-3"><a className="button-secondary" href={explorer} target="_blank" rel="noreferrer">View contract on Basescan<ExternalLink size={14} /></a>{prospectus && <a className="button-secondary" href={prospectus} target="_blank" rel="noreferrer">Approved prospectus<ArrowUpRight size={14} /></a>}</div></div>
      </section>
      <aside className="space-y-5">
        <div className="panel p-6"><div className="flex items-start justify-between"><div><p className="label">NAV / reference value</p><p className="mt-3 text-3xl font-medium tracking-[-0.04em]">{formatNav(asset.navPrice)}</p></div><span className={`tag ${navStatus === "fresh" ? "text-lime-300" : navStatus === "stale" ? "text-amber-300" : ""}`}>{navStatus}</span></div><p className="mt-3 text-xs text-zinc-500">Onchain update: {formatDate(asset.navUpdatedAt, true)} UTC</p><p className="mt-4 border-t border-white/10 pt-4 text-xs leading-5 text-zinc-600">Total-return reference only. Not a quote, market price, or trading service.</p></div>
        <div className="panel divide-y divide-white/[0.08] px-6">{facts.map(([label, value]) => <div key={label} className="flex items-start justify-between gap-5 py-4 text-xs"><span className="text-zinc-500">{label}</span><span className="break-all text-right font-mono text-zinc-200">{value}</span></div>)}</div>
        <div className="panel p-6"><p className="label">Canonical token contract</p><div className="mt-3 flex items-start gap-3"><p className="break-all font-mono text-xs leading-5 text-zinc-300">{asset.contractAddress}</p><CopyText value={asset.contractAddress} label="Copy token contract address" /></div><a href={explorer} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-lime-300">{shortenAddress(asset.contractAddress)} on Base<ArrowUpRight size={12} /></a></div>
        <B20AssetPanel tokenAddress={asset.contractAddress} fallbackDecimals={asset.decimals} />
      </aside>
    </div>
  </main>;
}
