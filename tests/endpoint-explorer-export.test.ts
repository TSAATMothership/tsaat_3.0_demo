import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/discovery-coverage/endpoints/export/route";
import { loadEndpointExplorerSelection } from "@/lib/endpoint-explorer-data";
import { createAssetTypeRecord } from "@/lib/asset-taxonomy";
import { emptyEndpointFilters } from "@/lib/endpoint-explorer";
import { readXlsxTextEntries as readXlsxEntries, renderWorkbookResponse } from "./workbook-test-utils";

const load = vi.hoisted(() => vi.fn());
const loadAssessment = vi.hoisted(() => vi.fn());
const loadMeasures = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data-loader", () => ({ loadEndpointExplorerData: load }));
vi.mock("@/lib/risk-profile-data", () => ({ loadRiskAssessmentScope: loadAssessment }));
vi.mock("@/lib/observed-measures-data", () => ({ getObservedMeasuresData: loadMeasures }));
const scope = { network: ["net-1"], system: [], dataDate: "2026-10-31" };
const request = (body: unknown) => new NextRequest("http://localhost/api/discovery-coverage/endpoints/export", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
});

beforeEach(() => {
  load.mockReset();
  loadAssessment.mockReset();
  loadMeasures.mockReset();
  load.mockResolvedValue({ snapshotDate: "2026-10-31", rows: Array.from({ length: 80 }, (_, index) => ({ securityDomain: "UNKNOWN",
    assetId: `a${index}`, name: `Device ${index}`, ciType: index < 75 ? "Server" : "Workstation", ipAddress: "10.0.0.1",
    macAddress: null, deviceModel: null, lastDiscoveredDate: null, discoveredBy: null, managedNetwork: "West"
  })) });
});

