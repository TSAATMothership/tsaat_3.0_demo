import { RiskProfile } from "@/components/risk-profile";
import { loadShadowItExplorerData } from "@/lib/data-loader";
import { extractDataDateParam, firstSearchParam, todayDateKey } from "@/lib/data-date";
import { buildRemediationPriorities } from "@/lib/remediation-priorities";
import { loadRiskProfilePageData } from "@/lib/risk-profile-data";
import { hasWorkspaceScope, serviceScopeFromFilters, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import type { RiskProfileKind } from "@/lib/risk-profile";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";

export async function RiskProfilePage({ searchParams, kind }: { searchParams: WorkspaceSearchParams; kind: RiskProfileKind }) {
  if (!hasWorkspaceScope(searchParams)) return null;

  try {
    const { model, findings, filters, assets, dataset, settings, severityDefinitions, scopeRows } = await loadRiskProfilePageData(searchParams, kind);
    const remediationPriorities = buildRemediationPriorities(findings, model.snapshotDate, severityDefinitions);
    const toolCoverage = buildScopedDiscoveryToolCoverage(assets, settings, dataset.discoveryCoverageEvaluations).toolCards
      .sort((left, right) => right.missing - left.missing || left.label.localeCompare(right.label))
      .map(({ id, label, coveragePercent }) => ({ id, label, coveragePercent }));
    const shadowItCount = model.entityCount ? await loadShadowItExplorerData({
      network: filters.managedNetwork, system: filters.ictSystem, ...serviceScopeFromFilters(filters),
      securityDomain: filters.securityDomain, dataDate: model.snapshotDate
    }).then(({ rows }) => rows.length).catch(() => null) : null;
    const networkDetails = firstSearchParam(searchParams.networkDetails);
    const systemDetails = firstSearchParam(searchParams.systemDetails);
    const initialEntity = networkDetails && scopeRows.network.some(row => row.id === networkDetails)
      ? { kind: "network" as const, id: networkDetails }
      : systemDetails && scopeRows.system.some(row => row.id === systemDetails)
        ? { kind: "system" as const, id: systemDetails }
        : undefined;
    return <RiskProfile key={JSON.stringify([filters, model.snapshotDate, initialEntity])} model={model} filters={filters}
      remediationPriorities={remediationPriorities} toolCoverage={toolCoverage} shadowItCount={shadowItCount}
      selectedDataDate={extractDataDateParam(searchParams) ?? todayDateKey()} scopeRows={scopeRows} initialEntity={initialEntity} />;
  } catch {
    return <section className="panel insights-error" role="alert">
      <h1>Risk Profile</h1><p>Risk evidence is temporarily unavailable. Reload this view to try again.</p>
    </section>;
  }
}
