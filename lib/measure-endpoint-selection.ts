import { endpointAssessmentStatuses, type MeasureEndpointAssessment } from "@/lib/endpoint-explorer";
import { resolveKpiScope } from "@/lib/kpi-scope";
import { kpiSystemIsCompliant } from "@/lib/measures";
import type { ObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import { spiReportAssetTypeGroup } from "@/lib/spi-report-model";
import type { AnalyticsResult, Dataset, Filters } from "@/lib/types";

export function measureEndpointIds(
  selection: MeasureEndpointAssessment, dataset: Dataset, filters: Filters,
  evaluations: AnalyticsResult["evaluations"],
  definitions: Pick<ObservedMeasuresConfiguration, "kpiDefinitions" | "spiDefinitions">
): Set<string> {
  if (selection.assessment === "spi") {
    const definition = definitions.spiDefinitions.find(item => `SPI-${item.spiId}` === selection.indicatorId);
    if (!definition) return new Set();
    const status = endpointAssessmentStatuses[selection.status];
    return new Set(evaluations.filter(asset =>
      (!selection.assetGroup || spiReportAssetTypeGroup(asset.assetType) === selection.assetGroup) &&
      asset.evaluations.some(item => item.spiId === definition.spiId && item.status === status)
    ).map(asset => asset.assetId));
  }

  const definition = definitions.kpiDefinitions.find(item => item.id === selection.indicatorId);
  if (!definition || selection.status === "unknown") return new Set();
  const { systems } = resolveKpiScope(dataset, filters);
  const matches = systems.filter(system =>
    kpiSystemIsCompliant(system, definition.calculationKey) === (selection.status === "compliant"));
  const systemIds = new Set(matches.map(system => system.id));
  const assetIds = new Set(matches.flatMap(system => system.environments.flatMap(environment => environment.assetIds)));
  for (const asset of dataset.assets) {
    if (asset.systemContext && systemIds.has(asset.systemContext.systemId)) assetIds.add(asset.id);
  }
  return assetIds;
}
