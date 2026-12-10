import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: { default: "EquityOS — Build your own market", template: "%s · EquityOS" },
  description: "Create and publish transparent, programmable stock indexes on Base.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className="flex min-h-screen flex-col"><Providers><SiteHeader /><div className="flex-1">{children}</div><SiteFooter /></Providers></body></html>;
}
