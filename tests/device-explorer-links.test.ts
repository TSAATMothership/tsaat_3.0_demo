import { describe, expect, it } from "vitest";
import { deviceExplorerHref, type DeviceExplorerView } from "@/lib/discovery-explorer-links";
import { parseDiscoveryComplianceFilters } from "@/lib/discovery-compliance-explorer";
import { parseEndpointFilters } from "@/lib/endpoint-explorer";
import { parseVulnerabilityFilters } from "@/lib/security-vulnerability-explorer";
import { parseTopologyColumnFilters } from "@/lib/topology-lookup-filters";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

const date = "2026-11-28";
const assetId = "ci/#2 + A&B";
const params = (view: DeviceExplorerView, selection: WorkspaceSearchParams = { network: "N1" }) => {
  const scope = { ...selection, securityDomain: "SECRET", dataDate: "2026-10-01", priority: "P3", findingsTab: "closed" };
  return new URL(deviceExplorerHref(view, scope, date, assetId), "https://example.test").searchParams;
};

describe("Finding device drill-throughs", () => {
  it.each(["endpoints", "security-vulnerabilities", "compliance", "topology"] as const)(
    "pins the resolved snapshot and workspace scope in %s", view => {
      for (const selection of [{ network: ["N1", "N2"] }, { system: ["S1"] },
        { missionService: ["M1", "M2"], system: ["S1"] }, { businessService: ["B1"], system: ["S2"] }]) {
        const query = params(view, selection);
        expect(Object.fromEntries(query)).toMatchObject({ discoveryView: view, dataDate: date, securityDomain: "SECRET" });
        for (const [key, ids] of Object.entries(selection)) expect(query.get(key)).toBe(ids.join(","));
        expect(query.has("priority")).toBe(false);
        expect(query.has("findingsTab")).toBe(false);
      }
    });

  it.each([
    ["endpoints", parseEndpointFilters],
    ["security-vulnerabilities", parseVulnerabilityFilters],
    ["compliance", parseDiscoveryComplianceFilters]
  ] as const)("provides a validated exact device filter for %s", (view, parse) => {
    const filters = JSON.parse(params(view).get("discoveryFilters")!);
    expect(parse(filters)).toMatchObject({ assetId, columns: {}, search: "" });
    for (const invalid of [" ", ["ci-1"], "x".repeat(1025)]) {
      expect(() => parse({ ...filters, assetId: invalid })).toThrow();
    }
  });

  it("filters the Topology lookup and selects the same device as the graph root", () => {
    const query = params("topology");
    expect(query.get("topologyCi")).toBe(`asset:${assetId}`);
    expect(parseTopologyColumnFilters(query.get("topology_filters"))).toEqual({ name: [`asset:${assetId}`] });
  });
});
