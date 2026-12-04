import "server-only";
import { loadDiscoveryToolsSettings } from "@/lib/data-loader";
import { projectFindingsAsOf } from "@/lib/findings-register-data";
import { getObservedMeasuresData } from "@/lib/observed-measures-data";
import { buildRiskProfile, riskProfileScope, type RiskProfileKind } from "@/lib/risk-profile";
import { scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export async function loadRiskAssessmentScope(searchParams: WorkspaceSearchParams, kind: RiskProfileKind) {
  const scopeParams = { network: searchParams.network, system: searchParams.system,
    securityDomain: searchParams.securityDomain, dataDate: searchParams.dataDate };
  const [measures, settings] = await Promise.all([getObservedMeasuresData(scopeParams), loadDiscoveryToolsSettings()]);
  const { dataset, filters } = measures;
  const scope = scopeIds(scopeParams.network).length && !filters.managedNetwork
    ? { networks: [], systems: [], relatedSystems: [], relatedAssets: [], assets: [] }
    : riskProfileScope(dataset, filters, kind);
  return { ...measures, scope, settings };
}

export async function loadRiskProfileData(searchParams: WorkspaceSearchParams, kind: RiskProfileKind) {
  const { dataset, filters, evaluations, spiDefinitions, severityDefinitions, measuresSettings, scope, settings } =
    await loadRiskAssessmentScope(searchParams, kind);
  const findings = projectFindingsAsOf(dataset.findings ?? [], new Set(scope.assets.map(asset => asset.id)), dataset.snapshotDate);
  const model = buildRiskProfile({ dataset, scope, settings, kind, evaluations, findings, spiDefinitions, severityDefinitions, measuresSettings });
  return { model, findings, filters, dataset, assets: scope.assets, settings, severityDefinitions };
}
