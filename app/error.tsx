"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="site-container grid min-h-[60vh] place-items-center py-16"><div className="max-w-lg text-center"><AlertCircle className="mx-auto text-red-300" size={30} /><h1 className="mt-5 text-3xl font-medium tracking-[-0.04em]">This view couldn’t be rendered</h1><p className="mt-4 text-sm leading-6 text-zinc-500">No transaction or data success is implied. Retry the view, check the live services, or return to stock discovery.</p><button className="button-primary mt-6" onClick={reset}><RefreshCw size={15} />Retry view</button></div></main>;
}
