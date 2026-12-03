import { redirect } from "next/navigation";
import { legacyRiskProfileHref, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function Page({ searchParams }: { searchParams: WorkspaceSearchParams }) {
  redirect(legacyRiskProfileHref("/ict-system-risk-profile", searchParams));
}
