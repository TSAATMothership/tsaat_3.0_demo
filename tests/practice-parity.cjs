'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const reference = process.env.TSAAT_REFERENCE_URL;
if (!reference || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(reference).hostname)) {
  throw Error('Set TSAAT_REFERENCE_URL to the local No-SQL application with its bundled sample data.');
}
const resultDir = path.join(root, 'build', 'practice-parity');
const guideUrl = pathToFileURL(path.join(root, 'guide/TSAAT-User-Guide.html')).href;
const manifest = require('../practice-lab/source-manifest.json');
const date = manifest.snapshots.at(-1).date;
const selectedScope = { network: 'net-1', dataDate: date };
fs.mkdirSync(resultDir, { recursive: true });

async function settle(page, title, href) {
  await page.locator('#workspace-navigation .workspace-nav-link').first().waitFor({state: 'attached'});
  await page.getByLabel('Active persona').and(page.locator(':enabled')).waitFor();
  if (href) {
    const url = new URL(href, reference);
    url.searchParams.sort();
    const key = encodeURIComponent(url.pathname + '?' + url.searchParams.toString());
    await page.locator('[data-route-ready-key="' + key + '"]').waitFor({state: 'attached', timeout: 45000});
  }
  if (title) {
    await page.waitForFunction(label =>
      document.querySelector('#workspace-navigation [aria-current="page"]')?.textContent.trim() === label, title);
    await page.locator('#workspace h1, #workspace-scope-title').first().waitFor();
  }
  await page.getByRole('progressbar', {name: 'Loading progress'}).waitFor({state: 'hidden'});
}

