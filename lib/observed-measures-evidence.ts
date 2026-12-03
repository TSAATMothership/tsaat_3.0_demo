import { applyMeasuresPrioritySettings, applyMeasuresSeveritySettings } from "@/lib/measures-settings";
import { isRealNetworkId } from "@/lib/network-scope";
import type { ObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import type { SnapshotObservedMeasureEvidence } from "@/lib/snapshot-observed-evidence.mjs";
import { isSpiApplicableToAssetType, type SpiDefinition } from "@/lib/spi-definitions";
import { evaluateSpi } from "@/lib/spi-evaluation";
import type { AssetType, Dataset } from "@/lib/types";

export function evaluateObservedMeasureEvidence(
  dataset: Dataset, configuration: ObservedMeasuresConfiguration, evidence: SnapshotObservedMeasureEvidence
): Dataset {
  const applicableDefinitions = new Map<AssetType, SpiDefinition[]>();
  const assets = dataset.assets.filter(asset => isRealNetworkId(asset.networkId));
  const spiEvaluations = assets.flatMap(asset => {
    let definitions = applicableDefinitions.get(asset.type);
    if (!definitions) {
      definitions = configuration.spiDefinitions.filter(definition => isSpiApplicableToAssetType(definition, asset.type));
      applicableDefinitions.set(asset.type, definitions);
    }
    return definitions.map(definition => evaluateSpi(asset, definition, evidence.operatingSystems[asset.id]));
  });
  const persistedFindings = evidence.findings.filter(finding => isRealNetworkId(finding.scope.networkId)).map(finding => ({
    ...finding,
    rawPriorityRank: finding.rawPriorityRank ?? finding.priorityRank,
    rawSeverity: finding.rawSeverity ?? finding.severity,
    sourceKind: finding.sourceKind ?? "persisted" as const
  }));
  const findings = applyMeasuresPrioritySettings(
    applyMeasuresSeveritySettings(persistedFindings, assets, configuration.measuresSettings),
    configuration.measuresSettings
  );
  return { ...dataset, assets, spiEvaluations, findings };
}
