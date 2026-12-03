import "server-only";
import { loadDatasetForDate, loadFindingDisplayConfiguration, loadObservedMeasuresConfiguration, loadSnapshotObservedMeasureEvidence } from "@/lib/data-loader";
import { firstSearchParam, subtractCalendarMonthsDateKey } from "@/lib/data-date";
import { deviceReportDetails } from "@/lib/device-report";
import { parseFindingDurationRange } from "@/lib/findings-duration";
import type { FindingsExportContext } from "@/lib/findings-export";
import { applyMeasuresPrioritySettings, applyMeasuresSeveritySettings } from "@/lib/measures-settings";
import { isRealNetworkId } from "@/lib/network-scope";
import { applyAssetFilters, parseFilters } from "@/lib/selectors";
import type { Dataset, Finding } from "@/lib/types";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import { hasWorkspaceScope, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export function isFindingsDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function projectFindingsAsOf(findings: readonly Finding[], visibleAssetIds: ReadonlySet<string>, asOf: string): Finding[] {
  return findings.filter(finding => visibleAssetIds.has(finding.scope.assetId) && finding.timestamp.slice(0, 10) <= asOf)
    .map(finding => {
      const closed = finding.closedTimestamp != null && finding.closedTimestamp.slice(0, 10) <= asOf;
      return { ...finding, status: closed ? "closed" : "open", closedTimestamp: closed ? finding.closedTimestamp : null };
    });
}

export async function loadScopedFindings(dataset: Dataset, visibleAssetIds: ReadonlySet<string>, asOf = dataset.snapshotDate): Promise<Finding[]> {
  if (!dataset.snapshotId || !visibleAssetIds.size) return [];
  const [evidence, { measuresSettings }] = await Promise.all([
    loadSnapshotObservedMeasureEvidence(dataset.snapshotId),
    loadObservedMeasuresConfiguration()
  ]);
  const findings = projectFindingsAsOf(evidence.findings, visibleAssetIds, asOf);
  return applyMeasuresPrioritySettings(applyMeasuresSeveritySettings(findings, dataset.assets, measuresSettings), measuresSettings);
}

export async function loadFindingsRegisterData(searchParams: WorkspaceSearchParams) {
  const [dataset, findingDisplayConfiguration] = await Promise.all([
    loadDatasetForDate(firstSearchParam(searchParams.dataDate), { profile: "summary" }),
    loadFindingDisplayConfiguration()
  ]);
  const today = dataset.snapshotDate;
  const historyStart = subtractCalendarMonthsDateKey(today, 24);
  const requestedAsOf = firstSearchParam(searchParams.asOf);
  const selectedAsOf = isFindingsDate(requestedAsOf)
    ? requestedAsOf < historyStart ? historyStart : requestedAsOf > today ? today : requestedAsOf
    : today;
  const selectedStatus = firstSearchParam(searchParams.findingsTab)?.toLowerCase() === "closed" ? "closed" : "open";
  const network = scopeIds(searchParams.network);
  const system = scopeIds(searchParams.system);
  const securityDomain = securityDomainFilter(searchParams.securityDomain);
  const filters = parseFilters({ network, system, securityDomain });
  const assets = hasWorkspaceScope(searchParams) && (!network.length || filters.managedNetwork)
    ? applyAssetFilters(dataset.assets.filter(asset => isRealNetworkId(asset.networkId)), dataset.ictSystems, filters)
    : [];
  const findings = (await loadScopedFindings(dataset, new Set(assets.map(asset => asset.id)), selectedAsOf))
    .filter(finding => finding.status === selectedStatus);
  const affected = new Set(findings.map(finding => finding.scope.assetId));
  const assetDetailsByAssetId = Object.fromEntries(assets.filter(asset => affected.has(asset.id))
    .map(asset => [asset.id, { ...deviceReportDetails(asset, asset.id), assetType: asset.type }]));

  const requestedSpi = Number(firstSearchParam(searchParams.spi));
  const requestedPriority = Number(firstSearchParam(searchParams.priority));
  const selectedSpi = Number.isSafeInteger(requestedSpi) && requestedSpi > 0 ? requestedSpi : undefined;
  const selectedPriority = Number.isSafeInteger(requestedPriority) && requestedPriority > 0 ? requestedPriority : undefined;
  const selectedSeverity = firstSearchParam(searchParams.severity)?.trim() || undefined;
  const selectedDurationRange = parseFindingDurationRange(firstSearchParam(searchParams.durationMin), firstSearchParam(searchParams.durationMax));
  const exportContext: FindingsExportContext = { scope: { network, system, securityDomain, dataDate: today }, asOf: selectedAsOf, status: selectedStatus };
  return { findings, assetDetailsByAssetId, findingDisplayConfiguration, today, historyStart, selectedAsOf, selectedStatus,
    selectedSpi, selectedPriority, selectedSeverity, selectedDurationRange, exportContext };
}