async function waitForPaint(page) {
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    await document.fonts.ready;
    // The reference app loads off-screen footer images lazily.
    const visible = Array.from(document.images).filter(img => {
      const {top, bottom, width, height} = img.getBoundingClientRect();
      return width && height && top < innerHeight && bottom > 0;
    });
    await Promise.all(visible.map(img => img.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function layout(page) {
  return page.evaluate(() => {
    const workspace = document.getElementById('workspace');
    const controls = 'h1,h2,h3,table,thead,button,input,select,canvas';
    const nodes = [
      document.querySelector('.workspace-header'),
      document.querySelector('.workspace-sidebar'),
      workspace,
      ...workspace.querySelectorAll(controls)
    ];
    for (const dialog of document.querySelectorAll('dialog[open]')) {
      nodes.push(dialog, ...dialog.querySelectorAll(controls));
    }
    return nodes.filter(node => node.getClientRects().length).map(node => {
      const {x, y, width, height} = node.getBoundingClientRect();
      const label = (node.getAttribute('aria-label') || node.innerText || '').trim().slice(0, 80);
      return [node.tagName, label, ...[x, y, width, height].map(value => Math.round(value * 10) / 10)];
    });
  });
}

async function comparePixels(decoder, original, replica) {
  return decoder.evaluate(async images => {
    async function decode(png) {
      const bytes = Uint8Array.from(atob(png), char => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
    const [left, right] = await Promise.all(images.map(decode));
    let altered = 0, pixelsOver16 = 0, maxChannelDelta = 0;
    for (let i = 0; i < left.data.length; i += 4) {
      const delta = Math.max(
        Math.abs(left.data[i] - right.data[i]),
        Math.abs(left.data[i + 1] - right.data[i + 1]),
        Math.abs(left.data[i + 2] - right.data[i + 2])
      );
      if (delta) altered++;
      if (delta > 16) pixelsOver16++;
      maxChannelDelta = Math.max(maxChannelDelta, delta);
    }
    return {altered, pixelsOver16, maxChannelDelta, total: left.width * left.height};
  }, [original.toString('base64'), replica.toString('base64')]);
}

async function compareState(source, lab, decoder, id, item) {
  const pages = [source, lab];
  await Promise.all(pages.map(waitForPaint));
  const [sourceLayout, labLayout] = await Promise.all(pages.map(layout));
  const takeScreenshots = () => Promise.all(pages.map(page => page.screenshot({animations: 'disabled', caret: 'hide'})));
  const [original, replica] = await takeScreenshots();
  const pixels = await comparePixels(decoder, original, replica);
  const match = JSON.stringify(sourceLayout) === JSON.stringify(labLayout);
  fs.writeFileSync(path.join(resultDir, id + '-source.png'), original);
  fs.writeFileSync(path.join(resultDir, id + '-lab.png'), replica);
  const layoutFile = path.join(resultDir, id + '-layout.json');
  if (match) fs.rmSync(layoutFile, {force: true});
  else fs.writeFileSync(layoutFile, JSON.stringify({source: sourceLayout, lab: labLayout}, null, 2));
  // Chrome can dither a gradient or resample artwork differently on first
  // paint, including in two source tabs. Keep the initial measurement and
  // check the same view again after a normal browser resize.
  let repainted = pixels;
  if (pixels.altered) {
    const {width, height} = source.viewportSize();
    for (const nextWidth of [width + 1, width]) {
      await Promise.all(pages.map(page => page.setViewportSize({width: nextWidth, height})));
      await Promise.all(pages.map(waitForPaint));
    }
    const [a, b] = await takeScreenshots();
    repainted = await comparePixels(decoder, a, b);
  }
  console.log(id, item.label, 'layout', match, 'different pixels', pixels.altered, 'after repaint', repainted.altered);
  return {id, ...item, match, ...pixels, repainted};
}

async function check() {
  const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', headless: true});
  const rows = [];
  try {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const context = await browser.newContext({
        viewport: {width, height}, reducedMotion: 'reduce', deviceScaleFactor: 1, locale: 'en-AU', timezoneId: 'Australia/Sydney'
      });
      const [source, guide, decoder] = await Promise.all([context.newPage(), context.newPage(), context.newPage()]);
      await Promise.all([source.goto(reference), guide.goto(guideUrl + '#practice')]);
      const [lab] = await Promise.all([context.waitForEvent('page'), guide.locator('#lab-launch button').click()]);
      // Compare the shared application layout. The lab-only footer and reset
      // control are exercised with the sidebar visible in the practice tests.
      await lab.locator('[data-practice-lab-footer]').waitFor();
      await lab.addStyleTag({content: '[data-practice-lab-footer] { display: none !important; }'});
      const pages = [source, lab];
      await settle(source);
      const items = await source.locator('#workspace-navigation .workspace-nav-link').evaluateAll(links =>
        links.map(link => ({label: link.textContent.trim(), href: link.pathname + link.search})));
      assert.equal(items.length, 16);
      const cases = [{label: 'Home', href: '/'}, items[0]];
      for (const item of items) {
        const url = new URL(item.href, reference);
        for (const [key, value] of Object.entries(selectedScope)) url.searchParams.set(key, value);
        cases.push({label: item.label, href: url.pathname + url.search});
      }

      for (const [index, item] of cases.entries()) {
        const id = width + '-' + String(index).padStart(2, '0');
        await Promise.all([
          source.goto(new URL(item.href, reference).href, {waitUntil: 'domcontentloaded'}),
          lab.evaluate(href => {
            history.replaceState(history.state, '', '#' + href);
            dispatchEvent(new HashChangeEvent('hashchange'));
          }, item.href)
        ]);
        await Promise.all(pages.map(async page => {
          try { await settle(page, index ? item.label : null, item.href); }
          catch (error) { throw Error('Unable to load ' + item.href + ' at ' + page.url(), {cause: error}); }
        }));
        rows.push(await compareState(source, lab, decoder, id, item));

        if (width === 390 && index >= 2) {
          await Promise.all(pages.map(page => page.getByRole('button', {name: 'Hide sidebar', exact: true}).click()));
          rows.push(await compareState(source, lab, decoder, id + '-closed', item));
          await Promise.all(pages.map(page => page.getByRole('button', {name: 'Show sidebar', exact: true}).click()));
        }
        if (width === 1440 && index >= 2 && item.label === 'End Point Explorer') {
          await Promise.all(pages.map(async page => {
            await page.locator('.device-drill-trigger[data-asset-id="srv-0005"]').click();
            await page.locator('.device-drill-menu:popover-open').getByRole('button', {name: 'CMDB', exact: true}).click();
          }));
          await Promise.all(pages.map(page =>
            page.locator('dialog[aria-busy="false"] .cmdb-record-link').first().waitFor({state: 'attached'})));
          // The external CMDB record is intentionally disabled only in the lab.
          await lab.locator('.cmdb-record-link[aria-disabled="true"]').first().waitFor({state:'attached'});
          rows.push(await compareState(source, lab, decoder, id + '-cmdb', item));
          await Promise.all(pages.map(page => page.keyboard.press('Escape')));
        }
      }
      await context.close();
    }
    fs.writeFileSync(path.join(resultDir, 'results.json'), JSON.stringify(rows, null, 2));
    assert.ok(rows.every(row => row.match), 'Rendered controls or layout differ. See build/practice-parity.');
    assert.ok(rows.every(row => row.pixelsOver16 / row.total < 0.001), 'Visible page differences. See build/practice-parity.');
    assert.ok(rows.every(row => row.repainted.pixelsOver16 / row.total < 0.001), 'A visible difference persists after repaint.');
  } finally {
    await browser.close();
  }
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

