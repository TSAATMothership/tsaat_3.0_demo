import { describe, expect, it } from "vitest";
import { topologyChartBranches } from "@/lib/topology-chart-branches";
import { topologyDependencyPaths, type TopologyExplorerModel } from "@/lib/topology-explorer";

function chart(ids: string[], links: [string, string][]): Pick<TopologyExplorerModel, "nodes" | "edges"> {
  return {
    nodes: ids.map(id => ({ id, sourceId: id, name: id, kind: "system", type: "ICT System",
      hostname: "", ip: "", domain: "", software: [], cves: [] })),
    edges: links.map(([source, target], index) => ({ id: String(index), source, target, label: "contains", kind: "hierarchy" }))
  };
}

describe("topology chart branches", () => {
  const graph = chart(["leaf", "shared", "nested", "parent", "second", "isolated"], [
    ["parent", "shared"], ["parent", "nested"], ["second", "shared"], ["nested", "leaf"]
  ]);
  const visible = (...collapsed: string[]) => topologyChartBranches(graph, new Set(collapsed));

  it("counts direct outgoing relationships in the complete trace, including zero for leaves", () => {
    expect(Object.fromEntries(visible().downstreamCounts)).toEqual({
      parent: 2, second: 1, nested: 1, shared: 0, leaf: 0, isolated: 0
    });
    const parallel = chart(["from", "to"], [["from", "to"], ["from", "to"]]);
    expect(topologyChartBranches(parallel, new Set()).downstreamCounts.get("from")).toBe(2);
  });

  it("hides a whole branch, retaining shared CIs on open paths and isolated CIs", () => {
    const collapsed = visible("parent");
    expect(collapsed.nodes.map(node => node.id)).toEqual(["shared", "parent", "second", "isolated"]);
    expect(collapsed.edges).toEqual([graph.edges[2]]);
    expect(collapsed.downstreamCounts).toEqual(visible().downstreamCounts);
    expect(visible("parent", "second").nodes.map(node => node.id)).toEqual(["parent", "second", "isolated"]);
  });

  it("highlights both directions in a cycle while respecting folded branches", () => {
    const cyclic = chart(["a", "b", "parent", "leaf", "sibling"], [
      ["a", "b"], ["b", "a"], ["a", "leaf"], ["parent", "leaf"], ["a", "sibling"]
    ]);
    const shown = topologyChartBranches(cyclic, new Set(["parent"]));
    const leaf = topologyDependencyPaths(shown.edges, { id: "leaf", kind: "asset" });
    expect(leaf.upstreamIds).toEqual(new Set(["leaf", "a", "b"]));
    expect(leaf.downstreamIds).toEqual(new Set(["leaf"]));
    expect(leaf.edgeIds).toEqual(new Set(["0", "1", "2"]));
    const cycle = topologyDependencyPaths(shown.edges, { id: "b", kind: "system" });
    expect(cycle.upstreamIds).toEqual(new Set(["a", "b"]));
    expect(cycle.downstreamIds).toEqual(new Set(["a", "b", "leaf", "sibling"]));
    expect(cycle.edgeIds).toEqual(new Set(["0", "1", "2", "4"]));
    const folded = topologyDependencyPaths(shown.edges, { id: "parent", kind: "system" });
    expect(folded.downstreamIds).toEqual(new Set(["parent"]));
    expect(folded.edgeIds.size).toBe(0);
  });

  it("restores a nested branch in its own disclosure state when its parent reopens", () => {
    expect(visible("nested", "parent").nodes.map(node => node.id)).not.toContain("nested");
    const reopened = visible("nested");
    expect(reopened.nodes.map(node => node.id)).toEqual(["shared", "nested", "parent", "second", "isolated"]);
    expect(reopened.edges).toEqual(graph.edges.slice(0, 3));
    expect(visible().nodes).toBe(graph.nodes);
    expect(visible().edges).toBe(graph.edges);
  });

  it("can close a cycle at either entry and hide a downstream cycle with its parent", () => {
    const cyclic = chart(["leaf", "x", "y", "a", "b", "independent"], [
      ["a", "b"], ["b", "a"], ["b", "x"], ["x", "y"], ["y", "x"], ["y", "leaf"]
    ]);
    for (const entry of ["a", "b"]) {
      const collapsed = topologyChartBranches(cyclic, new Set([entry]));
      expect(collapsed.nodes.map(node => node.id)).toEqual([entry, "independent"]);
      expect(collapsed.edges).toEqual([]);
    }
    const below = topologyChartBranches(cyclic, new Set(["x"]));
    expect(below.nodes.map(node => node.id)).toEqual(["x", "a", "b", "independent"]);
    expect(below.edges).toEqual(cyclic.edges.slice(0, 3));
  });
});
