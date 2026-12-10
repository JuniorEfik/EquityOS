import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return <main className="site-container grid min-h-[60vh] place-items-center py-16"><div className="max-w-lg text-center"><p className="font-mono text-sm text-lime-300">404</p><h1 className="mt-4 text-4xl font-medium tracking-[-0.05em]">This market doesn’t exist.</h1><p className="mt-4 text-sm leading-6 text-zinc-500">The route or onchain index ID may be invalid. EquityOS does not replace missing records with example data.</p><Link className="button-primary mt-6" href="/stocks"><ArrowLeft size={15} />Return to stock discovery</Link></div></main>;
}
