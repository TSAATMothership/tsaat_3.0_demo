'use strict';

exports.scenes = [
  { captions: [
    'Open Risk Profile and choose Remediation Priorities.',
    'The total counts open findings for the selected network and snapshot.'
  ] },
  { captions: [
    'Column height shows workload. Each colour shows a severity within that priority.',
    'Here P1 has high-risk findings. P2 has thirty critical findings.'
  ] },
  { captions: [
    'Add Citadel Fusion Central to plan work across both networks.',
    'The chart updates. The P1 queue now contains thirty-two findings.'
  ] },
  { captions: [
    'Older bands sit lower. Bar length counts findings in each band.',
    'Select the oldest P1 bar to isolate thirty-one long-open findings.'
  ] }
];

exports.run = async ({ app, record, open, ready, caption, point, click, requireRows, assert }) => {
  const tab = app.getByRole('tab', { name: 'Remediation Priorities', exact: true });
  const chart = app.locator('.remediation-priorities');
  const scopeTotal = chart.locator('.remediation-priorities-heading p');
  const exactCounts = chart.getByRole('table', { name: 'Open findings by priority, severity and days open' });
  const p1AfterUpdate = chart.getByRole('link', { name: 'View 32 open P1 findings', exact: true });
  const oldestP1 = chart.getByRole('link', { name: /P1 .*181\+ days open .*31 findings$/ });

  await record(0, async at => {
    await at(0.5, () => open('Risk Profile', 'Cyber Security'));
    await at(3, () => click(tab));
    await at(6.5, () => caption(0, 1));
    assert.equal((await scopeTotal.innerText()).trim(), '213 open findings');
    await at(7, () => point(scopeTotal));
    await at(10, () => point(chart.locator('.remediation-priorities-rail')));
  });

  await record(1, async at => {
    await at(0.5, () => point(chart.getByRole('list', { name: 'Risk severity legend' })));
    await at(3, () => point(chart.getByRole('link', { name: 'View 30 open P2 findings with Critical Exposure severity' })));
    await at(6.5, () => caption(1, 1));
    await at(7, () => click(chart.locator('summary').filter({ hasText: 'View exact counts' })));
    const first = await requireRows(exactCounts);
    assert.match(await first.innerText(), /P1\s+17\s+High Risk 17/);
    const second = exactCounts.getByRole('row').filter({ has: app.getByRole('rowheader', { name: 'P2', exact: true }) });
    assert.match(await second.innerText(), /P2\s+30\s+Critical Exposure 30/);
    await at(8.5, () => point(second));
  });

  await record(2, async at => {
    await at(0.5, () => click(app.getByRole('button', { name: /^Managed Network/ })));
    await at(2, () => click(app.getByRole('checkbox', { name: 'Citadel Fusion Central', exact: true })));
    await at(4, () => click(app.getByRole('button', { name: 'Update Managed Network filter' })));
    await ready('Risk Profile');
    if (await tab.getAttribute('aria-selected') !== 'true') await click(tab);
    await at(6.5, () => caption(2, 1));
    assert.equal((await scopeTotal.innerText()).trim(), '435 open findings');
    await at(7, () => point(scopeTotal));
    await at(9, () => point(p1AfterUpdate));
  });

  await record(3, async at => {
    await at(0.5, () => point(chart.locator('.remediation-priorities-age-axis')));
    await at(3, () => point(oldestP1));
    await at(6.5, () => caption(3, 1));
    await at(7, () => click(oldestP1));
    await ready('Findings Register');
    const table = app.locator('#workspace table:visible').first();
    const first = await requireRows(table, 31);
    assert.equal(await table.locator('tbody tr').count(), 31);
    const query = new URL(app.url().split('#')[1], 'https://practice.invalid').searchParams;
    assert.equal(query.get('priority'), 'P1');
    assert.equal(query.get('durationMin'), '181');
    assert.equal(query.get('findingsTab'), 'open');
    assert.equal(query.get('network'), 'net-1,net-5');
    assert.equal(query.get('dataDate'), '2026-12-05');
    await at(9.5, () => point(first.getByRole('cell', { name: '191', exact: true })));
  });
};
