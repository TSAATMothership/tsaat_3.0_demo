import { ASSET_TYPES, formatAssetTypeLabel } from "@/lib/asset-taxonomy";
import { discoveryAssessmentStatus } from "@/lib/discovery-coverage";
import type { DiscoveryToolsSettings } from "@/lib/discovery-tools-settings";
import { findingDurationDays, findingsByDuration } from "@/lib/findings-duration";
import { modelledSystemMembership } from "@/lib/modelled-system-membership";
import { isRealNetworkId } from "@/lib/network-scope";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";
import { matchesSecurityDomain } from "@/lib/security-domain.mjs";
import { applyAssetFilters, filterSystems } from "@/lib/selectors";
import type { SeverityDefinition } from "@/lib/spi-definitions";
import type { Asset, AssetSpiEvaluation, Dataset, Filters, Finding, ICTSystem, ManagedNetwork } from "@/lib/types";
import { hasWorkspaceServiceScope, scopeIds, serviceScopeFromFilters } from "@/lib/workspace-navigation";

export type RiskProfileKind = "network" | "system";
const DAY = 86_400_000;

type Entity = ManagedNetwork | ICTSystem;

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const current = groups.get(id);
    if (current) current.push(item);
    else groups.set(id, [item]);
  }
  return groups;
}

export function riskDiscoveryStatuses(assets: Asset[], dataset: Dataset, settings: DiscoveryToolsSettings) {
  const evidence = new Set(dataset.discoveryCoverageEvaluations?.map(evaluation => evaluation.assetId));
  const coverage = buildScopedDiscoveryToolCoverage(assets, settings, dataset.discoveryCoverageEvaluations);
  return new Map(coverage.assetCoverages.map(row => [row.assetId, discoveryAssessmentStatus(row, evidence.has(row.assetId))]));
}

function summarizeDiscovery(assets: Asset[], dataset: Dataset, settings: DiscoveryToolsSettings) {
  const byAsset = riskDiscoveryStatuses(assets, dataset, settings);
  return (items: Asset[]) => {
    const counts = { compliant: 0, nonCompliant: 0, unknown: 0, inapplicable: 0 };
    for (const asset of items) {
      const status = byAsset.get(asset.id);
      if (status) counts[status] += 1;
    }
    const total = items.length - counts.inapplicable;
    return { ...counts, total, percent: total ? Math.round(counts.compliant / total * 1000) / 10 : null };
  };
}

/** Entity security domains and the domains of their member CIs are independent filters. */
export function riskProfileScope(dataset: Dataset, filters: Filters, kind: RiskProfileKind) {
  const networkIds = scopeIds(filters.managedNetwork);
  const systemIds = scopeIds(filters.ictSystem);
  const serviceScope = hasWorkspaceServiceScope(serviceScopeFromFilters(filters));
  const assets = applyAssetFilters(dataset.assets, dataset.ictSystems, filters);
  const networks = dataset.managedNetworks.filter(network => isRealNetworkId(network.id)
    && matchesSecurityDomain(network.securityDomain, filters.securityDomain)
    && (!networkIds.length || networkIds.includes(network.id)));
  const candidateSystems = filterSystems(dataset.ictSystems, { ...filters, managedNetwork: undefined });
  const observedNetworks = new Set(assets.map(asset => asset.networkId));
  const observedSystems = new Set(assets.map(asset => asset.systemContext?.systemId));
  const assignedNetworks = new Set(candidateSystems.map(system => system.networkId));
  const scopedNetworks = networks.filter(network => !systemIds.length
    || observedNetworks.has(network.id) || assignedNetworks.has(network.id));
  const allowedNetworkIds = new Set(scopedNetworks.map(network => network.id));
  const scopedSystems = candidateSystems.filter(system => !networkIds.length
    || networkIds.includes(system.networkId) || observedSystems.has(system.id));
  const allowedSystemIds = new Set(scopedSystems.map(system => system.id));
  const environmentAssets = serviceScope ? modelledSystemMembership(scopedSystems, [...allowedSystemIds]) : undefined;
  const visibleAssets = assets.filter(asset => kind === "network"
    ? allowedNetworkIds.has(asset.networkId)
    : environmentAssets?.has(asset.id) || (asset.systemContext && allowedSystemIds.has(asset.systemContext.systemId)));

  const relatedAssets = kind === "system" && !serviceScope
    ? applyAssetFilters(dataset.assets, dataset.ictSystems, { ...filters, ictSystem: undefined }) : visibleAssets;
  return { networks: scopedNetworks, systems: scopedSystems, relatedSystems: candidateSystems, relatedAssets, assets: visibleAssets, serviceScope };
}

