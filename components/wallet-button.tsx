"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, LogOut, Wallet, X } from "lucide-react";
import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { base } from "viem/chains";
import { shortenAddress } from "@/lib/format";

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connectors, connect, error, isPending, reset } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (isConnected && address) {
    return (
      <div className="relative" ref={ref}>
        <button className="button-secondary h-10 gap-2" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className={`h-2 w-2 rounded-full ${chainId === base.id ? "bg-lime-300" : "bg-amber-400"}`} />
          {shortenAddress(address)}<ChevronDown size={14} />
        </button>
        {open && <div className="panel absolute right-0 z-50 mt-2 w-72 p-3 shadow-2xl">
          <p className="label mb-2">Connected wallet</p>
          <p className="break-all font-mono text-xs text-zinc-300">{address}</p>
          {chainId !== base.id && <div className="mt-3 border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-amber-200">
            Wrong network. EquityOS only uses Base.
            <button className="mt-2 block font-semibold text-amber-100 underline" disabled={isSwitching} onClick={() => switchChain({ chainId: base.id })}>{isSwitching ? "Confirm in wallet…" : "Switch to Base"}</button>
          </div>}
          <div className="mt-3 flex gap-2">
            <button className="button-secondary flex-1" onClick={async () => { await navigator.clipboard.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button>
            <button className="button-secondary flex-1" onClick={() => { disconnect(); setOpen(false); }}><LogOut size={14} />Disconnect</button>
          </div>
        </div>}
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button className="button-primary h-10" onClick={() => { setOpen(!open); reset(); }} aria-expanded={open}><Wallet size={16} />Connect wallet</button>
      {open && <div className="panel absolute right-0 z-50 mt-2 w-80 p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between"><div><p className="font-semibold">Connect to EquityOS</p><p className="mt-1 text-xs leading-5 text-zinc-500">Base mainnet only. No seed phrase is ever requested.</p></div><button onClick={() => setOpen(false)} aria-label="Close wallet dialog"><X size={18} /></button></div>
        <div className="space-y-2">
          {connectors.map((connector) => <button key={connector.uid} className="flex w-full items-center justify-between border border-white/10 px-4 py-3 text-left text-sm hover:border-lime-300/50 hover:bg-white/[0.03] disabled:opacity-50" disabled={isPending} onClick={() => connect({ connector, chainId: base.id }, { onSuccess: () => setOpen(false) })}>
            {connector.name}<span className="text-zinc-600">→</span>
          </button>)}
        </div>
        {error && <p role="alert" className="mt-3 text-xs leading-5 text-red-300">{error.message.includes("rejected") ? "Connection request rejected. You can try again." : "Could not connect the wallet. Check the extension and retry."}</p>}
      </div>}
    </div>
  );
}
