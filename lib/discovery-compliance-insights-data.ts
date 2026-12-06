import { loadScopedDiscoveryCoverage } from "@/lib/discovery-coverage-data";
import type { DiscoveryAssessmentStatus } from "@/lib/discovery-coverage";
import { buildDiscoveryComplianceRows, discoveryComplianceLabels, discoveryComplianceValue } from "@/lib/discovery-compliance-explorer";
import { discoveryComplianceHref, discoveryToolGapsHref } from "@/lib/discovery-explorer-links";
import { NOT_RECORDED } from "@/lib/endpoint-explorer";
import { insightsHref } from "@/lib/insights-navigation";
import { securityDomainSelection } from "@/lib/security-domain.mjs";
import { scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

const assessmentStatuses: DiscoveryAssessmentStatus[] = ["compliant", "nonCompliant", "unknown", "inapplicable"];
const qualityFields = [
  { key: "discoveredBy", label: "Discovery source", values: [NOT_RECORDED] },
  { key: "lastDiscoveredDate", label: "Last discovery date", values: [NOT_RECORDED] },
  { key: "ipAddress", label: "IP address", values: [NOT_RECORDED] },
  { key: "environment", label: "Environment", values: [NOT_RECORDED] },
  { key: "system", label: "ICT system association", values: ["Unassigned", NOT_RECORDED] }
] as const;

function scopeEntityLabels(ids: string[], entities: readonly { id: string; name: string }[]) {
  const names = new Map(entities.map(({ id, name }) => [id, name]));
  return ids.map(id => names.has(id) ? names.get(id) + " (" + id + ")" : id + " (not present in snapshot)");
}

export async function loadDiscoveryComplianceInsights({ network, system, missionService, businessService, securityDomain, dataDate }: WorkspaceSearchParams) {
  const { assets, dataset, coverage, scope } = await loadScopedDiscoveryCoverage({ network, system, missionService, businessService, securityDomain, dataDate });
  const rows = buildDiscoveryComplianceRows(assets, coverage, dataset);
  const assessmentCounts: Record<DiscoveryAssessmentStatus, number> = { compliant: 0, nonCompliant: 0, unknown: 0, inapplicable: 0 };
  const confirmedByToolName = new Map<string, number>();
  for (const row of rows) {
    assessmentCounts[row.assessmentStatus] += 1;
    if (row.assessmentStatus === "nonCompliant") {
      // The Explorer facets configured tool names and counts each matching CI once.
      for (const name of new Set(row.missingTools)) confirmedByToolName.set(name, (confirmedByToolName.get(name) ?? 0) + 1);
    }
  }
  const assessments = assessmentStatuses.map(status => {
    const label = discoveryComplianceLabels[status];
    return { status, label, count: assessmentCounts[status], href: discoveryComplianceHref(scope, { search: "", columns: { compliant: [label] } }) };
  });
  const quality = qualityFields.map(({ key, label, values }) => {
    const selected: string[] = [...values];
    return {
      key, label,
      count: rows.filter(row => selected.includes(discoveryComplianceValue(row, key))).length,
      href: discoveryComplianceHref(scope, { search: "", columns: { [key]: selected } })
    };
  });
  const applicableChecks = coverage.toolCards.reduce((sum, tool) => sum + tool.applicable, 0);
  const coveredChecks = coverage.toolCards.reduce((sum, tool) => sum + tool.covered, 0);
  const tools = [...coverage.toolCards].sort((left, right) => right.missing - left.missing || left.label.localeCompare(right.label))
    .map(({ id, label, applicable, covered, missing, coveragePercent }) => ({
      id, label, applicable, covered, missing, coveragePercent, confirmedGaps: confirmedByToolName.get(label) ?? 0,
      href: discoveryToolGapsHref(scope, label)
    }));
  return {
    snapshotDate: dataset.snapshotDate,
    scopeLabels: {
      networks: scopeEntityLabels(scopeIds(scope.network), dataset.managedNetworks),
      systems: scopeEntityLabels(scopeIds(scope.system), dataset.ictSystems),
      domains: securityDomainSelection(scope.securityDomain)
    },
    total: rows.length,
    explorerHref: discoveryComplianceHref(scope),
    toolCoverageHref: insightsHref(scope, "/discovery-coverage", { key: "discoveryView", value: "tools" }),
    assessments,
    quality,
    coverage: {
      applicableChecks, coveredChecks, missingChecks: applicableChecks - coveredChecks,
      percent: applicableChecks ? Math.round(coveredChecks / applicableChecks * 1000) / 10 : null
    },
    tools
  };
}

export type DiscoveryComplianceInsightsData = Awaited<ReturnType<typeof loadDiscoveryComplianceInsights>>;
