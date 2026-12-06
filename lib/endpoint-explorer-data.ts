import "server-only";
import { loadEndpointExplorerData } from "@/lib/data-loader";
import { endpointAssessmentStatuses, type EndpointAssessmentFilter } from "@/lib/endpoint-explorer";
import { measureEndpointIds } from "@/lib/measure-endpoint-selection";
import { getObservedMeasuresData } from "@/lib/observed-measures-data";
import { loadRiskAssessmentScope } from "@/lib/risk-profile-data";
import { riskDiscoveryStatuses } from "@/lib/risk-profile";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export async function loadEndpointExplorerSelection(params: WorkspaceSearchParams, assessment?: EndpointAssessmentFilter) {
  const inventory = await loadEndpointExplorerData(params);
  if (!assessment || !inventory.rows.length) return inventory;

  if ("indicatorId" in assessment) {
    const data = await getObservedMeasuresData({
      network: params.network, system: params.system, missionService: params.missionService, businessService: params.businessService,
      securityDomain: params.securityDomain, dataDate: inventory.snapshotDate,
      criticality: assessment.criticality, mission: assessment.mission, service: assessment.service
    });
    const matching = measureEndpointIds(assessment, data.dataset, data.filters, data.evaluations, data);
    return { ...inventory, rows: inventory.rows.filter(row => matching.has(row.assetId)) };
  }

  const { dataset, evaluations, settings, scope } =
    await loadRiskAssessmentScope({ ...params, dataDate: inventory.snapshotDate }, assessment.profile);
  const candidates = new Set(scope.assets.map(asset => asset.id));
  const matching = new Set<string>();
  if (assessment.assessment === "spi") {
    const status = endpointAssessmentStatuses[assessment.status];
    for (const evaluation of evaluations) {
      if (candidates.has(evaluation.assetId) && evaluation.evaluations.some(item => item.status === status)) {
        matching.add(evaluation.assetId);
      }
    }
  } else {
    for (const [assetId, status] of riskDiscoveryStatuses(scope.assets, dataset, settings)) {
      if (status === assessment.status) matching.add(assetId);
    }
  }
  return { ...inventory, rows: inventory.rows.filter(row => matching.has(row.assetId)) };
}
