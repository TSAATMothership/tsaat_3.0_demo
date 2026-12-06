import { documentResponse } from "@/lib/documents/server-response";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import { NextRequest, NextResponse } from "next/server";
import { loadEndpointExplorerSelection } from "@/lib/endpoint-explorer-data";
import { filterEndpointRows, parseEndpointAssessmentFilter, parseEndpointFilters, type EndpointAssessmentFilter, type EndpointFilters } from "@/lib/endpoint-explorer";
import { parseExplorerExportScope, type ExplorerExportScope } from "@/lib/workspace-request-scope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let scope: ExplorerExportScope;
  let filters: EndpointFilters;
  let assessment: EndpointAssessmentFilter | undefined;
  try {
    const input = await request.json();
    scope = parseExplorerExportScope(input.scope);
    filters = parseEndpointFilters(input.filters);
    assessment = parseEndpointAssessmentFilter(input.assessment);
  } catch {
    return NextResponse.json({ error: "Invalid endpoint export filters or scope." }, { status: 400 });
  }
  try {
    const data = await loadEndpointExplorerSelection(scope, assessment);
    const matching = filterEndpointRows(data.rows, filters, data.snapshotDate);
    return documentResponse(request, { version: 1, kind: "xlsx-endpoints", title: "End Point Explorer",
      filename: `end-point-explorer-${data.snapshotDate}.xlsx`, generatedAt: new Date().toISOString(),
      data: { rows: matching, snapshotDate: data.snapshotDate } } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export endpoint records." }, { status: 503 });
  }
}
