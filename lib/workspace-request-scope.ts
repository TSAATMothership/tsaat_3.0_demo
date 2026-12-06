import { normalizeDataDate } from "@/lib/data-date";
import { parseSecurityDomainScope } from "@/lib/security-domain.mjs";
import { WORKSPACE_SERVICE_SCOPE_KEYS, hasWorkspaceServiceScope, scopeIds, workspaceSystemIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

type ServiceScopeKey = typeof WORKSPACE_SERVICE_SCOPE_KEYS[number];
type ServiceFilters = Partial<Record<ServiceScopeKey, string[]>>;

export interface ExplorerExportScope extends WorkspaceSearchParams, ServiceFilters {
  network: string[];
  system: string[];
  securityDomain?: string;
  dataDate: string;
}

export function readWorkspaceServiceFilters(readIds: (key: ServiceScopeKey) => string[]): ServiceFilters {
  const [missionService, businessService] = WORKSPACE_SERVICE_SCOPE_KEYS.map(readIds);
  if (missionService.length && businessService.length) throw new Error("Select only one type of service.");
  if (missionService.length) return { missionService };
  if (businessService.length) return { businessService };
  return {};
}

export function parseExplorerExportScope(value: unknown): ExplorerExportScope {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid scope.");
  const input = value as Record<string, unknown>;
  const readIds = (key: string) => {
    const values = input[key];
    if (!Array.isArray(values) || values.length > 10000 || !values.every(id => typeof id === "string" && id.length <= 255)) {
      throw new Error("Invalid scope.");
    }
    return scopeIds(values);
  };
  const network = readIds("network"), system = readIds("system");
  const services = readWorkspaceServiceFilters(key => input[key] === undefined ? [] : readIds(key));
  const hasService = hasWorkspaceServiceScope(services);
  if ((network.length && (system.length || hasService)) || (!network.length && !system.length && !hasService)) {
    throw new Error("Select one entity scope.");
  }
  const dataDate = typeof input.dataDate === "string" ? normalizeDataDate(input.dataDate) : undefined;
  if (!dataDate) throw new Error("Invalid snapshot date.");
  return { network, system: workspaceSystemIds({ system, ...services }), ...services, securityDomain: parseSecurityDomainScope(input.securityDomain), dataDate };
}
