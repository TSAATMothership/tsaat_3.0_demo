import kpis from "@/Database Schema/data/kpi-definitions.json";
import kpiTasking from "@/Database Schema/data/kpi-tasking.json";
import kpiReports from "@/Database Schema/data/kpi-report-detail-definitions.json";
import kpiCalculations from "@/Database Schema/data/kpi-calculations.json";
import spis from "@/Database Schema/data/spi-definitions.json";
import spiRules from "@/Database Schema/data/spi-rule-definitions.json";
import spiCalculations from "@/Database Schema/data/spi-sql-calculations.json";
import spiReports from "@/Database Schema/data/spi-report-detail-definitions.json";
import spiClassifications from "@/Database Schema/data/spi-finding-classification-rules.json";
import severities from "@/Database Schema/data/severity-definitions.json";
import settings from "@/Database Schema/data/measures-settings.json";
import { normalizeKpiDefinitions } from "@/lib/kpi-definitions";
import { normalizeMeasuresSettings, normalizePriorityDefinitions } from "@/lib/measures-settings";
import { normalizeSeverityDefinitions, normalizeSpiDefinitions } from "@/lib/spi-definitions";

const supportedKpiCalculations = new Set(kpiCalculations.calculations.map(item => item.calculationKey));
const supportedSpiRules = new Set(spiRules.rules.map(item => item.ruleKey));

export function bundledObservedMeasuresPayload() {
  return {
    version: 1,
    kpiDefinitions: kpis.kpis.map(kpi => {
      const task = kpiTasking.kpis.find(item => item.id === kpi.id);
      const binding = kpiReports.bindings.find(item => item.kpiId === kpi.id);
      return {
        ...kpi,
        taskingTeams: [...(task?.teams ?? []), ...kpiTasking.baseTeams],
        taskingActions: task?.actions ?? [],
        taskingConditions: kpiTasking.conditionTemplates,
        calculationDefinition: kpiCalculations.calculations.find(item => item.calculationKey === kpi.calculationKey),
        reportDetailDefinition: kpiReports.reportDetails.find(item => item.reportDetailKey === binding?.reportDetailKey)
      };
    }),
    spiDefinitions: spis.spis.map(spi => {
      const rule = spiRules.rules.find(item => item.ruleKey === spi.ruleKey);
      const calculation = spiCalculations.calculations.find(item => item.ruleKey === spi.ruleKey);
      if (!rule || !calculation) throw new Error("Missing bundled SPI rule configuration for SPI-" + spi.spiId);
      return {
        ...spi,
        ruleDefinition: rule,
        parameterDefinitions: rule.parameters,
        outcomeTemplates: rule.outcomes,
        calculationDefinition: { ...calculation, source: spiCalculations.calculationSources.find(item => item.sourceKey === calculation.sourceKey) },
        reportDetailDefinition: spiReports.reportDetails.find(item => item.reportDetailKey === spi.reportDetailKey),
        classificationRules: spiClassifications.classificationRules,
        featureBindings: spiCalculations.featureBindings.filter(item => item.spiId === spi.spiId)
      };
    }),
    severityDefinitions: severities,
    priorityDefinitions: spiCalculations.findingPriorities,
    measuresSettings: settings
  };
}

function enabledCount(definitions: unknown[]) {
  return definitions.filter(definition => !(definition && typeof definition === "object" &&
    "enabled" in definition && definition.enabled === false)).length;
}

export function normalizeObservedMeasuresConfiguration(input: unknown) {
  if (!input || typeof input !== "object" || !("version" in input) || input.version !== 1 ||
      !("kpiDefinitions" in input) || !Array.isArray(input.kpiDefinitions) ||
      !("spiDefinitions" in input) || !Array.isArray(input.spiDefinitions) ||
      !("severityDefinitions" in input) || !("priorityDefinitions" in input) || !("measuresSettings" in input)) {
    throw new Error("Invalid observed measures configuration. Expected a version 1 catalogue.");
  }
  const kpiDefinitions = normalizeKpiDefinitions(input.kpiDefinitions);
  const spiDefinitions = normalizeSpiDefinitions(input.spiDefinitions);
  const severityDefinitions = normalizeSeverityDefinitions(input.severityDefinitions);
  const priorityDefinitions = normalizePriorityDefinitions(input.priorityDefinitions);
  if (kpiDefinitions.length !== enabledCount(input.kpiDefinitions) ||
      spiDefinitions.length !== enabledCount(input.spiDefinitions) ||
      !severityDefinitions.length || !priorityDefinitions.length) {
    throw new Error("Invalid observed measures definitions in catalogue.");
  }
  if (kpiDefinitions.some(definition => !supportedKpiCalculations.has(definition.calculationKey)) ||
      spiDefinitions.some(definition => !supportedSpiRules.has(definition.ruleKey))) {
    throw new Error("The observed measures catalogue includes unsupported calculations.");
  }
  const measuresSettings = normalizeMeasuresSettings(input.measuresSettings, spiDefinitions, severityDefinitions, priorityDefinitions);
  return { kpiDefinitions, spiDefinitions, severityDefinitions, priorityDefinitions, measuresSettings };
}

export type ObservedMeasuresConfiguration = ReturnType<typeof normalizeObservedMeasuresConfiguration>;

export const bundledObservedMeasuresConfiguration = normalizeObservedMeasuresConfiguration(bundledObservedMeasuresPayload());
