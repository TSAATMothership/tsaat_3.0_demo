import { firstSearchParam } from "@/lib/data-date";
import { discoveryComplianceLabels } from "@/lib/discovery-compliance-explorer";
import { discoveryScopeExtras } from "@/lib/discovery-filter-scope";
import type { EndpointFilters } from "@/lib/endpoint-explorer";
import type { SoftwareFilters } from "@/lib/installed-software-explorer";
import type { ShadowFilters } from "@/lib/shadow-it-explorer";
import type { ExplorerTableFilters } from "@/lib/explorer-table";
import { WORKSPACE_SERVICE_SCOPE_KEYS, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { securityDomainFilter } from "@/lib/security-domain.mjs";

type ExplorerFilters = {
  compliance: ExplorerTableFilters;
  endpoints: EndpointFilters;
  "installed-software": SoftwareFilters;
  "security-vulnerabilities": ExplorerTableFilters;
  "shadow-it": ShadowFilters;
};

/** Only carry the shared workspace scope; local filters belong to their destination. */
export function discoveryExplorerHref<V extends keyof ExplorerFilters>(
  view: V, scope: WorkspaceSearchParams, snapshotDate: string, filters?: ExplorerFilters[V]
): string {
  const query = new URLSearchParams({ discoveryView: view, dataDate: snapshotDate });
  const domain = securityDomainFilter(scope.securityDomain);
  if (domain) query.set("securityDomain", domain);
  for (const key of ["network", "system", ...WORKSPACE_SERVICE_SCOPE_KEYS] as const) {
    const ids = scopeIds(scope[key]);
    if (ids.length) query.set(key, ids.join(","));
  }
  if (filters) query.set("discoveryFilters", JSON.stringify(filters));
  return `/discovery-coverage?${query}`;
}

export function discoveryComplianceHref(scope: WorkspaceSearchParams & { dataDate: string }, filters?: ExplorerTableFilters): string {
  const href = discoveryExplorerHref("compliance", scope, scope.dataDate, filters);
  const [path, search] = href.split("?");
  const query = new URLSearchParams(search);
  for (const key of discoveryScopeExtras) {
    const value = firstSearchParam(scope[key]);
    if (value) query.set(key, value);
  }
  return `${path}?${query}`;
}

export function discoveryToolGapsHref(scope: WorkspaceSearchParams & { dataDate: string }, tool: string): string {
  return discoveryComplianceHref(scope, {
    search: "", columns: { compliant: [discoveryComplianceLabels.nonCompliant], missingTools: [tool] }
  });
}

/** Treat a malformed or out-of-date deep link as the unfiltered explorer. */
export function initialDiscoveryFilters<T>(
  value: string | string[] | undefined, parse: (value: unknown) => T, empty: () => T
): T {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || raw.length > 12000) return empty();
  try { return parse(JSON.parse(raw)); } catch { return empty(); }
}
