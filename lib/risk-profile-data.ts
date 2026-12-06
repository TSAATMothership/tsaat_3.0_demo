import "server-only";
import { loadDiscoveryToolsSettings } from "@/lib/data-loader";
import { projectFindingsAsOf } from "@/lib/findings-register-data";
import { getObservedMeasuresData } from "@/lib/observed-measures-data";
import { buildRiskProfile, riskProfileScope, type RiskProfileKind } from "@/lib/risk-profile";
import type { Dataset, Filters } from "@/lib/types";
import { scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

function selectRiskScope(dataset: Dataset, filters: Filters, requestedNetwork: WorkspaceSearchParams["network"], kind: RiskProfileKind) {
  if (scopeIds(requestedNetwork).length && !filters.managedNetwork) {
    return { networks: [], systems: [], relatedSystems: [], relatedAssets: [], assets: [], serviceScope: false };
  }
  return riskProfileScope(dataset, filters, kind);
}

export async function loadRiskAssessmentScope(searchParams: WorkspaceSearchParams, kind: RiskProfileKind) {
  const scopeParams = { network: searchParams.network, system: searchParams.system,
    missionService: searchParams.missionService, businessService: searchParams.businessService,
    securityDomain: searchParams.securityDomain, dataDate: searchParams.dataDate };
  const [measures, settings] = await Promise.all([getObservedMeasuresData(scopeParams), loadDiscoveryToolsSettings()]);
  const { dataset, filters } = measures;
  const scope = selectRiskScope(dataset, filters, scopeParams.network, kind);
  return { ...measures, scope, settings };
}

function buildScopedProfile(data: Awaited<ReturnType<typeof loadRiskAssessmentScope>>, kind: RiskProfileKind, scope = data.scope) {
  const { dataset, filters, evaluations, severityDefinitions, settings } = data;
  const findings = projectFindingsAsOf(dataset.findings ?? [], new Set(scope.assets.map(asset => asset.id)), dataset.snapshotDate);
  const model = buildRiskProfile({ dataset, scope, settings, kind, evaluations, findings, severityDefinitions });
  return { model, findings, filters, dataset, assets: scope.assets, settings, severityDefinitions };
}

export async function loadRiskProfileData(searchParams: WorkspaceSearchParams, kind: RiskProfileKind) {
  return buildScopedProfile(await loadRiskAssessmentScope(searchParams, kind), kind);
}

export async function loadRiskProfilePageData(searchParams: WorkspaceSearchParams, kind: RiskProfileKind) {
  const data = await loadRiskAssessmentScope(searchParams, kind);
  const primary = buildScopedProfile(data, kind);
  const otherKind = kind === "network" ? "system" : "network";
  const otherScope = selectRiskScope(data.dataset, data.filters, searchParams.network, otherKind);
  const other = buildScopedProfile(data, otherKind, otherScope);
  return {
    ...primary,
    scopeRows: kind === "network"
      ? { network: primary.model.rows, system: other.model.rows }
      : { network: other.model.rows, system: primary.model.rows }
  };
}
