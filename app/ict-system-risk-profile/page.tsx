import { RiskProfilePage } from "@/components/risk-profile-page";
import { RouteReadyMarker } from "@/components/route-ready-marker";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function IctSystemRiskProfilePage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  return <><RouteReadyMarker pathname="/ict-system-risk-profile" searchParams={searchParams} />
    <RiskProfilePage searchParams={searchParams} kind="system" /></>;
}