function relatedEntities(entities: Entity[], ids: Set<string>) {
  return entities.filter(entity => ids.has(entity.id))
    .map(({ id, name, securityDomain, criticality }) => ({ id, name, securityDomain, criticality }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-AU") || a.id.localeCompare(b.id));
}

export function buildRiskProfile({ dataset, scope, settings, kind, evaluations, findings, severityDefinitions }: {
  dataset: Dataset; scope: ReturnType<typeof riskProfileScope>; settings: DiscoveryToolsSettings; kind: RiskProfileKind;
  evaluations: AssetSpiEvaluation[]; findings: Finding[]; severityDefinitions: SeverityDefinition[];
}) {
  const { networks, systems, relatedSystems, relatedAssets, assets } = scope;
  const summarize = summarizeDiscovery(assets, dataset, settings);
  const assetIds = new Set(assets.map(asset => asset.id));
  const scopedFindings = findings.filter(finding => assetIds.has(finding.scope.assetId));
  const scopedEvaluations = evaluations.filter(evaluation => assetIds.has(evaluation.assetId));
  const findingsByAsset = groupBy(scopedFindings, finding => finding.scope.assetId);
  const evaluationsByAsset = new Map(scopedEvaluations.map(evaluation => [evaluation.assetId, evaluation]));
  function summarizeRisk(items: Asset[]) {
    const assessed = items.flatMap(asset => evaluationsByAsset.get(asset.id)?.evaluations ?? []);
    const compliant = assessed.filter(assessment => assessment.status === "Compliant").length;
    const nonCompliant = assessed.filter(assessment => assessment.status === "Non-compliant").length;
    const unknown = assessed.length - compliant - nonCompliant;
    const spi = { compliant, nonCompliant, unknown, total: assessed.length,
      percent: assessed.length ? Math.round(compliant / assessed.length * 1000) / 10 : null };
    const unassessedCis = items.filter(asset => !evaluationsByAsset.get(asset.id)?.evaluations.length).length;
    const open = items.flatMap(asset => findingsByAsset.get(asset.id) ?? []).filter(finding => finding.status === "open");
    const ages = open.map(finding => findingDurationDays(finding, dataset.snapshotDate)).filter((age): age is number => age !== null);
    return {
      spi, unassessedCis,
      status: !spi.total ? "No assessments" : spi.nonCompliant ? "Non-compliant" : spi.unknown || unassessedCis ? "Unknown" : "Compliant",
      openFindings: open.length, critical: open.filter(finding => finding.severity === "Critical Exposure").length,
      high: open.filter(finding => finding.severity === "High Risk").length, overdue: ages.filter(age => age > 90).length,
      oldestDays: ages.length ? ages.reduce((maximum, age) => Math.max(maximum, age), 0) : null
    };
  }
  const systemsByNetwork = groupBy(relatedSystems, system => system.networkId);
  const networksBySystem = groupBy(networks.flatMap(network => network.ictSystemIds.map(systemId =>
    ({ systemId, networkId: network.id }))), item => item.systemId);
  const systemsByEnvironmentAsset = groupBy(relatedSystems.flatMap(system => system.environments.flatMap(environment =>
    environment.assetIds.map(assetId => ({ assetId, systemId: system.id })))), item => item.assetId);
  const linkedSystems = (asset: Asset) => new Set([
    ...(asset.systemContext ? [asset.systemContext.systemId] : []),
    ...(systemsByEnvironmentAsset.get(asset.id) ?? []).map(item => item.systemId)
  ]);
  const assetsByEntity = kind === "system" && scope.serviceScope
    ? new Map([...groupBy(assets.flatMap(asset => [...linkedSystems(asset)].map(systemId => ({ systemId, asset }))),
      item => item.systemId)].map(([id, items]) => [id, items.map(item => item.asset)]))
    : groupBy(assets, asset => kind === "network" ? asset.networkId : asset.systemContext?.systemId ?? "");
  const networksByAsset = new Map(relatedAssets.map(asset => [asset.id, asset.networkId]));
  const networkNameById = new Map(networks.map(network => [network.id, network.name]));
  const contributingNetworkIds = new Set(assets.map(asset => asset.networkId).filter(id => networkNameById.has(id)));
  const contributingSystemIds = new Set(assets.flatMap(asset => [...linkedSystems(asset)]));
  const rows = (kind === "network" ? networks : systems).map(entity => {
    const isNetwork = "ictSystemIds" in entity;
    const items = assetsByEntity.get(entity.id) ?? [];
    const systemIdsUsingAssets = items.flatMap(asset => [...linkedSystems(asset)]);
    const hostingNetworkIds = new Set(items.map(asset => asset.networkId));
    const linkedIds = isNetwork
      ? new Set([...entity.ictSystemIds, ...(systemsByNetwork.get(entity.id) ?? []).map(system => system.id), ...systemIdsUsingAssets])
      : new Set([entity.networkId, ...hostingNetworkIds,
        ...(networksBySystem.get(entity.id) ?? []).map(item => item.networkId),
        ...entity.environments.flatMap(environment => environment.assetIds.flatMap(id => {
          const networkId = networksByAsset.get(id);
          return networkId ? [networkId] : [];
        }))]);
    const linked = relatedEntities(isNetwork ? relatedSystems : networks, linkedIds);
    const hostingNames = [...hostingNetworkIds].flatMap(id => {
      const name = networkNameById.get(id);
      return name ? [name] : [];
    }).sort((a, b) => a.localeCompare(b, "en-AU"));
    return {
      id: entity.id, name: entity.name, securityDomain: entity.securityDomain, criticality: entity.criticality,
      modellingStatus: entity.modellingStatus, discoveryStatus: isNetwork ? entity.discoveryStatus : undefined,
      classification: isNetwork ? entity.classification?.trim() : undefined,
      description: entity.description?.trim(), owner: entity.owner?.trim(), supportEmail: entity.supportEmail?.trim(),
      serviceCatalogueUrl: entity.serviceCatalogueUrl?.trim(), atoNumber: entity.atoNumber?.trim(),
      diisId: entity.diisId?.trim(), appId: !isNetwork ? entity.apmNumber?.trim() : undefined,
      ...summarizeRisk(items),
      ciCount: items.length, discovery: summarize(items),
      context: isNetwork ? entity.discoveryStatus : hostingNames.join(", ") || networkNameById.get(entity.networkId) || "No managed network recorded",
      networkCount: isNetwork ? undefined : hostingNames.length,
      systemCount: isNetwork ? relatedEntities(relatedSystems, new Set(systemIdsUsingAssets)).length : undefined,
      linked,
      footprint: ASSET_TYPES.map(type => ({ type, label: formatAssetTypeLabel(type), count: items.filter(asset => asset.type === type).length }))
    };
  }).sort((a, b) => b.critical - a.critical || b.high - a.high || b.overdue - a.overdue || b.openFindings - a.openFindings || a.name.localeCompare(b.name, "en-AU"));
  const modelled = rows.filter(row => row.modellingStatus).length;
  const entityCount = rows.length;
  const metadata = [{ label: kind === "network" ? "networks modelled" : "ICT systems modelled", count: modelled, total: entityCount },
    ...(kind === "network" ? [{ label: "discovery enabled", count: rows.filter(row => row.discoveryStatus === "Discovery Enabled").length, total: entityCount }]
      : [{ label: "ATO provided", count: rows.filter(row => row.atoNumber).length, total: entityCount },
        { label: "DIIS provided", count: rows.filter(row => row.diisId).length, total: entityCount }])];
  return { ...summarizeRisk(assets), ...summarizeRiskFindings(scopedFindings, dataset.snapshotDate, severityDefinitions),
    kind, snapshotDate: dataset.snapshotDate, rows, ciCount: assets.length, discovery: summarize(assets), entityCount, metadata,
    compliantCount: rows.filter(row => row.status === "Compliant").length,
    networkCount: contributingNetworkIds.size, systemCount: relatedSystems.filter(system => contributingSystemIds.has(system.id)).length };
}

function dayNumber(timestamp?: string | null): number | null {
  if (!timestamp) return null;
  const value = Date.parse(timestamp);
  return Number.isFinite(value) ? Math.floor(value / DAY) : null;
}

/** Reconstruct recorded open findings, with closure effective on the recorded UTC date. */
export function buildRiskTrend(findings: Finding[], snapshotDate: string) {
  const end = dayNumber(snapshotDate);
  if (end === null) return { points: [], undated: 0 };
  const start = end - 364;
  const events = { critical: new Map<number, number>(), high: new Map<number, number>() };
  let undated = 0;
  for (const finding of findings) {
    const series = finding.severity === "Critical Exposure" ? events.critical : finding.severity === "High Risk" ? events.high : null;
    if (!series) continue;
    const opened = dayNumber(finding.timestamp);
    const closed = finding.status === "closed" ? dayNumber(finding.closedTimestamp) : null;
    if (opened === null || (finding.status === "closed" && (closed === null || closed < opened))) { undated += 1; continue; }
    if (opened > end || (closed !== null && closed < start)) continue;
    const first = Math.max(start, opened);
    series.set(first, (series.get(first) ?? 0) + 1);
    if (closed !== null && closed <= end) series.set(closed, (series.get(closed) ?? 0) - 1);
  }
  let critical = 0;
  let high = 0;
  const points = Array.from({ length: 365 }, (_, offset) => {
    const day = start + offset;
    critical += events.critical.get(day) ?? 0;
    high += events.high.get(day) ?? 0;
    return { date: new Date(day * DAY).toISOString().slice(0, 10), critical, high };
  });
  return { points, undated };
}

export function summarizeRiskFindings(findings: Finding[], snapshotDate: string, severityDefinitions: SeverityDefinition[]) {
  const open = findings.filter(finding => finding.status === "open");
  const severities = [...severityDefinitions].sort((a, b) => a.displayOrder - b.displayOrder)
    .map(definition => ({ key: definition.severityKey, label: definition.label, count: 0 }));
  for (const finding of open) {
    let severity = severities.find(item => item.key === finding.severity);
    if (!severity) { severity = { key: finding.severity, label: finding.severity, count: 0 }; severities.push(severity); }
    severity.count += 1;
  }
  return { severities, findingsByDuration: findingsByDuration(open, snapshotDate), trend: buildRiskTrend(findings, snapshotDate),
    openFindings: open.length, severeFindings: open.filter(finding => finding.severity === "Critical Exposure" || finding.severity === "High Risk").length,
    overdueFindings: open.filter(finding => (findingDurationDays(finding, snapshotDate) ?? 0) > 90).length,
    p1p2: open.filter(finding => finding.priorityRank > 0 && finding.priorityRank <= 2).length };
}

export type RiskProfileModel = ReturnType<typeof buildRiskProfile>;
export type RiskProfileRow = RiskProfileModel["rows"][number];

export function riskProfileHref(path: string, filters: Filters, snapshotDate: string | undefined, kind: RiskProfileKind, entityId?: string, extra?: Record<string, string>) {
  const params = new URLSearchParams();
  if (filters.managedNetwork) params.set("network", filters.managedNetwork);
  if (filters.ictSystem) params.set("system", filters.ictSystem);
  if (!entityId) for (const [key, value] of Object.entries(serviceScopeFromFilters(filters))) {
    if (value) params.set(key, value);
  }
  if (filters.securityDomain) params.set("securityDomain", filters.securityDomain);
  if (snapshotDate) params.set("dataDate", snapshotDate);
  if (entityId) params.set(kind, entityId);
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value);
  return path + "?" + params;
}

export function riskDetailsHref(kind: RiskProfileKind, id: string, snapshotDate?: string, securityDomain?: string) {
  const param = kind === "system" ? "systemDetails" : "networkDetails";
  return riskProfileHref("/network-risk-profile", { securityDomain }, snapshotDate, kind, id, { riskView: "scope", [param]: id });
}
