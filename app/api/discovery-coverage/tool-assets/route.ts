import { NextRequest, NextResponse } from "next/server";
import { filterToolAssets, readToolAssetFilters, toolAssetFacets, type CoverageToolAsset } from "@/lib/coverage-tool-assets";
import { discoveryCoverageScope, discoveryScopeExtras, loadScopedDiscoveryCoverage } from "@/lib/discovery-coverage-data";
import { parseSecurityDomainScope } from "@/lib/security-domain.mjs";
import { WORKSPACE_SERVICE_SCOPE_KEYS, hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function positiveInteger(value: string | null, fallback: number, maximum: number) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 1 ? Math.min(Math.floor(number), maximum) : fallback;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const toolId = params.get("toolId")?.trim();
  if (!toolId || toolId.length > 255) return NextResponse.json({ error: "Select a discovery tool." }, { status: 400 });
  let scope: WorkspaceSearchParams;
  try {
    const domain = params.getAll("securityDomain");
    scope = discoveryCoverageScope({
      ...Object.fromEntries(["network", "system", ...WORKSPACE_SERVICE_SCOPE_KEYS].map(key => [key, params.getAll(key)])),
      securityDomain: parseSecurityDomainScope(domain.length ? domain : undefined),
      dataDate: params.get("dataDate") ?? undefined,
      ...Object.fromEntries(discoveryScopeExtras.map(key => [key, params.get(key) ?? undefined]))
    });
    if (!hasWorkspaceScope(scope)) throw new Error("Select a managed network or ICT system.");
  } catch {
    return NextResponse.json({ error: "Invalid discovery tool asset scope." }, { status: 400 });
  }
  try {
    const { dataset, assets, settings, coverage } = await loadScopedDiscoveryCoverage(scope);
    if (!settings.tools.some(tool => tool.id === toolId)) return NextResponse.json({ error: "Unknown discovery tool." }, { status: 400 });

    const networkNames = new Map(dataset.managedNetworks.map(network => [network.id, network.name]));
    const systemNames = new Map(dataset.ictSystems.map(system => [system.id, system.name]));
    const toolRows: CoverageToolAsset[] = assets.flatMap(asset => {
      const checks = coverage.assetCoverageById.get(asset.id);
      if (checks?.toolValues[toolId] !== 0) return [];
      const systemId = asset.systemContext?.systemId;
      return [{
        assetId: asset.id, hostname: asset.hostname || asset.name, ipAddress: asset.ipAddress?.trim() || "N/A",
        assetType: asset.type, environment: asset.systemContext?.environmentType ?? "-",
        network: networkNames.get(asset.networkId) ?? asset.networkId,
        ictSystem: systemId ? systemNames.get(systemId) ?? systemId : "-",
        toolValue: 0, coverageCompliance: checks.coverageCompliance
      }];
    });
    const assetTypeOptions = [...new Set(toolRows.map(row => row.assetType))].sort((left, right) => left.localeCompare(right));
    const assetType = params.get("toolAssetType")?.trim();
    const typeRows = assetType ? toolRows.filter(row => row.assetType === assetType) : toolRows;
    const search = params.get("toolSearch")?.slice(0, 500) ?? "";
    const filters = readToolAssetFilters(params);
    const matching = filterToolAssets(typeRows, search, filters).sort((left, right) =>
      left.hostname.localeCompare(right.hostname) || left.assetId.localeCompare(right.assetId));
    const pageSize = positiveInteger(params.get("pageSize"), 200, 5000);
    const totalPages = Math.max(1, Math.ceil(matching.length / pageSize));
    const currentPage = Math.min(positiveInteger(params.get("page"), 1, 100000), totalPages);
    const start = (currentPage - 1) * pageSize;
    return NextResponse.json({
      rows: matching.slice(start, start + pageSize), scopeTotal: assets.length, selectedToolTotal: toolRows.length,
      assetTypeOptions, snapshotDate: dataset.snapshotDate,
      ...(params.get("toolFacets") === "1" ? { columnFacets: toolAssetFacets(typeRows, search, filters) } : {}),
      pagination: { currentPage, totalPages, pageSize, totalItems: matching.length }
    });
  } catch {
    return NextResponse.json({ error: "Unable to load discovery tool asset details." }, { status: 503 });
  }
}
