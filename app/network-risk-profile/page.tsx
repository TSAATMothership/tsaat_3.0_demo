import { RiskProfilePage } from "@/components/risk-profile-page";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import { scopeIds, workspaceSystemIds, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function UnifiedRiskProfilePage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const kind = !scopeIds(searchParams.network).length && workspaceSystemIds(searchParams).length ? "system" : "network";
  return <><RouteReadyMarker pathname="/network-risk-profile" searchParams={searchParams} />
    <RiskProfilePage searchParams={searchParams} kind={kind} /></>;
}
