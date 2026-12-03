import { redirect } from "next/navigation";
import { extractDataDateParam } from "@/lib/data-date";
import { riskDetailsHref } from "@/lib/risk-profile";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function IctSystemDetailsPage({ params, searchParams }: {
  params: { systemId: string }; searchParams: WorkspaceSearchParams;
}) {
  redirect(riskDetailsHref("system", params.systemId, extractDataDateParam(searchParams), securityDomainFilter(searchParams.securityDomain)));
}
