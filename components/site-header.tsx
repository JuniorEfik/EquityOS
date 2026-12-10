"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { WalletButton } from "@/components/wallet-button";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/explore", label: "Explore Indexes" },
  { href: "/stocks", label: "Stock Discovery" },
  { href: "/create", label: "Create Index" },
  { href: "/my-indexes", label: "My Indexes" },
];

export function Logo() {
  return <Link href="/" className="group flex items-center gap-2.5" aria-label="EquityOS home"><span className="grid h-7 w-7 grid-cols-2 gap-[3px]" aria-hidden="true"><i className="bg-lime-300" /><i className="border border-lime-300/60" /><i className="border border-lime-300/60" /><i className="bg-lime-300" /></span><span className="text-[17px] font-semibold tracking-[-0.04em]">Equity<span className="text-lime-300">OS</span></span></Link>;
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090c0b]/95 backdrop-blur-md">
      <div className="site-container flex h-[72px] items-center justify-between gap-5">
        <Logo />
        <nav className="hidden items-center gap-6 xl:flex" aria-label="Main navigation">
          {links.map((link) => <Link key={link.href} href={link.href} className={`text-[13px] transition-colors ${pathname.startsWith(link.href) ? "text-lime-300" : "text-zinc-400 hover:text-white"}`}>{link.label}</Link>)}
        </nav>
        <div className="hidden sm:block"><WalletButton /></div>
        <button className="button-icon sm:hidden" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && <div className="border-t border-white/10 p-5 sm:hidden"><nav className="mb-5 flex flex-col gap-4">{links.map((link) => <Link onClick={() => setOpen(false)} key={link.href} href={link.href} className={pathname.startsWith(link.href) ? "text-lime-300" : "text-zinc-300"}>{link.label}</Link>)}</nav><WalletButton /></div>}
    </header>
  );
}
