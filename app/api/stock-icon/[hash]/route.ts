import { NextResponse } from "next/server";
import { requestIcon } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  if (!/^[a-f0-9]{64}$/.test(hash)) return NextResponse.json({ error: "Invalid stock icon." }, { status: 400 });
  try {
    const body = await requestIcon(`https://metadata.coinbase.com/equity_icons/${hash}.png`);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "Content-Length": body.length.toString(),
        "Content-Type": "image/png",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Stock icon is temporarily unavailable." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
