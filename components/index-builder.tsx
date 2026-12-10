"use client";

import Link from "next/link";
import { AlertCircle, ArrowDown, ArrowUp, ArrowUpRight, Check, Download, Equal, GripVertical, Plus, Save, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base } from "viem/chains";
import type { Hash } from "viem";
import { useAccount, useChainId, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import type { StockAsset, StockCollection } from "@/lib/stocks";
import { getRegistryAddress, MAX_CONSTITUENTS, TOTAL_BASIS_POINTS } from "@/lib/config";
import { formatBasisPoints, formatNumber, shortenAddress } from "@/lib/format";
import { equalWeights, moveConstituent, parsePercentageToBps, sumWeights, validateIndexDefinition, type IndexConstituent, type IndexDefinitionInput, type RegistryIndex } from "@/lib/indexes";
import { getPublicationConfirmation, type PublicationSubmission } from "@/lib/publication";
import { registryAbi } from "@/lib/registry-abi";
import { AllocationDonut } from "@/components/allocation-donut";
import { RegistryNotice } from "@/components/registry-notice";
import { StockAvatar } from "@/components/stock-avatar";
import { ErrorState, LoadingRows } from "@/components/ui";

const DRAFT_KEY = "equityos:draft:v1";

function inputsFor(constituents: IndexConstituent[]) {
  return Object.fromEntries(constituents.map((item) => [item.tokenAddress, String(item.weightBps / 100)]));
}

function definitionKey(definition: IndexDefinitionInput) {
  return JSON.stringify({
    name: definition.name.trim(),
    description: definition.description.trim(),
    constituents: definition.constituents.map((item) => ({ tokenAddress: item.tokenAddress.toLowerCase(), weightBps: item.weightBps })),
  });
}

function clearDraftIfMatches(definition: IndexDefinitionInput) {
  try {
    const stored = localStorage.getItem(DRAFT_KEY);
    if (!stored) return false;
    const draft = JSON.parse(stored) as IndexDefinitionInput;
    if (definitionKey(draft) !== definitionKey(definition)) return false;
    localStorage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

export function IndexBuilder({ existingIndex }: { existingIndex?: RegistryIndex }) {
  const registryAddress = getRegistryAddress();
  const queryClient = useQueryClient();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { writeContract, error: writeError, isPending: isAwaitingSignature, reset } = useWriteContract();
  const [submittedHash, setSubmittedHash] = useState<Hash | undefined>();
  const [submission, setSubmission] = useState<PublicationSubmission | null>(null);
  const { data: receipt, isLoading: isConfirming, error: receiptError } = useWaitForTransactionReceipt({ hash: submittedHash, chainId: base.id });
  const [collection, setCollection] = useState<StockCollection | null>(null);
  const [stockError, setStockError] = useState(false);
  const [stockAttempt, setStockAttempt] = useState(0);
  const [isStockRefreshing, setIsStockRefreshing] = useState(false);
  const [name, setName] = useState(existingIndex?.name || "");
  const [description, setDescription] = useState(existingIndex?.description || "");
  const [constituents, setConstituents] = useState<IndexConstituent[]>(existingIndex?.constituents || []);
  const [weightInputs, setWeightInputs] = useState<Record<string, string>>(() => inputsFor(existingIndex?.constituents || []));
  const [invalidWeights, setInvalidWeights] = useState<Set<string>>(new Set());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const refreshing = stockAttempt > 0;
    fetch(refreshing ? `/api/stocks?refresh=${stockAttempt}` : "/api/stocks", { signal: controller.signal, cache: refreshing ? "no-store" : "default" }).then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Stock request failed");
      if (controller.signal.aborted) return;
      setCollection(payload);
      setStockError(false);
    }).catch((error) => {
      if (error.name !== "AbortError") setStockError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setIsStockRefreshing(false);
    });
    return () => controller.abort();
  }, [stockAttempt]);

  useEffect(() => {
    if (existingIndex) return;
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(DRAFT_KEY);
        if (!stored) return;
        const draft = JSON.parse(stored) as { name?: unknown; description?: unknown; constituents?: unknown; updatedAt?: unknown };
        if (typeof draft.name !== "string" || typeof draft.description !== "string" || !Array.isArray(draft.constituents)) throw new Error("Invalid draft");
        const restored = draft.constituents as IndexConstituent[];
        if (restored.length > MAX_CONSTITUENTS) throw new Error("Draft exceeds constituent limit");
        if (restored.some((item) => !item || typeof item.tokenAddress !== "string" || !Number.isInteger(item.weightBps))) throw new Error("Invalid draft constituents");
        setName(draft.name);
        setDescription(draft.description);
        setConstituents(restored);
        setWeightInputs(inputsFor(restored));
        setSavedAt(typeof draft.updatedAt === "string" ? draft.updatedAt : null);
      } catch {
        setRestoreError(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [existingIndex]);

  useEffect(() => {
    if (!pickerOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setPickerOpen(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [pickerOpen]);

  const assets = useMemo(() => collection?.assets || [], [collection]);
  const assetMap = useMemo(() => new Map(assets.map((asset) => [asset.contractAddress.toLowerCase(), asset])), [assets]);
  const labels = useMemo(() => new Map(assets.map((asset) => [asset.contractAddress.toLowerCase(), asset.symbol])), [assets]);
  const supportedAddresses = useMemo(() => new Set(assets.map((asset) => asset.contractAddress.toLowerCase())), [assets]);
  const totalWeight = sumWeights(constituents);
  const remaining = TOTAL_BASIS_POINTS - totalWeight;
  const errors = validateIndexDefinition({ name, description, constituents }, collection ? supportedAddresses : undefined);
  if (invalidWeights.size > 0) errors.push("Weights must be percentages from 0 to 100 with at most two decimal places.");
  if (!collection && stockError) errors.push("Live supported-stock data is required before publication.");
  if (collection?.servedFromStaleCache) errors.push("The supported-stock list is a stale cache. Retry the live request before publication.");
  const selected = new Set(constituents.map((item) => item.tokenAddress.toLowerCase()));
  const pickerAssets = assets.filter((asset) => `${asset.name} ${asset.symbol} ${asset.contractAddress}`.toLowerCase().includes(assetQuery.toLowerCase().trim())).slice(0, 60);

  const confirmation = useMemo(() => getPublicationConfirmation(receipt, submission), [receipt, submission]);

  useEffect(() => {
    if (!confirmation || !submission) return;
    void queryClient.invalidateQueries();
    if (submission.operation === "create") clearDraftIfMatches(submission.definition);
  }, [confirmation, submission, queryClient]);

  function updateWeights(next: IndexConstituent[]) {
    setConstituents(next);
    setWeightInputs(inputsFor(next));
    setInvalidWeights(new Set());
  }

  function addAsset(asset: StockAsset) {
    if (selected.has(asset.contractAddress.toLowerCase()) || constituents.length >= MAX_CONSTITUENTS) return;
    setConstituents([...constituents, { tokenAddress: asset.contractAddress, weightBps: 0 }]);
    setWeightInputs({ ...weightInputs, [asset.contractAddress]: "0" });
    setPickerOpen(false);
    setAssetQuery("");
  }

  function changeWeight(tokenAddress: string, value: string) {
    setWeightInputs({ ...weightInputs, [tokenAddress]: value });
    const parsed = parsePercentageToBps(value);
    const nextInvalid = new Set(invalidWeights);
    if (parsed === null) nextInvalid.add(tokenAddress); else nextInvalid.delete(tokenAddress);
    setInvalidWeights(nextInvalid);
    setConstituents(constituents.map((item) => item.tokenAddress === tokenAddress ? { ...item, weightBps: parsed ?? 0 } : item));
  }

  function retryStocks() {
    setStockError(false);
    setIsStockRefreshing(true);
    setStockAttempt((value) => value + 1);
  }

  function saveDraft() {
    const updatedAt = new Date().toISOString();
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ draftId: crypto.randomUUID(), name, description, constituents, updatedAt }));
    setSavedAt(updatedAt);
    setRestoreError(false);
  }

  function exportDefinition() {
    const blob = new Blob([JSON.stringify({ standard: "equityos-index-v1", network: "base", name, description, constituents: constituents.map((item) => ({ tokenAddress: item.tokenAddress, weightBps: item.weightBps })) }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "equityos-index"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function publish() {
    if (transactionPending) return;
    setShowErrors(true);
    if (!registryAddress || errors.length || !address || chainId !== base.id) return;
    const addresses = constituents.map((item) => item.tokenAddress);
    const weights = constituents.map((item) => item.weightBps);
    const definition = { name: name.trim(), description: description.trim(), constituents: constituents.map((item) => ({ ...item })) };
    setSubmittedHash(undefined);
    reset();
    if (existingIndex) {
      setSubmission({ operation: "update", registryAddress, account: address, indexId: existingIndex.indexId, definition });
      writeContract({ address: registryAddress, abi: registryAbi, functionName: "updateIndex", args: [existingIndex.indexId, definition.name, definition.description, addresses, weights], chainId: base.id }, { onSuccess: setSubmittedHash });
    } else {
      setSubmission({ operation: "create", registryAddress, account: address, definition });
      writeContract({ address: registryAddress, abi: registryAbi, functionName: "createIndex", args: [definition.name, definition.description, addresses, weights], chainId: base.id }, { onSuccess: setSubmittedHash });
    }
  }

  const transactionError = writeError || receiptError;
  const transactionPending = Boolean(submission && !writeError && !receiptError && !receipt);
  const confirmationError = Boolean(receipt && submission && !receiptError && !confirmation);
  const explorerHash = receipt?.transactionHash || submittedHash;
  const publishLabel = isAwaitingSignature || (transactionPending && !submittedHash) ? "Confirm in wallet…" : isConfirming || (transactionPending && submittedHash) ? "Confirming on Base…" : existingIndex ? "Sign & publish update" : "Sign & publish on Base";
  const confirmationTitle = confirmation?.operation === "create" ? "Index published" : confirmation?.operation === "status" ? confirmation.active ? "Activation confirmed" : "Deactivation confirmed" : "Update confirmed";

  return <div>
    {!registryAddress && <RegistryNotice />}
    {collection?.servedFromStaleCache && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-amber-300/20 p-3 text-xs text-amber-200"><p>The live stock request failed and a short-lived cached list is shown for drafting. Publication is blocked until live data is restored.</p><button className="button-secondary shrink-0" onClick={retryStocks} disabled={isStockRefreshing}>{isStockRefreshing ? "Retrying live data…" : "Retry live data"}</button></div>}
    {restoreError && <p role="alert" className="mb-5 border border-amber-300/20 p-3 text-xs text-amber-200">The saved draft could not be restored. Your current editor was left unchanged.</p>}
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,.55fr)]">
      <div className="space-y-6">
        <section className="panel p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3"><span className="font-mono text-xs text-lime-300">01</span><div><h2 className="font-medium">Define the methodology</h2><p className="mt-1 text-xs text-zinc-500">Give your index a clear public identity and explain what it represents.</p></div></div>
          <div className="space-y-5"><label className="block"><span className="mb-2 flex justify-between text-xs text-zinc-400"><span>Index name <span className="text-lime-300">*</span></span><span className="text-zinc-600">{name.length}/80 characters</span></span><input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. AI Infrastructure Index" /></label><label className="block"><span className="mb-2 flex justify-between text-xs text-zinc-400"><span>Description & methodology</span><span className="text-zinc-600">{description.length}/1,200 characters</span></span><textarea className="field min-h-32 resize-y" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the theme, selection logic, and intended allocation approach. Avoid return promises or personalized advice." /></label></div>
        </section>
        <section className="panel p-5 sm:p-7">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div className="flex items-center gap-3"><span className="font-mono text-xs text-lime-300">02</span><div><h2 className="font-medium">Compose the index</h2><p className="mt-1 text-xs text-zinc-500">Add up to {MAX_CONSTITUENTS} unique token contracts, then order and weight them.</p></div></div><button className="button-primary shrink-0" onClick={() => setPickerOpen(true)} disabled={!collection || constituents.length >= MAX_CONSTITUENTS}><Plus size={15} />Add stock</button></div>
          {stockError && <ErrorState onRetry={retryStocks} />}
          {!collection && !stockError && <LoadingRows count={3} />}
          {collection && constituents.length === 0 && <button onClick={() => setPickerOpen(true)} className="grid w-full place-items-center border border-dashed border-white/15 px-6 py-12 text-center hover:border-lime-300/40"><Plus size={22} className="mb-3 text-lime-300" /><span className="text-sm font-medium">Select your first constituent</span><span className="mt-2 text-xs text-zinc-600">Choose from the live Base stock universe</span></button>}
          {constituents.length > 0 && <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">{constituents.map((constituent, index) => {
            const asset = assetMap.get(constituent.tokenAddress.toLowerCase());
            return <div key={constituent.tokenAddress} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_150px_auto]">
              <div className="flex flex-col text-zinc-600"><button aria-label={`Move ${asset?.symbol || "asset"} up`} disabled={index === 0} onClick={() => updateWeights(moveConstituent(constituents, index, index - 1))} className="hover:text-lime-300 disabled:opacity-20"><ArrowUp size={14} /></button><GripVertical size={14} className="my-0.5" /><button aria-label={`Move ${asset?.symbol || "asset"} down`} disabled={index === constituents.length - 1} onClick={() => updateWeights(moveConstituent(constituents, index, index + 1))} className="hover:text-lime-300 disabled:opacity-20"><ArrowDown size={14} /></button></div>
              <div className="flex min-w-0 items-center gap-3">{asset ? <StockAvatar symbol={asset.symbol} name={asset.name} iconUrl={asset.iconUrl} size={36} /> : <span className="h-9 w-9 rounded-full bg-white/5" />}<div className="min-w-0"><p className="truncate text-sm font-medium">{asset?.symbol || "Unsupported asset"}</p><p className="mt-1 truncate font-mono text-[10px] text-zinc-600">{shortenAddress(constituent.tokenAddress)}{asset?.totalSupply === 0 ? " · Zero supply" : ""}</p></div></div>
              <label className="relative col-start-2 sm:col-start-auto"><span className="sr-only">Allocation for {asset?.symbol || constituent.tokenAddress}</span><input aria-label={`Allocation for ${asset?.symbol || constituent.tokenAddress}`} inputMode="decimal" className={`field py-2 pr-8 text-right font-mono ${invalidWeights.has(constituent.tokenAddress) ? "border-red-400" : ""}`} value={weightInputs[constituent.tokenAddress] ?? "0"} onChange={(event) => changeWeight(constituent.tokenAddress, event.target.value)} /><span aria-hidden="true" className="pointer-events-none absolute right-3 top-2.5 text-xs text-zinc-500">%</span></label>
              <button className="col-start-3 text-zinc-600 hover:text-red-300 sm:col-start-auto" aria-label={`Remove ${asset?.symbol || "asset"}`} onClick={() => updateWeights(constituents.filter((item) => item.tokenAddress !== constituent.tokenAddress))}><Trash2 size={16} /></button>
            </div>;
          })}</div>}
          {constituents.length > 1 && <button className="button-secondary mt-5" onClick={() => updateWeights(constituents.map((item, index) => ({ ...item, weightBps: equalWeights(constituents.length)[index] })))}><Equal size={14} />Equal weight all</button>}
        </section>
        {(showErrors || invalidWeights.size > 0) && errors.length > 0 && <div role="alert" className="border border-red-400/25 bg-red-400/[0.04] p-4"><p className="mb-2 flex items-center gap-2 text-xs font-medium text-red-200"><AlertCircle size={15} />Resolve these items before publication</p><ul className="list-inside list-disc space-y-1 text-xs leading-5 text-red-200/70">{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      </div>
      <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
        <section className="panel p-6">
          <div className="mb-6 flex items-center justify-between"><div><p className="label">Live allocation preview</p><h2 className="mt-2 truncate text-xl font-medium tracking-[-0.03em]">{name.trim() || "Untitled index"}</h2></div><span className="tag">{constituents.length}/{MAX_CONSTITUENTS}</span></div>
          <AllocationDonut constituents={constituents} labels={labels} />
          <div className="mt-7"><div className="mb-2 flex justify-between text-xs"><span className="text-zinc-500">Total allocation</span><span className={`font-mono ${totalWeight === TOTAL_BASIS_POINTS ? "text-lime-300" : remaining < 0 ? "text-red-300" : "text-amber-300"}`}>{formatBasisPoints(totalWeight)}</span></div><div className="h-1.5 bg-white/[0.07]"><div className={`h-full transition-all ${remaining < 0 ? "bg-red-400" : totalWeight === TOTAL_BASIS_POINTS ? "bg-lime-300" : "bg-amber-300"}`} style={{ width: `${Math.min(100, totalWeight / 100)}%` }} /></div><p className={`mt-3 text-xs ${remaining === 0 ? "text-lime-300" : remaining < 0 ? "text-red-300" : "text-zinc-500"}`}>{remaining === 0 ? "Ready: allocations total exactly 100%." : remaining > 0 ? `${formatBasisPoints(remaining)} remaining to allocate` : `${formatBasisPoints(-remaining)} over allocated`}</p></div>
          <div className="mt-6 grid grid-cols-2 border border-white/10"><div className="border-r border-white/10 p-3"><p className="label">Constituents</p><p className="mt-1 font-mono text-lg">{constituents.length}</p></div><div className="p-3"><p className="label">Largest target</p><p className="mt-1 font-mono text-lg">{constituents.length ? formatBasisPoints(Math.max(...constituents.map((item) => item.weightBps))) : "0%"}</p></div></div>
        </section>
        <section className="panel p-6">
          <p className="label">03 · Review & publish</p><p className="mt-3 text-xs leading-5 text-zinc-500">{existingIndex ? `Update index #${existingIndex.indexId.toString()}. The version increments only after transaction confirmation.` : "Publication registers this definition on Base. It does not buy stocks, create a fund, or transfer assets."}</p>
          {!confirmation && <><button className="button-primary mt-5 w-full py-3" onClick={publish} disabled={transactionPending || isAwaitingSignature || isConfirming || !registryAddress || !collection}>{publishLabel}</button><div className="mt-3 flex gap-2">{!existingIndex && <button className="button-secondary flex-1" onClick={saveDraft}><Save size={14} />Save draft</button>}<button className="button-secondary flex-1" onClick={exportDefinition}><Download size={14} />Export JSON</button></div></>}
          {savedAt && !existingIndex && !confirmation && <p className="mt-3 flex items-center gap-1.5 text-[11px] text-zinc-500"><Check size={12} className="text-lime-300" />Saved locally {new Date(savedAt).toLocaleString()}</p>}
          {!isConnected && <p className="mt-3 text-[11px] leading-5 text-zinc-600">Connect a wallet from the header before signing.</p>}
          {isConnected && chainId !== base.id && <button className="mt-3 w-full border border-amber-300/30 p-3 text-xs text-amber-200" disabled={isSwitching} onClick={() => switchChain({ chainId: base.id })}>{isSwitching ? "Confirm network switch…" : "Wrong network — switch to Base"}</button>}
          {explorerHash && <a className="mt-4 flex items-center justify-center gap-1.5 break-all font-mono text-[11px] text-lime-300" href={`https://basescan.org/tx/${explorerHash}`} target="_blank" rel="noreferrer">{shortenAddress(explorerHash, 8)}<ArrowUpRight size={12} /></a>}
          {transactionError && <p role="alert" className="mt-4 border border-red-400/20 p-3 text-xs leading-5 text-red-200">{transactionError.message.toLowerCase().includes("reject") ? "The wallet request was rejected. No transaction was published." : "The transaction failed or could not be confirmed. Check Basescan before retrying."}</p>}
          {confirmationError && <p role="alert" className="mt-4 border border-amber-300/20 p-3 text-xs leading-5 text-amber-200">The mined transaction did not emit the expected registry event, so no publication is confirmed. Check the mined transaction before retrying. Your editor and any saved draft were retained.</p>}
          {confirmation && <div role="status" className="mt-5 border border-lime-300/25 bg-lime-300/[0.05] p-4"><p className="flex items-center gap-2 text-sm font-medium text-lime-200"><Check size={16} />{confirmationTitle}</p><p className="mt-2 text-xs leading-5 text-zinc-400">The submitted Base transaction is confirmed with the expected registry event. Registry data—not this editor—is now the source of truth.</p><Link className="button-primary mt-4 w-full" href={`/indexes/${confirmation.indexId.toString()}`}>Open published index<ArrowUpRight size={14} /></Link></div>}
        </section>
        <p className="text-[11px] leading-5 text-zinc-600">By publishing, you create an onchain record only. You are responsible for applicable jurisdictional and compliance requirements. EquityOS does not provide trading or personalized investment advice.</p>
      </aside>
    </div>
    {pickerOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setPickerOpen(false); }}><div ref={pickerRef} role="dialog" aria-modal="true" aria-label="Add tokenized stock" className="panel flex max-h-[82vh] w-full max-w-2xl flex-col p-5 shadow-2xl sm:p-6"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-xl font-medium">Add a tokenized stock</h2><p className="mt-1 text-xs text-zinc-500">Contract address is the canonical identifier.</p></div><button className="button-icon" onClick={() => setPickerOpen(false)} aria-label="Close asset picker"><X size={18} /></button></div><label className="relative mb-4 block"><Search className="absolute left-3.5 top-3.5 text-zinc-600" size={16} /><input autoFocus className="field pl-10" value={assetQuery} onChange={(event) => setAssetQuery(event.target.value)} placeholder="Search supported assets" /></label><div className="scrollbar-thin divide-y divide-white/[0.07] overflow-y-auto border-y border-white/10">{pickerAssets.map((asset) => <div key={asset.contractAddress} className="flex items-center gap-3 py-3"><StockAvatar symbol={asset.symbol} name={asset.name} iconUrl={asset.iconUrl} size={36} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{asset.symbol}<span className="ml-2 font-normal text-zinc-500">{asset.name}</span></p><p className="mt-1 font-mono text-[10px] text-zinc-600">{shortenAddress(asset.contractAddress)} · Supply {formatNumber(asset.totalSupply, 2)}</p></div><button className="button-secondary" disabled={selected.has(asset.contractAddress.toLowerCase())} onClick={() => addAsset(asset)}>{selected.has(asset.contractAddress.toLowerCase()) ? "Added" : <><Plus size={13} />Add</>}</button></div>)}{pickerAssets.length === 0 && <p className="py-10 text-center text-sm text-zinc-500">No supported assets match this search.</p>}</div></div></div>}
  </div>;
}
