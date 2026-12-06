import { DiscoveryComplianceInsights } from "@/components/discovery-compliance-insights";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import { loadDiscoveryComplianceInsights } from "@/lib/discovery-compliance-insights-data";
import { insightsHref } from "@/lib/insights-navigation";
import { INSIGHTS_SECTION_LABEL, hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

const pathname = "/governance/discovery-compliance-insights";

export default async function DiscoveryComplianceInsightsPage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const ready = <RouteReadyMarker pathname={pathname} searchParams={searchParams} />;
  if (!hasWorkspaceScope(searchParams)) return ready;
  const { network, system, missionService, businessService, securityDomain, dataDate } = searchParams;
  const scope = { network, system, missionService, businessService, securityDomain, dataDate };
  try {
    const data = await loadDiscoveryComplianceInsights(scope);
    return <>{ready}<DiscoveryComplianceInsights data={data} /></>;
  } catch {
    return <>{ready}<section className="panel insights-error" role="alert">
      <p className="endpoint-eyebrow">{INSIGHTS_SECTION_LABEL} / Discovery Compliance Insights</p>
      <h1>Discovery compliance insights are temporarily unavailable</h1>
      <p>The selected discovery evidence could not be loaded. Retry to refresh the briefing.</p>
      <a className="endpoint-export" href={insightsHref(scope, pathname)}>Try again</a>
    </section></>;
  }
}
