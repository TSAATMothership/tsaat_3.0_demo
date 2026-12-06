import "server-only";
import { loadCmdbDatasetForDate, loadTopologyDatasetForDate } from "@/lib/data-loader";
import { extractDataDateParam } from "@/lib/data-date";
import { resolveWorkspaceServiceScope } from "@/lib/workspace-service-scope";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export async function loadWorkspaceServiceScope(params: WorkspaceSearchParams) {
  const model = await loadCmdbDatasetForDate(extractDataDateParam(params));
  const scope = resolveWorkspaceServiceScope(model, params);
  if (!scope.systemIds.length) return scope;
  const topology = await loadTopologyDatasetForDate(scope.snapshotDate, {
    system: scope.systemIds,
    missionService: params.missionService,
    businessService: params.businessService
  });
  return resolveWorkspaceServiceScope(topology, params);
}
