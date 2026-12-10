import { LoadingRows } from "@/components/ui";

export default function Loading() {
  return <main className="site-container py-16"><div className="mb-8 h-10 w-64 animate-pulse bg-white/[0.06]" /><LoadingRows count={6} /></main>;
}
