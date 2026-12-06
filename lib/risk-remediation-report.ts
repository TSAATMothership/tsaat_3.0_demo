import type { NextRequest } from "next/server";
import { documentResponse } from "@/lib/documents/server-response";
import { normalizeDataDate } from "@/lib/data-date";
import { findingDurationDays } from "@/lib/findings-duration";
import { parseSecurityDomainScope, securityDomainSelection } from "@/lib/security-domain.mjs";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";
import { hasWorkspaceScope, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { readWorkspaceServiceFilters } from "@/lib/workspace-request-scope";
import { loadRiskProfileData } from "@/lib/risk-profile-data";
import type { RiskProfileKind, RiskProfileModel, RiskProfileRow } from "@/lib/risk-profile";

export interface RiskRemediationReportData {
  title: string;
  snapshotDate: string;
  scope: string[];
  summary: Pick<RiskProfileModel, "entityCount" | "ciCount" | "spi" | "discovery" | "openFindings" | "p1p2" | "overdueFindings" | "severities">;
  entities: Pick<RiskProfileRow, "name" | "securityDomain" | "status" | "openFindings" | "overdue">[];
  findings: Array<{ id: string; asset: string; severity: string; priority: number; days: number | null; status: "open" | "closed"; title: string; action: string }>;
  discoveryGaps: Array<{ asset: string; missingTools: string[] }>;
  actions: Array<{ action: string; count: number }>;
}

export async function riskRemediationReport(request: NextRequest, kind: RiskProfileKind) {
  const query = request.nextUrl.searchParams;
  let scope: WorkspaceSearchParams;
  try {
    const dates = query.getAll("dataDate");
    if (dates.length > 1 || (dates.length && (!normalizeDataDate(dates[0]) || new Date(dates[0]).toISOString().slice(0, 10) !== dates[0]))) throw Error("Invalid date");
    const ids = (key: string) => {
      const values = scopeIds(query.getAll(key));
      if (values.length > 10000 || values.some(value => value.length > 255)) throw Error("Invalid scope");
      return values;
    };
    scope = { network: ids("network"), system: ids("system"), ...readWorkspaceServiceFilters(ids), dataDate: dates[0],
      securityDomain: parseSecurityDomainScope(query.has("securityDomain") ? query.getAll("securityDomain") : undefined) };
    if (!hasWorkspaceScope(scope)) throw Error("Missing scope");
  } catch {
    return Response.json({ error: "Select a valid workspace scope, security domains and snapshot." },
      { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const { model, findings, dataset, assets, settings } = await loadRiskProfileData(scope, kind);
    const open = findings.filter(finding => finding.status === "open");
    const title = (kind === "network" ? "Network" : "ICT System") + " Scope Remediation Report";
    const nameById = new Map(assets.map(asset => [asset.id, asset.name || asset.hostname || asset.id]));
    const actions = new Map<string, number>();
    for (const finding of open) {
      if (finding.complianceStatus !== "Non-compliant") continue;
      const action = finding.recommendedAction.trim() || "Review the evidence and assign a remediation owner.";
      actions.set(action, (actions.get(action) ?? 0) + 1);
    }
    const discovery = buildScopedDiscoveryToolCoverage(assets.filter(asset => asset.type === "server"), settings, dataset.discoveryCoverageEvaluations);
    const recordedCoverage = new Set(dataset.discoveryCoverageEvaluations?.map(row => row.assetId));
    const scopeLabels = (entities: { id: string; name: string }[], selected: string[], label: string) => {
      const names = new Map(entities.map(entity => [entity.id, entity.name]));
      return selected.map(id => label + ": " + (names.get(id) ?? id));
    };
    const data: RiskRemediationReportData = {
      title, snapshotDate: model.snapshotDate,
      scope: [...scopeLabels(dataset.managedNetworks, scopeIds(scope.network), "Network"),
        ...scopeLabels(dataset.ictSystems, scopeIds(scope.system), "ICT System"),
        "Security domains: " + (securityDomainSelection(scope.securityDomain).join(", ") || "None selected")],
      summary: { entityCount: model.entityCount, ciCount: model.ciCount, spi: model.spi, discovery: model.discovery,
        openFindings: model.openFindings, p1p2: model.p1p2, overdueFindings: model.overdueFindings, severities: model.severities },
      entities: model.rows.map(({ name, securityDomain, status, openFindings, overdue }) => ({ name, securityDomain, status, openFindings, overdue })),
      findings: [...findings].sort((a, b) => Number(a.status === "closed") - Number(b.status === "closed") || a.priorityRank - b.priorityRank || a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id))
        .map(finding => ({ id: finding.id, asset: nameById.get(finding.scope.assetId) ?? finding.scope.assetId,
          severity: finding.severity, priority: finding.priorityRank, days: findingDurationDays(finding, model.snapshotDate),
          status: finding.status, title: finding.title, action: finding.recommendedAction })),
      discoveryGaps: discovery.assetCoverages.filter(row => recordedCoverage.has(row.assetId) && row.missingToolNames.length)
        .map(row => ({ asset: nameById.get(row.assetId) ?? row.assetId, missingTools: [...row.missingToolNames].sort((a, b) => a.localeCompare(b, "en-AU")) }))
        .sort((a, b) => a.asset.localeCompare(b.asset, "en-AU", { numeric: true })),
      actions: [...actions.entries()].map(([action, count]) => ({ action, count }))
        .sort((a, b) => b.count - a.count || a.action.localeCompare(b.action, "en-AU"))
    };
    return documentResponse(request, { version: 1, kind: "pdf-risk-remediation",
      filename: (kind === "network" ? "networks" : "systems") + "-remediation-report-" + model.snapshotDate + ".pdf",
      title, generatedAt: new Date().toISOString(), data });
  } catch {
    return Response.json({ error: "Unable to load remediation report evidence. Try again." },
      { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
