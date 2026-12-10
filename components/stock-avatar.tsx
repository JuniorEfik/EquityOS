"use client";

import Image from "next/image";
import { useState } from "react";
import { safeHttpsUrl } from "@/lib/format";

export function StockAvatar({ symbol, name, iconUrl, size = 40 }: { symbol: string; name: string; iconUrl: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const safeUrl = safeHttpsUrl(iconUrl || undefined, "metadata.coinbase.com");
  const iconPath = safeUrl && /^\/equity_icons\/[a-f0-9]{64}\.png$/.test(new URL(safeUrl).pathname) ? `/api/stock-icon/${new URL(safeUrl).pathname.split("/").pop()!.replace(".png", "")}` : null;
  if (!iconPath || failed) return <span className="grid shrink-0 place-items-center rounded-full border border-lime-300/20 bg-lime-300/[0.07] font-mono text-xs font-semibold text-lime-200" style={{ width: size, height: size }}>{symbol.slice(0, 2).toUpperCase()}</span>;
  return <Image src={iconPath} alt={`${name} icon`} width={size} height={size} className="shrink-0 rounded-full bg-white object-contain" onError={() => setFailed(true)} unoptimized />;
}
