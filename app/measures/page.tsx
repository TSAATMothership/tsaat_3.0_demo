import { redirect } from "next/navigation";
import { MEASURES_SECTION_LABEL, hasWorkspaceScope, workspaceHref, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { MeasuresExplorer } from "@/components/measures-explorer";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import { buildKpiRows, evaluateObservedKpis } from "@/lib/measures";
import { getObservedMeasuresData } from "@/lib/observed-measures-data";
import { MEASURES_TABS, resolveMeasuresTab } from "@/lib/measures-tab-routing";
import { buildKpiExplorerRows, buildSpiExplorerRows } from "@/lib/measures-explorer-model";
import { initialMeasureFilters, measuresScopeParams, resolveMeasureIndicatorFilters } from "@/lib/measures-explorer";
import { resolveKpiScope } from "@/lib/kpi-scope";

const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export default async function MeasuresPage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const requestedTab = first(searchParams.measuresTab);
  const activeTab = resolveMeasuresTab(requestedTab);
  if (requestedTab?.trim().toLowerCase() === "summary") {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
        params.append(key, entry);
      }
    }
    params.set("measuresTab", activeTab);
    redirect(`/measures?${params}`);
  }
  if (activeTab === "spi-settings") {
    const scope = new URLSearchParams();
    for (const key of ["network", "system", "securityDomain", "dataDate"]) {
      const value = searchParams[key];
      if (value) scope.set(key, Array.isArray(value) ? value.join(",") : value);
    }
    redirect(workspaceHref("/settings?settingsTab=spi-risk-matrix", scope));
  }
  if (!hasWorkspaceScope(searchParams)) return <RouteReadyMarker pathname="/measures" searchParams={searchParams} />;
  const scopedSearchParams = { ...searchParams };
  for (const key of ["environment", "assetType", "severity"]) delete scopedSearchParams[key];
  const { analytics, filters, dataset, kpiDefinitions, spiDefinitions } = await getObservedMeasuresData(scopedSearchParams);
  const marker = <RouteReadyMarker pathname="/measures" searchParams={searchParams} />;
  const title = MEASURES_TABS.find((tab) => tab.id === activeTab)!.label;

  const kpiScope = resolveKpiScope(dataset, filters);
  const kpis = activeTab !== "measures-spi" ? buildKpiExplorerRows(buildKpiRows(kpiDefinitions,
    evaluateObservedKpis(dataset, analytics, kpiScope, kpiDefinitions)), kpiDefinitions, filters, dataset.snapshotDate, kpiScope) : [];
  const spis = activeTab !== "measures-kpi" ? buildSpiExplorerRows(dataset, analytics, spiDefinitions, filters) : [];
  const mode = activeTab === "measures-kpi" ? "kpi" : "spi";
  const rows = mode === "kpi" ? kpis : spis;
  const selectedSpiId = Number(first(searchParams.spi));
  const initialFilters = resolveMeasureIndicatorFilters(initialMeasureFilters(searchParams,
    mode === "spi" && spiDefinitions.some(definition => definition.spiId === selectedSpiId) ? selectedSpiId : undefined), rows);
  return <div className={`workspace-page measures-page${mode === "spi" ? " spi-measures-page" : ""}`}>
    {marker}<header className="endpoint-hero"><div><p className="endpoint-eyebrow">{MEASURES_SECTION_LABEL} / {mode === "kpi" ? "Performance" : "Security posture"}</p><h1>{title}</h1><p className="endpoint-description">Compare indicator results, inspect definitions and open current or trend reports.</p></div><div className="endpoint-total"><span>Indicators in scope</span><strong>{rows.length}</strong><small>Snapshot · {dataset.snapshotDate}</small></div></header>
    <MeasuresExplorer key={JSON.stringify([activeTab, filters, dataset.snapshotDate, initialFilters])} rows={rows} mode={mode}
      initialFilters={initialFilters} endpointScope={measuresScopeParams(filters, dataset.snapshotDate).toString()} />
  </div>;
}
