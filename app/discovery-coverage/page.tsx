import { loadEndpointExplorerSelection } from "@/lib/endpoint-explorer-data";
import { firstSearchParam } from "@/lib/data-date";
import { redirect } from "next/navigation";
import { DiscoveryComplianceExplorer } from "@/components/discovery-compliance-explorer";
import { DiscoveryToolCoverage } from "@/components/discovery-tool-coverage";
import { buildDiscoveryComplianceRows, parseDiscoveryComplianceFilters } from "@/lib/discovery-compliance-explorer";
import { discoveryCoverageScope, loadScopedDiscoveryCoverage } from "@/lib/discovery-coverage-data";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import { initialDiscoveryFilters } from "@/lib/discovery-explorer-links";
import { emptyEndpointFilters, parseEndpointAssessmentFilter, parseEndpointFilters } from "@/lib/endpoint-explorer";
import { emptySoftwareFilters, parseSoftwareFilters } from "@/lib/installed-software-explorer";
import { emptyShadowFilters, parseShadowFilters } from "@/lib/shadow-it-explorer";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { EndpointExplorer } from "@/components/endpoint-explorer";
import { InstalledSoftwareExplorer } from "@/components/installed-software-explorer";
import { SecurityVulnerabilityExplorer } from "@/components/security-vulnerability-explorer";
import { parseVulnerabilityFilters } from "@/lib/security-vulnerability-explorer";
import { emptyExplorerTableFilters } from "@/lib/explorer-table";
import { loadSecurityVulnerabilityExplorerData } from "@/lib/data-loader";
import { ShadowItExplorer } from "@/components/shadow-it-explorer";
import { loadInstalledSoftwareExplorerData, loadShadowItExplorerData } from "@/lib/data-loader";
import { scopeIds } from "@/lib/workspace-navigation";
import { TopologyExplorer } from "@/components/topology-explorer";
import { loadTopologyExplorer } from "@/lib/topology-explorer-data";

import { RetiredFeature } from "@/components/retired-feature";

function discoveryWorkspaceHref(searchParams: WorkspaceSearchParams, view: "tools" | "compliance" | "endpoints") {
  const query = new URLSearchParams({ discoveryView: view });
  for (const [key, value] of Object.entries(searchParams)) {
    if (key === "discoveryView") continue;
    for (const item of Array.isArray(value) ? value : [value]) if (item) query.append(key, item);
  }
  return `/discovery-coverage?${query}`;
}

function readEndpointAssessment(searchParams: WorkspaceSearchParams) {
  try {
    return parseEndpointAssessmentFilter({
      assessment: firstSearchParam(searchParams.assessment),
      status: firstSearchParam(searchParams.assessmentStatus),
      profile: firstSearchParam(searchParams.profile),
      indicatorId: firstSearchParam(searchParams.indicatorId),
      assetGroup: firstSearchParam(searchParams.assetGroup),
      criticality: firstSearchParam(searchParams.criticality),
      mission: firstSearchParam(searchParams.mission),
      service: firstSearchParam(searchParams.service)
    });
  } catch {
    return undefined;
  }
}

