import { EmptyState, PageHeading } from "@/components/ui";
import { IndexBuilder } from "@/components/index-builder";
import { EditIndexLoader } from "@/components/edit-index-loader";

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ edit?: string | string[] }> }) {
  const { edit } = await searchParams;
  const indexId = typeof edit === "string" && /^\d+$/.test(edit) && BigInt(edit) > 0n ? BigInt(edit) : null;
  const invalidEdit = edit !== undefined && indexId === null;
  return <main className="site-container py-12 sm:py-16"><PageHeading eyebrow="Index studio" title={invalidEdit ? "Invalid index edit" : indexId ? `Edit index #${indexId}` : "Create an index"} description="Compose a transparent methodology from supported tokenized stocks. Draft freely; nothing is broadcast until you explicitly sign with your wallet." /><div className="mt-8">{invalidEdit ? <div role="alert"><EmptyState title="Invalid index edit link" description="Use a single positive decimal index ID. No create or edit transaction has been prepared." /></div> : indexId ? <EditIndexLoader indexId={indexId} /> : <IndexBuilder />}</div></main>;
}
