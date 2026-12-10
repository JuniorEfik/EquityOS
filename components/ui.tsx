import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end"><div><p className="label mb-3 text-lime-300">{eyebrow}</p><h1 className="text-4xl font-medium tracking-[-0.05em] sm:text-5xl">{title}</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">{description}</p></div>{action}</div>;
}

export function LoadingRows({ count = 6 }: { count?: number }) {
  return <div role="status" aria-label="Loading data" className="divide-y divide-white/[0.07]">{Array.from({ length: count }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-4 py-5"><span className="h-10 w-10 rounded-full bg-white/[0.06]" /><span className="h-4 w-1/3 bg-white/[0.06]" /><span className="ml-auto h-4 w-20 bg-white/[0.06]" /></div>)}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="grid place-items-center border border-dashed border-white/[0.14] px-6 py-16 text-center"><Inbox className="mb-4 text-zinc-600" size={28} /><h2 className="font-medium">{title}</h2><p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return <div role="alert" className="grid place-items-center border border-red-400/20 bg-red-400/[0.03] px-6 py-16 text-center"><AlertCircle className="mb-4 text-red-300" size={28} /><h2 className="font-medium">We couldn’t load live stock data</h2><p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">No substitute prices or assets are shown. Check the service connection and try again.</p>{onRetry && <button className="button-secondary mt-5" onClick={onRetry}><RefreshCw size={14} />Retry live request</button>}</div>;
}
