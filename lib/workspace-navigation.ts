import { securityDomainFilter } from "@/lib/security-domain.mjs";
import { resolveMeasuresTab } from "@/lib/measures-tab-routing";
import type { Filters } from "@/lib/types";
export type WorkspaceSearchParams = Record<string, string | string[] | undefined>;

const LEGACY_ICT_RISK_PROFILE_PATH = "/ict-system-risk-profile";
export const RISK_PROFILE_PATH = "/network-risk-profile";

/** Scope IDs use comma-separated values; repeated query parameters are accepted too. */
export function scopeIds(value: string | string[] | null | undefined): string[] {
  return [...new Set((Array.isArray(value) ? value : [value ?? ""])
    .flatMap((part) => part.split(",")).map((id) => id.trim()).filter(Boolean))].sort();
}

export const WORKSPACE_SERVICE_SCOPE_KEYS = ["missionService", "businessService"] as const;
const entityScopeKeys = ["network", "system", ...WORKSPACE_SERVICE_SCOPE_KEYS] as const;
export const WORKSPACE_SCOPE_KEYS = [...entityScopeKeys, "securityDomain", "dataDate"] as const;
export type WorkspaceScopeKind = typeof entityScopeKeys[number] | "securityDomain";
export const EMPTY_SERVICE_SYSTEM_ID = "__no_service_match__";

export function hasWorkspaceServiceScope(params: WorkspaceSearchParams): boolean {
  return WORKSPACE_SERVICE_SCOPE_KEYS.some(key => scopeIds(params[key]).length > 0);
}

export function serviceScopeFromFilters(filters: Filters) {
  return { missionService: filters.workspaceMissionService, businessService: filters.workspaceBusinessService };
}

export function readWorkspaceScope(params: Pick<URLSearchParams, "getAll">): WorkspaceSearchParams {
  return Object.fromEntries(WORKSPACE_SCOPE_KEYS.flatMap(key => {
    const values = params.getAll(key);
    return values.length ? [[key, values]] : [];
  }));
}

/** A service bookmark awaiting resolution must never fall through to unfiltered inventory. */
export function workspaceSystemIds(params: WorkspaceSearchParams): string[] {
  const ids = scopeIds(params.system);
  return ids.length || !hasWorkspaceServiceScope(params) ? ids : [EMPTY_SERVICE_SYSTEM_ID];
}

export function hasWorkspaceScope(params: WorkspaceSearchParams): boolean {
  return entityScopeKeys.some(key => scopeIds(params[key]).length > 0);
}

export function updateWorkspaceScope(params: URLSearchParams, kind: WorkspaceScopeKind, ids: string[]): URLSearchParams {
  const next = new URLSearchParams(params);
  if (kind === "securityDomain") {
    const domain = securityDomainFilter(ids);
    if (domain) next.set(kind, domain); else next.delete(kind);
    for (const key of ["page", "assetId", "systemPage", "networkPage", "discoveryFilters", "impactAssetId", "networkDetails", "systemDetails"]) next.delete(key);
    return next;
  }
  const selected = scopeIds(ids);
  const activeService = WORKSPACE_SERVICE_SCOPE_KEYS.some(key => scopeIds(next.getAll(key)).length > 0);
  const serviceKind = kind === "missionService" || kind === "businessService";
  if (selected.length) {
    for (const key of entityScopeKeys) next.delete(key);
    next.set(kind, selected.join(","));
  } else if (kind !== "system" || !activeService) {
    if (serviceKind && next.has(kind)) next.delete("system");
    next.delete(kind);
  }
  for (const key of ["page", "assetId", "systemPage", "networkPage", "networkDetails", "systemDetails"]) next.delete(key);
  return next;
}

export function sameWorkspaceScope(left: URLSearchParams, right: URLSearchParams): boolean {
  const compareSystems = !hasWorkspaceServiceScope(readWorkspaceScope(left)) || !hasWorkspaceServiceScope(readWorkspaceScope(right));
  return securityDomainFilter(left.has("securityDomain") ? left.getAll("securityDomain") : undefined) === securityDomainFilter(right.has("securityDomain") ? right.getAll("securityDomain") : undefined) && entityScopeKeys.every((kind) =>
    (kind === "system" && !compareSystems) || JSON.stringify(scopeIds(left.getAll(kind))) === JSON.stringify(scopeIds(right.getAll(kind))));
}

/** Apply a pending selection to the current sidebar view, preserving its local tab and date. */
export function workspaceScopeUpdateHref(pathname: string, params: URLSearchParams): string {
  const target = pathname === LEGACY_ICT_RISK_PROFILE_PATH ? RISK_PROFILE_PATH : pathname;
  return target + (params.size ? "?" + params : "");
}

