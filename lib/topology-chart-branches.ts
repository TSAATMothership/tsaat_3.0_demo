import type { TopologyExplorerModel } from "@/lib/topology-explorer";

/** Visit parents before their descendants in the condensed (cycle-free) graph. */
function upstreamFirst(outgoing: Map<string, string[]>, collapsed: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  const finished: string[] = [];
  // In an upstream cycle, prefer the toggled CI as its visible entry point.
  for (const id of [...collapsed, ...outgoing.keys()]) {
    if (seen.has(id) || !outgoing.has(id)) continue;
    seen.add(id);
    const stack = [{ id, children: outgoing.get(id)!.values() }];
    while (stack.length) {
      const current = stack[stack.length - 1];
      const next = current.children.next();
      if (next.done) {
        finished.push(current.id);
        stack.pop();
      } else if (!seen.has(next.value)) {
        seen.add(next.value);
        stack.push({ id: next.value, children: outgoing.get(next.value)!.values() });
      }
    }
  }
  return finished.reverse();
}

function visitDownstream(start: string, outgoing: Map<string, string[]>, visited: Set<string>, collapsed?: ReadonlySet<string>) {
  const queue = [start];
  visited.add(start);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (collapsed?.has(id)) continue;
    for (const child of outgoing.get(id)!) {
      if (visited.has(child)) continue;
      visited.add(child);
      queue.push(child);
    }
  }
}

/** Apply chart disclosure to the relationships already included in the selected trace. */
export function topologyChartBranches(graph: Pick<TopologyExplorerModel, "nodes" | "edges">, collapsed: ReadonlySet<string>) {
  const outgoing = new Map<string, string[]>(graph.nodes.map(node => [node.id, []]));
  for (const edge of graph.edges) outgoing.get(edge.source)!.push(edge.target);
  const downstreamCounts = new Map([...outgoing].map(([id, targets]) => [id, targets.length]));
  if (!collapsed.size) return { nodes: graph.nodes, edges: graph.edges, downstreamCounts };

  const covered = new Set<string>(), visible = new Set<string>();
  for (const id of upstreamFirst(outgoing, collapsed)) {
    // Every upstream component contributes one entry, including isolated CIs and source cycles.
    if (covered.has(id)) continue;
    visitDownstream(id, outgoing, covered);
    visitDownstream(id, outgoing, visible, collapsed);
  }
  return {
    nodes: graph.nodes.filter(node => visible.has(node.id)),
    edges: graph.edges.filter(edge => visible.has(edge.source) && !collapsed.has(edge.source)),
    downstreamCounts
  };
}
