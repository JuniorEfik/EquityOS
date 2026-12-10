import { PageHeading } from "@/components/ui";
import { MyIndexes } from "@/components/my-indexes";
export default function MyIndexesPage() { return <main className="site-container py-12 sm:py-16"><PageHeading eyebrow="Creator workspace" title="My indexes" description="Verify ownership and manage indexes controlled by your connected wallet." /><div className="mt-8"><MyIndexes /></div></main>; }