export function legacyRiskProfileHref(searchParams: WorkspaceSearchParams): string {
  const scope = new URLSearchParams();
  for (const key of [...WORKSPACE_SCOPE_KEYS, "riskView", "networkDetails", "systemDetails"]) {
    const value = searchParams[key];
    if (value) scope.set(key, Array.isArray(value) ? value.join(",") : value);
  }
  return workspaceScopeUpdateHref(RISK_PROFILE_PATH, scope);
}

export interface WorkspaceItem { id: string; label: string; href: string; sidebar?: boolean }
export interface WorkspaceGroup { id: string; label: string; items: WorkspaceItem[] }

export const MEASURES_SECTION_LABEL = "Goverance Measures";
export const INSIGHTS_SECTION_LABEL = "Governance Insights";

export const WORKSPACE_GROUPS: WorkspaceGroup[] = [
  { id: "cyber-security", label: "Cyber Security", items: [
    { id: "network-risk-profile", label: "Risk Profile", href: "/network-risk-profile" }
  ] },
  { id: "discovery", label: "Discovery", items: [
    { id: "discovery-endpoints", label: "End Point Explorer", href: "/discovery-coverage?discoveryView=endpoints" },
    { id: "discovery-software", label: "Installed Software Explorer", href: "/discovery-coverage?discoveryView=installed-software" },
    { id: "discovery-vulnerabilities", label: "Security Vulnerability Explorer", href: "/discovery-coverage?discoveryView=security-vulnerabilities" },
    { id: "discovery-compliance", label: "Discovery Compliance Explorer", href: "/discovery-coverage?discoveryView=compliance" },
    { id: "discovery-shadow-it", label: "Shadow IT Explorer", href: "/discovery-coverage?discoveryView=shadow-it" },
    { id: "discovery-topology", label: "Topology Explorer", href: "/discovery-coverage?discoveryView=topology" },
    { id: "discovery-tools", label: "Discovery Tool Coverage", href: "/discovery-coverage?discoveryView=tools" }
  ] },
  { id: "findings", label: "Findings", items: [
    { id: "findings-register", label: "Findings Register", href: "/findings" }
  ] },
  { id: "observed-measures", label: MEASURES_SECTION_LABEL, items: [
    { id: "measures-kpi", label: "Key Performance Indicators (KPIs)", href: "/measures?measuresTab=measures-kpi" },
    { id: "measures-spi", label: "Security Posture Indicators (SPIs)", href: "/measures?measuresTab=measures-spi" }
  ] },
  { id: "governance", label: INSIGHTS_SECTION_LABEL, items: [
    { id: "governance-software-insights", label: "Installed Software Insights", href: "/governance/installed-software-insights" },
    { id: "governance-endpoint-insights", label: "End Point Insights", href: "/governance/end-point-insights" },
    { id: "governance-vulnerability-insights", label: "Security Vulnerability Insights", href: "/governance/security-vulnerability-insights" },
    { id: "governance-discovery-compliance-insights", label: "Discovery Compliance Insights", href: "/governance/discovery-compliance-insights" },
    { id: "governance-modelling-insights", label: "Modelling Insights", href: "/governance/modelling-insights" }
  ] }
];
export const WORKSPACE_LINKS: WorkspaceItem[] = [
];

export function workspaceHref(href: string, current: URLSearchParams): string {
  const target = new URL(href, "http://localhost");
  for (const key of WORKSPACE_SCOPE_KEYS) {
    const value = current.getAll(key).join(",");
    if (value) target.searchParams.set(key, value);
  }
  return target.pathname + (target.search ? target.search : "");
}

export function activeWorkspaceItem(pathname: string, params: URLSearchParams): WorkspaceItem | undefined {
  const currentPath = pathname === LEGACY_ICT_RISK_PROFILE_PATH ? RISK_PROFILE_PATH : pathname;
  const items = [...WORKSPACE_GROUPS.flatMap(group => group.items), ...WORKSPACE_LINKS];
  return items.find(item => {
    const target = new URL(item.href, "http://localhost");
    if (target.pathname !== currentPath) return false;
    if (pathname === "/discovery-coverage") {
      const view = params.get("discoveryView") || "endpoints";
      const canonical = ["tools-2", "tool-coverage"].includes(view) ? "tools" : view;
      return target.searchParams.get("discoveryView") === canonical;
    }
    if (pathname === "/measures") {
      const tab = params.get("measuresTab");
      const canonical = resolveMeasuresTab(tab ?? undefined);
      return target.searchParams.get("measuresTab") === canonical;
    }
    return true;
  });
}
