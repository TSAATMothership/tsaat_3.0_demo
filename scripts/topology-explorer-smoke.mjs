import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkCmdbTopologyNavigation } from './cmdb-topology-smoke.mjs';
import { checkFilterPopupOpening } from './filter-popup-smoke.mjs';
import { checkModelCiCmdb } from './cmdb-model-ci-smoke.mjs';
import { checkTopologyImpactReport } from './topology-impact-report-smoke.mjs';

/** Run against either compiled provider with the shared disposable sample evidence. */
export async function checkTopologyExplorer(page, { date, historicalDate, artifacts, directory, provider = 'json' }) {
  const base = new URL(page.url()).origin;
  const sample = JSON.parse(fs.readFileSync(new URL('../data/current.json', import.meta.url), 'utf8'));
  const asset = sample.assets.find(row => row.networkId === 'net-1' && row.type === 'server' && row.systemContext && row.installedSoftware.length && row.vulnerabilities.length);
  assert(asset, 'Fixture must support all lookup fields.');
  const visit = async (query = 'network=net-1', snapshot = date) => {
    await page.goto(`${base}/discovery-coverage?discoveryView=topology&${query}&dataDate=${snapshot}`, { waitUntil: 'networkidle0', timeout: 120000 });
    await page.waitForSelector('.topology-explorer'); await page.waitForSelector('dialog.loading-modal[open]', { hidden: true });
    assert.equal(await page.$eval('.topology-explorer', node => node.dataset.snapshot), snapshot);
  };
  const openFilter = async (label, search = '') => {
    await checkFilterPopupOpening(page, async () => {
      await page.focus(`.topology-filter-grid button[aria-label^="Filter ${label}"]`); await page.keyboard.press('Enter');
      await page.waitForSelector(`.endpoint-filter-popup[aria-label="Filter ${label}"]`);
    });
    const selector = `input[aria-label="Search ${label} values"]`;
    assert(await page.$eval(selector, node => node === document.activeElement), 'Filter search receives keyboard focus');
    if (search) await page.type(selector, search);
  };
  const closeFilter = async label => {
    await page.keyboard.press('Escape'); await page.waitForSelector('.endpoint-filter-popup', { hidden: true });
    assert(await page.$eval(`.topology-filter-grid button[aria-label^="Filter ${label}"]`, node => node === document.activeElement), 'Escape returns focus to its trigger');
  };
  const selectFilter = async (label, search) => {
    await openFilter(label, search);
    await page.click('.endpoint-filter-values input[type=checkbox]'); await closeFilter(label);
  };
  const choose = async id => {
    await page.click(`[data-topology-result="${id}"]`); await page.waitForSelector('.topology-canvas');
    assert.equal(new URL(page.url()).searchParams.get('topologyCi'), id);
  };
  await page.setViewport({ width: 1600, height: 1000 });
  // The shared control still uses recorded values directly for End Point Explorer.
  await page.goto(`${base}/discovery-coverage?discoveryView=endpoints&network=net-1&dataDate=${date}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.endpoint-table'); await page.waitForSelector('dialog.loading-modal[open]', { hidden: true });
  await page.focus('.endpoint-table th:first-child .endpoint-column-trigger'); await page.keyboard.press('Enter');
  await page.waitForSelector('.endpoint-filter-values label');
  const endpointCount = await page.$eval('.endpoint-filter-values label small', node => Number(node.textContent.replaceAll(',', '')));
  await page.click('.endpoint-filter-values input'); await page.keyboard.press('Escape');
  assert.equal(await page.$eval('.endpoint-toolbar h2 span', node => Number(node.textContent.replaceAll(',', ''))), endpointCount);
  await visit();
  if (await page.$('[aria-label="Show sidebar"]')) await page.click('[aria-label="Show sidebar"]');
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width > 200);
  const nav = await page.$$eval('.workspace-sidebar a', nodes => nodes.map(node => node.textContent?.trim()));
  assert(nav.indexOf('Topology Explorer') > nav.indexOf('Shadow IT Explorer'));
  assert(await page.$$eval('[data-topology-result]', nodes => nodes.length) === 50, 'All results remain paginated.');
  const firstPage = await page.$eval('[data-topology-result]', node => node.dataset.topologyResult);
  await page.click('.topology-results footer button:last-child');
  const secondPage = await page.$eval('[data-topology-result]', node => node.dataset.topologyResult);
  assert.notEqual(secondPage, firstPage);
  await choose(secondPage);
  await clearTopologyFilters(page);
  assert.equal(await page.$eval('[data-topology-result]', node => node.dataset.topologyResult), firstPage, 'Clearing a chart without lookup filters returns to the first results page');
  await openFilter('CI name or ID');
  const allCount = await page.$eval('.topology-results header span', node => Number(node.textContent.replace(/[^0-9]/g, '')));
  await page.$$eval('.endpoint-filter-actions button', nodes => nodes.find(node => node.textContent === 'Select matches').click());
  await closeFilter('CI name or ID');
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForSelector('.topology-results');
  assert.equal(await page.$eval('.topology-results header span', node => Number(node.textContent.replace(/[^0-9]/g, ''))), allCount, 'Select matches includes options beyond the first 150 and reloads without an oversized label URL');
  await page.click('[aria-label="Clear CI name or ID filter"]');
  await selectFilter('CI name or ID', asset.hostname);
  assert(await page.$(`[data-topology-result="asset:${asset.id}"]`));
  await openFilter('CI name or ID', 'nonexistent-ci-12345');
  assert.match(await page.$eval('.endpoint-filter-values', node => node.textContent), /No matching values/);
  assert(await page.$(`[data-topology-result="asset:${asset.id}"]`), 'Searching menu choices does not silently apply a filter');
  await closeFilter('CI name or ID');
  await page.click('[aria-label="Clear CI name or ID filter"]');
  await openFilter('CI type');
  for (const value of ['ICT System', 'Managed Network']) await page.$$eval('.endpoint-filter-values label', (nodes, value) => nodes.find(node => node.querySelector('span')?.textContent === value).querySelector('input').click(), value);
  assert(await page.$$eval('[data-topology-result]', nodes => nodes.every(node => /^(system|network):/.test(node.dataset.topologyResult))), 'Multiple CI types combine with OR');
  await closeFilter('CI type'); await page.click('[aria-label="Clear CI type filter"]');
  await selectFilter('Installed software', `${asset.installedSoftware[0].name} ${asset.installedSoftware[0].version}`.trim());
  assert(await page.$(`[data-topology-result="asset:${asset.id}"]`));
  await selectFilter('CVE code', asset.vulnerabilities[0].cve.toLowerCase());
  await openFilter('IP address', asset.ipAddress);
  await page.$$eval('.endpoint-filter-actions button', nodes => nodes.find(node => node.textContent === 'Select matches').click());
  await closeFilter('IP address');
  assert.equal(await page.$$eval('[data-topology-result]', nodes => nodes.length), 1);
  await choose('asset:' + asset.id);
  assert.match(await page.$eval('.topology-trace-heading', node => node.textContent), /Upstream/);
  for (const kind of ['business', 'mission', 'system', 'network']) assert(await page.$(`[data-topology-node^="${kind}:"]`), `Upstream ${kind}`);
  await checkDependencyHighlight(page, 'asset:' + asset.id, { servicePaths: true });
  const parentLink = '.topology-inspector .impact-graph-connections button';
  await page.focus(parentLink); await page.keyboard.press('Enter');
  const inspectedParent = await page.$eval('[data-topology-node][aria-pressed=true]', node => node.dataset.topologyNode);
  assert.notEqual(inspectedParent, 'asset:' + asset.id);
  await checkDependencyHighlight(page, inspectedParent);
  await choose('asset:' + asset.id);
  await checkDependencyHighlight(page, 'asset:' + asset.id, { servicePaths: true });
  const serviceId = await page.$eval('[data-topology-node^="business:"]', node => node.dataset.topologyNode);
  await page.click(`[data-topology-node="${serviceId}"] .impact-graph-disc`);
  await checkDependencyHighlight(page, serviceId);
  await choose('asset:' + asset.id);
  const upstreamBadge = '[data-topology-downstream^="business:"][role=button]';
  await page.$eval(upstreamBadge, node => node.focus()); await page.keyboard.press('Enter');
  await page.waitForSelector(upstreamBadge + '[aria-expanded=false]');
  assert(await page.$(`[data-topology-node="asset:${asset.id}"][aria-pressed=true]`), 'Using an upstream badge preserves inspection of the visible endpoint');
  await checkDependencyHighlight(page, 'asset:' + asset.id);
  await page.keyboard.press('Space'); await page.waitForSelector(upstreamBadge + '[aria-expanded=true]');
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForSelector('.topology-canvas');
  assert(JSON.parse(new URL(page.url()).searchParams.get('topology_filters')).ip.includes(asset.ipAddress));
  assert(await page.$('[aria-label="Clear IP address filter"]'));
  await openFilter('IP address');
  assert.equal(await page.$eval('.endpoint-filter-values input:checked', node => node.closest('label').querySelector('small').textContent), '1', 'Facet count agrees with the matching CI');
  await page.$$eval('.endpoint-filter-actions button', nodes => nodes.find(node => node.textContent === 'Clear filter').click());
  await closeFilter('IP address');
  assert(!JSON.parse(new URL(page.url()).searchParams.get('topology_filters')).ip);
  assert(await page.$('[aria-label="Clear Installed software filter"]'), 'Clearing one field keeps other selections');
  assert(await page.$(`[data-topology-node="asset:${asset.id}"][aria-pressed="true"]`), 'Clearing one field keeps the chart');
  await clearTopologyFilters(page);
  assert.equal(await page.$eval('[data-topology-result]', node => node.dataset.topologyResult), firstPage);
  assert.equal(await page.$eval('.topology-results header span', node => Number(node.textContent.replace(/[^0-9]/g, ''))), allCount);
  await selectFilter('CI name or ID', asset.hostname);
  await choose('asset:' + asset.id);
  await page.click('[aria-label="Clear CI name or ID filter"]');
  await page.click(`[data-cmdb-asset-id="${asset.id}"]`);
  await page.waitForSelector('[data-cmdb-drill-through][open]');
  await page.waitForFunction(() => document.querySelector('[data-cmdb-drill-through]')?.textContent.includes('Security Domain'));
  await page.keyboard.press('Escape'); await page.waitForSelector('[data-cmdb-drill-through][open]', { hidden: true });
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-cmdb-asset-id')), asset.id, 'CMDB returns focus.');
  const before = await page.$eval('.topology-canvas', node => node.getAttribute('viewBox'));
  await page.click('[aria-label="Zoom in"]'); assert.notEqual(await page.$eval('.topology-canvas', node => node.getAttribute('viewBox')), before);
  await page.$eval('.topology-canvas', node => node.focus()); await page.keyboard.press('0'); assert.equal(await page.$eval('.topology-canvas', node => node.getAttribute('viewBox')), before);
  await page.keyboard.press('ArrowRight'); assert.notEqual(await page.$eval('.topology-canvas', node => node.getAttribute('viewBox')), before); await page.keyboard.press('0');
  await page.$eval('.topology-canvas', node => node.scrollIntoView({ block: 'center' }));
  const canvas = await page.$eval('.topology-canvas', node => { const box = node.getBoundingClientRect(); return { x: box.x, y: box.y }; });
  await page.mouse.move(canvas.x + 15, canvas.y + 15); await page.mouse.down(); await page.mouse.move(canvas.x + 65, canvas.y + 40, { steps: 8 }); await page.mouse.up();
  assert.notEqual(await page.$eval('.topology-canvas', node => node.getAttribute('viewBox')), before, 'Pointer drag pans.');
  await page.$eval('.topology-canvas', node => node.focus()); await page.keyboard.press('0');
  for (const layout of ['force', 'circular', 'hierarchical']) {
    await page.select('[aria-label="Topology layout"]', layout);
    await page.waitForFunction(() => [...document.querySelectorAll('[data-topology-node]')].every(node => !/NaN|Infinity/.test(node.getAttribute('transform'))));
  }
  await new Promise(resolve => setTimeout(resolve, 750)); // Let the shared 650ms layout tween finish before capture.
  await checkTopologyFullscreen(page, { artifacts });
  const systemNode = await page.$('[data-topology-node^="system:"]');
  await systemNode.evaluate(node => node.focus()); await page.keyboard.press('Enter');
  const inspectedSystem = await systemNode.evaluate(node => node.dataset.topologyNode);
  await checkDependencyHighlight(page, inspectedSystem);
  assert.match(await page.$eval('.topology-inspector', node => node.textContent), /ICT System/);
  assert(new URL(page.url()).searchParams.get('topologyCi').startsWith('asset:'), 'Inspecting a node retains the root.');
  const inspectionUrl = page.url(), inspectionCamera = await page.$eval('.topology-canvas', node => node.getAttribute('viewBox'));
  const inspectionNodes = await page.$$eval('[data-topology-node]', nodes => nodes.map(node => node.dataset.topologyNode).sort());
  const graphSearch = '.topology-inspector input[type="search"]';
  await page.type(graphSearch, asset.id);
  await page.waitForSelector('.topology-inspector .impact-graph-search-results button');
  await page.focus('.topology-inspector .impact-graph-search-results button'); await page.keyboard.press('Enter');
  assert(await page.$(`[data-topology-node="asset:${asset.id}"][aria-pressed="true"]`), 'Graph search supports keyboard inspection');
  assert.equal(page.url(), inspectionUrl, 'Graph-local inspection preserves lookup, starting CI, mode, date and scope');
  assert.equal(await page.$eval('.topology-canvas', node => node.getAttribute('viewBox')), inspectionCamera, 'Graph search preserves the camera');
  assert.deepEqual(await page.$$eval('[data-topology-node]', nodes => nodes.map(node => node.dataset.topologyNode).sort()), inspectionNodes, 'Graph search does not filter the traced paths');
  await checkDependencyHighlight(page, 'asset:' + asset.id, { servicePaths: true });
  await page.focus(graphSearch); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.type(graphSearch, 'no-such-topology-ci');
  assert.match(await page.$eval('.topology-inspector .impact-graph-search-results', node => node.textContent), /0 matching CIs/);
  await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace');
  await systemNode.evaluate(node => node.focus()); await page.keyboard.press('Enter');
  await page.click('.topology-evidence > summary'); await page.waitForSelector('.topology-evidence .endpoint-table');
  assert(await page.$$eval('.topology-relationship-list li', nodes => nodes.length) > 0);
  if (artifacts) { fs.mkdirSync(artifacts, { recursive: true }); await (await page.$('.topology-main')).screenshot({ path: path.join(artifacts, `topology-${provider}-impact-graph.png`) }); await page.$eval('.topology-explorer', node => node.scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(artifacts, `topology-${provider}-desktop.png`) }); }
  await page.click('.topology-inspector-actions .endpoint-export');
  await page.waitForFunction(() => document.querySelector('.topology-trace-heading')?.textContent.includes('Business Impact'));
  assert(new URL(page.url()).searchParams.get('topologyCi').startsWith('system:'), 'Explore from node changes the starting CI.');
  for (const kind of ['system', 'network', 'business', 'mission']) {
    await visit(`network=net-1&topology_kind=${kind}`);
    const id = await page.$eval('[data-topology-result]', node => node.dataset.topologyResult); await choose(id);
    await checkDependencyHighlight(page, id);
    assert.match(await page.$eval('.topology-trace-heading', node => node.textContent), /Business Impact/);
    assert.equal(await page.$('[data-topology-node^="asset:"]'), null);
    assert(await page.$('[data-topology-node^="network:"]')); assert(await page.$('[data-topology-node^="system:"]'));
  }
  const observed = sample.assets.find(row => row.networkId === asset.networkId && row.arpOwnerAssetId);
  assert(observed, 'Sample includes an ARP observation');
  await visit('network=' + observed.networkId + '&topologyCi=asset:' + observed.id);
  assert(await page.$('[data-topology-edge-kind="observation"]'));
  await checkDependencyHighlight(page, 'asset:' + observed.id);
  await visit(`network=net-1&topologyCi=asset:${asset.id}&topology_kind=system`);
  assert(await page.$('[aria-label="Clear CI type bookmark search"]'));
  await openFilter('CI type');
  assert.equal(await page.$$eval('.endpoint-filter-values label', nodes => nodes.length), 5, 'Legacy own-field search does not hide other category choices');
  await page.$$eval('.endpoint-filter-actions button', nodes => nodes.find(node => node.textContent === 'Clear filter').click());
  await closeFilter('CI type');
  assert.equal(new URL(page.url()).searchParams.has('topology_kind'), false);
  await visit(`network=net-1&topologyCi=asset:${asset.id}&topology_filters=${encodeURIComponent(JSON.stringify({ name: ['Unavailable CI'] }))}`);
  assert.match(await page.$eval('.topology-results', node => node.textContent), /No matching CIs/);
  await openFilter('CI name or ID', 'Unavailable CI');
  assert.equal(await page.$eval('.endpoint-filter-values input:checked', node => node.closest('label').querySelector('small').textContent), '0');
  await page.click('.endpoint-filter-values input:checked'); await closeFilter('CI name or ID');
  assert.equal(await page.$('[aria-label="Active topology filters"]'), null);
  await visit(`system=${asset.systemContext.systemId}&topologyCi=asset:${asset.id}&topologyMode=dependencies`, historicalDate);
  assert(await page.$('.topology-canvas')); assert.equal(new URL(page.url()).searchParams.get('system'), asset.systemContext.systemId);
  // Modes preserve the selected CI, lookup, header scope and snapshot. Communication records must not affect paths.
  const byAsset = new Map(sample.assets.map(row => [row.id, row]));
  const externalFlow = sample.ciDependencies.find(row => row.dependencyType === 'Flow Dependency' && byAsset.has(row.sourceAssetId) && byAsset.has(row.targetAssetId) && byAsset.get(row.sourceAssetId).networkId !== byAsset.get(row.targetAssetId).networkId);
  assert(externalFlow, 'Sample includes a cross-network communication.');
  const origin = byAsset.get(externalFlow.sourceAssetId), peer = byAsset.get(externalFlow.targetAssetId);
  const rootQuery = 'network=' + origin.networkId + '&topologyCi=asset:' + origin.id + '&topology_name=' + encodeURIComponent(origin.hostname);
  await visit(rootQuery);
  assert(await page.$eval('[aria-label="Topology mode"]', node => !!node.closest('.topology-trace-heading')), 'Mode controls live inside the graph header');
  assert(await page.$eval('.topology-lookup', node => node.nextElementSibling?.classList.contains('topology-workspace')), 'Graph workspace follows lookup without a separate mode row');
  const resultCount = await page.$eval('.topology-results header span', node => node.textContent);
  await page.focus('[role=tab][id$="-business-impact"]'); await page.keyboard.press('ArrowRight');
  await checkTopologyWheelZoom(page);
  assert(await page.$eval('[role=tab][id$="-dependencies"]', node => node === document.activeElement && node.getAttribute('aria-selected') === 'true'));
  assert.equal(new URL(page.url()).searchParams.get('topologyMode'), 'dependencies');
  assert.equal(new URL(page.url()).searchParams.get('topologyCi'), 'asset:' + origin.id);
  assert.equal(await page.$eval('.topology-results header span', node => node.textContent), resultCount, 'Changing modes retains the lookup');
  await page.focus('[data-topology-fullscreen]'); await page.keyboard.press('Enter'); await page.waitForSelector('dialog.topology-fullscreen[open]');
  await page.focus('[role=tab][id$="-dependencies"]'); await page.keyboard.press('Home');
  assert(await page.$('dialog.topology-fullscreen[open] [role=tab][id$="-business-impact"][aria-selected=true]'), 'Business Impact can be selected without leaving full screen');
  await checkTopologyWheelZoom(page);
  await page.keyboard.press('End');
  assert(await page.$('dialog.topology-fullscreen[open] [role=tab][id$="-dependencies"][aria-selected=true]'), 'Dependencies can be restored within full screen');
  await page.keyboard.press('Escape'); await page.waitForSelector('dialog.topology-fullscreen[open]', { hidden: true });
  assert.equal(await page.$('[data-topology-node="asset:' + peer.id + '"]'), null, 'Communication peers are excluded');
  assert.equal(await page.$('[data-topology-edge-kind=communication]'), null);
  assert.equal(await page.$('[data-topology-edge-kind=observation]'), null);
  assert.deepEqual(await page.$$eval('[data-topology-node^="asset:"]', nodes => nodes.map(node => node.dataset.topologyNode)), ['asset:' + origin.id]);
  await page.click('.topology-relationships > summary'); await page.waitForSelector('.topology-relationships .endpoint-table');
  const evidence = await page.$eval('.topology-relationships', node => node.textContent);
  for (const label of ['Source CI', 'Relationship', 'Target CI', 'Environment']) assert(evidence.includes(label));
  for (const label of ['Protocol', 'Source port', 'Target port', 'Observation method']) assert(!evidence.includes(label));
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForSelector('.topology-canvas'); await page.waitForSelector('dialog.loading-modal[open]', { hidden: true });
  assert.equal(await page.$eval('.topology-explorer', node => node.dataset.topologyMode), 'dependencies');
  assert.equal(new URL(page.url()).searchParams.get('network'), origin.networkId); assert.equal(new URL(page.url()).searchParams.get('dataDate'), date);
  assert.equal(new URL(page.url()).searchParams.get('topology_name'), origin.hostname);
  await checkTopologyFullscreen(page, { artifacts });
  // All five root categories use the same recorded relationships; ancestors do not expand siblings.
  const system = sample.ictSystems.find(row => row.id === asset.systemContext.systemId);
  const members = [...new Set([...system.environments.flatMap(row => row.assetIds), ...sample.assets.filter(row => row.systemContext?.systemId === system.id).map(row => row.id)])].sort();
  for (const root of ['system:' + system.id, 'business:' + system.businessServices[0].id, 'mission:' + system.missionCapabilities[0].id]) {
    await visit('system=' + system.id + '&topologyCi=' + root + '&topologyMode=dependencies');
    await checkDependencyHighlight(page, root);
    assert(await page.$(`[data-topology-node="asset:${asset.id}"].is-downstream`), 'Member endpoint downstream of ' + root);
    if (root.startsWith('system:')) {
      const networkId = 'network:' + asset.networkId;
      await page.$eval(`[data-topology-node="${networkId}"]`, node => node.focus()); await page.keyboard.press('Enter');
      await checkDependencyHighlight(page, networkId);
      assert(await page.$(`[data-topology-node="${root}"].is-downstream`), 'The selected network highlights its hosted system');
      for (const kind of ['mission', 'business']) assert(await page.$(`[data-topology-node^="${kind}:"].is-supported-service`), 'Hosted system supports a ' + kind + ' service');
    }
    assert.deepEqual(await page.$$eval('[data-topology-node^="asset:"]', nodes => nodes.map(node => node.dataset.topologyNode.slice(6)).sort()), members);
    assert.match(await page.$eval('.impact-graph-summary', node => node.textContent), new RegExp(members.length + ' member endpoints in scope'));
    assert.equal(await page.$('[data-topology-edge-kind=communication]'), null);
    assert.equal(await page.$('[data-topology-edge-kind=observation]'), null);
    await page.focus('[role=tab][id$="-dependencies"]'); await page.keyboard.press('Home');
    assert.equal(await page.$$eval('[data-topology-node^="asset:"]', nodes => nodes.length), 0, 'Business Impact keeps the higher-level view');
    await checkDependencyHighlight(page, root);
  }
  await visit('system=' + system.id + '&topologyCi=system:' + system.id + '&topologyMode=dependencies');
  await page.$eval('[data-topology-node="asset:' + asset.id + '"]', node => node.focus()); await page.keyboard.press('Enter');
  assert(members.length > 1, 'Dependencies fixture includes sibling endpoints');
  await checkDependencyHighlight(page, 'asset:' + asset.id, { servicePaths: true });
  if (artifacts) {
    fs.mkdirSync(artifacts, { recursive: true });
    await (await page.$('.topology-graph-canvas')).screenshot({ path: path.join(artifacts, `topology-${provider}-upstream-selection.png`) });
  }
  await page.focus('.topology-inspector-actions button.endpoint-export'); await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).searchParams.get('topologyCi'), 'asset:' + asset.id);
  assert.equal(new URL(page.url()).searchParams.get('system'), system.id);
  assert.equal(new URL(page.url()).searchParams.get('dataDate'), date);
  await visit('network=net-1&topologyCi=network:net-1&topologyMode=dependencies');
  assert.deepEqual(await page.$$eval('[data-topology-node^="asset:"]', nodes => nodes.map(node => node.dataset.topologyNode.slice(6)).sort()), sample.assets.filter(row => row.networkId === 'net-1').map(row => row.id).sort());
  await checkDownstreamBadges(page, 'network:net-1', { sharedTargets: true });
  await visit('system=' + system.id + '&topologyCi=system:' + system.id + '&topologyMode=dependencies');
  await new Promise(resolve => setTimeout(resolve, 750));
  if (artifacts) { await page.$eval('.topology-main', node => node.scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(artifacts, 'topology-' + provider + '-dependencies.png') }); }
  await visit('network=net-1&securityDomain=NONE&topologyCi=asset:missing');
  assert.match(await page.$eval('.topology-results', node => node.textContent), /No CIs in this scope/); assert.equal(await page.$('.topology-canvas'), null);
  await visit('network=net-unassigned');
  assert.equal(await page.$$eval('[data-topology-result]', nodes => nodes.length), 0, 'Unassigned scope never widens to all model CIs.');
  await visit(`network=net-1&topologyCi=asset:${asset.id}&topologyMode=dependencies&topology_name=${encodeURIComponent(asset.hostname)}`);
  await page.setViewport({ width: 390, height: 844 });
  await closePhoneSidebar(page);
  await openFilter('Installed software');
  for (const width of [320, 390]) {
    await page.setViewport({ width, height: 844 });
    await page.waitForFunction(() => { const rect = document.querySelector('.endpoint-filter-popup')?.getBoundingClientRect(); return rect && rect.left >= 12 && rect.right <= document.documentElement.getBoundingClientRect().right - 12; });
  }
  assert(await page.$eval('.endpoint-filter-popup', node => { const rect = node.getBoundingClientRect(); return rect.left >= 12 && rect.right <= document.documentElement.getBoundingClientRect().right - 12 && rect.bottom <= innerHeight; }), 'Filter popup fits the usable phone viewport with margins, excluding the stable scrollbar gutter');
  if (artifacts) { fs.mkdirSync(artifacts, { recursive: true }); await page.screenshot({ path: path.join(artifacts, `topology-${provider}-phone-filter.png`) }); }
  await closeFilter('Installed software');
  await new Promise(resolve => setTimeout(resolve, 800)); // Sidebar resize starts the compact graph's layout tween.
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), 'No page-wide mobile overflow');
  assert(await page.$eval('.topology-trace-heading', node => node.getBoundingClientRect().height < 250), 'Narrow graph header fits its title, mode tabs and actions without excess space');
  await page.focus(`[data-topology-result="asset:${asset.id}"]`); await page.keyboard.press('Enter');
  await checkDependencyHighlight(page, 'asset:' + asset.id);
  await checkPhoneInlineDependencies(page, 'system:' + system.id, 'asset:' + asset.id);
  if (artifacts) {
    await page.$eval('.topology-explorer', node => node.scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(artifacts, `topology-${provider}-phone.png`) });
    await page.$eval('.topology-main', node => node.scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(artifacts, `topology-${provider}-phone-graph.png`) });
    await (await page.$('.topology-graph-canvas')).screenshot({ path: path.join(artifacts, `topology-${provider}-phone-canvas.png`) });
  }
  await visit('network=net-1&securityDomain=PROTECTED&topologyCi=network:net-1&topologyMode=dependencies', historicalDate);
  await checkDownstreamBadges(page, 'network:net-1');
  await visit('network=net-1&securityDomain=PROTECTED&topology_kind=network&topologyMode=dependencies', historicalDate);
  await closePhoneSidebar(page);
  await page.focus('[data-topology-show-all]:enabled'); await page.keyboard.press('Enter');
  await page.waitForSelector('.topology-canvas');
  assert.equal(new URL(page.url()).searchParams.get('topologyAll'), '1');
  await clearTopologyFilters(page);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.topology-welcome');
  await closePhoneSidebar(page);
  await checkPhoneTopologyWelcome(page);
  await page.goto(base + '/discovery-coverage?discoveryView=topology', { waitUntil: 'networkidle0' }); assert.equal(await page.$('.topology-explorer'), null);
  await page.setViewport({ width: 1600, height: 1000 });
  await checkModelCiCmdb(page, { date, historicalDate, artifacts });
  console.log('Topology Explorer browser checks passed: both modes, recorded model relationships and member CIs, lookup fields, layouts, keyboard, bookmarks, CMDB navigation, history, empty and mobile states.');
  await checkCmdbTopologyNavigation(page, { date, historicalDate, artifacts });
  await checkTopologyImpactReport(page, { date, historicalDate, artifacts, directory, provider });
}

async function closePhoneSidebar(page) {
  if (await page.$('[aria-label="Hide sidebar"]')) await page.click('[aria-label="Hide sidebar"]');
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width < 50);
}

async function clearTopologyFilters(page) {
  const expected = new URL(page.url()).searchParams;
  for (const key of [...expected.keys()]) {
    if (key.startsWith('topology_') || key === 'topologyCi' || key === 'topologyAll') expected.delete(key);
  }
  const mode = await page.$eval('.topology-explorer', node => node.dataset.topologyMode);
  await page.focus('.topology-section-heading button');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.topology-welcome');
  assert.deepEqual([...new URL(page.url()).searchParams].sort(), [...expected].sort(), 'Clearing the lookup retains the scope, snapshot and mode');
  assert(await page.$(`[role=tab][id$="-${mode}"][aria-selected=true]`));
  assert.equal(await page.$('.topology-canvas, .topology-evidence, .topology-filter-chips, [data-topology-result][aria-pressed=true]'), null);
  assert(await page.$('[data-topology-show-all][aria-pressed=false]'));
  assert(await page.$('[data-topology-impact-report]:disabled'));
}

/** Scroll an inline phone target into view and confirm a pointer can actually reach it. */
async function reachablePoint(page, selector) {
  return page.$eval(selector, element => {
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const { x, y, width, height } = element.getBoundingClientRect();
    const midX = x + width / 2, midY = y + height / 2;
    const target = element.closest('[data-topology-node]') ?? element;
    return { x: midX, y: midY, reachable: target.contains(document.elementFromPoint(midX, midY)) };
  });
}

export async function checkPhoneInlineDependencies(page, systemId, endpointId) {
  assert.equal(await page.$('dialog.topology-fullscreen[open]'), null);
  for (const id of [systemId, endpointId]) {
    const selector = `[data-topology-node="${id}"]`;
    const point = await reachablePoint(page, selector + ' .impact-graph-disc');
    assert(point.reachable, 'The inline chart exposes ' + id + ' for pointer selection');
    await page.mouse.click(point.x, point.y);
    await page.waitForSelector(selector + '[aria-pressed="true"]');
    await checkDependencyHighlight(page, id);
  }
}

export async function checkPhoneTopologyWelcome(page) {
  const point = await reachablePoint(page, '.topology-welcome h2');
  assert(point.reachable, 'The topology welcome panel is reachable by scrolling on a phone');
}

/** Check the rendered emphasis against the dependencies reachable on the visible chart. */
async function checkDependencyHighlight(page, selectedId, { servicePaths = false } = {}) {
  const { nodes, edges } = await page.$eval('.topology-canvas', canvas => ({
    nodes: [...canvas.querySelectorAll('[data-topology-node]')].map(node => ({
      id: node.dataset.topologyNode, selected: node.getAttribute('aria-pressed') === 'true',
      upstream: node.classList.contains('is-upstream'), downstream: node.classList.contains('is-downstream'),
      supportedService: node.classList.contains('is-supported-service'), opacity: Number(getComputedStyle(node).opacity),
      description: document.getElementById(node.getAttribute('aria-describedby'))?.textContent ?? ''
    })),
    edges: [...canvas.querySelectorAll('[data-topology-edge-kind]')].map(edge => ({
      source: edge.dataset.source, target: edge.dataset.target, kind: edge.dataset.topologyEdgeKind,
      active: edge.classList.contains('is-active'), opacity: Number(getComputedStyle(edge).opacity)
    }))
  }));
  assert.deepEqual(nodes.filter(node => node.selected).map(node => node.id), [selectedId]);
  const dependencies = edges.filter(edge => edge.kind !== 'observation');
  function reachable(from, to) {
    const ids = new Set([selectedId]);
    for (const id of ids) for (const edge of dependencies) if (edge[from] === id) ids.add(edge[to]);
    return ids;
  }
  const ancestors = reachable('target', 'source'), descendants = reachable('source', 'target');
  const serviceLinks = dependencies.filter(edge => /^(network|system):/.test(selectedId)
    && edge.kind === 'association' && descendants.has(edge.target));
  const services = new Set(serviceLinks.map(edge => edge.source));
  for (const node of nodes) {
    assert.equal(node.upstream, ancestors.has(node.id) && !node.selected, 'Upstream node ' + node.id);
    assert.equal(node.downstream, descendants.has(node.id) && !node.selected, 'Downstream node ' + node.id);
    assert.equal(node.supportedService, services.has(node.id) && !ancestors.has(node.id) && !descendants.has(node.id), 'Service supported by ' + selectedId + ': ' + node.id);
    assert.equal(node.opacity === 1, ancestors.has(node.id) || descendants.has(node.id) || services.has(node.id), 'Prominence of ' + node.id);
    if (node.upstream && node.downstream) assert.match(node.description, /^Upstream and downstream dependency of /);
    else if (node.upstream) assert.match(node.description, /^Upstream dependency of /);
    else if (node.downstream) assert.match(node.description, /^Downstream dependency of /);
    else if (node.supportedService) assert.match(node.description, /^Service supported by .* through a downstream ICT system$/);
  }
  for (const edge of edges) {
    const onPath = edge.kind !== 'observation' && (ancestors.has(edge.target) || descendants.has(edge.source) || serviceLinks.includes(edge));
    assert.equal(edge.active, onPath, edge.source + ' → ' + edge.target);
    assert.equal(edge.opacity === 1, onPath);
  }
  if (servicePaths) {
    for (const kind of ['mission:', 'business:']) {
      assert([...ancestors].some(id => id.startsWith(kind) && !edges.some(edge => edge.source === id && edge.target === selectedId)),
        'A recorded multi-hop path highlights the ' + kind.slice(0, -1) + ' service');
    }
  }
}

async function checkDownstreamBadges(page, root, { sharedTargets = false } = {}) {
  const badge = `[data-topology-downstream="${root}"]`;
  const capture = () => page.$eval('.topology-canvas', canvas => ({
    ids: [...canvas.querySelectorAll('[data-topology-node]')].map(node => node.dataset.topologyNode).sort(),
    edges: [...canvas.querySelectorAll('[data-topology-edge-kind]')].map(edge =>
      [edge.dataset.source, edge.dataset.target, edge.dataset.topologyEdgeKind]).sort(),
    badges: [...canvas.querySelectorAll('[data-topology-downstream]')].map(node => ({
      id: node.dataset.topologyDownstream,
      count: Number(node.querySelector('text').textContent.replaceAll(',', '')),
      expanded: node.getAttribute('aria-expanded'),
      tabbable: node.tabIndex >= 0
    }))
  }));
  const url = page.url(), before = await capture();
  assert.deepEqual(before.badges.map(node => node.id).sort(), before.ids, 'Each CI has a downstream count');
  for (const node of before.badges) {
    const outgoing = before.edges.filter(([source]) => source === node.id).length;
    assert.equal(node.count, outgoing, 'Direct outgoing relationships for ' + node.id);
    assert.equal(node.tabbable, outgoing > 0);
    if (outgoing) assert.equal(node.expanded, 'true');
  }
  const targets = before.edges.filter(([source]) => source === root).map(([, target]) => target);
  const exclusive = targets.filter(id => !before.edges.some(([source, target]) => target === id && source !== root));
  assert(exclusive.length > 0, 'Fixture includes an exclusive downstream CI');
  await page.$eval(badge, node => node.focus()); await page.keyboard.press('Enter');
  await page.waitForSelector(badge + '[aria-expanded="false"]');
  const folded = await capture();
  await checkDependencyHighlight(page, root);
  assert(folded.ids.includes(root)); assert(exclusive.every(id => !folded.ids.includes(id)));
  assert(folded.edges.every(([source]) => source !== root), 'Collapsed CI hides all outgoing links');
  assert.equal(folded.badges.find(node => node.id === root).count, targets.length, 'Badge retains full relationship count');
  if (sharedTargets) assert(targets.some(id => folded.ids.includes(id) && folded.edges.some(([, target]) => target === id)),
    'A downstream CI with an open path from a different parent stays visible');
  assert(await page.$eval(badge, node => document.activeElement === node), 'Badge keeps keyboard focus');
  assert.equal(page.url(), url, 'Folding a chart branch preserves the selected CI, date, and scope');
  if (sharedTargets) {
    await page.click('[data-topology-fullscreen]'); await page.waitForSelector('dialog.topology-fullscreen[open]');
    assert.deepEqual(await capture(), folded, 'Full screen opens with the same collapsed branches');
    await page.keyboard.press('Escape'); await page.waitForSelector('dialog.topology-fullscreen[open]', { hidden: true });
    assert.deepEqual(await capture(), folded, 'Returning inline preserves collapsed branches');
    await page.$eval(badge, node => node.focus());
  }
  await page.keyboard.press('Space'); await page.waitForSelector(badge + '[aria-expanded="true"]');
  assert.deepEqual(await capture(), before, 'Expansion restores the same CIs, relationships and counts');
}

/** Real wheel input must zoom without scrolling or changing topology state. */
export async function checkTopologyWheelZoom(page) {
  const canvas = '.topology-canvas';
  await page.$eval(canvas, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await new Promise(resolve => setTimeout(resolve, 750));
  const point = await page.$eval(canvas, node => {
    let { left, right, top, bottom } = node.getBoundingClientRect();
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent), rect = parent.getBoundingClientRect();
      if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) { left = Math.max(left, rect.left); right = Math.min(right, rect.right); }
      if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) { top = Math.max(top, rect.top); bottom = Math.min(bottom, rect.bottom); }
    }
    return { x: (Math.max(0, left) + Math.min(innerWidth, right)) / 2, y: (Math.max(0, top) + Math.min(innerHeight, bottom)) / 2 };
  });
  await page.mouse.move(point.x, point.y);
  assert(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.topology-canvas'), point), 'Wheel pointer is over the visible canvas');
  const state = () => page.$eval(canvas, node => {
    const scroll = []; for (let parent = node.parentElement; parent; parent = parent.parentElement) scroll.push([parent.scrollLeft, parent.scrollTop]);
    return { box: node.getAttribute('viewBox').split(' ').map(Number), scroll, url: location.href,
      nodes: [...node.querySelectorAll('[data-topology-node]')].map(item => [item.dataset.topologyNode, item.getAttribute('transform'), item.getAttribute('aria-pressed')]) };
  });
  const before = await state();
  await page.mouse.wheel({ deltaY: -120 });
  await page.waitForFunction(width => Number(document.querySelector('.topology-canvas').getAttribute('viewBox').split(' ')[2]) < width, {}, before.box[2]);
  const zoomed = await state();
  assert.deepEqual(zoomed.scroll, before.scroll, 'Wheel zoom does not scroll the page or graph workspace');
  assert.deepEqual(zoomed.nodes, before.nodes, 'Wheel zoom retains node positions and inspection');
  assert.equal(zoomed.url, before.url, 'Wheel zoom preserves scope, date, root and mode');
  for (const axis of [0, 1]) assert(Math.abs(zoomed.box[axis] + zoomed.box[axis + 2] / 2 - before.box[axis] - before.box[axis + 2] / 2) < 1e-6, 'Wheel zoom retains the panned view centre');
  await page.mouse.wheel({ deltaY: 120 });
  await page.waitForFunction(width => Math.abs(Number(document.querySelector('.topology-canvas').getAttribute('viewBox').split(' ')[2]) - width) < 1e-6, {}, before.box[2]);
  const restored = await state();
  assert.deepEqual(restored.scroll, before.scroll);
  assert.deepEqual(restored.nodes, before.nodes);
}

/** Verify modal expansion without losing the current graph view or scope. */
export async function checkTopologyFullscreen(page, { artifacts } = {}) {
  const button = '[data-topology-fullscreen]', modal = 'dialog.topology-fullscreen[open]';
  const capture = async () => ({
    url: page.url(),
    layout: await page.$eval('[aria-label="Topology layout"]', node => node.value),
    camera: await page.$eval('.topology-canvas', node => node.getAttribute('viewBox').split(' ').map(value => Number(Number(value).toFixed(6)))),
    nodes: await page.$$eval('[data-topology-node]', nodes => nodes.map(node => [node.dataset.topologyNode,
      node.getAttribute('transform').match(/-?[\d.]+(?:e[+-]?\d+)?/gi).map(value => Number(Number(value).toFixed(6))), node.getAttribute('aria-pressed')])),
    search: await page.$eval('.topology-inspector input', node => node.value)
  });
  const before = await capture(), overflow = await page.evaluate(() => document.body.style.overflow);
  await page.focus(button); await page.keyboard.press('Enter'); await page.waitForSelector(modal);
  await new Promise(resolve => setTimeout(resolve, 800));
  assert(await page.$eval(modal, node => { const r = node.getBoundingClientRect(); return node.matches(':modal') && r.x === 0 && r.y === 0 && Math.abs(r.width - innerWidth) <= 1 && Math.abs(r.height - innerHeight) <= 1; }), 'Expanded graph fills the application viewport as a native modal');
  assert.equal(await page.$eval(button, node => node.getAttribute('aria-pressed')), 'true');
  assert.equal(await page.$eval(button, node => node === document.activeElement), true, 'Exit toggle receives focus');
  // Compact layout can adapt to the wider canvas, but returning inline must recover its exact view.
  const expanded = await capture();
  await checkDependencyHighlight(page, before.nodes.find(([, , pressed]) => pressed === 'true')[0]);
  assert.equal(expanded.url, before.url); assert.equal(expanded.layout, before.layout); assert.equal(expanded.search, before.search);
  assert.deepEqual(expanded.nodes.map(([id, , selected]) => [id, selected]), before.nodes.map(([id, , selected]) => [id, selected]));
  await page.$eval('.topology-results button', node => node.focus());
  assert(await page.$eval(modal, node => node.contains(document.activeElement)), 'Native modal prevents background focus');
  await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); await page.keyboard.press('Tab');
  assert(await page.$eval(modal, node => node.contains(document.activeElement)), 'Keyboard navigation stays in the graph');
  assert(await page.$eval(modal, node => node.scrollWidth <= node.clientWidth), 'Full-screen graph has no horizontal overflow');
  const cmdb = modal + ' [data-cmdb-asset-id]';
  if (await page.$(cmdb)) {
    await page.click(cmdb); await page.waitForSelector('[data-cmdb-drill-through][open]');
    await page.waitForFunction(() => document.querySelector('[data-cmdb-drill-through][open]')?.textContent.includes('Security Domain'));
    await page.keyboard.press('Escape'); await page.waitForSelector('[data-cmdb-drill-through][open]', { hidden: true });
    assert(await page.$(modal), 'Closing nested CMDB retains full-screen graph');
    await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, {}, cmdb);
  }
  if (artifacts) {
    fs.mkdirSync(artifacts, { recursive: true });
    await page.$eval(modal + ' .impact-graph-workspace', node => { node.scrollTop = 0; });
    const mode = await page.$eval('.topology-explorer', node => node.dataset.topologyMode);
    await page.screenshot({ path: path.join(artifacts, `topology-fullscreen-${mode}-${page.viewport().width}.png`) });
  }
  await page.keyboard.press('Escape'); await page.waitForSelector(modal, { hidden: true });
  await new Promise(resolve => setTimeout(resolve, 800));
  assert(await page.$eval(button, node => node === document.activeElement), 'Escape returns focus to the inline toggle');
  assert.deepEqual(await capture(), before, 'Expansion/restoration preserves scope, selection, search, layout, moved nodes and camera');
  assert.equal(await page.evaluate(() => document.body.style.overflow), overflow, 'Exiting restores body scrolling');
  await page.keyboard.press('Enter'); await page.waitForSelector(modal);
  await page.click(button); await page.waitForSelector(modal, { hidden: true });
  await new Promise(resolve => setTimeout(resolve, 800));
  assert(await page.$eval(button, node => node === document.activeElement), 'Exit button also returns focus');
  assert.deepEqual(await capture(), before);
}
