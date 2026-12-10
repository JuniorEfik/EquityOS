import type { Metadata } from "next";
import { PageHeading } from "@/components/ui";
import { StockDiscovery } from "@/components/stock-discovery";

export const metadata: Metadata = { title: "Stock Discovery" };

export default function StocksPage() {
  return <main className="site-container py-12 sm:py-16"><PageHeading eyebrow="Base asset universe" title="Stock discovery" description="Explore real Coinbase-issued tokenized stocks on Base. Contract addresses are canonical identifiers; supply and multiplier fields describe token units, not your holdings." /><div className="mt-8"><StockDiscovery /></div></main>;
}
