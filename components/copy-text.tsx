"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyText({ value, label = "Copy value" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return <button className="text-zinc-500 transition-colors hover:text-lime-300" aria-label={copied ? "Copied" : label} onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={15} /> : <Copy size={15} />}</button>;
}
