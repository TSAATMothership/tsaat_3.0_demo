import { RiskProfile } from "@/components/risk-profile";
import { extractDataDateParam, firstSearchParam, todayDateKey } from "@/lib/data-date";
import { loadRiskProfileData } from "@/lib/risk-profile-data";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";
import type { RiskProfileKind } from "@/lib/risk-profile";

export async function RiskProfilePage({ searchParams, kind }: { searchParams: WorkspaceSearchParams; kind: RiskProfileKind }) {
  const isSystem = kind === "system";
  const title = isSystem ? "ICT System Risk Profile" : "Network Risk Profile";
  if (!hasWorkspaceScope(searchParams)) return null;

  try {
    const { model, filters } = await loadRiskProfileData(searchParams, kind);
    const initialId = firstSearchParam(searchParams[isSystem ? "systemDetails" : "networkDetails"]);
    return <RiskProfile key={JSON.stringify([filters, model.snapshotDate, initialId])} model={model} filters={filters} selectedDataDate={extractDataDateParam(searchParams) ?? todayDateKey()}
      initialNetworkId={isSystem ? undefined : initialId} initialSystemId={isSystem ? initialId : undefined} />;
  } catch {
    return <section className="panel insights-error" role="alert">
      <h1>{title}</h1><p>Risk evidence is temporarily unavailable. Reload this view to try again.</p>
    </section>;
  }
}
