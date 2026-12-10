'use strict';
const assert = require('node:assert/strict');

async function checkTopologyBranches(app, root) {
  const canvas = app.locator('.topology-canvas');
  const badge = canvas.locator('[data-topology-downstream="'+root+'"]');
  await badge.waitFor();
  const capture = () => canvas.evaluate(svg => ({
    nodes: [...svg.querySelectorAll('[data-topology-node]')].map(el => el.dataset.topologyNode).sort(),
    edges: [...svg.querySelectorAll('[data-topology-edge-kind]')].map(el =>
      [el.dataset.source, el.dataset.target, el.dataset.topologyEdgeKind].join('|')).sort(),
    badges: [...svg.querySelectorAll('[data-topology-downstream]')].map(el => ({
      id: el.dataset.topologyDownstream, count: Number(el.querySelector('text').textContent.replaceAll(',', '')),
      role: el.getAttribute('role')
    }))
  }));
  const before = await capture();
  assert.deepEqual(before.badges.map(item => item.id).sort(), before.nodes);
  for (const {id, count, role} of before.badges) {
    const outgoing = before.edges.filter(edge => edge.startsWith(id+'|')).length;
    assert.equal(count, outgoing, 'Direct downstream count for '+id);
    assert.equal(role, count ? 'button' : 'img');
  }
  const original = app.url();
  const count = await badge.locator('text').textContent();
  await badge.press('Enter');
  await canvas.locator('[data-topology-downstream="'+root+'"][aria-expanded="false"]').waitFor();
  const folded = await capture();
  assert(folded.nodes.includes(root));
  assert(folded.nodes.length < before.nodes.length, 'The network has exclusive downstream CIs');
  assert(!folded.edges.some(edge => edge.startsWith(root+'|')), 'Outgoing relationships are folded');
  assert.equal(await badge.locator('text').textContent(), count, 'The original count remains visible');
  assert.equal(app.url(), original, 'Scope, snapshot, graph mode and starting CI stay selected');
  assert(await badge.evaluate(el => el === document.activeElement));
  await badge.press('Space');
  await canvas.locator('[data-topology-downstream="'+root+'"][aria-expanded="true"]').waitFor();
  assert.deepEqual(await capture(), before);
  assert.equal(app.url(), original);
}

module.exports = { checkTopologyBranches };
