import { riskAssessmentHref } from "@/lib/risk-assessment-links";
import { initialMeasureFilters } from "@/lib/measures-explorer";
import { describe, expect, it, vi } from "vitest";
import { loadRiskProfilePageData } from "@/lib/risk-profile-data";
import { createAssetTypeRecord } from "@/lib/asset-taxonomy";
import { bundledObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import { buildRiskProfile, buildRiskTrend, riskProfileHref, riskProfileScope, type RiskProfileKind } from "@/lib/risk-profile";
import { parseFilters } from "@/lib/selectors";
import type { DiscoveryToolsSettings } from "@/lib/discovery-tools-settings";
import type { Asset, AssetSpiEvaluation, Dataset, Filters, Finding, ICTSystem, ManagedNetwork } from "@/lib/types";

const { readMeasures, readTools } = vi.hoisted(() => ({ readMeasures: vi.fn(), readTools: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/observed-measures-data", () => ({ getObservedMeasuresData: readMeasures }));
vi.mock("@/lib/data-loader", () => ({ loadDiscoveryToolsSettings: readTools }));

const network = (id: string): ManagedNetwork => ({
  id, name: id, securityDomain: "PROTECTED", criticality: "Critical", adfPlatform: false, enterprisePlatform: false,
  modellingStatus: true, discoveryStatus: "Discovery Enabled", assetIds: [], ictSystemIds: []
});
const system = (id: string, networkId: string): ICTSystem => ({
  id, name: id, networkId, securityDomain: "PROTECTED", criticality: "Critical", adfPlatform: false, enterprisePlatform: false,
  modellingStatus: true, diisDefined: true, atoNumber: "ATO-1", diisId: "DIIS-1", apmNumber: "APP-1",
  missionCapabilities: [], businessServices: [], environments: []
});
const asset = (id: string, networkId: string, systemId?: string): Asset => ({
  id, name: id, hostname: id, networkId, type: "server", securityDomain: "PROTECTED", operatingSystem: null, installedSoftware: [],
  vulnerabilities: [], lifecycle: { eolStatus: "Unknown", warrantyStatus: "Unknown" },
  systemContext: systemId ? { systemId, environmentType: "Production" } : undefined
});
const finding = (ci: Asset, overrides: Partial<Finding> = {}): Finding => ({
  id: ci.id, spiId: 1, priorityRank: 1, severity: "High Risk", complianceStatus: "Non-compliant",
  status: "open", timestamp: "2026-07-01T12:00:00Z", scope: { assetId: ci.id, networkId: ci.networkId,
    systemId: ci.systemContext?.systemId ?? null, environmentType: "Production" },
  title: "Review evidence", evidence: {}, recommendedAction: "Check the evidence", ...overrides
});

function evidenceFixture() {
  const shared = asset("shared", "net-a", "sys");
  const unassessed = asset("unassessed", "net-a");
  const inapplicable: Asset = { ...asset("printer", "net-a"), type: "printer-device" };
  const protectedAsset = asset("protected", "net-b", "sys");
  const secretAsset: Asset = { ...asset("secret", "net-a", "sys"), securityDomain: "SECRET" };
  const unassigned = asset("outside", "net-unassigned", "sys");
  const service = system("sys", "net-b");
  const dataset: Dataset = {
    snapshotDate: "2026-11-01", generatedAt: "2026-11-01T00:00:00Z",
    assets: [shared, unassessed, inapplicable, protectedAsset, secretAsset, unassigned],
    managedNetworks: [network("net-a"), network("net-b"), network("net-unassigned"), { ...network("net-secret"), securityDomain: "SECRET" }],
    ictSystems: [service],
    discoveryCoverageEvaluations: [{ assetId: shared.id, toolValues: { tool: 1 }, missingToolIds: [], missingToolNames: [], coverageCompliance: true },
      { assetId: protectedAsset.id, toolValues: { tool: 0 }, missingToolIds: ["tool"], missingToolNames: ["Tool"], coverageCompliance: false }]
  };
  const settings: DiscoveryToolsSettings = { updatedAt: dataset.generatedAt, tools: [{ id: "tool", name: "Tool", description: "",
    el2OperationsManager: "", el2Owner: "", assetTypeScope: createAssetTypeRecord(type => type === "server" ? "required" : "na") }] };
  const evaluations: AssetSpiEvaluation[] = [{
    assetId: shared.id, assetType: shared.type, networkId: shared.networkId, systemId: "sys", environmentType: "Production",
    securityDomain: "PROTECTED", systemCriticality: "Critical", discoveryCoverageCompliant: true,
    evaluations: [{ spiId: 1, status: "Compliant", evidence: {}, reasons: [] },
      { spiId: 2, status: "Unknown", evidence: {}, reasons: [] }]
  }];
  return { dataset, settings, evaluations,
    findings: [finding(shared), finding(secretAsset), finding(unassigned), finding(protectedAsset, { status: "closed", closedTimestamp: "2026-09-04" })],
    severityDefinitions: bundledObservedMeasuresConfiguration.severityDefinitions };
}

function profile(kind: RiskProfileKind, filters: Filters) {
  const evidence = evidenceFixture();
  return buildRiskProfile({ ...evidence, scope: riskProfileScope(evidence.dataset, filters, kind), kind });
}

it("uses one resolved snapshot to build both Scope tables for either Risk Profile perspective", async () => {
  const { dataset, settings, evaluations, findings, severityDefinitions } = evidenceFixture();
  readMeasures.mockReset().mockResolvedValue({
    dataset: { ...dataset, findings }, filters: { managedNetwork: "net-a", securityDomain: "PROTECTED" },
    evaluations, severityDefinitions
  });
  readTools.mockReset().mockResolvedValue(settings);
  const selection = { network: "net-a", securityDomain: "PROTECTED", dataDate: "2026-11-02" };
  const result = await loadRiskProfilePageData(selection, "network");

  expect(readMeasures).toHaveBeenCalledExactlyOnceWith({ ...selection, system: undefined, missionService: undefined, businessService: undefined });
  expect(readTools).toHaveBeenCalledTimes(1);
  expect(result.model).toMatchObject({ kind: "network", snapshotDate: "2026-11-01", ciCount: 3 });
  expect(result.scopeRows.network).toEqual(result.model.rows);
  expect(result.scopeRows.system).toMatchObject([{ id: "sys", ciCount: 1, openFindings: 1 }]);

  readMeasures.mockResolvedValue({
    dataset: { ...dataset, findings }, filters: { ictSystem: "sys", securityDomain: "PROTECTED" },
    evaluations, severityDefinitions
  });
  const system = await loadRiskProfilePageData({ system: "sys", securityDomain: "PROTECTED", dataDate: "2026-11-02" }, "system");
  expect(readMeasures).toHaveBeenCalledTimes(2);
  expect(readTools).toHaveBeenCalledTimes(2);
  expect(system.model).toMatchObject({ kind: "system", snapshotDate: "2026-11-01" });
  expect(system.scopeRows.system).toEqual(system.model.rows);
  expect(system.scopeRows.network.map(row => row.id)).toEqual(["net-a", "net-b"]);
});

it("does not populate either Scope table when the selected network is a placeholder", async () => {
  const { dataset, settings, evaluations, findings, severityDefinitions } = evidenceFixture();
  readMeasures.mockResolvedValue({ dataset: { ...dataset, findings }, filters: {}, evaluations, severityDefinitions });
  readTools.mockResolvedValue(settings);
  const result = await loadRiskProfilePageData({ network: "net-unassigned" }, "network");
  expect(result.scopeRows).toEqual({ network: [], system: [] });
});

describe("restored risk profiles", () => {
  it("shares date, domain and CI scope across assessments, discovery and findings", () => {
    const model = profile("network", { managedNetwork: "net-a,net-secret", securityDomain: "PROTECTED" });
    expect(model.rows.map(row => row.id)).toEqual(["net-a"]);
    expect(model.spi).toEqual({ compliant: 1, nonCompliant: 0, unknown: 1, total: 2, percent: 50 });
    expect(model.discovery).toEqual({ compliant: 1, nonCompliant: 0, unknown: 1, inapplicable: 1, total: 2, percent: 50 });
    expect(model).toMatchObject({ ciCount: 3, openFindings: 1, severeFindings: 1, overdueFindings: 1 });
    expect(model.rows[0].linked.map(row => row.id)).toEqual(["sys"]);
  });

  it("retains cross-network system ownership and limits observed CIs to selected header networks", () => {
    const model = profile("system", { managedNetwork: "net-a", securityDomain: "PROTECTED" });
    expect(model.rows[0]).toMatchObject({ id: "sys", ciCount: 1, appId: "APP-1", atoNumber: "ATO-1", diisId: "DIIS-1" });
    expect(model.rows[0].linked.map(row => row.id)).toEqual(["net-a"]);
    expect(model).toMatchObject({ networkCount: 1, systemCount: 1, openFindings: 1 });
    expect(profile("system", { ictSystem: "unknown" })).toMatchObject({ rows: [], ciCount: 0, openFindings: 0 });
  });

  it("includes environment members once in service totals and shows recorded real hosting networks", () => {
    const evidence = evidenceFixture();
    const { dataset } = evidence;
    const first = dataset.ictSystems[0];
    const environment = { id: "env", name: "Production", type: "Production" as const, assetIds: ["unassessed", "shared"] };
    first.environments = [environment];
    dataset.ictSystems.push({ ...system("other", "net-b"), environments: [environment] });
    const filters = parseFilters({ missionService: "mission-example", system: "sys,other", securityDomain: "PROTECTED" });
    const scope = riskProfileScope(dataset, filters, "system");
    const model = buildRiskProfile({ ...evidence, scope, kind: "system" });
    expect(scope.assets.map(asset => asset.id)).toEqual(["shared", "unassessed", "protected", "outside"]);
    expect(scope.networks.map(network => network.id)).toEqual(["net-a", "net-b"]);
    expect(model.ciCount).toBe(4);
    expect(Object.fromEntries(model.rows.map(({ id, ciCount }) => [id, ciCount]))).toEqual({ other: 2, sys: 4 });
    const link = new URL(riskAssessmentHref("coverage", "unknown", filters, model.snapshotDate), "http://localhost");
    expect(link.searchParams.get("missionService")).toBe("mission-example");
    expect(link.searchParams.get("system")).toBe("other,sys");
    expect(riskProfileScope(dataset, parseFilters({ businessService: "unknown" }), "system").assets).toEqual([]);
  });

  it("excludes placeholder networks and keeps both header scopes on row drill-throughs", () => {
    const model = profile("network", { ictSystem: "sys", securityDomain: "PROTECTED" });
    expect(model.rows.map(row => row.id)).toEqual(["net-a", "net-b"]);
    expect(model).toMatchObject({ ciCount: 2, openFindings: 1, discovery: { compliant: 1, nonCompliant: 1 } });
    const result = new URL(riskProfileHref("/findings", { ictSystem: "sys", managedNetwork: "net-a,net-b", securityDomain: "PROTECTED" },
      "2026-11-01", "network", "net-a", { durationMin: "91", asOf: "2026-11-01" }), "http://localhost");
    expect(Object.fromEntries(result.searchParams)).toEqual({ system: "sys", network: "net-a", securityDomain: "PROTECTED",
      dataDate: "2026-11-01", durationMin: "91", asOf: "2026-11-01" });
  });

  it("counts opening and closure on the recorded UTC days and reports invalid dates", () => {
    const ci = asset("test", "net-a");
    const trend = buildRiskTrend([
      finding(ci, { status: "closed", timestamp: "2026-10-30T12:00:00Z", closedTimestamp: "2026-10-31T09:00:00Z" }),
      finding(ci, { timestamp: "invalid", severity: "Critical Exposure" }),
      finding(ci, { timestamp: "2026-11-02T05:00:00Z" })
    ], "2026-11-01");
    expect(trend.undated).toBe(1);
    expect(trend.points.slice(-3).map(point => point.high)).toEqual([1, 0, 0]);
  });
});

it("links risk segments to native assessment filters with the applied scope and date", () => {
  const scope = { ictSystem: "sys-1", securityDomain: "SECRET" };
  const statuses = ["compliant", "nonCompliant", "unknown"] as const;
  for (const [index, status] of statuses.entries()) {
    const spi = new URL(riskAssessmentHref("spi", status, scope, "2026-10-31"), "http://localhost");
    const coverage = new URL(riskAssessmentHref("coverage", status, scope, "2026-10-31"), "http://localhost");
    expect(spi.pathname).toBe("/measures");
    expect(spi.searchParams.get("measuresTab")).toBe("measures-spi");
    expect(initialMeasureFilters(Object.fromEntries(spi.searchParams)).ranges).toEqual({ [status]: { min: 1 } });
    expect(coverage.searchParams.get("discoveryView")).toBe("compliance");
    expect(JSON.parse(coverage.searchParams.get("discoveryFilters")!).columns.compliant).toEqual([["Compliant", "Coverage gaps", "Unknown"][index]]);
    for (const url of [spi, coverage]) {
      expect(url.searchParams.get("system")).toBe("sys-1");
      expect(url.searchParams.get("securityDomain")).toBe("SECRET");
      expect(url.searchParams.get("dataDate")).toBe("2026-10-31");
    }
  }
});
