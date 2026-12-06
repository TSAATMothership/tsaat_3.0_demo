import { SECURITY_DOMAINS, normalizeSecurityDomain, type SecurityDomain } from "@/lib/security-domain.mjs";
import { buildTopologyExplorer, traceTopologySelection } from "@/lib/topology-explorer";
import type { Dataset } from "@/lib/types";
import { scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export interface WorkspaceServiceOption {
  id: string;
  label: string;
  securityDomains: SecurityDomain[];
}

export interface WorkspaceServiceOptions {
  missionServices: WorkspaceServiceOption[];
  businessServices: WorkspaceServiceOption[];
}

export interface WorkspaceServiceScope {
  snapshotDate: string;
  systemIds: string[];
  networkIds: string[];
  assetIds: string[];
}

function buildServiceTopology(dataset: Dataset, securityDomain?: WorkspaceSearchParams["securityDomain"]) {
  return buildTopologyExplorer(dataset, { securityDomain }, { serviceDependencies: true });
}

export function buildWorkspaceServiceOptions(dataset: Dataset): WorkspaceServiceOptions {
  const topology = buildServiceTopology(dataset);
  const nodes = new Map(topology.nodes.map(node => [node.id, node]));
  const domains = new Map<string, Set<SecurityDomain>>();
  for (const edge of topology.edges) {
    if (edge.kind !== "association") continue;
    const system = nodes.get(edge.target);
    if (!system) continue;
    const values = domains.get(edge.source) ?? new Set();
    values.add(normalizeSecurityDomain(system.domain));
    domains.set(edge.source, values);
  }
  const options: WorkspaceServiceOptions = { missionServices: [], businessServices: [] };
  for (const node of topology.nodes) {
    if (node.kind !== "mission" && node.kind !== "business") continue;
    const service = {
      id: node.sourceId,
      label: node.name,
      securityDomains: SECURITY_DOMAINS.filter(domain => domains.get(node.id)?.has(domain))
    };
    options[node.kind === "mission" ? "missionServices" : "businessServices"].push(service);
  }
  return options;
}

export function resolveWorkspaceServiceScope(dataset: Dataset, params: WorkspaceSearchParams): WorkspaceServiceScope {
  const result: WorkspaceServiceScope = { snapshotDate: dataset.snapshotDate, systemIds: [], networkIds: [], assetIds: [] };
  const missions = scopeIds(params.missionService), services = scopeIds(params.businessService);
  if ((!missions.length && !services.length) || (missions.length && services.length)) return result;
  const rootIds = missions.length ? missions.map(id => "mission:" + id) : services.map(id => "business:" + id);
  const topology = buildServiceTopology(dataset, params.securityDomain);
  const trace = traceTopologySelection(topology, rootIds, "dependencies");
  const descendants = new Set(trace.descendantIds);
  const networks = new Set(topology.edges
    .filter(edge => descendants.has(edge.target) && edge.source.startsWith("network:") &&
      (edge.kind === "hosting" || edge.kind === "membership"))
    .map(edge => edge.source));

  // The topology also displays reverse context. Shared CIs and their other systems
  // stay visible there without bringing those systems or sibling branches into scope.
  for (const node of topology.nodes) {
    if (node.kind === "network" && networks.has(node.id)) result.networkIds.push(node.sourceId);
    if (!descendants.has(node.id)) continue;
    if (node.kind === "system") result.systemIds.push(node.sourceId);
    if (node.kind === "asset") result.assetIds.push(node.sourceId);
  }
  return result;
}
