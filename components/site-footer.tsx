import Link from "next/link";
import { Logo } from "@/components/site-header";

export function SiteFooter() {
  return <footer className="border-t border-white/[0.08]"><div className="site-container grid gap-8 py-10 md:grid-cols-[1fr_2fr]"><div><Logo /><p className="mt-4 max-w-xs text-xs leading-5 text-zinc-500">Programmable index definitions, transparently registered on Base.</p></div><div className="grid gap-6 text-xs leading-5 text-zinc-500 sm:grid-cols-2"><p>EquityOS is informational and non-custodial. It is not a broker, exchange, investment fund, or adviser. Index registration does not represent ownership of underlying securities.</p><p>Tokenized stocks have jurisdictional eligibility restrictions and are not available to US persons. NAV is a reference value, not an execution price. <Link className="text-zinc-300 underline underline-offset-4" href="https://docs.base.org/sdks/tokenized-stocks/overview" target="_blank" rel="noreferrer">Read the Base documentation</Link>.</p></div></div></footer>;
}
