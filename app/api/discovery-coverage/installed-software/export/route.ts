import { documentResponse } from "@/lib/documents/server-response";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import { NextRequest, NextResponse } from "next/server";
import { loadInstalledSoftwareExplorerData } from "@/lib/data-loader";
import { filterSoftwareRows, parseSoftwareFilters, type SoftwareFilters } from "@/lib/installed-software-explorer";
import { parseExplorerExportScope, type ExplorerExportScope } from "@/lib/workspace-request-scope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let scope: ExplorerExportScope;
  let filters: SoftwareFilters;
  try {
    const input = await request.json();
    scope = parseExplorerExportScope(input.scope);
    filters = parseSoftwareFilters(input.filters);
  } catch {
    return NextResponse.json({ error: "Invalid software export filters or scope." }, { status: 400 });
  }
  try {
    const data = await loadInstalledSoftwareExplorerData(scope);
    return documentResponse(request, { version: 1, kind: "xlsx-software", title: "Installed Software Explorer",
      filename: `installed-software-explorer-${data.snapshotDate}.xlsx`, generatedAt: new Date().toISOString(),
      data: { rows: filterSoftwareRows(data.rows, filters, data.snapshotDate), snapshotDate: data.snapshotDate } } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export installed software records." }, { status: 503 });
  }
}
