'use strict';
const assert = require('node:assert/strict');

async function checkSpiDetailLayout(app, stacked) {
  const detail = app.locator('#measure-detail-SPI-1');
  const { sections, table } = await detail.evaluate(row => {
    const bounds = element => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const breakdown = row.querySelector('.measures-ci-breakdown');
    const sections = [...row.querySelectorAll('h3')].filter(heading => !breakdown.contains(heading))
      .map(heading => ({ title: heading.textContent.trim(), ...bounds(heading.parentElement) }));
    return { sections, table: bounds(breakdown) };
  });
  assert.deepEqual(sections.map(section => section.title),
    ['Description', 'Remediation actions', 'Success measure', 'Who to contact?']);
  for (const [index, section] of sections.entries()) {
    assert.ok(Math.abs(section.left - sections[0].left) <= 2, 'SPI text sections share a left edge');
    if (index) assert.ok(section.top >= sections[index - 1].bottom - 1, 'SPI text sections stack vertically');
  }
  if (stacked) {
    assert.ok(table.top >= sections.at(-1).bottom - 1, 'Narrow SPI breakdown follows the text');
  } else {
    assert.ok(sections.every(section => table.left >= section.right - 1), 'Desktop breakdown sits on the right');
    assert.ok(table.top < sections[0].bottom, 'Desktop breakdown starts alongside the description');
  }
}

async function checkSpiBreakdowns(app, context) {
  const previousViewport = app.viewportSize();
  try {
    await app.setViewportSize({ width: 1440, height: 1000 });
    await checkSpiDetailLayout(app, false);
    await app.setViewportSize({ width: 390, height: 844 });
    await checkSpiDetailLayout(app, true);
  } finally {
    await app.setViewportSize(previousViewport);
  }

  const breakdowns = app.locator('.measures-ci-breakdown table');
  const counts = await breakdowns.evaluateAll(tables => tables.map(table => {
    const outcomes = row => Array.from(row.querySelectorAll('td a'), link =>
      Number(link.textContent.replace(/[\s,↗]/g, '')));
    return {
      headers: [...table.tHead.rows[0].cells].map(cell => cell.textContent.trim()),
      groups: [...table.tBodies[0].rows].map(outcomes),
      totalLabel: table.tFoot.rows[0].cells[0].textContent.trim(),
      totals: outcomes(table.tFoot.rows[0])
    };
  }));
  assert.ok(counts.length > 0);
  for (const { headers, groups, totalLabel, totals } of counts) {
    assert.deepEqual(headers, ['CI type', 'Compliant', 'Non-compliant', 'Unknown']);
    assert.equal(totalLabel, 'Total');
    assert.deepEqual(totals, [0, 1, 2].map(i => groups.reduce((sum, row) => sum + row[i], 0)));
  }
  const table = app.locator('#measure-detail-SPI-1 .measures-ci-breakdown table');
  const parent = app.url();
  const scope = new URLSearchParams(new URL(parent).hash.split('?')[1]);
  for (const [region, status] of [['tbody', 'compliant'], ['tfoot', 'nonCompliant']]) {
    const link = table.locator(region+' a[href*="assessmentStatus='+status+'"]').first();
    const target = await link.getAttribute('href');
    const query = new URLSearchParams(target.split('?')[1]);
    assert.equal(query.get('assessment'), 'spi');
    assert.equal(query.get('indicatorId'), 'SPI-1');
    assert.equal(query.has('assetGroup'), region === 'tbody');
    for (const key of ['dataDate', 'network', 'system', 'securityDomain']) {
      assert.deepEqual(query.getAll(key), scope.getAll(key));
    }
    const expected = Number((await link.textContent()).replace(/[\s,↗]/g, ''));
    const [child] = await Promise.all([context.waitForEvent('page'), link.press('Enter')]);
    try {
      await child.getByRole('heading', { name: 'End Point Explorer', exact: true }).waitFor();
      await child.locator('[aria-label="Assessment filter"]').waitFor();
      assert.equal(new URL(child.url()).hash, target);
      assert.equal(Number((await child.locator('.endpoint-total strong').innerText()).replaceAll(',', '')), expected);
      assert.equal(await child.getByLabel('Active persona').inputValue(), await app.getByLabel('Active persona').inputValue());
    } finally {
      await child.close();
    }
    assert.equal(app.url(), parent);
  }
}

module.exports = { checkSpiBreakdowns };
