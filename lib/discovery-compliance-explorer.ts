import { formatAssetTypeLabel } from "@/lib/asset-taxonomy";
import { discoveryAssessmentStatus, type DiscoveryAssessmentStatus } from "@/lib/discovery-coverage";
import { NOT_RECORDED } from "@/lib/endpoint-explorer";
import { parseExplorerAssetId, type ExplorerColumn, type ExplorerTableFilters } from "@/lib/explorer-table";
import type { Asset, Dataset } from "@/lib/types";
import type { ScopedDiscoveryToolCoverageModel } from "@/lib/scoped-discovery-tool-coverage";

export interface DiscoveryComplianceRecord {
  assetId: string;
  hostname: string;
  ipAddress: string;
  lastDiscoveredDate: string | null;
  discoveredBy: string | null;
  assetType: string;
  network: string;
  system: string;
  environment: string;
  assessmentStatus: DiscoveryAssessmentStatus;
  coveredToolCount: number;
  applicableToolCount: number;
  missingTools: string[];
}

export const DISCOVERY_COMPLIANCE_COLUMNS = [
  { key: "hostname", label: "Name", width: 32 },
  { key: "assetType", label: "CI Type", width: 22 },
  { key: "ipAddress", label: "IP Address", width: 21 },
  { key: "lastDiscoveredDate", label: "Last Discovered Date", width: 28 },
  { key: "discoveredBy", label: "Discovered By", width: 28 },
  { key: "network", label: "Managed Network", width: 35 },
  { key: "system", label: "ICT System", width: 35 },
  { key: "environment", label: "Environment", width: 22 },
  { key: "compliant", label: "Compliance", width: 22 },
  { key: "missingTools", label: "Missing Tools", width: 50 }
] as const;
export const discoveryComplianceLabels: Record<DiscoveryAssessmentStatus, string> = {
  compliant: "Compliant", nonCompliant: "Coverage gaps", unknown: "Unknown", inapplicable: "Not applicable"
};

type DiscoveryComplianceColumn = typeof DISCOVERY_COMPLIANCE_COLUMNS[number]["key"];

export function discoveryComplianceValue(row: DiscoveryComplianceRecord, key: DiscoveryComplianceColumn): string {
  if (key === "compliant") return discoveryComplianceLabels[row.assessmentStatus];
  if (key === "missingTools") return row.assessmentStatus === "unknown" ? NOT_RECORDED : row.missingTools.join(", ") || "None";
  if (key === "assetType") return formatAssetTypeLabel(row.assetType);
  const value = row[key]?.trim();
  if (!value) return NOT_RECORDED;
  return key === "lastDiscoveredDate" ? value.slice(0, 10) : value;
}

export const discoveryComplianceSearch = (row: DiscoveryComplianceRecord) => row.assetId;
export const discoveryComplianceColumns: ExplorerColumn<DiscoveryComplianceRecord>[] = DISCOVERY_COMPLIANCE_COLUMNS.map(({ key, label }) => ({
  key, label, value: row => discoveryComplianceValue(row, key),
  facetValues: key === "missingTools" ? row => row.assessmentStatus === "unknown" ? [NOT_RECORDED]
    : row.missingTools.length ? row.missingTools : ["None"] : undefined
}));

export function parseDiscoveryComplianceFilters(input: unknown): ExplorerTableFilters {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid filters.");
  const value = input as Record<string, unknown>;
  if (typeof value.search !== "string" || value.search.length > 500) throw new Error("Invalid search.");
  if (!value.columns || typeof value.columns !== "object" || Array.isArray(value.columns)) throw new Error("Invalid columns.");
  const columns: ExplorerTableFilters["columns"] = {};
  for (const [key, values] of Object.entries(value.columns)) {
    if (!DISCOVERY_COMPLIANCE_COLUMNS.some(column => column.key === key) || !Array.isArray(values) || values.length > 10000 ||
      !values.every((item): item is string => typeof item === "string" && item.length <= 1024)) throw new Error("Invalid column selection.");
    columns[key] = [...new Set(values)];
  }
  return { assetId: parseExplorerAssetId(value.assetId), search: value.search, columns };
}

export function buildDiscoveryComplianceRows(
  assets: Asset[], coverage: ScopedDiscoveryToolCoverageModel, dataset: Pick<Dataset, "managedNetworks" | "ictSystems" | "discoveryCoverageEvaluations">
): DiscoveryComplianceRecord[] {
  const networkNames = new Map(dataset.managedNetworks.map(network => [network.id, network.name]));
  const systemNames = new Map(dataset.ictSystems.map(system => [system.id, system.name]));
  const assessedAssets = new Set(dataset.discoveryCoverageEvaluations?.map(evaluation => evaluation.assetId));
  return assets.flatMap(asset => {
    const assetCoverage = coverage.assetCoverageById.get(asset.id);
    if (!assetCoverage) return [];
    const checks = Object.values(assetCoverage.toolValues);
    return [{
      assetId: asset.id, hostname: asset.hostname || asset.name, ipAddress: asset.ipAddress ?? "",
      lastDiscoveredDate: asset.lastDiscoveredDate ?? null, discoveredBy: asset.discoveredBy ?? null,
      assetType: asset.type, network: networkNames.get(asset.networkId) ?? asset.networkId,
      system: systemNames.get(asset.systemContext?.systemId ?? "") ?? asset.systemContext?.systemId ?? "Unassigned",
      environment: asset.systemContext?.environmentType ?? "", assessmentStatus: discoveryAssessmentStatus(assetCoverage, assessedAssets.has(asset.id)),
      coveredToolCount: checks.filter(value => value === 1).length,
      applicableToolCount: checks.filter(value => value !== null).length,
      missingTools: assetCoverage.missingToolNames
    }];
  }).sort((left, right) => left.hostname.localeCompare(right.hostname) || left.assetId.localeCompare(right.assetId));
}
