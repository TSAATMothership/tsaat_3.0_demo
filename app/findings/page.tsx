import { RouteReadyMarker } from "@/components/route-ready-marker";
import { FindingsRegister } from "@/components/findings-register";
import { loadFindingsRegisterData } from "@/lib/findings-register-data";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default async function FindingsPage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const ready = <RouteReadyMarker pathname="/findings" searchParams={searchParams} />;
  if (!hasWorkspaceScope(searchParams)) return ready;
  // The page uses the header snapshot. Compatibility APIs may still request an earlier cutoff.
  const data = await loadFindingsRegisterData({ ...searchParams, asOf: undefined });
  return <div className="workspace-page findings-page">
    {ready}
    <FindingsRegister key={JSON.stringify(data.exportContext.scope)} {...data} />
  </div>;
}
