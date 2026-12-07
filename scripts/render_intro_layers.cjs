'use strict';

// Rasterize the guide's own SVG pieces so the title animation can move them independently.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function render() {
  const output = process.argv[2];
  const art = fs.readFileSync(path.join(__dirname, '../assets/terrain.svg'), 'utf8');
  const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 840, height: 462}, deviceScaleFactor: 1, offline: true});
    await page.setContent('<style>html,body{margin:0;background:transparent}svg{display:block;width:100%;height:100%}</style>' + art);
    for (const part of ['grid', 'layer-bottom', 'layer-middle', 'layer-top']) {
      await page.locator('svg').evaluate((svg, name) => {
        for (const node of svg.children) {
          if (node.tagName !== 'defs') node.style.display = node.classList.contains('terrain-' + name) ? '' : 'none';
        }
      }, part);
      await page.screenshot({path: path.join(output, part + '.png'), omitBackground: true});
    }
  } finally {
    await browser.close();
  }
}
render().catch(error => { console.error(error); process.exitCode = 1; });
