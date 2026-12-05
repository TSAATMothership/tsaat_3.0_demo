import { KpiCalculationKey, KpiDefinition } from "@/lib/kpi-definitions";
import { SpiDefinition } from "@/lib/spi-definitions";
import { AnalyticsResult, Dataset, ICTSystem, SpiId, StoredKpiEvaluation } from "@/lib/types";
import type { KpiScope } from "@/lib/kpi-scope";

export interface KpiRow {
  id: string;
  displayOrder: number;
  name: string;
  description: string;
  successMeasure: string;
  calculationKey: KpiCalculationKey;
  reportAvailable: boolean;
  reportDetailKey?: string;
  reportDetailHandlerKey?: string;
  score: string;
  scorePercent: number;
  compliantCount: number;
  applicableCount: number;
  nonCompliantCount: number;
  unknownCount: number;
  highPriorityCount: number;
}

export interface SpiRow {
  spiId: SpiId;
  displayOrder: number;
  name: string;
  description: string;
  successMeasure: string;
  reportAvailable: boolean;
  trendReportAvailable: boolean;
  reportDetailKey: string;
  scorePercent: number;
  compliant: number;
  nonCompliant: number;
  unknown: number;
  total: number;
}

function toPercent(numerator: number, denominator: number): number {
  if (!denominator) {
    return 0;
  }
  return Number(((numerator / denominator) * 100).toFixed(1));
}

export function kpiSystemIsCompliant(system: ICTSystem, calculationKey: KpiCalculationKey): boolean {
  if (calculationKey === "active-ato-coverage") return Boolean(system.atoNumber?.trim());
  if (calculationKey === "diis-registration-coverage") return Boolean(system.diisDefined);
  throw new Error("Unsupported KPI calculation: " + calculationKey);
}

export function evaluateObservedKpis(
  dataset: Dataset,
  analytics: Pick<AnalyticsResult, "evaluations" | "findings">,
  { systems }: KpiScope,
  definitions: KpiDefinition[]
): StoredKpiEvaluation[] {
  const scopedAssetIds = new Set(analytics.evaluations.map(evaluation => evaluation.assetId));
  const systemByAssetId = new Map(dataset.assets.filter(asset => scopedAssetIds.has(asset.id))
    .map(asset => [asset.id, asset.systemContext?.systemId]));
  return definitions.map(definition => {
    const nonCompliant = new Set(systems.filter(system => !kpiSystemIsCompliant(system, definition.calculationKey)).map(system => system.id));
    const applicableCount = systems.length;
    const compliantCount = applicableCount - nonCompliant.size;
    const scorePercent = toPercent(compliantCount, applicableCount);
    return {
      kpiId: definition.id,
      calculationKey: definition.calculationKey,
      displayOrder: definition.displayOrder,
      score: `${scorePercent.toFixed(1)}% (${compliantCount}/${applicableCount})`,
      scorePercent, applicableCount, compliantCount, nonCompliantCount: nonCompliant.size, unknownCount: 0,
      highPriorityCount: analytics.findings.filter(finding => {
        const systemId = systemByAssetId.get(finding.scope.assetId);
        return finding.priorityRank <= 2 && systemId !== undefined && nonCompliant.has(systemId);
      }).length
    };
  });
}

export function buildKpiRows(
  kpiDefinitions: KpiDefinition[],
  kpiEvaluations: StoredKpiEvaluation[]
): KpiRow[] {
  const evaluationById = new Map(kpiEvaluations.map((evaluation) => [evaluation.kpiId, evaluation]));
  const rows: KpiRow[] = [];

  for (const definition of kpiDefinitions) {
    const evaluation = evaluationById.get(definition.id);
    if (!evaluation) {
      continue;
    }
    rows.push({
      id: definition.id,
      displayOrder: definition.displayOrder,
      name: definition.name,
      description: definition.description,
      successMeasure: definition.successMeasure,
      calculationKey: definition.calculationKey,
      reportAvailable: definition.reportAvailable,
      reportDetailKey: definition.reportDetailDefinition?.reportDetailKey,
      reportDetailHandlerKey: definition.reportDetailDefinition?.handlerKey,
      score: evaluation.score,
      scorePercent: evaluation.scorePercent,
      compliantCount: evaluation.compliantCount,
      applicableCount: evaluation.applicableCount,
      nonCompliantCount: evaluation.nonCompliantCount,
      unknownCount: evaluation.unknownCount,
      highPriorityCount: evaluation.highPriorityCount
    });
  }

  return rows;
}

export function buildSpiRows(analytics: AnalyticsResult, spiDefinitions: SpiDefinition[]): SpiRow[] {
  return spiDefinitions.map((definition) => {
    const spiId = definition.spiId;
    const statuses = analytics.evaluations.flatMap((assetEvaluation) =>
      assetEvaluation.evaluations.filter((evaluation) => evaluation.spiId === spiId).map((evaluation) => evaluation.status)
    );

    const compliant = statuses.filter((status) => status === "Compliant").length;
    const nonCompliant = statuses.filter((status) => status === "Non-compliant").length;
    const unknown = statuses.filter((status) => status === "Unknown").length;
    const total = statuses.length;

    return {
      spiId,
      displayOrder: definition.displayOrder,
      name: definition.name,
      description: definition.description,
      successMeasure: definition.successMeasure,
      reportAvailable: definition.reportAvailable,
      trendReportAvailable: definition.trendReportAvailable,
      reportDetailKey: definition.reportDetailKey,
      scorePercent: toPercent(compliant, total),
      compliant,
      nonCompliant,
      unknown,
      total
    };
  });
}
