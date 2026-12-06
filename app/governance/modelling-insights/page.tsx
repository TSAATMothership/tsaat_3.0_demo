import { ModellingInsights } from "@/components/modelling-insights";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import { insightsHref } from "@/lib/insights-navigation";
import { loadModellingInsights } from "@/lib/modelling-insights-data";
import { INSIGHTS_SECTION_LABEL, hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

const pathname = "/governance/modelling-insights";

export default async function ModellingInsightsPage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const ready = <RouteReadyMarker pathname={pathname} searchParams={searchParams} />;
  if (!hasWorkspaceScope(searchParams)) return ready;
  const { network, system, missionService, businessService, securityDomain, dataDate } = searchParams;
  const scope = { network, system, missionService, businessService, securityDomain, dataDate };
  try {
    const data = await loadModellingInsights(scope);
    return <>{ready}<ModellingInsights data={data} /></>;
  } catch {
    return <>{ready}<section className="panel insights-error" role="alert">
      <p className="endpoint-eyebrow">{INSIGHTS_SECTION_LABEL} / Modelling Insights</p>
      <h1>Modelling Insights is temporarily unavailable</h1>
      <p>The selected modelling evidence could not be loaded. Retry to refresh the briefing.</p>
      <a className="endpoint-export" href={insightsHref(scope, pathname)}>Try again</a>
    </section></>;
  }
}
