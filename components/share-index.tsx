"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export function ShareIndex({ indexId }: { indexId: bigint }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}/indexes/${indexId.toString()}`;
    if (navigator.share) {
      try { await navigator.share({ title: "EquityOS index", url }); return; } catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return <button className="button-secondary" onClick={share}>{copied ? <Check size={14} /> : <Share2 size={14} />}{copied ? "Link copied" : "Share index"}</button>;
}
