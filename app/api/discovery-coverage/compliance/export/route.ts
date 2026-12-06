import { NextRequest, NextResponse } from "next/server";
import { normalizeDataDate } from "@/lib/data-date";
import { buildDiscoveryComplianceRows, discoveryComplianceColumns, discoveryComplianceSearch, parseDiscoveryComplianceFilters } from "@/lib/discovery-compliance-explorer";
import { discoveryCoverageScope, discoveryScopeExtras, loadScopedDiscoveryCoverage } from "@/lib/discovery-coverage-data";
import { documentResponse } from "@/lib/documents/server-response";
import type { WorkbookDocumentJob } from "@/lib/documents/workbooks";
import { prepareExplorerRows, queryExplorerRows, type ExplorerTableFilters } from "@/lib/explorer-table";
import { parseSecurityDomainScope } from "@/lib/security-domain.mjs";
import { WORKSPACE_SERVICE_SCOPE_KEYS, hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let scope: WorkspaceSearchParams;
  let filters: ExplorerTableFilters;
  try {
    const input = await request.json();
    if (!input?.scope || typeof input.scope !== "object" || Array.isArray(input.scope)) throw new Error("Invalid scope.");
    const raw = input.scope as Record<string, unknown>;
    if (typeof raw.dataDate !== "string" || !normalizeDataDate(raw.dataDate)) throw new Error("Invalid date.");
    scope = { dataDate: raw.dataDate, securityDomain: parseSecurityDomainScope(raw.securityDomain) };
    for (const key of ["network", "system", ...WORKSPACE_SERVICE_SCOPE_KEYS, ...discoveryScopeExtras]) {
      const value = raw[key];
      if (value === undefined) continue;
      const values = Array.isArray(value) ? value : [value];
      if (values.length > 10000 || !values.every((item): item is string => typeof item === "string" && item.length <= 1024)) throw new Error("Invalid scope.");
      scope[key] = values;
    }
    scope = discoveryCoverageScope(scope);
    if (!hasWorkspaceScope(scope)) throw new Error("Select a managed network or ICT system.");
    filters = parseDiscoveryComplianceFilters(input.filters);
  } catch {
    return NextResponse.json({ error: "Invalid discovery compliance export filters or scope." }, { status: 400 });
  }
  try {
    const { dataset, assets, coverage } = await loadScopedDiscoveryCoverage(scope);
    const prepared = prepareExplorerRows(buildDiscoveryComplianceRows(assets, coverage, dataset), discoveryComplianceColumns, discoveryComplianceSearch);
    const { filtered: rows } = queryExplorerRows(prepared, discoveryComplianceColumns, filters);
    return documentResponse(request, { version: 1, kind: "xlsx-compliance", title: "Discovery Compliance Explorer",
      filename: `discovery-compliance-explorer-${dataset.snapshotDate}.xlsx`, generatedAt: new Date().toISOString(),
      data: { rows, snapshotDate: dataset.snapshotDate } } satisfies WorkbookDocumentJob);
  } catch {
    return NextResponse.json({ error: "Unable to export discovery compliance records." }, { status: 503 });
  }
}
