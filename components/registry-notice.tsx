import { AlertCircle } from "lucide-react";

export function RegistryNotice() {
  return <div className="mb-6 flex items-start gap-3 border border-amber-300/20 bg-amber-300/[0.04] p-4 text-xs leading-5 text-amber-100"><AlertCircle size={17} className="mt-0.5 shrink-0" /><p><strong className="font-semibold">Registry not configured.</strong> Drafting and analytics remain available, but publication and onchain reads require a verified <code>NEXT_PUBLIC_REGISTRY_ADDRESS</code>. EquityOS never substitutes a sample deployment.</p></div>;
}
