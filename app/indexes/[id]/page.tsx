import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndexDetails } from "@/components/index-details";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Index #${id}` };
}

export default async function IndexPage({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || BigInt(id) <= 0n) notFound();
  return <main className="site-container py-10 sm:py-14"><IndexDetails indexId={BigInt(id)} /></main>;
}
