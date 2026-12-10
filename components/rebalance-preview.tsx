"use client";

import { AlertCircle, Calculator, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { base } from "viem/chains";
import { formatUnits } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { calculateRebalance, REFERENCE_VALUE_DECIMALS } from "@/lib/analytics";
import { b20Abi, formatTokenAmount, parseTokenAmount } from "@/lib/b20";
import { formatBasisPoints, formatDate, shortenAddress } from "@/lib/format";
import { parsePercentageToBps } from "@/lib/indexes";
import type { RegistryIndex } from "@/lib/indexes";
import { getNavStatus, type StockAsset } from "@/lib/stocks";

export function RebalancePreview({ index, assets }: { index: RegistryIndex; assets: StockAsset[] }) {
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: base.id });
  const assetMap = useMemo(() => new Map(assets.map((asset) => [asset.contractAddress.toLowerCase(), asset])), [assets]);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [threshold, setThreshold] = useState("5");
  const [source, setSource] = useState("User-entered raw balance scenario");
  const [result, setResult] = useState<ReturnType<typeof calculateRebalance> | null>(null);
  const [calculatedAt, setCalculatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const missingNav = index.constituents.filter((constituent) => {
    const asset = assetMap.get(constituent.tokenAddress.toLowerCase());
    return !asset || getNavStatus(asset) !== "fresh";
  });

  function updateBalance(tokenAddress: string, value: string) {
    setBalances({ ...balances, [tokenAddress]: value });
    setSource("User-entered raw balance scenario");
    setResult(null);
    setError(null);
  }

  async function loadWalletBalances() {
    if (!address || !publicClient) {
      setError("Connect a wallet to load its raw token balances, or enter a scenario manually.");
      return;
    }
    setLoadingWallet(true);
    setError(null);
    setResult(null);
    try {
      const nextBalances: Record<string, string> = {};
      await Promise.all(index.constituents.map(async (constituent) => {
        const asset = assetMap.get(constituent.tokenAddress.toLowerCase());
        if (!asset) throw new Error("Live token metadata is required for decimals.");
        const balance = await publicClient.readContract({ address: constituent.tokenAddress, abi: b20Abi, functionName: "balanceOf", args: [address] });
        nextBalances[constituent.tokenAddress] = formatUnits(balance, asset.decimals);
      }));
      setBalances(nextBalances);
      setSource(`Onchain raw balances for ${shortenAddress(address)} read from Base`);
    } catch {
      setError("One or more wallet balances could not be read. No zero balances were assumed.");
    } finally {
      setLoadingWallet(false);
    }
  }

  function calculate() {
    setError(null);
    try {
      if (missingNav.length) throw new Error("Every constituent needs supported metadata and a fresh NAV reference.");
      const thresholdBps = parsePercentageToBps(threshold);
      if (thresholdBps === null) throw new Error("Enter a drift threshold from 0 to 100 with at most two decimals.");
      const positions = index.constituents.map((constituent) => {
        const asset = assetMap.get(constituent.tokenAddress.toLowerCase())!;
        const rawBalance = parseTokenAmount(balances[constituent.tokenAddress] || "", asset.decimals);
        if (rawBalance === null || asset.navPrice === null) throw new Error(`Enter a valid raw balance for ${asset.symbol}; every constituent is required.`);
        return { tokenAddress: constituent.tokenAddress, targetBps: constituent.weightBps, rawBalance, decimals: asset.decimals, navPrice: asset.navPrice };
      });
      setResult(calculateRebalance(positions, thresholdBps));
      setCalculatedAt(new Date().toISOString());
    } catch (reason) {
      setResult(null);
      setError(reason instanceof Error ? reason.message : "The preview could not be calculated.");
    }
  }

  const oldestNavTimestamp = result && calculatedAt ? Math.min(...index.constituents.map((constituent) => {
    const timestamp = assetMap.get(constituent.tokenAddress.toLowerCase())?.navUpdatedAt;
    return timestamp ? Date.parse(timestamp) : Number.POSITIVE_INFINITY;
  })) : null;

  return <section className="panel p-5 sm:p-7">
    <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-start"><div><p className="label text-lime-300">Scenario analysis · not a trade quote</p><h2 className="mt-2 text-2xl font-medium tracking-[-0.04em]">Allocation drift & rebalance preview</h2><p className="mt-3 max-w-2xl text-xs leading-5 text-zinc-500">Compare target weights with observed value weights using raw token balances and fresh total-return NAV. Multipliers are not applied a second time.</p></div><button className="button-secondary shrink-0" onClick={loadWalletBalances} disabled={loadingWallet}><Wallet size={14} />{loadingWallet ? "Reading Base balances…" : address ? "Load my raw balances" : "Connect wallet to load"}</button></div>
    {missingNav.length > 0 && <div className="mt-5 flex items-start gap-2 border border-amber-300/20 bg-amber-300/[0.03] p-4 text-xs leading-5 text-amber-100"><AlertCircle size={16} className="mt-0.5 shrink-0" /><p>A complete preview is unavailable because fresh NAV or metadata is missing for {missingNav.length} constituent{missingNav.length === 1 ? "" : "s"}. Missing values are never treated as zero prices.</p></div>}
    <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-zinc-600"><th className="py-3 pr-4 font-medium">Asset</th><th className="py-3 pr-4 text-right font-medium">Target</th><th className="py-3 pr-4 text-right font-medium">NAV reference</th><th className="py-3 text-right font-medium">Raw token balance</th></tr></thead><tbody className="divide-y divide-white/[0.07]">{index.constituents.map((constituent) => {
      const asset = assetMap.get(constituent.tokenAddress.toLowerCase());
      return <tr key={constituent.tokenAddress}><td className="py-3 pr-4"><p className="font-medium text-zinc-200">{asset?.symbol || "Unsupported asset"}</p><p className="mt-1 font-mono text-[10px] text-zinc-600">{shortenAddress(constituent.tokenAddress)}</p></td><td className="py-3 pr-4 text-right font-mono">{formatBasisPoints(constituent.weightBps)}</td><td className="py-3 pr-4 text-right"><span className="font-mono">{asset?.navPrice ? `$${asset.navPrice}` : "Unavailable"}</span><span className={`mt-1 block text-[10px] ${asset && getNavStatus(asset) === "fresh" ? "text-lime-300" : "text-amber-300"}`}>{asset ? getNavStatus(asset) : "metadata missing"}</span></td><td className="py-3 text-right"><input aria-label={`Raw balance for ${asset?.symbol || constituent.tokenAddress}`} inputMode="decimal" className="field ml-auto w-44 py-2 text-right font-mono" placeholder={`0 · ${asset?.decimals ?? "?"} decimals`} value={balances[constituent.tokenAddress] || ""} onChange={(event) => updateBalance(constituent.tokenAddress, event.target.value)} /></td></tr>;
    })}</tbody></table></div>
    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"><label className="block"><span className="label mb-2 block">Drift threshold · percentage points</span><div className="relative w-40"><input className="field py-2 pr-8 text-right font-mono" inputMode="decimal" value={threshold} onChange={(event) => { setThreshold(event.target.value); setResult(null); }} aria-label="Drift threshold percentage points" /><span className="absolute right-3 top-2.5 text-xs text-zinc-600">pp</span></div></label><button className="button-primary sm:ml-auto" onClick={calculate} disabled={missingNav.length > 0}><Calculator size={15} />Calculate preview</button></div>
    <p className="mt-3 text-[11px] text-zinc-600">Position source: {source}. Raw balances use each token’s decimals; no holdings are inferred from index ownership.</p>
    {error && <p role="alert" className="mt-4 border border-red-400/20 p-3 text-xs text-red-200">{error}</p>}
    {result && calculatedAt && <div className="mt-7 border-t border-white/10 pt-6"><div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row"><div><p className="label">Observed reference value</p><p className="mt-2 font-mono text-2xl">${formatTokenAmount(result.totalReferenceValueScaled, REFERENCE_VALUE_DECIMALS, 2)}</p></div><span className="tag self-start text-amber-200">Preview only · no execution</span></div><div className="space-y-3">{result.rows.map((row) => {
      const asset = assetMap.get(row.tokenAddress.toLowerCase());
      return <div key={row.tokenAddress} className={`border p-4 ${row.thresholdExceeded ? "border-amber-300/25 bg-amber-300/[0.025]" : "border-white/10"}`}><div className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-center"><div><p className="text-sm font-medium">{asset?.symbol || shortenAddress(row.tokenAddress)}</p><p className="mt-1 text-[11px] text-zinc-500">Target {formatBasisPoints(row.targetBps)} · Observed {formatBasisPoints(row.observedBps)}</p></div><div className="sm:text-right"><p className={`font-mono text-sm ${row.thresholdExceeded ? "text-amber-200" : "text-lime-300"}`}>{row.differenceBps > 0 ? "+" : ""}{formatBasisPoints(row.differenceBps)}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-600">Target − observed</p></div><div className="sm:min-w-56 sm:text-right"><p className="text-xs capitalize text-zinc-200">{row.direction === "maintain" ? "No adjustment indicated" : `${row.direction} ~$${formatTokenAmount(row.adjustmentValueScaled, REFERENCE_VALUE_DECIMALS, 2)} reference value`}</p><p className="mt-1 text-[10px] text-zinc-600">{row.thresholdExceeded ? `Drift exceeds ${formatBasisPoints(result.thresholdBps)} threshold` : "Within configured threshold"}</p></div></div></div>;
    })}</div><div className="mt-5 grid gap-3 border-t border-white/10 pt-4 text-[11px] leading-5 text-zinc-600 sm:grid-cols-2"><p>Calculated {formatDate(calculatedAt, true)} UTC. Oldest constituent NAV update: {oldestNavTimestamp && Number.isFinite(oldestNavTimestamp) ? `${formatDate(oldestNavTimestamp, true)} UTC` : "unavailable"}.</p><p>Data quality: {source}; fresh API NAV at calculation. Suggested adjustments are mathematical reference-value differences, not orders, quotes, tax advice, or personalized recommendations.</p></div></div>}
  </section>;
}
