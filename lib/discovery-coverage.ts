import { DiscoveryCoverageValue, StoredDiscoveryCoverageEvaluation } from "@/lib/types";

export type { DiscoveryCoverageValue };

export interface DiscoveryCoverageResult {
  toolValues: Record<string, DiscoveryCoverageValue>;
  missingToolIds: string[];
  missingToolNames: string[];
  coverageCompliance: boolean;
}

export type DiscoveryAssessmentStatus = "compliant" | "nonCompliant" | "unknown" | "inapplicable";

export function discoveryAssessmentStatus(coverage: DiscoveryCoverageResult, hasEvidence: boolean): DiscoveryAssessmentStatus {
  if (!Object.values(coverage.toolValues).some(value => value !== null)) return "inapplicable";
  if (!hasEvidence) return "unknown";
  return coverage.coverageCompliance ? "compliant" : "nonCompliant";
}

export function discoveryCoverageByAssetId(
  evaluations: StoredDiscoveryCoverageEvaluation[] | undefined
): Map<string, StoredDiscoveryCoverageEvaluation> {
  return new Map((evaluations ?? []).map((evaluation) => [evaluation.assetId, evaluation]));
}

export function discoveryCoverageForAssetId(
  assetId: string,
  source: Map<string, StoredDiscoveryCoverageEvaluation> | StoredDiscoveryCoverageEvaluation[] | undefined
): DiscoveryCoverageResult {
  const map = Array.isArray(source) || typeof source === "undefined" ? discoveryCoverageByAssetId(source) : source;
  const stored = map.get(assetId);
  if (!stored) {
    return {
      toolValues: {},
      missingToolIds: [],
      missingToolNames: [],
      coverageCompliance: false
    };
  }

  return {
    toolValues: stored.toolValues,
    missingToolIds: stored.missingToolIds,
    missingToolNames: stored.missingToolNames,
    coverageCompliance: stored.coverageCompliance
  };
}
