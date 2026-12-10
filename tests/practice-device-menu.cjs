'use strict';
const assert = require('node:assert/strict');

const destinations = ['End Point Explorer', 'Security Vulnerability Explorer', 'Discovery Compliance Explorer', 'Topology Explorer'];
const visibleMenu = app => app.locator('.device-drill-menu:popover-open');

async function openDeviceCmdb(app, device) {
  await device.focus();
  await app.keyboard.press('Enter');
  const cmdbAction = visibleMenu(app).getByRole('button', { name: 'CMDB', exact: true });
  await cmdbAction.waitFor();
  await app.keyboard.press('Tab');
  assert.equal(await cmdbAction.evaluate(el => el === document.activeElement), true);
  await app.keyboard.press('Enter');
  const cmdb = app.getByRole('dialog', { name: 'CMDB Drill Through', exact: true });
  await cmdb.locator('table').waitFor();
  return cmdb;
}

async function browserWindowId(context, page) {
  const session = await context.newCDPSession(page);
  try {
    return (await session.send('Browser.getWindowForTarget')).windowId;
  } finally {
    await session.detach();
  }
}

function queryAt(href) {
  return new URL(href.replace(/^#/, ''), 'https://example.invalid').searchParams;
}

async function checkDeviceMenu(app, context, device, openLabels = destinations) {
  const assetId = await device.getAttribute('data-asset-id');
  assert.ok(assetId);
  const cmdb = await openDeviceCmdb(app, device);
  assert.ok((await cmdb.innerText()).includes(assetId), 'CMDB shows the selected CI');
  assert.ok((await cmdb.locator('#cmdb-drill-through-description').innerText()).includes(await app.getByLabel('Data date').inputValue()));
  await app.keyboard.press('Escape');
  await cmdb.waitFor({ state: 'hidden' });
  await app.waitForFunction(el => el === document.activeElement, await device.elementHandle());

  const parent = app.url();
  const scope = queryAt(new URL(parent).hash);
  const parentWindow = await browserWindowId(context, app);
  for (const label of destinations) {
    const menu = visibleMenu(app);
    if (!await menu.isVisible()) await device.click();
    const link = menu.getByRole('link', { name: new RegExp('^' + label + '\\b') });
    assert.equal(await link.getAttribute('target'), '_blank');
    const target = queryAt(await link.getAttribute('href'));
    for (const key of ['network', 'system', 'missionService', 'businessService', 'securityDomain', 'dataDate']) {
      assert.deepEqual(target.getAll(key), scope.getAll(key), label + ' ' + key);
    }
    if (label === 'Topology Explorer') {
      assert.equal(target.get('topologyCi'), 'asset:' + assetId);
      assert.deepEqual(JSON.parse(target.get('topology_filters')).name, ['asset:' + assetId]);
    } else {
      assert.equal(JSON.parse(target.get('discoveryFilters')).assetId, assetId);
    }
    if (!openLabels.includes(label)) continue;
    const [child] = await Promise.all([context.waitForEvent('page'), link.click()]);
    try {
      await child.getByRole('heading', { name: label, level: 1, exact: true }).waitFor();
      assert.notEqual(await browserWindowId(context, child), parentWindow, label + ' opens a separate Chrome window');
      assert.equal(queryAt(new URL(child.url()).hash).toString(), target.toString());
      if (label === 'Topology Explorer') {
        const selected = child.locator('[data-topology-result][aria-pressed="true"]');
        await selected.waitFor();
        assert.equal(await selected.getAttribute('data-topology-result'), 'asset:' + assetId);
        assert.equal(await child.locator('[data-topology-result]').count(), 1);
        await child.locator('.topology-canvas').waitFor();
      } else {
        const filter = child.getByRole('button', { name: 'Clear device ID filter' });
        await filter.waitFor();
        assert.ok((await filter.innerText()).includes(assetId));
        const hideSidebar = child.getByRole('button', { name: 'Hide sidebar', exact: true });
        if (await child.evaluate(() => matchMedia('(max-width: 760px)').matches) && await hideSidebar.isVisible()) {
          await hideSidebar.click();
        }
        await filter.click();
        await filter.waitFor({ state: 'hidden' });
      }
      assert.equal(await child.evaluate(() => window.opener), null);
    } finally {
      await child.close();
    }
    assert.equal(app.url(), parent);
  }
  if (await visibleMenu(app).isVisible()) await app.keyboard.press('Escape');
}

module.exports = { checkDeviceMenu, openDeviceCmdb };
