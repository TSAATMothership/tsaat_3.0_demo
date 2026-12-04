import { RiskProfile } from "@/components/risk-profile";
import { loadShadowItExplorerData } from "@/lib/data-loader";
import { extractDataDateParam, firstSearchParam, todayDateKey } from "@/lib/data-date";
import { buildRemediationPriorities } from "@/lib/remediation-priorities";
import { loadRiskProfileData } from "@/lib/risk-profile-data";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import type { RiskProfileKind } from "@/lib/risk-profile";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";

export async function RiskProfilePage({ searchParams, kind }: { searchParams: WorkspaceSearchParams; kind: RiskProfileKind }) {
  const isSystem = kind === "system";
  const title = isSystem ? "ICT System Risk Profile" : "Network Risk Profile";
  if (!hasWorkspaceScope(searchParams)) return null;

  try {
    const { model, findings, filters, assets, dataset, settings, severityDefinitions } = await loadRiskProfileData(searchParams, kind);
    const remediationPriorities = buildRemediationPriorities(findings, model.snapshotDate, severityDefinitions);
    const toolCoverage = buildScopedDiscoveryToolCoverage(assets, settings, dataset.discoveryCoverageEvaluations).toolCards
      .sort((left, right) => right.missing - left.missing || left.label.localeCompare(right.label))
      .map(({ id, label, coveragePercent }) => ({ id, label, coveragePercent }));
    const shadowItCount = model.entityCount ? await loadShadowItExplorerData({
      network: filters.managedNetwork, system: filters.ictSystem, securityDomain: filters.securityDomain, dataDate: model.snapshotDate
    }).then(({ rows }) => rows.length).catch(() => null) : null;
    const initialId = firstSearchParam(searchParams[isSystem ? "systemDetails" : "networkDetails"]);
    return <RiskProfile key={JSON.stringify([filters, model.snapshotDate, initialId])} model={model} filters={filters}
      remediationPriorities={remediationPriorities} toolCoverage={toolCoverage} shadowItCount={shadowItCount}
      selectedDataDate={extractDataDateParam(searchParams) ?? todayDateKey()} initialEntityId={initialId} />;
  } catch {
    return <section className="panel insights-error" role="alert">
      <h1>{title}</h1><p>Risk evidence is temporarily unavailable. Reload this view to try again.</p>
    </section>;
  }
}
