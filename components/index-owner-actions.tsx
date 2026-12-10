"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Edit3 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { isAddress, zeroAddress } from "viem";
import { base } from "viem/chains";
import { useAccount, useChainId, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { getRegistryAddress } from "@/lib/config";
import { shortenAddress } from "@/lib/format";
import type { RegistryIndex } from "@/lib/indexes";
import { registryAbi } from "@/lib/registry-abi";

export function IndexOwnerActions({ index }: { index: RegistryIndex }) {
  const registryAddress = getRegistryAddress();
  const { address } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading, isSuccess } = useWaitForTransactionReceipt({ hash, chainId: base.id });
  const [newOwner, setNewOwner] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const isOwner = address?.toLowerCase() === index.owner.toLowerCase();

  useEffect(() => {
    if (isSuccess) void queryClient.invalidateQueries();
  }, [isSuccess, queryClient]);

  if (!address) return <div className="panel p-5"><p className="label">Owner controls</p><p className="mt-3 text-xs leading-5 text-zinc-500">Connect the current owner wallet to update, deactivate, or transfer this index. Read access remains public.</p></div>;
  if (!isOwner) return <div className="panel p-5"><p className="label">Owner controls</p><p className="mt-3 text-xs leading-5 text-zinc-500">Connected wallet {shortenAddress(address)} is not the current owner. Mutations are disabled by both the UI and registry.</p></div>;
  if (!registryAddress) return null;

  function changeStatus() {
    if (chainId !== base.id) return;
    writeContract({ address: registryAddress!, abi: registryAbi, functionName: "setIndexActive", args: [index.indexId, !index.active], chainId: base.id });
  }

  function transferOwnership() {
    setFormError(null);
    if (!isAddress(newOwner) || newOwner === zeroAddress || newOwner.toLowerCase() === index.owner.toLowerCase()) {
      setFormError("Enter a different, valid non-zero owner address.");
      return;
    }
    if (chainId !== base.id) return;
    writeContract({ address: registryAddress!, abi: registryAbi, functionName: "transferIndexOwnership", args: [index.indexId, newOwner], chainId: base.id });
  }

  return <section className="panel p-5"><p className="label">Verified owner controls</p><p className="mt-2 break-all font-mono text-[10px] text-zinc-600">{index.owner}</p><Link className="button-primary mt-4 w-full" href={`/create?edit=${index.indexId.toString()}`}><Edit3 size={14} />Edit definition</Link><button className="button-secondary mt-2 w-full" disabled={isPending || isLoading || chainId !== base.id} onClick={changeStatus}>{index.active ? "Sign to deactivate" : "Sign to reactivate"}</button>
    <div className="mt-5 border-t border-white/10 pt-5"><label className="label mb-2 block" htmlFor="new-owner">Transfer ownership</label><input id="new-owner" className="field font-mono text-xs" placeholder="0x new owner" value={newOwner} onChange={(event) => { setNewOwner(event.target.value); setFormError(null); if (hash) reset(); }} /><button className="button-secondary mt-2 w-full" disabled={isPending || isLoading || chainId !== base.id} onClick={transferOwnership}>Sign ownership transfer</button><p className="mt-2 text-[10px] leading-4 text-zinc-600">Ownership transfer does not change the original creator or increment the definition version.</p></div>
    {chainId !== base.id && <button className="mt-3 w-full border border-amber-300/30 p-3 text-xs text-amber-200" onClick={() => switchChain({ chainId: base.id })}>Switch to Base to manage</button>}
    {formError && <p role="alert" className="mt-3 text-xs text-red-200">{formError}</p>}{error && <p role="alert" className="mt-3 text-xs leading-5 text-red-200">{error.message.toLowerCase().includes("reject") ? "Request rejected. No change was made." : "Transaction failed. Check the wallet and Basescan before retrying."}</p>}
    {hash && <a className="mt-3 flex items-center justify-center gap-1 font-mono text-[11px] text-lime-300" href={`https://basescan.org/tx/${hash}`} target="_blank" rel="noreferrer">{isPending || isLoading ? "Transaction pending" : isSuccess ? "Transaction confirmed" : "View transaction"}{isSuccess ? <Check size={12} /> : <ArrowUpRight size={12} />}</a>}
  </section>;
}
