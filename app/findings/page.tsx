import { RouteReadyMarker } from "@/components/route-ready-marker";
import { FindingsRegister } from "@/components/findings-register";
import { loadFindingsRegisterData } from "@/lib/findings-register-data";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default async function FindingsPage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  const ready = <RouteReadyMarker pathname="/findings" searchParams={searchParams} />;
  if (!hasWorkspaceScope(searchParams)) return ready;
  const data = await loadFindingsRegisterData(searchParams);
  return <div className="workspace-page">
    {ready}
    <FindingsRegister key={JSON.stringify(data.exportContext.scope)} {...data} />
  </div>;
}
