import { RiskProfilePage } from "@/components/risk-profile-page";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function NetworkRiskProfilePage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  return <><RouteReadyMarker pathname="/network-risk-profile" searchParams={searchParams} />
    <RiskProfilePage searchParams={searchParams} kind="network" /></>;
}
