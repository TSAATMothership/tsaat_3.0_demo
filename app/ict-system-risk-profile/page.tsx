import { redirect } from "next/navigation";
import { legacyRiskProfileHref, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function LegacyIctSystemRiskProfilePage({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  redirect(legacyRiskProfileHref(searchParams));
}
