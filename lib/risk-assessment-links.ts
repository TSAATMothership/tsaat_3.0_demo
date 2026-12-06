import { discoveryComplianceLabels } from "@/lib/discovery-compliance-explorer";
import { discoveryExplorerHref } from "@/lib/discovery-explorer-links";
import type { EndpointAssessmentFilter } from "@/lib/endpoint-explorer";
import { measuresHref } from "@/lib/measures-explorer";
import type { Filters } from "@/lib/types";
import { serviceScopeFromFilters } from "@/lib/workspace-navigation";

export function riskAssessmentHref(assessment: "spi" | "coverage", status: EndpointAssessmentFilter["status"],
  filters: Filters, snapshotDate: string): string {
  if (assessment === "spi") return measuresHref("measures-spi", filters, snapshotDate,
    { search: "", columns: {}, ranges: { [status]: { min: 1 } } });
  return riskDiscoveryCoverageHref([status], filters, snapshotDate);
}

export function riskDiscoveryCoverageHref(statuses: readonly EndpointAssessmentFilter["status"][], filters: Filters, snapshotDate: string): string {
  return discoveryExplorerHref("compliance", {
    network: filters.managedNetwork, system: filters.ictSystem, securityDomain: filters.securityDomain, ...serviceScopeFromFilters(filters)
  }, snapshotDate, { search: "", columns: { compliant: statuses.map(status => discoveryComplianceLabels[status]) } });
}