describe("endpoint export route", () => {
  it("exports all matching records under the applied scope with no pagination limit", async () => {
    const response = await POST(request({ scope, filters: { ...emptyEndpointFilters(), columns: { ciType: ["Server"] } } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(load).toHaveBeenCalledWith(scope);
    const sheet = readXlsxEntries(await renderWorkbookResponse(response)).get("xl/worksheets/sheet1.xml")!;
    expect(sheet.match(/<row /g)).toHaveLength(76);
    expect(sheet).not.toContain("Workstation");
    expect(sheet.match(/<c r="J\d+" s="2"/g)).toHaveLength(75);
  });

  it("shows and exports unique endpoints with a matching SPI in the resolved snapshot", async () => {
    loadAssessment.mockResolvedValue({
      scope: { assets: [{ id: "a2" }, { id: "a3" }] },
      evaluations: [
        { assetId: "a2", evaluations: [{ status: "Non-compliant" }, { status: "Non-compliant" }] },
        { assetId: "a3", evaluations: [{ status: "Compliant" }] },
        { assetId: "a4", evaluations: [{ status: "Non-compliant" }] }
      ]
    });
    const assessment = { assessment: "spi", status: "nonCompliant", profile: "network" } as const;
    const requested = { ...scope, dataDate: "2026-11-01", securityDomain: "SECRET" };
    const data = await loadEndpointExplorerSelection(requested, assessment);
    expect(data.rows.map(row => row.assetId)).toEqual(["a2"]);
    expect(loadAssessment).toHaveBeenCalledWith({ ...requested, dataDate: "2026-10-31" }, "network");

    const response = await POST(request({ scope: requested, filters: emptyEndpointFilters(), assessment }));
    expect(response.status).toBe(200);
    const sheet = readXlsxEntries(await renderWorkbookResponse(response)).get("xl/worksheets/sheet1.xml")!;
    expect(sheet.match(/<row /g)).toHaveLength(2);
    expect(sheet).toContain("Device 2");
  });

  it("restricts a coverage drill-through to matching eligible CIs", async () => {
    const required = createAssetTypeRecord(type => type === "other" ? "required" : "na");
    const assets = [{ id: "a1", type: "other" }, { id: "a2", type: "other" }, { id: "a3", type: "server" }];
    loadAssessment.mockResolvedValue({
      scope: { assets },
      dataset: { discoveryCoverageEvaluations: [{ assetId: "a1", toolValues: { tool: 1 } }] },
      settings: { tools: [{ id: "tool", name: "Scanner", assetTypeScope: required }] }
    });
    const data = await loadEndpointExplorerSelection(scope, { assessment: "coverage", status: "unknown", profile: "network" });
    expect(data.rows.map(row => row.assetId)).toEqual(["a2"]);
  });

  it("uses the selected SPI, outcome and CI group for table drill-throughs and exports", async () => {
    loadMeasures.mockResolvedValue({
      dataset: {}, filters: {}, kpiDefinitions: [], spiDefinitions: [{ spiId: 1 }, { spiId: 2 }],
      evaluations: [
        { assetId: "a2", assetType: "server", evaluations: [{ spiId: 2, status: "Unknown" }] },
        { assetId: "a3", assetType: "server", evaluations: [{ spiId: 1, status: "Unknown" }] },
        { assetId: "a75", assetType: "workstation", evaluations: [{ spiId: 2, status: "Unknown" }] }
      ]
    });
    const assessment = { assessment: "spi", indicatorId: "SPI-2", status: "unknown", assetGroup: "server", mission: "mission-1" } as const;
    const requested = { ...scope, dataDate: "2026-11-01", securityDomain: "SECRET" };
    expect((await loadEndpointExplorerSelection(requested, assessment)).rows.map(row => row.assetId)).toEqual(["a2"]);
    expect(loadMeasures).toHaveBeenCalledWith({ ...requested, dataDate: "2026-10-31", mission: "mission-1" });
    const response = await POST(request({ scope: requested, filters: emptyEndpointFilters(), assessment }));
    expect(response.status).toBe(200);
    const sheet = readXlsxEntries(await renderWorkbookResponse(response)).get("xl/worksheets/sheet1.xml")!;
    expect(sheet.match(/<row /g)).toHaveLength(2);
    expect(sheet).toContain("Device 2");
  });

  it("preserves the applied business service when exporting assessed endpoints", async () => {
    loadMeasures.mockResolvedValue({
      dataset: {}, filters: {}, kpiDefinitions: [], spiDefinitions: [{ spiId: 2 }],
      evaluations: [{ assetId: "a2", assetType: "server", evaluations: [{ spiId: 2, status: "Unknown" }] }]
    });
    const serviceScope = { ...scope, network: [], system: ["sys-1"], businessService: ["service-1"] };
    const assessment = { assessment: "spi", indicatorId: "SPI-2", status: "unknown", assetGroup: "server" };
    const response = await POST(request({ scope: serviceScope, filters: emptyEndpointFilters(), assessment }));
    expect(response.status).toBe(200);
    expect(load).toHaveBeenCalledWith(serviceScope);
    expect(loadMeasures).toHaveBeenCalledWith(expect.objectContaining({ businessService: ["service-1"], system: ["sys-1"], dataDate: scope.dataDate }));
  });

  it("maps KPI outcomes to scoped endpoints through system and environment membership", async () => {
    loadMeasures.mockResolvedValue({
      dataset: {
        ictSystems: [
          { id: "sys-1", atoNumber: "ATO-1", environments: [{ assetIds: ["a2"] }] },
          { id: "sys-2", atoNumber: "", environments: [{ assetIds: ["a2", "a3"] }] }
        ],
        assets: [
          { id: "a1", networkId: "net-1", systemContext: { systemId: "sys-1" } },
          { id: "a2", networkId: "net-1" }, { id: "a3", networkId: "net-1" }
        ],
        managedNetworks: []
      },
      filters: { managedNetwork: "net-1" }, evaluations: [], spiDefinitions: [],
      kpiDefinitions: [{ id: "KPI-configured", calculationKey: "active-ato-coverage" }]
    });
    const selected = { assessment: "kpi", indicatorId: "KPI-configured" } as const;
    const ids = async (status: "compliant" | "nonCompliant" | "unknown") =>
      (await loadEndpointExplorerSelection(scope, { ...selected, status })).rows.map(row => row.assetId);
    expect(await ids("compliant")).toEqual(["a1", "a2"]);
    expect(await ids("nonCompliant")).toEqual(["a2", "a3"]);
    expect(await ids("unknown")).toEqual([]);
  });

  it("rejects invalid assessment filters before loading data", async () => {
    const response = await POST(request({
      scope, filters: emptyEndpointFilters(), assessment: { assessment: "spi", status: "invalid", profile: "network" }
    }));
    expect(response.status).toBe(400);
    expect(load).not.toHaveBeenCalled();
  });

  it.each([{ ...scope, network: [] }, { ...scope, system: ["sys-1"] }, { ...scope, network: [123] },
    { ...scope, dataDate: ["2026-10-31"] }, { ...scope, dataDate: "invalid" }])("rejects invalid or ambiguous scope %j", async (invalid) => {
    expect((await POST(request({ scope: invalid, filters: emptyEndpointFilters() }))).status).toBe(400);
    expect(load).not.toHaveBeenCalled();
  });

  it("reports database failures without leaking connection details", async () => {
    load.mockRejectedValue(new Error("Private connection details"));
    const response = await POST(request({ scope, filters: emptyEndpointFilters() }));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("Private");
  });
});
