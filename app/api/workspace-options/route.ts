import { NextRequest, NextResponse } from "next/server";
import { loadCmdbDatasetForDate, loadWorkspaceFilterOptionsForDate } from "@/lib/data-loader";
import { normalizeDataDate } from "@/lib/data-date";
import { buildWorkspaceServiceOptions } from "@/lib/workspace-service-scope";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const date = normalizeDataDate(request.nextUrl.searchParams.get("dataDate"));
    const [options, model] = await Promise.all([loadWorkspaceFilterOptionsForDate(date), loadCmdbDatasetForDate(date)]);
    return NextResponse.json({ ...options, ...buildWorkspaceServiceOptions(model) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to load workspace options." }, { status: 503 });
  }
}
