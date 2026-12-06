import { describe, expect, it, vi } from "vitest";
import { buildModellingInsights, loadModellingInsights } from "@/lib/modelling-insights-data";
import type { Dataset, ICTSystem, ManagedNetwork, ServerAsset } from "@/lib/types";

const { loadTopology } = vi.hoisted(() => ({ loadTopology: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-loader", () => ({ loadTopologyDatasetForDate: loadTopology }));

function fixture(): Dataset {
  const network = (id: string, fields: Partial<ManagedNetwork> = {}): ManagedNetwork => ({
    id, name: id, securityDomain: "PROTECTED", criticality: "Critical", modellingStatus: true,
    adfPlatform: false, enterprisePlatform: false, discoveryStatus: "Discovery Enabled", ictSystemIds: [], assetIds: [], ...fields
  });
  const system = (id: string, fields: Partial<ICTSystem> = {}): ICTSystem => ({
    id, name: id, networkId: "net-1", securityDomain: "PROTECTED", criticality: "Critical", modellingStatus: true,
    adfPlatform: false, enterprisePlatform: false, diisDefined: true, businessServices: [], missionCapabilities: [], environments: [], ...fields
  });
  const server = (id: string, fields: Partial<ServerAsset> = {}): ServerAsset => ({
    id, name: id, hostname: id, networkId: "net-1", securityDomain: "PROTECTED", type: "server", operatingSystem: null,
    installedSoftware: [], vulnerabilities: [], lifecycle: { eolStatus: "Unknown", warrantyStatus: "Unknown" }, ...fields
  });
  return {
    snapshotDate: "2026-11-07", generatedAt: "2026-11-07",
    managedNetworks: [
      network("net-1", { childNetworkIds: ["net-3"] }),
      network("net-2", { securityDomain: "SECRET" }),
      network("net-3", { modellingStatus: false })
    ],
    ictSystems: [
      system("sys-1", {
        modellingStatus: false,
        environments: [{ id: "env-1", name: "Production", type: "Production", assetIds: ["both"] }],
        businessServices: [{ id: "svc-1", name: "Operations", criticality: "Critical" }]
      }),
      system("sys-2", { networkId: "net-2" }),
      system("sys-3", { networkId: "net-unassigned", modellingStatus: false })
    ],
    assets: [
      server("both", { systemContext: { systemId: "sys-1", environmentType: "Test" } }),
      server("network-only"),
      server("system-only", { networkId: "net-2", systemContext: { systemId: "sys-2", environmentType: "Production" } }),
      server("no-links", { networkId: "net-2" }),
      server("out-of-domain", { securityDomain: "SECRET" }),
      { id: "arp", name: "Unidentified node", hostname: "", ipAddress: "192.0.2.2", networkId: "net-1", securityDomain: "PROTECTED",
        type: "ip-node", discoveryApproach: "ARP Table", arpOwnerAssetId: "both",
        lifecycle: { eolStatus: "Unknown", warrantyStatus: "Unknown" }, vulnerabilities: [] }
    ],
    ciDependencies: [{ id: "flow", sourceAssetId: "both", targetAssetId: "network-only", dependencyType: "Flow Dependency" }]
  };
}

const scope = { network: "net-3,net-2,net-1", securityDomain: "PROTECTED", dataDate: "2026-11-09" };

describe("Modelling Insights", () => {
  it("counts distinct visible CI memberships without borrowing ARP or communication evidence", () => {
    const data = buildModellingInsights(fixture(), scope);
    expect(data.ciTotal).toBe(5);
    expect(data.ciCoverage.map(({ status, count }) => [status, count])).toEqual([
      ["both", 1], ["networkOnly", 2], ["systemOnly", 1], ["none", 1]
    ]);
    const gaps = new Map(data.ciGaps.map(gap => [gap.sourceId, gap]));
    expect(gaps.get("arp")).toMatchObject({ status: "networkOnly", networkNames: ["net-1"], systemNames: [] });
    expect(gaps.get("system-only")).toMatchObject({ networkNames: [], systemNames: ["sys-2"] });
    expect(gaps.get("no-links")).toMatchObject({ networkNames: [], systemNames: [] });
    expect(gaps.has("out-of-domain")).toBe(false);
  });

  it("keeps recorded entity modelling separate from direct model relationships and deduplicated members", () => {
    const data = buildModellingInsights(fixture(), scope);
    expect(data.networks.map(({ sourceId, modelled, memberCount }) => [sourceId, modelled, memberCount])).toEqual([
      ["net-1", true, 3], ["net-3", false, 0]
    ]);
    expect(data.systems.map(({ sourceId, modelled, memberCount }) => [sourceId, modelled, memberCount])).toEqual([
      ["sys-1", false, 1], ["sys-2", true, 1]
    ]);
    expect(data.systems[0].relatedModels.map(({ name, label }) => [name, label])).toEqual([
      ["net-1", "Hosted by"], ["Operations", "Required by"]
    ]);
    expect(data.systems[1].relatedModels).toEqual([]);
    expect(data.networks[1].relatedModels).toEqual([expect.objectContaining({ id: "network:net-1", label: "Part of" })]);
  });

  it("retains a selected unmodelled system that has no Topology node or recorded managed network", () => {
    const data = buildModellingInsights(fixture(), { system: "sys-3", securityDomain: "PROTECTED" });
    expect(data.systems).toEqual([{ id: "system:sys-3", sourceId: "sys-3", name: "sys-3", domain: "PROTECTED",
      modelled: false, memberCount: 0, relatedModels: [], href: undefined }]);
    expect(data.ciTotal).toBe(0);
    expect(data.networks).toEqual([]);
    expect(buildModellingInsights(fixture(), { network: "net-unassigned", system: "sys-3" }).systems).toEqual([]);
    expect(buildModellingInsights(fixture(), {}).systems).toEqual([]);
  });

  it("uses one focused read and pins exact topology destinations to the resolved scope and snapshot", async () => {
    loadTopology.mockResolvedValueOnce(fixture());
    const data = await loadModellingInsights({ ...scope, dataDate: ["2026-11-09", "2026-10-30"],
      topologyCi: "network:stale", environment: "Production" });
    expect(loadTopology).toHaveBeenCalledExactlyOnceWith("2026-11-09", { network: scope.network, system: undefined, securityDomain: "PROTECTED" });
    const url = new URL(data.ciGaps.find(gap => gap.sourceId === "no-links")!.href, "https://example.test");
    expect(url.pathname).toBe("/discovery-coverage");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      discoveryView: "topology", topologyMode: "dependencies", topologyCi: "asset:no-links",
      dataDate: "2026-11-07", securityDomain: "PROTECTED", network: "net-1,net-2,net-3"
    });
    expect(data.scopeLabels.networks).toEqual(["net-1 (net-1)", "net-2 (outside the visible model selection)", "net-3 (net-3)"]);
  });
});
