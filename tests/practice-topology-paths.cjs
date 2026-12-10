'use strict';
const assert = require('node:assert/strict');

async function checkTopologyPaths(page, visitBookmark, date) {
  const endpoint = 'asset:srv-0005', sibling = 'asset:srv-0044';
  const system = 'system:sys-16', network = 'network:net-1';
  const mission = 'mission:cap-isr-data-exploitation', business = 'business:svc-mission-planning-platform';
  const canvas = page.locator('.topology-canvas');
  const node = (id, state = '') => canvas.locator('[data-topology-node="' + id + '"]' + state);
  const badge = (id, state = '') => canvas.locator('[data-topology-downstream="' + id + '"]' + state);

  async function checkSelection(id) {
    await node(id, '[aria-pressed="true"]').waitFor();
    const { nodes, edges } = await canvas.evaluate(svg => ({
      nodes: [...svg.querySelectorAll('[data-topology-node]')].map(el => ({
        id: el.dataset.topologyNode, selected: el.getAttribute('aria-pressed') === 'true',
        upstream: el.classList.contains('is-upstream'), downstream: el.classList.contains('is-downstream'),
        service: el.classList.contains('is-supported-service'), opacity: Number(getComputedStyle(el).opacity),
        description: document.getElementById(el.getAttribute('aria-describedby'))?.textContent || ''
      })),
      edges: [...svg.querySelectorAll('[data-topology-edge-kind]')].map(el => ({
        source: el.dataset.source, target: el.dataset.target, kind: el.dataset.topologyEdgeKind,
        active: el.classList.contains('is-active'), opacity: Number(getComputedStyle(el).opacity)
      }))
    }));
    const model = edges.filter(edge => edge.kind !== 'observation');
    function walk(from, to) {
      const visited = new Set([id]);
      for (const next of visited) {
        for (const edge of model) if (edge[from] === next) visited.add(edge[to]);
      }
      return visited;
    }
    const upstream = walk('target', 'source'), downstream = walk('source', 'target');
    const serviceEdges = new Set();
    if (id.startsWith('network:') || id.startsWith('system:')) {
      for (const edge of model) {
        if (edge.kind === 'association' && downstream.has(edge.target) && edge.target.startsWith('system:')) {
          serviceEdges.add(edge);
        }
      }
    }
    const services = new Set([...serviceEdges].map(edge => edge.source));
    const highlighted = new Set([...upstream, ...downstream, ...services]);
    assert.deepEqual(nodes.filter(n => n.selected).map(n => n.id), [id]);
    for (const n of nodes) {
      assert.equal(n.upstream, n.id !== id && upstream.has(n.id), 'Upstream marker for ' + n.id);
      assert.equal(n.downstream, n.id !== id && downstream.has(n.id), 'Downstream marker for ' + n.id);
      assert.equal(n.service, services.has(n.id) && !upstream.has(n.id) && !downstream.has(n.id), 'Supported service ' + n.id);
      assert.equal(n.opacity === 1, highlighted.has(n.id), 'Visible emphasis on ' + n.id);
      if (n.upstream) assert.match(n.description, /upstream/i);
      if (n.downstream) assert.match(n.description, /downstream/i);
      if (n.service) assert.match(n.description, /service supported/i);
    }
    for (const edge of edges) {
      const expected = edge.kind !== 'observation' && (upstream.has(edge.target) || downstream.has(edge.source) || serviceEdges.has(edge));
      assert.equal(edge.active, expected, 'Highlighted relationship ' + edge.source + ' to ' + edge.target);
      assert.equal(edge.opacity === 1, expected, 'Relationship emphasis ' + edge.source + ' to ' + edge.target);
    }
    return highlighted;
  }
  async function openTrace(root, mode) {
    await visitBookmark(page, '/discovery-coverage?discoveryView=topology&network=net-1&dataDate=' + date +
      '&topologyCi=' + encodeURIComponent(root) + '&topologyMode=' + mode);
    await page.locator('[data-topology-mode="' + mode + '"]').waitFor();
    await node(root).waitFor();
  }
  await openTrace(system, 'dependencies');
  const systemPaths = await checkSelection(system);
  for (const id of [network, mission, business, endpoint, sibling]) assert(systemPaths.has(id), 'System path includes ' + id);

  await node(network).press('Space');
  const networkPaths = await checkSelection(network);
  for (const id of [system, mission, business, endpoint, sibling]) assert(networkPaths.has(id), 'Network path includes ' + id);

  for (const [service, other] of [[business, mission], [mission, business]]) {
    await node(service).press('Enter');
    const servicePaths = await checkSelection(service);
    for (const id of [system, endpoint, sibling]) assert(servicePaths.has(id), 'Service path includes ' + id);
    assert(!servicePaths.has(other), 'Services sharing a system stay independent');
  }

  await node(endpoint).press('Enter');
  const initial = await checkSelection(endpoint);
  for (const id of [network, system, mission, business]) assert(initial.has(id), 'Endpoint path includes ' + id);
  assert(!initial.has(sibling), 'A sibling endpoint stays dimmed');
  const route = page.url();
  await badge(system).press('Enter');
  await badge(system, '[aria-expanded="false"]').waitFor();
  const folded = await checkSelection(endpoint);
  assert(!folded.has(system), 'Folding the system removes its hidden path');
  assert(folded.has(network), 'The visible network membership remains highlighted');
  await badge(system).press('Space');
  await badge(system, '[aria-expanded="true"]').waitFor();
  assert.deepEqual(await checkSelection(endpoint), initial);
  assert.equal(page.url(), route);

  await openTrace(endpoint, 'business-impact');
  await node(mission).press('Space');
  const missionPaths = await checkSelection(mission);
  assert(missionPaths.has(system) && missionPaths.has(endpoint), 'The mission service highlights its downstream system and endpoint');
  assert(!missionPaths.has(business));
  await node(endpoint).locator('.impact-graph-disc').click();
  const impact = await checkSelection(endpoint);
  for (const id of [system, mission, business]) assert(impact.has(id));
}

module.exports = { checkTopologyPaths };
