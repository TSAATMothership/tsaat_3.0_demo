import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/discovery-coverage/compliance/export/route";
import { GET } from "@/app/api/discovery-coverage/tool-assets/route";
import { createAssetTypeRecord } from "@/lib/asset-taxonomy";
import { buildDiscoveryComplianceRows, discoveryComplianceColumns, discoveryComplianceSearch, parseDiscoveryComplianceFilters } from "@/lib/discovery-compliance-explorer";
import { discoveryToolGapsHref } from "@/lib/discovery-explorer-links";
import { loadScopedDiscoveryCoverage } from "@/lib/discovery-coverage-data";
import { loadDiscoveryComplianceInsights } from "@/lib/discovery-compliance-insights-data";
import { emptyExplorerTableFilters, prepareExplorerRows, queryExplorerRows } from "@/lib/explorer-table";
import type { Asset, StoredDiscoveryCoverageEvaluation } from "@/lib/types";
import { readXlsxTextEntries, renderWorkbookResponse } from "./workbook-test-utils";

const loadDataset = vi.hoisted(() => vi.fn());
const loadSettings = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data-loader", () => ({ loadDatasetForDate: loadDataset, loadDiscoveryToolsSettings: loadSettings }));

const date = "2026-10-31";
const scope = { network: ["net-a"], securityDomain: "SECRET", dataDate: date };
const tool = (id: string, name: string) => ({ id, name, assetTypeScope: createAssetTypeRecord(type => type === "other" ? "required" : "na") });
function asset(id: string, patch: Partial<Asset> = {}): Asset {
  return {
    id, name: id, hostname: id, networkId: "net-a", securityDomain: "SECRET", type: "other",
    lifecycle: { eolStatus: "Supported", warrantyStatus: "InWarranty" }, vulnerabilities: [],
    ipAddress: "10.0.0.7", lastDiscoveredDate: "2026-10-30T23:00:00Z",
    discoveredBy: "Inventory", ...patch
  } as Asset;
}
function evaluation(assetId: string, toolValues: StoredDiscoveryCoverageEvaluation["toolValues"]): StoredDiscoveryCoverageEvaluation {
  return { assetId, toolValues, coverageCompliance: true, missingToolIds: [], missingToolNames: [] };
}
function exportRequest(body: unknown) {
  return new NextRequest("http://localhost/api/discovery-coverage/compliance/export", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
}
function assetsRequest(query: string) {
  return new NextRequest(`http://localhost/api/discovery-coverage/tool-assets?${query}`);
}

beforeEach(() => {
  vi.resetAllMocks();
  const assets = [
    asset("both-tools-missing"), asset("only-scanner-missing"),
    asset("protected-asset", { securityDomain: "PROTECTED" }),
    asset("other-network", { networkId: "net-b" }),
    asset("unassigned", { networkId: "net-unassigned" }),
    asset("compliant")
  ];
  const discoveryCoverageEvaluations = [
    evaluation("both-tools-missing", { scanner: 0, inventory: 0 }),
    evaluation("only-scanner-missing", { scanner: 0, inventory: 1 }),
    evaluation("compliant", { scanner: 1, inventory: 1 })
  ];
  loadDataset.mockResolvedValue({ assets, snapshotDate: date, discoveryCoverageEvaluations,
    managedNetworks: [{ id: "net-a", name: "Managed A" }], ictSystems: [] });
  loadSettings.mockResolvedValue({ tools: [tool("scanner", "Scanner"), tool("inventory", "Inventory Agent")], updatedAt: date });
});

describe("restored discovery coverage", () => {
  it("uses the existing applicability and scoped snapshot and facets individual missing tools", async () => {
    const { assets, dataset, coverage } = await loadScopedDiscoveryCoverage(scope);
    const rows = buildDiscoveryComplianceRows(assets, coverage, dataset);
    const target = new URL(discoveryToolGapsHref({ ...scope, environment: "Production", assetType: "other",
      mission: "Mission + One", service: "Service & Support" }, "Inventory Agent"), "http://localhost");
    expect(target.pathname).toBe("/discovery-coverage");
    const { discoveryFilters, ...query } = Object.fromEntries(target.searchParams);
    expect(query).toEqual({ discoveryView: "compliance", network: "net-a", securityDomain: "SECRET", dataDate: date,
      environment: "Production", assetType: "other", mission: "Mission + One", service: "Service & Support" });
    const filters = parseDiscoveryComplianceFilters(JSON.parse(discoveryFilters));
    expect(filters.columns).toEqual({ compliant: ["Coverage gaps"], missingTools: ["Inventory Agent"] });
    const result = queryExplorerRows(prepareExplorerRows(rows, discoveryComplianceColumns, discoveryComplianceSearch),
      discoveryComplianceColumns, filters);
    expect(loadDataset).toHaveBeenCalledWith(date, { profile: "summary" });
    expect(rows.map(row => row.assetId)).toEqual(["both-tools-missing", "compliant", "only-scanner-missing"]);
    expect(result.filtered.map(row => row.assetId)).toEqual(["both-tools-missing"]);
    expect(result.facets.missingTools).toEqual([
      { value: "Inventory Agent", count: 1 }, { value: "Scanner", count: 2 }
    ]);
    expect(coverage.toolCards.map(({ id, applicable, covered }) => ({ id, applicable, covered })))
      .toEqual([{ id: "scanner", applicable: 3, covered: 1 }, { id: "inventory", applicable: 3, covered: 2 }]);
  });

  it("keeps a service-linked CI whose managed network is unassigned", async () => {
    const snapshot = await loadDataset();
    const linked = asset("linked-unknown-network", { networkId: "net-unassigned" });
    loadDataset.mockResolvedValue({
      ...snapshot,
      assets: [...snapshot.assets, linked],
      ictSystems: [{ id: "sys-a", environments: [{ assetIds: [linked.id] }] }]
    });
    const { assets } = await loadScopedDiscoveryCoverage({ system: "sys-a", businessService: "service-a", dataDate: date });
    expect(assets.map(item => item.id)).toEqual([linked.id]);
  });
  it("keeps selected services in tool coverage drill-down links", () => {
    const url = new URL(discoveryToolGapsHref({
      system: ["sys-a", "sys-b"], missionService: ["mission-a", "mission-b"], securityDomain: "SECRET", dataDate: date
    }, "Inventory Agent"), "http://localhost");
    expect(url.searchParams.get("missionService")).toBe("mission-a,mission-b");
    expect(url.searchParams.get("system")).toBe("sys-a,sys-b");
    expect(url.searchParams.get("dataDate")).toBe(date);
  });
  it("exports the snapshot and the same multi-valued missing-tool selection as the Explorer", async () => {
    const response = await POST(exportRequest({ scope, filters: { search: "", columns: { missingTools: ["Inventory Agent"] } } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const sheet = readXlsxTextEntries(await renderWorkbookResponse(response)).get("xl/worksheets/sheet1.xml");
    expect(sheet).toContain("both-tools-missing");
    expect(sheet).not.toContain("only-scanner-missing");
    expect(sheet).toContain("Export Timestamp (UTC)");
  });

  it("paginates only missing tool assets within network, domain and snapshot", async () => {
    const response = await GET(assetsRequest(`toolId=scanner&network=net-a&securityDomain=SECRET&dataDate=${date}&page=2&pageSize=1&toolFacets=1`));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({
      snapshotDate: date, scopeTotal: 3, selectedToolTotal: 2,
      rows: [{ assetId: "only-scanner-missing", ipAddress: "10.0.0.7", network: "Managed A", toolValue: 0 }],
      columnFacets: { hostname: [{ value: "both-tools-missing", count: 1 }, { value: "only-scanner-missing", count: 1 }] },
      pagination: { currentPage: 2, pageSize: 1, totalPages: 2, totalItems: 2 }
    });
  });

  it("filters and exports unknown coverage separately from gaps and CIs without required tools", async () => {
    const { assets, snapshotDate, discoveryCoverageEvaluations, managedNetworks, ictSystems } = await loadDataset();
    loadDataset.mockResolvedValue({ assets: [...assets, asset("unknown-coverage"), asset("no-required-tools", { type: "server" })],
      snapshotDate, discoveryCoverageEvaluations, managedNetworks, ictSystems });

    const { assets: scoped, coverage, dataset } = await loadScopedDiscoveryCoverage(scope);
    const rows = buildDiscoveryComplianceRows(scoped, coverage, dataset);
    const prepared = prepareExplorerRows(rows, discoveryComplianceColumns, discoveryComplianceSearch);
    const filtered = (label: string) => queryExplorerRows(prepared, discoveryComplianceColumns, { search: "", columns: { compliant: [label] } })
      .filtered.map(row => row.assetId);
    expect(filtered("Unknown")).toEqual(["unknown-coverage"]);
    expect(filtered("Coverage gaps")).toEqual(["both-tools-missing", "only-scanner-missing"]);
    expect(filtered("Not applicable")).toEqual(["no-required-tools"]);
    expect(filtered("Compliant")).toEqual(["compliant"]);
    const response = await POST(exportRequest({ scope, filters: { search: "", columns: { compliant: ["Unknown"] } } }));
    expect(response.status).toBe(200);
    const sheet = readXlsxTextEntries(await renderWorkbookResponse(response)).get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain("unknown-coverage");
    expect(sheet).not.toContain("both-tools-missing");
  });

  it("refuses missing, unassigned-only or invalid scope before reading inventory", async () => {
    const filters = emptyExplorerTableFilters();
    expect((await POST(exportRequest({ scope: { ...scope, network: ["net-unassigned"] }, filters }))).status).toBe(400);
    expect((await POST(exportRequest({ scope: { ...scope, securityDomain: "INVALID" }, filters }))).status).toBe(400);
    expect((await GET(assetsRequest("toolId=scanner"))).status).toBe(400);
    expect((await GET(assetsRequest("toolId=scanner&network=net-unassigned"))).status).toBe(400);
    expect(loadDataset).not.toHaveBeenCalled();
  });
});

describe("Discovery Compliance Insights", () => {
  it("uses resolved header scope and links every displayed facet count to matching Explorer evidence", async () => {
    const sample = await loadDataset();
    const assets = sample.assets.map((item: Asset) => item.id === "compliant"
      ? { ...item, systemContext: { systemId: "sys-a", environmentType: "Production" } }
      : item);
    loadDataset.mockResolvedValue({
      ...sample, assets: [...assets,
        asset("missing-evaluation", { discoveredBy: " ", lastDiscoveredDate: null, ipAddress: "  " }),
        asset("no-required-tools", { type: "server" })],
      ictSystems: [{ id: "sys-a", name: "Managed System" }]
    });
    loadDataset.mockClear();

    const model = await loadDiscoveryComplianceInsights({ ...scope, dataDate: ["2026-11-01", date],
      environment: "Development", assetType: "server", discoveryFilters: "obsolete" });
    expect(loadDataset).toHaveBeenCalledOnce();
    expect(loadDataset).toHaveBeenCalledWith("2026-11-01", { profile: "summary" });
    expect(model).toMatchObject({ snapshotDate: date, total: 5,
      scopeLabels: { networks: ["Managed A (net-a)"], systems: [], domains: ["SECRET"] },
      coverage: { applicableChecks: 8, coveredChecks: 3, missingChecks: 5, percent: 37.5 }
    });
    expect(model.assessments.map(({ label, count }) => [label, count])).toEqual([
      ["Compliant", 1], ["Coverage gaps", 2], ["Unknown", 1], ["Not applicable", 1]
    ]);
    expect(model.quality.map(({ key, count }) => [key, count])).toEqual([
      ["discoveredBy", 1], ["lastDiscoveredDate", 1], ["ipAddress", 1], ["environment", 4], ["system", 4]
    ]);
    expect(model.tools).toMatchObject([
      { id: "scanner", missing: 3, confirmedGaps: 2 }, { id: "inventory", missing: 2, confirmedGaps: 1 }
    ]);

    const scoped = await loadScopedDiscoveryCoverage(scope);
    const rows = buildDiscoveryComplianceRows(scoped.assets, scoped.coverage, scoped.dataset);
    const prepared = prepareExplorerRows(rows, discoveryComplianceColumns, discoveryComplianceSearch);
    const links = [...model.assessments, ...model.quality, ...model.tools.map(tool => ({ ...tool, count: tool.confirmedGaps }))];
    for (const { href, count } of links) {
      const target = new URL(href, "http://localhost");
      const { discoveryFilters, ...query } = Object.fromEntries(target.searchParams);
      expect(target.pathname).toBe("/discovery-coverage");
      expect(query).toEqual({ discoveryView: "compliance", ...scope, network: "net-a" });
      const filters = parseDiscoveryComplianceFilters(JSON.parse(discoveryFilters));
      expect(queryExplorerRows(prepared, discoveryComplianceColumns, filters).filtered).toHaveLength(count);
    }
    expect(Object.fromEntries(new URL(model.toolCoverageHref, "http://localhost").searchParams))
      .toEqual({ discoveryView: "tools", ...scope, network: "net-a" });
  });

  it("keeps empty and unmapped selections distinct and rejects unassigned-only scope before reading", async () => {
    await expect(loadDiscoveryComplianceInsights({ network: "net-unassigned" })).rejects.toThrow("Select a managed network or ICT system.");
    expect(loadDataset).not.toHaveBeenCalled();

    const sample = await loadDataset();
    loadDataset.mockResolvedValue({ ...sample, assets: [asset("no-required-tools", { type: "server" })] });
    const notApplicable = await loadDiscoveryComplianceInsights(scope);
    expect(notApplicable.total).toBe(1);
    expect(notApplicable.assessments.find(row => row.status === "inapplicable")?.count).toBe(1);
    expect(notApplicable.coverage).toEqual({ applicableChecks: 0, coveredChecks: 0, missingChecks: 0, percent: null });
    expect(notApplicable.tools).toEqual([]);

    const empty = await loadDiscoveryComplianceInsights({ ...scope, securityDomain: "NONE" });
    expect(empty.total).toBe(0);
    expect(empty.scopeLabels.domains).toEqual([]);
    expect(empty.assessments.every(row => row.count === 0)).toBe(true);
    expect(empty.coverage.percent).toBeNull();
  });
});
