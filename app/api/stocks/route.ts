import { NextResponse } from "next/server";
import { getStockCollection } from "@/lib/server/stocks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const forceRefresh = new URL(request.url).searchParams.has("refresh");
    const collection = await getStockCollection(forceRefresh);
    const cacheControl = collection.servedFromStaleCache ? "no-store" : "public, max-age=30, stale-while-revalidate=60";
    return NextResponse.json(collection, { headers: { "Cache-Control": cacheControl } });
  } catch {
    return NextResponse.json({ error: "Tokenized stocks are temporarily unavailable. Please retry." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
