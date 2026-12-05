import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

export async function checkFindingsRegister(page, { base, date, historicalDate, directory }) {
  const desktop = { width: 1600, height: 1000 };
  await page.setViewport(desktop);
  const route = `${base}/findings?network=net-1&dataDate=${date}`;
  assert.equal((await page.goto(route, { waitUntil: "networkidle0" })).status(), 200);
  const trigger = '#finding-status-panel-open button[data-persona-popup="affected-cis"]';
  await page.waitForSelector(`${trigger}:enabled`);
  await page.focus(trigger);
  await page.keyboard.press("Enter");
  const dialog = 'dialog[aria-labelledby="finding-affected-ci"][open]';
  await page.waitForSelector(dialog);
  await page.locator(`${dialog} button[data-cmdb-asset-id]`).click();
  await page.waitForSelector("dialog.cmdb-scope-panel[open]");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog.cmdb-scope-panel[open]", { hidden: true });
  await page.keyboard.press("Escape");
  await page.waitForSelector(dialog, { hidden: true });
  assert(await page.$eval(trigger, button => button === document.activeElement), "Affected CIs returned focus");

  const priorityFilter = 'button[aria-label="Filter Priority"]';
  const priorityDialog = '[role="dialog"][aria-label="Filter Priority"]';
  await page.focus(priorityFilter);
  await page.keyboard.press("Enter");
  await page.waitForSelector(priorityDialog);
  const options = await page.$$eval(`${priorityDialog} .endpoint-filter-values label span`, labels => labels.map(label => label.textContent));
  assert(options.includes("Unknown") && options.every(label => /^(P[1-7]|Unknown)$/.test(label)),
    "Priority filter groups the legacy data gap under Unknown");
  await page.type(`${priorityDialog} input[type="search"]`, "Unknown");
  const unknownOption = `${priorityDialog} label:has(span[title="Unknown"]) input[type="checkbox"]`;
  await page.waitForSelector(unknownOption);
  await page.focus(unknownOption);
  await page.keyboard.press("Space");
  await page.waitForSelector('button[aria-label="Clear Priority table filter"]');
  await page.keyboard.press("Escape");
  const cells = await page.$$eval("#finding-status-panel-open tbody tr td:nth-child(2)", items => items.map(item => item.textContent));
  assert(cells.length > 0 && cells.every(value => value === "Unknown"), "The Unknown filter shows only unknown priorities");
  await page.locator('button[aria-label="Clear Priority table filter"]').click();

  const openExport = `${base}/api/findings/export?network=net-1&dataDate=${date}`;
  const unknown = await (await fetch(openExport + "&priority=Unknown")).json();
  const legacy = await (await fetch(openExport + "&priority=90")).json();
  assert(unknown.findings.length > 0 && unknown.findings.every(finding => finding.priorityRank === 90));
  assert.deepEqual(legacy.findings, unknown.findings, "Existing priority links preserve their finding selection");

  const { findings: openFindings } = await (await fetch(openExport)).json();
  const isOverdue = finding => Math.floor(Date.parse(date) / 86_400_000) -
    Math.floor(Date.parse(finding.timestamp) / 86_400_000) >= 91;
  const overdue = openFindings.filter(isOverdue);
  const ageFiltered = await (await fetch(openExport + "&durationMin=91")).json();
  assert.deepEqual(ageFiltered.findings, overdue, "Overdue export matches the register's inclusive lower bound");
  const severityParams = new URLSearchParams([["severity", "Critical Exposure"], ["severity", "High Risk"]]);
  const severe = await (await fetch(openExport + "&" + severityParams)).json();
  assert.deepEqual(severe.findings, openFindings.filter(row => severityParams.getAll("severity").includes(row.severity)));
  if (overdue.length) {
    const row = overdue[0];
    const details = new URLSearchParams({ network: "net-1", dataDate: date, durationMin: "91",
      drillthroughSpiId: String(row.spiId), drillthroughTitle: row.title });
    const result = await (await fetch(`${base}/api/findings/asset-details?${details}`)).json();
    assert.equal(result.relatedFindingsCount, overdue.filter(item => item.spiId === row.spiId && item.title === row.title).length);
  }

  const tab = "#finding-status-tab-closed";
  await page.focus("#finding-status-tab-open");
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(`${tab}[aria-selected="true"]`);
  assert(await page.$eval(tab, button => button === document.activeElement), "Findings tabs retained keyboard focus");
  const query = `network=net-1&dataDate=${date}&findingsTab=closed`;
  const exported = await (await fetch(`${base}/api/findings/export?${query}`)).json();
  assert(exported.findings.length > 0);
  const finding = exported.findings[0];
  const selection = { scope: { network: ["net-1"], system: [], dataDate: date }, asOf: date, status: "closed", findingIds: [finding.id] };
  const reject = await fetch(`${base}/api/findings/export`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...selection, scope: { ...selection.scope, securityDomain: "NONE" } })
  });
  assert.equal(reject.status, 409, "An out-of-scope export selection is rejected");

  fs.mkdirSync(directory, { recursive: true });
  const client = await page.createCDPSession();
  try {
    await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
    await page.locator("#finding-status-panel-closed .endpoint-export:enabled").click();
    const file = path.join(directory, `dct-findings-${date}.xlsx`);
    const deadline = Date.now() + 45000;
    while (!fs.existsSync(file) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.readUInt32LE(0), 0x04034b50);
    assert(bytes.includes(Buffer.from("Affected CIs")), "Workbook includes the Affected CIs sheet");
    assert(bytes.includes(Buffer.from(">Unknown</t>")), "Workbook shows the Unknown priority label");
    assert(!bytes.includes(Buffer.from(">90</v></c><c r=\"C")), "Workbook priority cells use display labels");
  } finally {
    await client.detach();
  }
  await page.setViewport({ width: 390, height: 844 });
  const old = `${base}/findings?system=sys-1&securityDomain=NONE&dataDate=${historicalDate}`;
  assert.equal((await page.goto(old, { waitUntil: "networkidle0" })).status(), 200);
  await page.locator('button[aria-label="Hide sidebar"]').click();
  await page.waitForSelector("h1");
  assert.match(await page.$eval("main", main => main.textContent), /No findings are available/);
  assert.equal(await page.$eval("#findings-date", input => input.max), historicalDate);
  await page.setViewport(desktop);
}
