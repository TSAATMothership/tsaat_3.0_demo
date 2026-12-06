import { documentResponse } from "@/lib/documents/server-response";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import type { ExplorerTableFilters } from "@/lib/explorer-table";
import { NextRequest, NextResponse } from "next/server";
import { loadSecurityVulnerabilityExplorerData } from "@/lib/data-loader";
import { filterVulnerabilityRows, parseVulnerabilityFilters } from "@/lib/security-vulnerability-explorer";
import { parseExplorerExportScope, type ExplorerExportScope } from "@/lib/workspace-request-scope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let scope: ExplorerExportScope;
  let filters: ExplorerTableFilters;
  try {
    const input = await request.json();
    scope = parseExplorerExportScope(input.scope);
    filters = parseVulnerabilityFilters(input.filters);
  } catch {
    return NextResponse.json({ error: "Invalid vulnerability export filters or scope." }, { status: 400 });
  }
  try {
    const data = await loadSecurityVulnerabilityExplorerData(scope);
    return documentResponse(request, { version: 1, kind: "xlsx-vulnerabilities", title: "Security Vulnerability Explorer",
      filename: `security-vulnerability-explorer-${data.snapshotDate}.xlsx`, generatedAt: new Date().toISOString(),
      data: { rows: filterVulnerabilityRows(data.rows, filters), snapshotDate: data.snapshotDate } } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export security vulnerability records." }, { status: 503 });
  }
}
