import { PageHeading } from "@/components/ui";
import { DashboardView } from "@/components/dashboard-view";
export default function DashboardPage() { return <main className="site-container py-12 sm:py-16"><PageHeading eyebrow="Your workspace" title="Dashboard" description="Monitor real registry activity, verify your creator and owner indexes, and resume local drafts." /><div className="mt-8"><DashboardView /></div></main>; }
