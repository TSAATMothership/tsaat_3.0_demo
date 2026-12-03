import { notFound, redirect } from "next/navigation";
import { extractDataDateParam } from "@/lib/data-date";
import { isUnassignedNetworkId } from "@/lib/network-scope";
import { riskDetailsHref } from "@/lib/risk-profile";
import { securityDomainFilter } from "@/lib/security-domain.mjs";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

export default function NetworkDetailsPage({ params, searchParams }: {
  params: { networkId: string }; searchParams: WorkspaceSearchParams;
}) {
  if (isUnassignedNetworkId(params.networkId)) notFound();
  redirect(riskDetailsHref("network", params.networkId, extractDataDateParam(searchParams), securityDomainFilter(searchParams.securityDomain)));
}
