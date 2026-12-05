import { NextRequest, NextResponse } from "next/server";
import { buildAssetDetailsRow } from "@/lib/findings-assets";
import { findingBucketsOfType, findingMatchesBucket } from "@/lib/findings-config";
import { filterFindingsRegisterSelection, loadFindingsRegisterData } from "@/lib/findings-register-data";
import { hasWorkspaceScope, type WorkspaceSearchParams } from "@/lib/workspace-navigation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const spi = Number(query.get("drillthroughSpiId"));
  const title = query.get("drillthroughTitle")?.trim();
  const id = query.get("drillthroughFindingId");
  const params: WorkspaceSearchParams = {};
  for (const key of ["network", "system", "securityDomain", "dataDate", "asOf", "findingsTab", "spi", "priority", "severity", "durationMin", "durationMax"]) {
    if (query.has(key)) params[key] = query.getAll(key);
  }
  if (!Number.isSafeInteger(spi) || spi < 1 || !title || !hasWorkspaceScope(params)) {
    return NextResponse.json({ error: "Select scoped finding evidence with an SPI and title." }, { status: 400 });
  }
  try {
    const data = await loadFindingsRegisterData(params);
    const { assetDetailsByAssetId, findingDisplayConfiguration: configuration } = data;
    const filtered = filterFindingsRegisterSelection(data);
    const matching = filtered.filter(finding => finding.spiId === spi && finding.title === title);
    const related = matching.length ? matching : filtered.filter(finding => finding.id === id && finding.spiId === spi);
    const severity = findingBucketsOfType(configuration, "severity").filter(bucket => bucket.conditionKey === "severity_equals");
    const byAsset = new Map<string, typeof related>();
    for (const finding of related) {
      const group = byAsset.get(finding.scope.assetId);
      if (group) group.push(finding);
      else byAsset.set(finding.scope.assetId, [finding]);
    }
    const rows = [...byAsset.values()].map(group => {
      const device = buildAssetDetailsRow(group[0], assetDetailsByAssetId, configuration);
      return { ...device, assetName: device.deviceName, assetIpAddress: device.deviceIp,
        criticalExposureFindings: severity[0] ? group.filter(finding => findingMatchesBucket(finding, severity[0])).length : 0,
        highRiskFindings: severity[1] ? group.filter(finding => findingMatchesBucket(finding, severity[1])).length : 0,
        totalFindings: group.length };
    }).sort((a, b) => b.totalFindings - a.totalFindings || a.assetName.localeCompare(b.assetName));
    return NextResponse.json({ rows, linkedAssets: rows.length, relatedFindingsCount: related.length });
  } catch {
    return NextResponse.json({ error: "Unable to load affected CIs." }, { status: 503 });
  }
}
