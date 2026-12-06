import "server-only";
import { buildAnalytics } from "@/lib/analytics";
import { extractDataDateParam, firstSearchParam } from "@/lib/data-date";
import { loadDatasetForDate, loadObservedMeasuresConfiguration, loadSnapshotObservedMeasureEvidence } from "@/lib/data-loader";
import { evaluateObservedMeasureEvidence } from "@/lib/observed-measures-evidence";
import { filterNetworks, filterSystems, parseFilters } from "@/lib/selectors";
import type { Dataset } from "@/lib/types";
import { scopeIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import type { ObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";

export async function evaluateObservedMeasureSnapshot(dataset: Dataset, configuration: ObservedMeasuresConfiguration): Promise<Dataset> {
  const evidence = dataset.snapshotId === undefined
    ? { findings: [], operatingSystems: {} }
    : await loadSnapshotObservedMeasureEvidence(dataset.snapshotId);
  return evaluateObservedMeasureEvidence(dataset, configuration, evidence);
}

export async function getObservedMeasuresData(searchParams: WorkspaceSearchParams) {
  const [snapshot, configuration] = await Promise.all([
    loadDatasetForDate(extractDataDateParam(searchParams), { profile: "full" }),
    loadObservedMeasuresConfiguration()
  ]);
  const filters = { ...parseFilters(searchParams), severity: firstSearchParam(searchParams.severity)?.trim() || undefined };
  const normalizedAway = scopeIds(searchParams.network).length > 0 && !filters.managedNetwork;
  const dataset = normalizedAway
    ? { ...snapshot, assets: [], ictSystems: [], managedNetworks: [], spiEvaluations: [], findings: [] }
    : await evaluateObservedMeasureSnapshot(snapshot, configuration);
  const analytics = buildAnalytics(dataset, dataset.ictSystems, filters, configuration.spiDefinitions);
  const ciNetworkIds = filters.workspaceMissionService || filters.workspaceBusinessService
    ? analytics.evaluations.map(evaluation => evaluation.networkId) : [];
  const networks = filterNetworks(dataset.managedNetworks, filters, dataset.ictSystems, ciNetworkIds);
  const systems = filterSystems(dataset.ictSystems, filters);
  return { ...configuration, dataset, filters, analytics, evaluations: analytics.evaluations, networks, systems, normalizedAway };
}
