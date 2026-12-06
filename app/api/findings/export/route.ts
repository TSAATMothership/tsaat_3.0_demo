import { NextRequest, NextResponse } from "next/server";
import { documentResponse } from "@/lib/documents/server-response";
import { filterFindingsRegisterSelection, isFindingsDate, loadFindingsRegisterData } from "@/lib/findings-register-data";
import { csvCell } from "@/lib/findings-csv";
import { findingDurationDays } from "@/lib/findings-duration";
import type { FindingsExportContext } from "@/lib/findings-export";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import { hasWorkspaceScope, WORKSPACE_SCOPE_KEYS, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { parseExplorerExportScope } from "@/lib/workspace-request-scope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function validIds(value: unknown, limit: number): value is string[] {
  return Array.isArray(value) && value.length <= limit && value.every(id =>
    typeof id === "string" && id.trim().length > 0 && id.length <= 255);
}

export async function GET(request: NextRequest) {
  const params: WorkspaceSearchParams = {};
  const query = request.nextUrl.searchParams;
  for (const name of [...WORKSPACE_SCOPE_KEYS, "asOf", "spi", "priority", "severity", "durationMin", "durationMax"]) {
    if (query.has(name)) params[name] = query.getAll(name);
  }
  if (!hasWorkspaceScope(params)) {
    return NextResponse.json({ error: "Select a network, ICT system or service to export findings." }, { status: 400 });
  }
  params.findingsTab = query.get("findingsTab") ?? query.get("status") ?? "open";
  try {
    const data = await loadFindingsRegisterData(params);
    const search = query.get("search")?.trim().toLowerCase();
    const findings = filterFindingsRegisterSelection(data).filter(row =>
      !search || [row.id, row.title, row.severity, row.recommendedAction, ...Object.values(row.evidence)]
        .join(" ").toLowerCase().includes(search))
      .map(row => ({ ...row, openTimestamp: row.timestamp, closeTimestamp: row.closedTimestamp ?? null,
        durationDays: findingDurationDays(row, data.selectedAsOf) }));
    if (query.get("format") !== "csv") return NextResponse.json({ findings, generatedAt: new Date().toISOString() });
    const header = ["id", "priorityRank", "spiId", "severity", "status", "complianceStatus", "timestamp", "networkId",
      "systemId", "environment", "assetId", "title", "evidence", "recommendedAction", "openTimestamp", "closeTimestamp", "durationDays"];
    const rows = findings.map(row => [row.id, row.priorityRank, row.spiId, row.severity, row.status, row.complianceStatus,
      row.timestamp, row.scope.networkId, row.scope.systemId, row.scope.environmentType, row.scope.assetId, row.title,
      JSON.stringify(row.evidence), row.recommendedAction, row.openTimestamp, row.closeTimestamp, row.durationDays]);
    return new NextResponse([header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=dct-findings.csv" }
    });
  } catch {
    return NextResponse.json({ error: "Unable to export findings." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let context: FindingsExportContext;
  let findingIds: string[];
  try {
    const input = await request.json();
    if (!validIds(input.scope?.network, 10000) || !validIds(input.scope?.system, 10000) ||
        !isFindingsDate(input.scope?.dataDate) || !isFindingsDate(input.asOf) ||
        (input.status !== "open" && input.status !== "closed") ||
        !validIds(input.findingIds, 1048575) || !input.findingIds.length) throw new Error("Invalid selection.");
    context = { scope: parseExplorerExportScope(input.scope), asOf: input.asOf, status: input.status };
    findingIds = [...new Set<string>(input.findingIds)];
  } catch {
    return NextResponse.json({ error: "Invalid findings export selection or scope." }, { status: 400 });
  }
  try {
    const data = await loadFindingsRegisterData({ ...context.scope, asOf: context.asOf, findingsTab: context.status });
    const byId = new Map(data.findings.map(finding => [finding.id, finding]));
    if (data.today !== context.scope.dataDate || data.selectedAsOf !== context.asOf || findingIds.some(id => !byId.has(id))) {
      return NextResponse.json({ error: "Findings have changed. Refresh the register and try again." }, { status: 409 });
    }
    return documentResponse(request, { version: 1, kind: "xlsx-findings", title: "Findings and affected CIs",
      filename: `dct-findings-${context.asOf}.xlsx`, generatedAt: new Date().toISOString(),
      data: { findings: findingIds.flatMap(id => byId.get(id) ?? []), asOf: context.asOf,
        assetDetailsByAssetId: data.assetDetailsByAssetId, configuration: data.findingDisplayConfiguration }
    } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export findings and affected CIs." }, { status: 503 });
  }
}
