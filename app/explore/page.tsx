import { PageHeading } from "@/components/ui";
import { ExploreIndexes } from "@/components/explore-indexes";
export default function ExplorePage() { return <main className="site-container py-12 sm:py-16"><PageHeading eyebrow="Public registry" title="Explore indexes" description="Discover index definitions registered on Base. No offchain rankings or fabricated activity." /><div className="mt-8"><ExploreIndexes /></div></main>; }
