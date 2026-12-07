'use strict';
const assert = require('node:assert/strict');

const endpoints = 'End Point Explorer';
const software = 'Installed Software Explorer';
const vulnerability = 'Security Vulnerability Explorer';
const discovery = [endpoints, software, vulnerability, 'Discovery Compliance Explorer', 'Shadow IT Explorer',
  'Topology Explorer', 'Discovery Tool Coverage'];
const insights = ['Installed Software Insights', 'End Point Insights', 'Security Vulnerability Insights',
  'Discovery Compliance Insights', 'Modelling Insights'];
const analyst = {
  'Cyber Security': ['Risk Profile'],
  Discovery: discovery,
  Findings: ['Findings Register'],
  'Goverance Measures': ['Key Performance Indicators (KPIs)', 'Security Posture Indicators (SPIs)'],
};
const personas = {
  analyst,
  'life-cycle-management': { Discovery: [endpoints, software], 'Governance Insights': insights.slice(0, 2) },
  'configuration-management': {
    Discovery: discovery.filter(page => page !== vulnerability),
    'Governance Insights': insights.filter(page => page !== 'Security Vulnerability Insights'),
  },
  'dsoc-analyst': analyst,
  'business-reporting': { 'Governance Insights': insights },
};

async function checkPersonaWorkspaces(app, visitBookmark, ready) {
  const nav = app.locator('#workspace-navigation');
  const select = app.getByLabel('Active persona');
  const rows = await nav.locator('.workspace-nav-link').evaluateAll(links =>
    links.map(link => [link.textContent.trim(), link.hash.slice(1)]));
  assert.equal(rows.length, 16);
  const routes = new Map(rows);
  const scope = new URLSearchParams(routes.get(endpoints).split('?')[1]);
  assert.ok(scope.get('network') && scope.get('dataDate'), 'Exercise scoped bookmarks, including their date');

  async function checkHome() {
    await app.waitForFunction(() => location.hash.split('?')[0] === '#/');
    await nav.locator('[aria-current="page"]').waitFor({state: 'detached'});
    assert.equal(await app.locator('#workspace h1').count(), 0);
    const params = new URLSearchParams(new URL(app.url()).hash.split('?')[1]);
    for (const key of ['network', 'dataDate']) assert.equal(params.get(key), scope.get(key), key + ' after a denied route');
  }

  async function checkRoute(route, title, allowed) {
    await visitBookmark(app, route);
    if (allowed) {
      await ready(title);
      assert.equal(await nav.locator('[aria-current="page"]').textContent(), title);
    } else {
      await checkHome();
    }
  }

  for (const [persona, groups] of Object.entries(personas)) {
    await select.selectOption(persona);
    const visible = await nav.locator('.workspace-nav-group').evaluateAll(nodes => Object.fromEntries(nodes.map(node => [
      node.querySelector('.workspace-group-toggle').innerText.trim(),
      Array.from(node.querySelectorAll('.workspace-nav-link'), link => link.innerText.trim()),
    ])));
    assert.deepEqual(visible, groups, persona + ' sidebar sections and workspaces');
    const permitted = new Set(Object.values(groups).flat());
    for (const [title, route] of routes) {
      await checkRoute(route, title, permitted.has(title));
      if (title === 'Installed Software Insights' && permitted.has(title)) {
        const evidence = app.locator('#workspace a.insight-link').first();
        await evidence.waitFor();
        if (permitted.has(software)) {
          assert.match(await evidence.getAttribute('href'), /discoveryView=installed-software/);
        } else {
          assert.equal(await evidence.getAttribute('aria-disabled'), 'true');
          assert.equal(await evidence.getAttribute('href'), null);
        }
      }
    }
  }

  // The last persona can read the current insights page. Changing persona must clear it immediately.
  await select.selectOption('analyst');
  await checkHome();

  const suffix = new URLSearchParams({network: scope.get('network'), dataDate: scope.get('dataDate')});
  await select.selectOption('configuration-management');
  await checkRoute('/discovery-coverage?discoveryView=tools-2&' + suffix, 'Discovery Tool Coverage', true);
  await checkRoute('/ict-system-risk-profile?' + suffix, 'Risk Profile', false);
  await select.selectOption('business-reporting');
  await checkRoute('/discovery-coverage?' + suffix, endpoints, false);
  await checkRoute('/discovery-coverage?discoveryView=tool-coverage&' + suffix, 'Discovery Tool Coverage', false);

  await select.selectOption('');
  assert.equal(await nav.locator('.workspace-nav-link').count(), rows.length);
  await checkRoute(routes.get(endpoints), endpoints, true);
}

module.exports = { checkPersonaWorkspaces };

