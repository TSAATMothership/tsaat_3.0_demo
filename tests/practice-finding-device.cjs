'use strict';
const assert = require('node:assert/strict');
const { checkDeviceMenu } = require('./practice-device-menu.cjs');

async function checkFindingDevice(app, context) {
  const spi = app.getByRole('button', { name: /^View affected CIs for / }).first();
  await spi.click();
  const panel = app.getByRole('dialog', { name: 'Affected CIs', exact: true });
  const device = panel.locator('.device-drill-trigger').first();
  await device.waitFor();
  const assetId = await device.getAttribute('data-asset-id');
  const name = await device.evaluate(button => button.firstChild.textContent.trim());
  assert.ok(assetId && name);
  assert.equal(await panel.getByRole('columnheader', { name: /Discovered By/i }).count(), 0);
  const search = panel.getByRole('searchbox');
  await search.fill('no-matching-device-in-this-lab');
  await panel.getByText('No matching records', { exact: true }).waitFor();
  await search.fill(name);
  await checkDeviceMenu(app, context, device);
  assert.equal(await search.inputValue(), name);
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await spi.evaluate(el => el === document.activeElement), true);
}

module.exports = { checkFindingDevice };
