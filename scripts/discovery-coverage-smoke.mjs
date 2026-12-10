import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openDeviceCmdb } from './device-drill-through-smoke.mjs';

const coverage = '.coverage-explorer';
const compliance = '.discovery-compliance-page';
const assetPanel = 'dialog.coverage-explorer-drawer[open]';

async function download(page, directory, button, suffix) {
  const before = new Set(fs.readdirSync(directory));
  await page.locator(button).click();
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const file = fs.readdirSync(directory).find(name => name.endsWith(suffix) && !before.has(name));
    if (file) return path.join(directory, file);
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for Discovery download ${suffix}`);
}

export async function checkDiscoveryCoverage(page, { base, date, historicalDate, directory, artifacts }) {
  const desktop = { width: 1600, height: 1000 };
  const navigate = async (view, query) => {
    const response = await page.goto(`${base}/discovery-coverage?discoveryView=${view}&${query}`, { waitUntil: 'networkidle0' });
    assert.equal(response.status(), 200, view);
    await page.waitForSelector('dialog.loading-modal[open]', { hidden: true });
  };

  fs.mkdirSync(directory, { recursive: true });
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: directory });
  try {
    await page.setViewport(desktop);
    await navigate('tools-2', `network=net-1&securityDomain=PROTECTED&dataDate=${date}`);
    const canonical = new URL(page.url()).searchParams;
    assert.equal(canonical.get('discoveryView'), 'tools');
    assert.equal(canonical.get('securityDomain'), 'PROTECTED');
    assert.equal(canonical.get('dataDate'), date);
    await page.waitForSelector(`${coverage} h1`);
    assert.equal(await page.$eval(`${coverage} h1`, node => node.textContent), 'Discovery Tool Coverage');
    assert.equal(await page.$eval('a[aria-current="page"]', node =>
      node.closest('.workspace-nav-group').querySelector('.workspace-group-toggle').textContent.trim()), 'Discovery');
    const drillThroughs = await page.$$eval(`${coverage} .coverage-drill-throughs a[href]`, links => links.map(link => ({
      href: link.href,
      count: Number(link.querySelector('strong').textContent.replaceAll(',', ''))
    })));
    assert.deepEqual(drillThroughs.map(({ href }) => {
      const { pathname, searchParams } = new URL(href);
      assert.equal(pathname, '/discovery-coverage');
      assert.equal(searchParams.get('discoveryView'), 'compliance');
      assert.equal(searchParams.get('network'), 'net-1');
      assert.equal(searchParams.get('securityDomain'), 'PROTECTED');
      assert.equal(searchParams.get('dataDate'), date);
      return JSON.parse(searchParams.get('discoveryFilters')).columns.compliant;
    }), [['Compliant', 'Not applicable'], ['Coverage gaps', 'Unknown'], ['Not applicable']]);
    const checks = await page.$eval(`${coverage} .coverage-summary`, node => ({
      percentage: node.querySelector('.network-risk-doughnut > span').textContent,
      counts: Array.from(node.querySelectorAll('.network-risk-coverage-detail li strong'),
        value => Number(value.textContent.replaceAll(',', ''))),
      required: node.querySelector('.network-risk-coverage header p').textContent
    }));
    const [detected, missing] = checks.counts;
    assert.equal(checks.required, `${(detected + missing).toLocaleString('en-AU')} required tool checks`);
    assert.equal(checks.percentage, `${Number((detected / (detected + missing) * 100).toFixed(1))}%`);
    const radar = await page.$eval(`${coverage} canvas`, node => ({ width: node.width, label: node.getAttribute('aria-label') }));
    assert(radar.width > 0 && radar.label.includes('100%'));
    const toolSearch = `${coverage} .coverage-tool-results input[type="search"]`;
    await page.type(toolSearch, 'Tenable');
    await page.waitForFunction(() => document.querySelectorAll('.coverage-explorer-radar .coverage-radar-tool').length === 1);
    assert.match(await page.$eval(`${coverage} canvas`, node => node.getAttribute('aria-label')), /Tenable/);
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.waitForFunction(label => document.querySelector('.coverage-explorer canvas')?.getAttribute('aria-label') === label, {}, radar.label);

    const coverageCsv = await download(page, directory, `${coverage} .endpoint-export`, `-${date}.csv`);
    assert(fs.readFileSync(coverageCsv, 'utf8').includes('Discovery tool'));

    const gapTrigger = `${coverage} .coverage-gap-link`;
    await page.waitForSelector(gapTrigger, { visible: true });
    await page.focus(gapTrigger);
    await page.keyboard.press('Enter');
    await page.waitForSelector(assetPanel);
    await page.waitForSelector(`${assetPanel} .device-drill-trigger`);
    assert(await page.$eval(assetPanel, (node, snapshot) => node.querySelector('.measure-scope-content > p').textContent.includes(snapshot), date));
    const gapCsv = await download(page, directory, `${assetPanel} .endpoint-export`, `-${date}.csv`);
    assert(fs.readFileSync(gapCsv, 'utf8').includes('Coverage compliance'));
    const columnFilter = `${assetPanel} .endpoint-column-trigger`;
    await page.locator(columnFilter).click();
    await page.waitForSelector(`${assetPanel} .endpoint-filter-popup`, { visible: true });
    await page.keyboard.press('Escape');
    await page.waitForSelector(`${assetPanel} .endpoint-filter-popup`, { hidden: true });
    assert(await page.$(assetPanel), 'Closing a column facet keeps tool details open');
    await page.keyboard.press('Escape');
    await page.waitForSelector(assetPanel, { hidden: true });
    await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), {}, gapTrigger);

    const gapsTile = `${coverage} .coverage-drill-throughs a:nth-child(2)`;
    await page.focus(gapsTile);
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${compliance} .discovery-compliance-results`);
    assert.equal(page.url(), drillThroughs[1].href);
    assert.equal(await page.$eval(`${compliance} .discovery-compliance-results .endpoint-toolbar h2 span`,
      node => Number(node.textContent.replaceAll(',', ''))), drillThroughs[1].count);

    await navigate('compliance', `system=sys-1&dataDate=${historicalDate}`);
    await page.waitForSelector(`${compliance} h1`);
    assert.equal(await page.$eval(`${compliance} .endpoint-total small`, node => node.textContent.trim()), `Snapshot · ${historicalDate}`);
    assert.equal(await page.$eval('a[aria-current="page"]', node =>
      node.closest('.workspace-nav-group').querySelector('.workspace-group-toggle').textContent.trim()), 'Discovery');
    const facets = `${compliance} [aria-label="Missing discovery tools summary chart"] button`;
    await page.locator(facets).click();
    await page.waitForSelector(`${facets}[aria-pressed="true"]`);
    assert(await page.$(`${compliance} .endpoint-active-filters`));
    const workbook = await download(page, directory, `${compliance} .endpoint-export`, ".xlsx");
    assert(path.basename(workbook).includes(historicalDate));
    assert.equal(fs.readFileSync(workbook).readUInt32LE(0), 0x04034b50);
    await page.waitForSelector('dialog.document-generation-dialog[open]', { hidden: true });

    const cmdbTrigger = `${compliance} .device-drill-trigger`;
    await openDeviceCmdb(page, cmdbTrigger);
    await page.waitForSelector('dialog.cmdb-scope-panel[open][data-load-state="ready"]');
    assert(await page.$eval('dialog.cmdb-scope-panel[open]', (node, snapshot) => node.textContent.includes(snapshot), historicalDate));
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog.cmdb-scope-panel[open]', { hidden: true });
    await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), {}, cmdbTrigger);

    if (artifacts) fs.mkdirSync(artifacts, { recursive: true });
    for (const view of ['tools', 'compliance']) {
      const selector = view === 'tools' ? coverage : compliance;
      if (artifacts) {
        await navigate(view, `network=net-1&securityDomain=PROTECTED&dataDate=${date}`);
        await page.screenshot({ path: path.join(artifacts, `discovery-${view}-desktop.png`) });
      }
      await page.setViewport({ width: 390, height: 844 });
      await navigate(view, `network=net-1&securityDomain=NONE&dataDate=${date}`);
      const sidebar = '[aria-label="Hide sidebar"]';
      if (await page.$(sidebar)) await page.locator(sidebar).click();
      await page.waitForFunction(() => document.querySelector('.workspace-sidebar').getBoundingClientRect().width <= 45);
      assert(await page.$eval(selector, node => node.scrollWidth <= node.clientWidth + 1), `${view} fits the narrow workspace`);
      assert(await page.$eval(`${selector} .endpoint-empty`, node => node.textContent.includes('No matching records')));
      if (view === 'tools') {
        assert.equal(await page.$eval(`${coverage} .network-risk-doughnut > span`, node => node.textContent), 'N/A');
        assert.equal(await page.$(`${coverage} canvas`), null);
      }
      if (artifacts) await page.screenshot({ path: path.join(artifacts, `discovery-${view}-mobile.png`) });
      await page.setViewport(desktop);
    }
  } finally {
    await client.detach();
    await page.setViewport(desktop);
  }
  console.log('Discovery coverage and compliance passed scopes, downloads, facets, keyboard focus and narrow layout.');
}
