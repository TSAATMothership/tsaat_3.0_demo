import { discoveryComplianceLabels } from "@/lib/discovery-compliance-explorer";
import { discoveryExplorerHref } from "@/lib/discovery-explorer-links";
import type { EndpointAssessmentFilter } from "@/lib/endpoint-explorer";
import { measuresHref } from "@/lib/measures-explorer";
import type { Filters } from "@/lib/types";

export function riskAssessmentHref(assessment: EndpointAssessmentFilter["assessment"], status: EndpointAssessmentFilter["status"],
  filters: Filters, snapshotDate: string): string {
  if (assessment === "spi") return measuresHref("measures-spi", filters, snapshotDate,
    { search: "", columns: {}, ranges: { [status]: { min: 1 } } });
  return discoveryExplorerHref("compliance", {
    network: filters.managedNetwork, system: filters.ictSystem, securityDomain: filters.securityDomain
  }, snapshotDate, { search: "", columns: { compliant: [discoveryComplianceLabels[status]] } });
}
