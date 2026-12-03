import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/discovery-coverage/endpoints/export/route";
import { loadEndpointExplorerSelection } from "@/lib/endpoint-explorer-data";
import { createAssetTypeRecord } from "@/lib/asset-taxonomy";
import { emptyEndpointFilters } from "@/lib/endpoint-explorer";
import { readXlsxTextEntries as readXlsxEntries, renderWorkbookResponse } from "./workbook-test-utils";

const load = vi.hoisted(() => vi.fn());
const loadAssessment = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data-loader", () => ({ loadEndpointExplorerData: load }));
vi.mock("@/lib/risk-profile-data", () => ({ loadRiskAssessmentScope: loadAssessment }));
const scope = { network: ["net-1"], system: [], dataDate: "2026-10-31" };
const request = (body: unknown) => new NextRequest("http://localhost/api/discovery-coverage/endpoints/export", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
});

beforeEach(() => {
  load.mockReset();
  loadAssessment.mockReset();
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
