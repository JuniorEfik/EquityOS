import { formatBasisPoints } from "@/lib/format";
import type { IndexConstituent } from "@/lib/indexes";

const colors = ["#c7f36b", "#70d6b1", "#72a7ff", "#f5b86b", "#b99af5", "#ec8c98", "#85c8d8", "#d4df8b", "#e6a3d5", "#9aa69e"];

export function AllocationDonut({ constituents, labels }: { constituents: IndexConstituent[]; labels?: Map<string, string> }) {
  const total = constituents.reduce((sum, item) => sum + item.weightBps, 0);
  let consumed = 0;
  const segments = constituents.map((item, index) => {
    const start = total ? consumed / total * 100 : 0;
    consumed += item.weightBps;
    const end = total ? consumed / total * 100 : 0;
    return `${colors[index % colors.length]} ${start}% ${end}%`;
  });
  return <div className="flex items-center gap-6"><div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: total ? `conic-gradient(${segments.join(",")})` : "#202622" }} role="img" aria-label={`Allocation chart with ${constituents.length} constituents`}><div className="grid h-[104px] w-[104px] place-items-center rounded-full bg-[#101412] text-center"><div><p className="font-mono text-xl">{formatBasisPoints(total)}</p><p className="label mt-1">Allocated</p></div></div></div><div className="min-w-0 flex-1 space-y-2">{constituents.slice(0, 5).map((item, index) => <div key={item.tokenAddress} className="flex items-center gap-2 text-xs"><span className="h-2 w-2 shrink-0" style={{ backgroundColor: colors[index % colors.length] }} /><span className="min-w-0 flex-1 truncate text-zinc-400">{labels?.get(item.tokenAddress.toLowerCase()) || `${item.tokenAddress.slice(0, 6)}…${item.tokenAddress.slice(-4)}`}</span><span className="font-mono text-zinc-300">{formatBasisPoints(item.weightBps)}</span></div>)}{constituents.length > 5 && <p className="text-xs text-zinc-600">+ {constituents.length - 5} more constituents</p>}</div></div>;
}
