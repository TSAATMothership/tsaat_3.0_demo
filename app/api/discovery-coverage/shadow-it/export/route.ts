import { documentResponse } from "@/lib/documents/server-response";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import { NextRequest, NextResponse } from "next/server";
import { loadShadowItExplorerData } from "@/lib/data-loader";
import { filterShadowRows, parseShadowFilters, type ShadowFilters } from "@/lib/shadow-it-explorer";
import { parseExplorerExportScope, type ExplorerExportScope } from "@/lib/workspace-request-scope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let scope: ExplorerExportScope;
  let filters: ShadowFilters;
  try {
    const input = await request.json();
    scope = parseExplorerExportScope(input.scope);
    filters = parseShadowFilters(input.filters);
  } catch {
    return NextResponse.json({ error: "Invalid Shadow IT export filters or scope." }, { status: 400 });
  }
  try {
    const data = await loadShadowItExplorerData(scope);
    return documentResponse(request, { version: 1, kind: "xlsx-shadow-it", title: "Shadow IT Explorer",
      filename: `shadow-it-explorer-${data.snapshotDate}.xlsx`, generatedAt: new Date().toISOString(),
      data: { rows: filterShadowRows(data.rows, filters, data.snapshotDate), snapshotDate: data.snapshotDate } } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export Shadow IT records." }, { status: 503 });
  }
}
