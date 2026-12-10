import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PDFDocument } from "pdf-lib";
import { GET } from "@/app/api/tasking-report/route";
import { renderTaskingPdfDocument, type TaskingPdfDocumentJob } from "@/lib/documents/tasking-pdf";
import { buildAnalytics } from "@/lib/analytics";
import { resolveKpiScope } from "@/lib/kpi-scope";
import { evaluateObservedKpis } from "@/lib/measures";
import { initialMeasureFilters, resolveMeasureIndicatorFilters } from "@/lib/measures-explorer";
import { buildSpiExplorerRows } from "@/lib/measures-explorer-model";
import { measureEndpointIds } from "@/lib/measure-endpoint-selection";
import { bundledObservedMeasuresConfiguration, bundledObservedMeasuresPayload, normalizeObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import { getObservedMeasuresData } from "@/lib/observed-measures-data";
import type { Asset, ComplianceStatus, Dataset, ICTSystem, ManagedNetwork } from "@/lib/types";

const { loadDatasetForDate, loadSnapshotObservedMeasureEvidence, loadSnapshotsForDateWindow } = vi.hoisted(() => ({
  loadDatasetForDate: vi.fn(),
  loadSnapshotObservedMeasureEvidence: vi.fn(),
  loadSnapshotsForDateWindow: vi.fn()
}));
vi.mock("@/lib/data-loader", () => ({
  loadDatasetForDate, loadSnapshotObservedMeasureEvidence, loadSnapshotsForDateWindow,
  loadObservedMeasuresConfiguration: () => Promise.resolve(bundledObservedMeasuresConfiguration)
}));

const network = (id: string): ManagedNetwork => ({
  id, name: id, adfPlatform: false, enterprisePlatform: false, modellingStatus: true,
  criticality: "Critical", discoveryStatus: "Discovery Enabled", assetIds: [], ictSystemIds: [], securityDomain: "PROTECTED"
});
const system = (id: string, overrides: Partial<ICTSystem> = {}): ICTSystem => ({
  id, name: id, networkId: "net-a", adfPlatform: false, enterprisePlatform: false, modellingStatus: true,
  diisDefined: false, criticality: "Critical", securityDomain: "PROTECTED", missionCapabilities: [], businessServices: [],
  environments: [], ...overrides
});
const server: Asset = {
  id: "asset-a", name: "Host A", hostname: "host-a", networkId: "net-b", securityDomain: "PROTECTED", type: "server",
  lifecycle: { eolStatus: "Unknown", warrantyStatus: "Unknown" }, vulnerabilities: [], installedSoftware: [],
  systemContext: { systemId: "sys-a", environmentType: "Production" },
  operatingSystem: { family: "Windows Server", vendor: "Microsoft", version: "2019", supportStatus: "Supported" }
};
const dataset: Dataset = {
  snapshotId: 2, generatedAt: "2026-10-03T00:00:00Z", snapshotDate: "2026-10-03",
  managedNetworks: [network("net-a"), network("net-b")],
  ictSystems: [system("sys-a", { atoNumber: "ATO-A" }), system("sys-b", {
    diisDefined: true, environments: [{ id: "env-b", name: "Test", type: "Test", assetIds: ["asset-a"] }]
  })],
  assets: [server]
};

describe("Observed Measures", () => {
  it("preserves legacy ID and name selections in the combined Indicator filter", () => {
    const rows = [{ id: "SPI-1", name: "Patch coverage" }, { id: "SPI-2", name: "Patch coverage" },
      { id: "SPI-3", name: "Operating system support" }];
    const selection = initialMeasureFilters({ measureFilters: JSON.stringify({
      search: "", columns: { id: ["SPI-2", "SPI-3"], name: ["Patch coverage"] }, ranges: { compliant: { min: 1 } }
    }) });
    expect(resolveMeasureIndicatorFilters(selection, rows)).toEqual({
      search: "", columns: { indicator: ["SPI-2 Patch coverage"] }, ranges: { compliant: { min: 1 } }
    });
    expect(resolveMeasureIndicatorFilters(initialMeasureFilters({}, 3), rows).columns.indicator)
      .toEqual(["SPI-3 Operating system support"]);
    expect(resolveMeasureIndicatorFilters(initialMeasureFilters({}, 99), rows).columns.indicator)
      .toEqual(["No matching indicator"]);
  });
  beforeEach(() => {
    vi.clearAllMocks();
    loadDatasetForDate.mockResolvedValue(dataset);
    loadSnapshotObservedMeasureEvidence.mockResolvedValue({ findings: [], operatingSystems: {} });
  });

  it("uses the shared configurable catalogue and rejects unsupported payload versions", () => {
    const payload = bundledObservedMeasuresPayload();
    const first = payload.kpiDefinitions[0];
    expect(normalizeObservedMeasuresConfiguration({
      ...payload, kpiDefinitions: [{ ...first, name: "Updated ATO measure" }]
    }).kpiDefinitions.map(item => item.name)).toEqual(["Updated ATO measure"]);
    expect(() => normalizeObservedMeasuresConfiguration({ ...payload, version: 2 })).toThrow("version 1");
  });

  it("deduplicates indirectly scoped KPI systems and preserves an empty denominator", async () => {
    const data = await getObservedMeasuresData({ network: ["net-b", "net-b"], securityDomain: "PROTECTED", dataDate: "2026-10-03" });
    expect(loadDatasetForDate).toHaveBeenCalledWith("2026-10-03", { profile: "full" });
    const kpis = evaluateObservedKpis(data.dataset, data.analytics, resolveKpiScope(data.dataset, data.filters), data.kpiDefinitions);
    expect(kpis.map(({ kpiId, applicableCount, compliantCount }) => ({ kpiId, applicableCount, compliantCount }))).toEqual([
      { kpiId: "KPI-1", applicableCount: 2, compliantCount: 1 },
      { kpiId: "KPI-2", applicableCount: 2, compliantCount: 1 }
    ]);
    expect(evaluateObservedKpis(data.dataset, data.analytics, { systems: [], networks: [] }, data.kpiDefinitions)
      .every(row => row.applicableCount === 0)).toBe(true);
    const absent = await getObservedMeasuresData({ network: "net-b", securityDomain: "SECRET" });
    expect(absent.analytics.evaluations).toEqual([]);
    const unassigned = await getObservedMeasuresData({ network: "net-unassigned" });
    expect(unassigned.evaluations).toEqual([]);
    expect(unassigned.dataset.ictSystems).toEqual([]);
  });

  it("uses dated SPI evidence and leaves missing OS currency evidence unknown", async () => {
    const query = { network: "net-b", dataDate: "2026-10-03" };
    const unknown = await getObservedMeasuresData(query);
    const spi = unknown.spiDefinitions.find(definition => definition.ruleKey === "os-n-minus")!;
    expect(unknown.evaluations[0].evaluations.find(row => row.spiId === spi.spiId)?.status).toBe("Unknown");

    loadSnapshotObservedMeasureEvidence.mockResolvedValue({ findings: [], operatingSystems: {
      "asset-a": { nMinus: 3, currentSupportedMajor: 2025 }
    } });
    const observed = await getObservedMeasuresData(query);
    expect(loadSnapshotObservedMeasureEvidence).toHaveBeenCalledWith(2);
    expect(observed.evaluations[0].evaluations.find(row => row.spiId === spi.spiId)).toMatchObject({
      status: "Non-compliant", evidence: { nMinus: 3, currentMajor: 2025 }
    });
  });

  it("reconciles SPI breakdown outcomes with the scoped endpoint groups and all-type totals", () => {
    const definitions = bundledObservedMeasuresConfiguration.spiDefinitions.slice(0, 2);
    const outcome = (assetId: string, status: ComplianceStatus) => ({
      assetId, spiId: definitions[0].spiId, status, evidence: {}, reasons: []
    });
    const snapshot: Dataset = {
      ...dataset,
      assets: [server, { ...server, id: "failed" }, { ...server, id: "missing", type: "workstation" },
        { ...server, id: "other", type: "ip-node", discoveryApproach: "IP Scan", arpOwnerAssetId: null }, { ...server, id: "inapplicable" },
        { ...server, id: "outside", networkId: "net-a" }],
      spiEvaluations: [outcome(server.id, "Compliant"), outcome("failed", "Non-compliant"),
        outcome("missing", "Unknown"), outcome("other", "Compliant"), outcome("outside", "Compliant")]
    };
    const filters = { managedNetwork: "net-b" };
    const analytics = buildAnalytics(snapshot, snapshot.ictSystems, filters, definitions);
    const [row, unassessed] = buildSpiExplorerRows(snapshot, analytics, definitions, filters);
    expect(row).toMatchObject({ total: 4, compliant: 2, nonCompliant: 1, unknown: 1 });
    expect(unassessed.total).toBe(0);
    for (const indicator of [row, unassessed]) {
      for (const status of ["compliant", "nonCompliant", "unknown"] as const) {
        let total = 0;
        for (const group of indicator.assetTypeBreakdown) {
          const ids = measureEndpointIds({ assessment: "spi", indicatorId: indicator.id, status, assetGroup: group.id },
            snapshot, filters, analytics.evaluations, bundledObservedMeasuresConfiguration);
          expect(group[status], `${indicator.id} ${group.label} ${status}`).toBe(ids.size);
          total += group[status];
        }
        expect(total).toBe(indicator[status]);
      }
    }
  });

  it("renders a scoped tasking PDF from an uncached job and preserves a saved URL", async () => {
    const source = "http://localhost/api/tasking-report?kind=kpi&id=KPI-1&network=net-b&dataDate=2026-10-03&results=non-compliant";
    const response = await GET(new NextRequest(source));
    expect(response.headers.get("cache-control")).toBe("no-store");
    const job = await response.json() as TaskingPdfDocumentJob;
    expect(job.kind).toBe("pdf-tasking-kpi");
    expect(job.data.snapshotDate).toBe("2026-10-03");
    const bytes = await renderTaskingPdfDocument(job, { assetBaseUrl: "http://localhost", onProgress: () => undefined });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0);
    const bookmark = await GET(new NextRequest(source, { headers: { Accept: "text/html" } }));
    expect(bookmark.status).toBe(303);
    expect(new URL(bookmark.headers.get("location")!).searchParams.get("dataDate")).toBe("2026-10-03");
  });

  it("renders actual trend snapshots through the selected cutoff", async () => {
    const prior = { ...dataset, snapshotId: 1, snapshotDate: "2026-09-26" };
    loadSnapshotsForDateWindow.mockResolvedValue([prior, dataset]);
    const source = "http://localhost/api/tasking-report?kind=spi-trend&id=1&network=net-b&dataDate=2026-10-03";
    const response = await GET(new NextRequest(source));
    const job = await response.json() as TaskingPdfDocumentJob;
    expect(job.kind).toBe("pdf-tasking-spi-trend");
    expect(loadSnapshotsForDateWindow).toHaveBeenCalledWith("2026-10-03", 12);
    expect(loadSnapshotObservedMeasureEvidence.mock.calls).toEqual([[2], [1]]);
    const bytes = await renderTaskingPdfDocument(job, { assetBaseUrl: "http://localhost", onProgress: () => undefined });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0);
  });
});