export default async function DiscoveryCoveragePage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const requestedView = (Array.isArray(searchParams.discoveryView) ? searchParams.discoveryView[0] : searchParams.discoveryView) || "endpoints";
  if (requestedView === "tools-2" || requestedView === "tool-coverage") {
    redirect(discoveryWorkspaceHref(searchParams, "tools"));
  }
  if (["installed-software-insights", "overview", "patch-management", "life-cycle-management", "target-state"].includes(requestedView)) {
    return <RetiredFeature pathname="/discovery-coverage" searchParams={searchParams} />;
  }
  if (!hasWorkspaceScope(searchParams)) return <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />;
  const assessment = searchParams.assessment === undefined ? undefined : readEndpointAssessment(searchParams);
  // Bookmarks from the previous chart links open the corresponding inventory filter.
  if (requestedView === "compliance" && assessment) redirect(discoveryWorkspaceHref(searchParams, "endpoints"));
  if (requestedView === "tools" || requestedView === "compliance") {
    const ready = <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />;
    if (!hasWorkspaceScope(discoveryCoverageScope(searchParams))) return ready;
    try {
      const { assets, dataset, coverage, scope, settings } = await loadScopedDiscoveryCoverage(searchParams);
      const key = JSON.stringify([scope, settings.updatedAt, searchParams.discoveryFilters]);
      if (requestedView === "tools") return <>{ready}<DiscoveryToolCoverage key={key} scope={scope}
        tools={coverage.toolCards} totals={coverage.ciTypeTotals} total={assets.length}
        compliant={coverage.assetCoverages.filter(asset => asset.coverageCompliance).length} /></>;
      const initialFilters = initialDiscoveryFilters(searchParams.discoveryFilters, parseDiscoveryComplianceFilters, emptyExplorerTableFilters);
      return <>{ready}<DiscoveryComplianceExplorer key={key} rows={buildDiscoveryComplianceRows(assets, coverage, dataset)}
        snapshotDate={dataset.snapshotDate} scope={scope} initialFilters={initialFilters} /></>;
    } catch {
      const label = requestedView === "tools" ? "Discovery Tool Coverage" : "Discovery Compliance Explorer";
      return <>{ready}<section className="panel p-5" role="alert">
        <h1 className="mt-2 text-2xl font-semibold">{label} is temporarily unavailable</h1>
        <p className="my-4 text-slate-300">The selected discovery evidence could not be loaded.</p>
        <a className="endpoint-export" href={discoveryWorkspaceHref(searchParams, requestedView)}>Try again</a>
      </section></>;
    }
  }
  if (requestedView === "topology") {
    const ready = <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />;
    try {
      const model = await loadTopologyExplorer(searchParams);
      return <>{ready}<TopologyExplorer model={model} key={JSON.stringify([model.snapshotDate, scopeIds(searchParams.network), scopeIds(searchParams.system), searchParams.securityDomain])} /></>;
    } catch {
      const query = new URLSearchParams({ discoveryView: "topology" });
      for (const key of ["network", "system", "securityDomain", "dataDate", "topologyCi", "topologyAll", "topologyMode", "topology_filters", "topology_name", "topology_software", "topology_cve", "topology_ip", "topology_kind"]) {
        const value = searchParams[key]; if (value) query.set(key, Array.isArray(value) ? value.join(",") : value);
      }
      return <>{ready}<section className="panel p-5" role="alert"><p className="endpoint-eyebrow">Discovery / Topology Explorer</p>
        <h1 className="mt-2 text-2xl font-semibold">Topology is temporarily unavailable</h1><p className="my-4 text-slate-300">The selected snapshot could not be loaded. Retry to refresh the CI inventory and relationships.</p>
        <a className="endpoint-export" href={`/discovery-coverage?${query}`}>Try again</a></section></>;
    }
  }
  if (requestedView === "security-vulnerabilities") {
    const data = await loadSecurityVulnerabilityExplorerData(searchParams);
    const initialFilters = initialDiscoveryFilters(searchParams.discoveryFilters, parseVulnerabilityFilters, emptyExplorerTableFilters);
    return <><RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />
      <SecurityVulnerabilityExplorer key={JSON.stringify([data.snapshotDate, scopeIds(searchParams.network), scopeIds(searchParams.system), searchParams.securityDomain, initialFilters])}
        initialFilters={initialFilters} rows={data.rows} snapshotDate={data.snapshotDate}
        scope={{ network: scopeIds(searchParams.network), system: scopeIds(searchParams.system), securityDomain: securityDomainFilter(searchParams.securityDomain), dataDate: data.snapshotDate }} /></>;
  }
  if (requestedView === "shadow-it") {
    const data = await loadShadowItExplorerData(searchParams);
    const initialFilters = initialDiscoveryFilters(searchParams.discoveryFilters, parseShadowFilters, emptyShadowFilters);
    const selectedDate = Array.isArray(searchParams.dataDate) ? searchParams.dataDate[0] : searchParams.dataDate;
    return <>
      <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />
      <ShadowItExplorer initialFilters={initialFilters} key={JSON.stringify([data.snapshotDate, scopeIds(searchParams.network), scopeIds(searchParams.system), searchParams.securityDomain, initialFilters])}
        rows={data.rows} snapshotDate={data.snapshotDate} scope={{ network: scopeIds(searchParams.network), system: scopeIds(searchParams.system), securityDomain: securityDomainFilter(searchParams.securityDomain), dataDate: selectedDate ?? data.snapshotDate }} />
    </>;
  }
  if (requestedView === "installed-software") {
    const data = await loadInstalledSoftwareExplorerData(searchParams);
    const initialFilters = initialDiscoveryFilters(searchParams.discoveryFilters, parseSoftwareFilters, emptySoftwareFilters);
    const selectedDate = Array.isArray(searchParams.dataDate) ? searchParams.dataDate[0] : searchParams.dataDate;
    return <>
      <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />
      <InstalledSoftwareExplorer initialFilters={initialFilters} key={JSON.stringify([data.snapshotDate, scopeIds(searchParams.network), scopeIds(searchParams.system), searchParams.securityDomain, initialFilters])}
        rows={data.rows} snapshotDate={data.snapshotDate} scope={{ network: scopeIds(searchParams.network), system: scopeIds(searchParams.system), securityDomain: securityDomainFilter(searchParams.securityDomain), dataDate: selectedDate ?? data.snapshotDate }} />
    </>;
  }
  if (requestedView === "endpoints") {
    const data = await loadEndpointExplorerSelection(searchParams, assessment);
    const initialFilters = initialDiscoveryFilters(searchParams.discoveryFilters, parseEndpointFilters, emptyEndpointFilters);
    const selectedDate = Array.isArray(searchParams.dataDate) ? searchParams.dataDate[0] : searchParams.dataDate;
    return <>
      <RouteReadyMarker pathname="/discovery-coverage" searchParams={searchParams} />
      <EndpointExplorer initialFilters={initialFilters} assessment={assessment}
        key={JSON.stringify([data.snapshotDate, scopeIds(searchParams.network), scopeIds(searchParams.system), searchParams.securityDomain, initialFilters, assessment])}
        rows={data.rows} snapshotDate={data.snapshotDate} scope={{ network: scopeIds(searchParams.network), system: scopeIds(searchParams.system), securityDomain: securityDomainFilter(searchParams.securityDomain), dataDate: selectedDate ?? data.snapshotDate }} />
    </>;
  }
  return <RetiredFeature pathname="/discovery-coverage" searchParams={searchParams} />;
}
