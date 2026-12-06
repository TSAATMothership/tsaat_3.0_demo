import { NextRequest, NextResponse } from "next/server";
import { normalizeDataDate } from "@/lib/data-date";
import { parseSecurityDomainScope } from "@/lib/security-domain.mjs";
import { scopeIds } from "@/lib/workspace-navigation";
import { loadWorkspaceServiceScope } from "@/lib/workspace-service-scope-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const missionService = scopeIds(params.getAll("missionService"));
  const businessService = scopeIds(params.getAll("businessService"));
  const serviceIds = [...missionService, ...businessService];
  if (!serviceIds.length || (missionService.length && businessService.length) ||
      serviceIds.length > 10000 || serviceIds.some(id => id.length > 255)) {
    return NextResponse.json({ error: "Select one or more services of the same type." }, { status: 400 });
  }
  const date = params.get("dataDate") ?? params.get("date");
  const dataDate = normalizeDataDate(date);
  if (date !== null && !dataDate) {
    return NextResponse.json({ error: "Invalid snapshot date." }, { status: 400 });
  }
  let securityDomain: string | undefined;
  try {
    securityDomain = parseSecurityDomainScope(params.has("securityDomain") ? params.getAll("securityDomain") : undefined);
  } catch {
    return NextResponse.json({ error: "Invalid security domain scope." }, { status: 400 });
  }
  try {
    const scope = await loadWorkspaceServiceScope({ dataDate, securityDomain, missionService, businessService });
    return NextResponse.json(scope, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to resolve workspace service scope." }, { status: 503 });
  }
}
