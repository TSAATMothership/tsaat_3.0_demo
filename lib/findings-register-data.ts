import "server-only";
import { loadDatasetForDate, loadFindingDisplayConfiguration, loadObservedMeasuresConfiguration, loadSnapshotObservedMeasureEvidence } from "@/lib/data-loader";
import { firstSearchParam, subtractCalendarMonthsDateKey } from "@/lib/data-date";
import { deviceReportDetails } from "@/lib/device-report";
import { findingDurationDays, parseFindingDurationRange } from "@/lib/findings-duration";
import type { FindingsExportContext } from "@/lib/findings-export";
import { findingPriorityLabel, parseFindingPriorityFilter } from "@/lib/finding-priority";
import { applyMeasuresPrioritySettings, applyMeasuresSeveritySettings } from "@/lib/measures-settings";
import { isRealNetworkId } from "@/lib/network-scope";
import { applyAssetFilters, parseFilters } from "@/lib/selectors";
import type { SpiDefinition } from "@/lib/spi-definitions";
import type { Dataset, Finding } from "@/lib/types";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import { hasWorkspaceScope, hasWorkspaceServiceScope, scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export function isFindingsDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function projectFindingsAsOf(findings: readonly Finding[], visibleAssetIds: ReadonlySet<string>, asOf: string): Finding[] {
  const end = Date.parse(asOf) + 86_400_000;
  return findings.filter(finding => visibleAssetIds.has(finding.scope.assetId) && Date.parse(finding.timestamp) < end)
    .map(finding => {
      const closed = finding.closedTimestamp != null && Date.parse(finding.closedTimestamp) < end;
      return { ...finding, status: closed ? "closed" : "open", closedTimestamp: closed ? finding.closedTimestamp : null };
    });
}

async function loadScopedFindings(dataset: Dataset, visibleAssetIds: ReadonlySet<string>, asOf: string): Promise<{
  findings: Finding[]; spiDefinitions: SpiDefinition[]; severityLabels: { key: string; label: string }[];
}> {
  if (!dataset.snapshotId || !visibleAssetIds.size) return { findings: [], spiDefinitions: [], severityLabels: [] };
  const [evidence, { measuresSettings, spiDefinitions, severityDefinitions }] = await Promise.all([
    loadSnapshotObservedMeasureEvidence(dataset.snapshotId),
    loadObservedMeasuresConfiguration()
  ]);
  const findings = projectFindingsAsOf(evidence.findings, visibleAssetIds, asOf);
  return {
    findings: applyMeasuresPrioritySettings(applyMeasuresSeveritySettings(findings, dataset.assets, measuresSettings), measuresSettings),
    spiDefinitions,
    severityLabels: [...severityDefinitions].sort((left, right) => left.displayOrder - right.displayOrder)
      .map(({ severityKey: key, label }) => ({ key, label }))
  };
}

export function filterFindingsRegisterSelection(data: Awaited<ReturnType<typeof loadFindingsRegisterData>>) {
  const { selectedSpi, selectedPriority, selectedSeverities, selectedDurationRange, selectedAsOf } = data;
  const { min, max } = selectedDurationRange;
  return data.findings.filter(finding => {
    if (selectedSpi && finding.spiId !== selectedSpi) return false;
    if (selectedPriority && findingPriorityLabel(finding.priorityRank) !== selectedPriority) return false;
    if (selectedSeverities.length && !selectedSeverities.includes(finding.severity)) return false;
    if (min === undefined && max === undefined) return true;
    const days = findingDurationDays(finding, selectedAsOf);
    return days !== null && (min === undefined || days >= min) && (max === undefined || days <= max);
  });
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
  const selectedStatus: Finding["status"] = firstSearchParam(searchParams.findingsTab)?.toLowerCase() === "closed" ? "closed" : "open";
  const network = scopeIds(searchParams.network);
  const system = scopeIds(searchParams.system);
  const securityDomain = securityDomainFilter(searchParams.securityDomain);
  const scope = { network, system, securityDomain, dataDate: today,
    missionService: scopeIds(searchParams.missionService), businessService: scopeIds(searchParams.businessService) };
  const filters = parseFilters(scope);
  const inventory = hasWorkspaceServiceScope(scope) ? dataset.assets : dataset.assets.filter(asset => isRealNetworkId(asset.networkId));
  const assets = hasWorkspaceScope(searchParams) && (!network.length || filters.managedNetwork)
    ? applyAssetFilters(inventory, dataset.ictSystems, filters)
    : [];
  const { findings: scopedFindings, spiDefinitions, severityLabels } =
    await loadScopedFindings(dataset, new Set(assets.map(asset => asset.id)), selectedAsOf);
  const findings = scopedFindings.filter(finding => finding.status === selectedStatus);
  const spiIds = new Set(findings.map(finding => finding.spiId));
  const spiMeasures = Object.fromEntries(spiDefinitions.filter(definition => spiIds.has(definition.spiId)).map(definition => [
    definition.spiId, {
      name: definition.name, description: definition.description, successMeasure: definition.successMeasure,
      enabled: definition.enabled, priority: definition.priorityOrder, severity: definition.defaultSeverity,
      applicableAssetTypes: definition.applicableAssetTypes,
      ruleName: definition.ruleDefinition.name, ruleDescription: definition.ruleDefinition.description,
      parameters: definition.parameterDefinitions.map(({ parameterKey: key, description, defaultValue }) => ({
        key, description, value: definition.ruleParameters[key] ?? defaultValue
      })),
      outcomeMessages: definition.outcomeTemplates.map(({ outcomeKey: key, complianceStatus, reasonTemplate }) => ({
        key, complianceStatus, message: reasonTemplate.replace(/\{([A-Za-z0-9_]+)\}/g,
          (placeholder, parameter: string) => Object.hasOwn(definition.ruleParameters, parameter)
            ? String(definition.ruleParameters[parameter]) : placeholder)
      })),
      classificationRules: definition.classificationRules.filter(rule => rule.enabled && rule.description)
        .map(({ classificationRuleId: id, description }) => ({ id, description })),
      recommendedAction: definition.recommendedAction, taskingActions: definition.taskingActions, taskingTeams: definition.taskingTeams
    }
  ]));
  const affected = new Set(findings.map(finding => finding.scope.assetId));
  const assetDetailsByAssetId = Object.fromEntries(assets.filter(asset => affected.has(asset.id))
    .map(asset => [asset.id, { ...deviceReportDetails(asset, asset.id), assetType: asset.type }]));

  const requestedSpi = Number(firstSearchParam(searchParams.spi));
  const selectedSpi = Number.isSafeInteger(requestedSpi) && requestedSpi > 0 ? requestedSpi : undefined;
  const selectedPriority = parseFindingPriorityFilter(firstSearchParam(searchParams.priority));
  const severity = searchParams.severity;
  const selectedSeverities = [...new Set((Array.isArray(severity) ? severity : [severity ?? ""])
    .map(value => value.trim()).filter(Boolean))];
  const selectedDurationRange = parseFindingDurationRange(firstSearchParam(searchParams.durationMin), firstSearchParam(searchParams.durationMax));
  const exportContext: FindingsExportContext = { scope, asOf: selectedAsOf, status: selectedStatus };
  return { findings, spiMeasures, severityLabels, assetDetailsByAssetId, findingDisplayConfiguration, today, historyStart, selectedAsOf, selectedStatus,
    selectedSpi, selectedPriority, selectedSeverities, selectedDurationRange, exportContext };
}

export type FindingSpiMeasure = Awaited<ReturnType<typeof loadFindingsRegisterData>>["spiMeasures"][number];
