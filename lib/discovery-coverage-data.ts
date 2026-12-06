import { loadDatasetForDate, loadDiscoveryToolsSettings } from "@/lib/data-loader";
import { discoveryScopeExtras, filterDiscoveryAssets } from "@/lib/discovery-filter-scope";
import { isUnassignedNetworkId } from "@/lib/network-scope";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import { applyAssetFilters, parseFilters } from "@/lib/selectors";
import { WORKSPACE_SERVICE_SCOPE_KEYS, hasWorkspaceScope, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export { discoveryScopeExtras };

export function discoveryCoverageScope(params: WorkspaceSearchParams): WorkspaceSearchParams {
  const scope: WorkspaceSearchParams = {
    network: scopeIds(params.network).filter(id => !isUnassignedNetworkId(id)),
    system: scopeIds(params.system), securityDomain: securityDomainFilter(params.securityDomain),
    dataDate: Array.isArray(params.dataDate) ? params.dataDate[0] : params.dataDate
  };
  for (const key of WORKSPACE_SERVICE_SCOPE_KEYS) {
    const ids = scopeIds(params[key]);
    if (ids.length) scope[key] = ids;
  }
  for (const key of discoveryScopeExtras) scope[key] = Array.isArray(params[key]) ? params[key][0] : params[key];
  return scope;
}

/** Resolve the selected snapshot once for the page, exports and tool drill-through. */
export async function loadScopedDiscoveryCoverage(params: WorkspaceSearchParams) {
  const scope = discoveryCoverageScope(params);
  if (!hasWorkspaceScope(scope)) throw new Error("Select a managed network or ICT system.");
  const [dataset, settings] = await Promise.all([
    loadDatasetForDate(typeof scope.dataDate === "string" ? scope.dataDate : undefined, { profile: "summary" }),
    loadDiscoveryToolsSettings()
  ]);
  const assets = filterDiscoveryAssets(applyAssetFilters(dataset.assets, dataset.ictSystems, parseFilters(scope)), scope);
  const coverage = buildScopedDiscoveryToolCoverage(assets, settings, dataset.discoveryCoverageEvaluations);
  const resolvedScope: WorkspaceSearchParams & { dataDate: string } = { ...scope, dataDate: dataset.snapshotDate };
  return { dataset, assets, settings, coverage, scope: resolvedScope };
}
