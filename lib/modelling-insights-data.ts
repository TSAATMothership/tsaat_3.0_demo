import "server-only";
import { loadTopologyDatasetForDate } from "@/lib/data-loader";
import { insightsHref } from "@/lib/insights-navigation";
import { isRealNetworkId } from "@/lib/network-scope";
import { securityDomainSelection } from "@/lib/security-domain.mjs";
import { filterSystems, parseFilters } from "@/lib/selectors";
import { buildTopologyExplorer, type TopologyExplorerEdge, type TopologyExplorerNode } from "@/lib/topology-explorer";
import type { Dataset } from "@/lib/types";
import { hasWorkspaceScope, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

const ciStatusLabels = {
  both: "Network and ICT system",
  networkOnly: "Network only",
  systemOnly: "ICT system only",
  none: "No in-scope model links"
} as const;
type CiStatus = keyof typeof ciStatusLabels;
type ModelIdentity = Pick<TopologyExplorerNode, "id" | "sourceId" | "name" | "domain">;

export interface ModellingEntityRow extends ModelIdentity {
  modelled: boolean;
  memberCount: number;
  relatedModels: { id: string; relationshipId: string; name: string; href: string; label: string }[];
  href?: string;
}

export interface ModellingCiGap extends ModelIdentity {
  type: string;
  status: Exclude<CiStatus, "both">;
  networkNames: string[];
  systemNames: string[];
  href: string;
}

function scopeLabels(ids: string[], entities: readonly { sourceId: string; name: string }[]) {
  const names = new Map(entities.map(({ sourceId, name }) => [sourceId, name]));
  return ids.map(id => {
    const name = names.get(id);
    return name ? name + " (" + id + ")" : id + " (outside the visible model selection)";
  });
}

function relationshipLabel(edge: TopologyExplorerEdge, incoming: boolean) {
  if (!incoming) return edge.label;
  if (edge.kind === "hosting") return "Hosted by";
  if (edge.kind === "association") return "Required by";
  return "Part of";
}

/** Summarise saved entity flags and visible model edges as separate kinds of evidence. */
export function buildModellingInsights(dataset: Dataset, scope: WorkspaceSearchParams) {
  const model = buildTopologyExplorer(dataset, scope);
  const scoped = { ...scope, dataDate: model.snapshotDate };
  const topologyHref = insightsHref(scoped, "/discovery-coverage", { key: "discoveryView", value: "topology" })
    + "&topologyMode=dependencies";
  const topologyNodeHref = (id: string) => topologyHref + "&topologyCi=" + encodeURIComponent(id);
  const nodesById = new Map(model.nodes.map(node => [node.id, node]));
  const membershipsByCi = new Map<string, { networks: string[]; systems: string[] }>();
  const memberCounts = new Map<string, number>();
  const relatedModels = new Map<string, ModellingEntityRow["relatedModels"]>();

  const addRelatedModel = (node: TopologyExplorerNode, other: TopologyExplorerNode, edge: TopologyExplorerEdge, incoming: boolean) => {
    const links = relatedModels.get(node.id) ?? [];
    links.push({ id: other.id, relationshipId: edge.id, name: other.name, href: topologyNodeHref(other.id), label: relationshipLabel(edge, incoming) });
    relatedModels.set(node.id, links);
  };

  for (const edge of model.edges) {
    const from = nodesById.get(edge.source), to = nodesById.get(edge.target);
    if (!from || !to || edge.kind === "observation") continue;
    if (edge.kind === "membership") {
      const membership = membershipsByCi.get(to.id) ?? { networks: [], systems: [] };
      if (from.kind === "network") membership.networks.push(from.name);
      if (from.kind === "system") membership.systems.push(from.name);
      membershipsByCi.set(to.id, membership);
      memberCounts.set(from.id, (memberCounts.get(from.id) ?? 0) + 1);
    } else {
      addRelatedModel(from, to, edge, false);
      addRelatedModel(to, from, edge, true);
    }
  }

  const ciCounts: Record<CiStatus, number> = { both: 0, networkOnly: 0, systemOnly: 0, none: 0 };
  const ciGaps: ModellingCiGap[] = [];
  const ciNodes = model.nodes.filter(node => node.kind === "asset");
  for (const { id, sourceId, name, type, domain } of ciNodes) {
    const { networks = [], systems = [] } = membershipsByCi.get(id) ?? {};
    const status = networks.length ? (systems.length ? "both" : "networkOnly") : (systems.length ? "systemOnly" : "none");
    ciCounts[status] += 1;
    if (status !== "both") ciGaps.push({
      id, sourceId, name, type, domain, status,
      networkNames: networks.sort((left, right) => left.localeCompare(right)),
      systemNames: systems.sort((left, right) => left.localeCompare(right)),
      href: topologyNodeHref(id)
    });
  }

  const entityRow = (identity: ModelIdentity, modelled: boolean): ModellingEntityRow => ({
    ...identity, modelled, memberCount: memberCounts.get(identity.id) ?? 0,
    relatedModels: (relatedModels.get(identity.id) ?? []).sort((left, right) =>
      left.name.localeCompare(right.name) || left.relationshipId.localeCompare(right.relationshipId)),
    href: nodesById.has(identity.id) ? topologyNodeHref(identity.id) : undefined
  });
  const networksById = new Map(dataset.managedNetworks.map(network => [network.id, network]));
  const networks = model.nodes.flatMap(({ id, sourceId, name, domain, kind }) => {
    const network = networksById.get(sourceId);
    return kind === "network" && network ? [entityRow({ id, sourceId, name, domain }, network.modellingStatus)] : [];
  });
  const networkScope = scopeIds(scope.network);
  // Keep selected systems with saved modelling status even when no real hosting network gives them a Topology node.
  const systems = hasWorkspaceScope(scope) && (!networkScope.length || networkScope.some(isRealNetworkId))
    ? filterSystems(dataset.ictSystems, parseFilters({ network: scope.network, system: scope.system, securityDomain: scope.securityDomain }))
      .map(system => entityRow({ id: "system:" + system.id, sourceId: system.id, name: system.name, domain: system.securityDomain }, system.modellingStatus))
      .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id))
    : [];

  return {
    snapshotDate: model.snapshotDate, topologyHref, networks, systems, ciGaps,
    ciTotal: ciNodes.length,
    ciCoverage: (Object.keys(ciStatusLabels) as CiStatus[]).map(status => ({ status, label: ciStatusLabels[status], count: ciCounts[status] })),
    scopeLabels: {
      networks: scopeLabels(networkScope, networks),
      systems: scopeLabels(scopeIds(scope.system), systems),
      domains: securityDomainSelection(scope.securityDomain)
    }
  };
}

export type ModellingInsightsData = ReturnType<typeof buildModellingInsights>;

export async function loadModellingInsights({ network, system, securityDomain, dataDate }: WorkspaceSearchParams) {
  const scope = { network, system, securityDomain };
  const requestedDate = Array.isArray(dataDate) ? dataDate[0] : dataDate;
  return buildModellingInsights(await loadTopologyDatasetForDate(requestedDate, scope), scope);
}
