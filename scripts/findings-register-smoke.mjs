import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkDeviceDrillThroughs, deviceMenu, openDeviceMenu } from "./device-drill-through-smoke.mjs";

const affectedDialog = 'dialog[aria-labelledby="finding-affected-ci"][open]';
const deviceTrigger = affectedDialog + " .device-drill-trigger";

async function readDownload(file) {
  const deadline = Date.now() + 45000;
  while (!fs.existsSync(file) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
  return fs.readFileSync(file);
}

async function checkAffectedCiTable(page, date, directory) {
  const filter = affectedDialog + ' button[aria-label="Filter Device Name"]';
  const search = affectedDialog + ' .endpoint-toolbar input[type="search"]';
  await page.waitForSelector(filter);
  assert.deepEqual(await page.$$eval(affectedDialog + " thead th", cells => cells.map(cell => cell.innerText.trim())),
    ["Device Name", "Device IP", "Device Model", "Last Discovered Date", "Asset Type"]);
  await page.type(search, "no-such-fixture-device");
  await page.waitForSelector(affectedDialog + " .endpoint-empty");
  assert(await page.$eval(affectedDialog + " .endpoint-export", button => button.disabled), "Empty results disable CSV export");
  await page.locator(affectedDialog + " .endpoint-clear-all").click();
  await page.select(affectedDialog + " .endpoint-pagination select", "25");
  await page.locator(filter).click();
  const facet = affectedDialog + ' [role="dialog"][aria-label="Filter Device Name"]';
  await page.locator(facet + ' input[type="checkbox"]').click();
  await page.keyboard.press("Escape");
  const deviceName = await page.$eval(deviceTrigger, button => button.firstChild.textContent.trim());
  fs.mkdirSync(directory, { recursive: true });
  const client = await page.createCDPSession();
  try {
    await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
    await page.locator(affectedDialog + " .endpoint-export:enabled").click();
    const csv = (await readDownload(path.join(directory, "finding-affected-ci.csv"))).toString("utf8").split("\r\n");
    assert.equal(csv.length, 2, "The CSV contains the selected CI");
    assert.equal(csv[0], '"Device Name","Device IP","Device Model","Last Discovered Date","Asset Type"');
    assert(csv[1].startsWith('"' + deviceName.replaceAll('"', '""') + '",'), "The CSV names the selected device");
  } finally {
    await client.detach();
  }
  await page.locator(affectedDialog + ' button[aria-label="Clear Device Name table filter"]').click();
  await checkDeviceDrillThroughs(page, deviceTrigger, date);
}

export async function checkFindingsRegister(page, { base, date, historicalDate, directory }) {
  const desktop = { width: 1600, height: 1000 };
  await page.setViewport(desktop);
  const route = `${base}/findings?network=net-1&dataDate=${date}`;
  assert.equal((await page.goto(`${route}&asOf=${historicalDate}`, { waitUntil: "networkidle0" })).status(), 200);
  assert.equal(await page.$("#findings-date"), null, "The register uses the header snapshot without a separate date input");
  await page.waitForSelector('button[aria-label="Filter SPI Name"]');
  await page.waitForSelector('button[aria-label="Filter SPI"]');
  await page.waitForSelector('button[aria-label="Filter Open Timestamp"]');
  await page.waitForSelector('button[aria-label="Filter Close Timestamp"]');
  const firstOpenRow = await page.$$eval("#finding-status-panel-open tbody tr:first-child td", cells => cells.map(cell => cell.innerText));
  assert.match(firstOpenRow[4], /UTC$/);
  assert.equal(firstOpenRow[5], "", "The register leaves the close timestamp blank for open findings");
  assert.match(firstOpenRow[6], /^\d+$/);
  const trigger = '#finding-status-panel-open button[data-persona-popup="affected-cis"]';
  await page.waitForSelector(`${trigger}:enabled`);
  await page.focus(trigger);
  await page.keyboard.press("Enter");
  await page.waitForSelector(affectedDialog);
  await checkAffectedCiTable(page, date, directory);
  await page.keyboard.press("Escape");
  await page.waitForSelector(affectedDialog, { hidden: true });
  assert(await page.$eval(trigger, button => button === document.activeElement), "Affected CIs returned focus");

  const spiNameTrigger = '#finding-status-panel-open button[data-persona-popup="measure-scope"]';
  const spiDetails = 'dialog[aria-labelledby="finding-spi-details-title"][open]';
  await page.waitForSelector(`${spiNameTrigger}:enabled`);
  const spiName = await page.$eval(spiNameTrigger, button => button.textContent);
  const spiCode = await page.$eval(trigger, button => button.textContent);
  await page.focus(spiNameTrigger);
  await page.keyboard.press("Enter");
  await page.waitForSelector(spiDetails);
  assert.equal(await page.$eval(`${spiDetails} h2`, heading => heading.textContent), `${spiCode}: ${spiName}`);
  assert.deepEqual(await page.$$eval(`${spiDetails} h3`, headings => headings.map(heading => heading.textContent).filter(
    value => ["Description", "Success measure", "Assessment rule", "Remediation actions", "Who to contact?"].includes(value))),
  ["Description", "Success measure", "Assessment rule", "Remediation actions", "Who to contact?"]);
  const isCentred = dialog => {
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    return Math.abs(left + right - document.documentElement.clientWidth) < 2 && Math.abs(top + bottom - innerHeight) < 2;
  };
  assert(await page.$eval(spiDetails, isCentred), "SPI details are centred on desktop");
  const spiLink = new URL(await page.$eval(`${spiDetails} .finding-spi-measures-link`, link => link.href));
  assert.equal(spiLink.searchParams.get("network"), "net-1");
  assert.equal(spiLink.searchParams.get("dataDate"), date);
  assert.deepEqual(JSON.parse(spiLink.searchParams.get("measureFilters")).columns.id, [spiCode.replace(" ", "-")]);
  await page.keyboard.press("Escape");
  await page.waitForSelector(spiDetails, { hidden: true });
  assert(await page.$eval(spiNameTrigger, button => button === document.activeElement), "SPI details returned focus");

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
  const unknownBar = '[aria-label="By Priority"] button[aria-label^="Unknown,"]';
  await page.waitForSelector(`${unknownBar}[aria-pressed="true"]`);
  await page.keyboard.press("Escape");
  const cells = await page.$$eval("#finding-status-panel-open tbody tr td:nth-child(3)", items => items.map(item => item.innerText));
  assert(cells.length > 0 && cells.every(value => value === "Unknown"), "The Unknown filter shows only unknown priorities");
  await page.locator('button[aria-label="Clear Priority table filter"]').click();
  await page.waitForSelector(`${unknownBar}[aria-pressed="false"]`);

  const openExport = `${base}/api/findings/export?network=net-1&dataDate=${date}`;
  const unknown = await (await fetch(openExport + "&priority=Unknown")).json();
  const legacy = await (await fetch(openExport + "&priority=90")).json();
  assert(unknown.findings.length > 0 && unknown.findings.every(finding => finding.priorityRank === 90));
  assert.deepEqual(legacy.findings, unknown.findings, "Existing priority links preserve their finding selection");

  const { findings: openFindings } = await (await fetch(openExport)).json();
  assert(openFindings.every(finding => finding.openTimestamp === finding.timestamp && finding.closeTimestamp === null &&
    finding.durationDays === Math.floor(Date.parse(date) / 86_400_000) - Math.floor(Date.parse(finding.timestamp) / 86_400_000)));
  for (const chart of ["By Severity", "By Priority", "Days Open"]) {
    const counts = await page.$$eval(`[aria-label="${chart}"] .findings-summary-bars strong`,
      bars => bars.map(bar => Number(bar.textContent.replaceAll(",", ""))));
    assert.equal(counts.reduce((sum, count) => sum + count, 0), openFindings.length, `${chart} accounts for all scoped open findings`);
  }
  const duration = finding => Math.floor(Date.parse(date) / 86_400_000) - Math.floor(Date.parse(finding.timestamp) / 86_400_000);
  const recent = openFindings.find(finding => duration(finding) <= 30);
  assert(recent, "Fixture includes a finding in the 0–30 day band");
  const severityBar = `[aria-label="By Severity"] button[aria-label^="${recent.severity},"]`;
  await page.focus(severityBar);
  await page.keyboard.press("Enter");
  await page.waitForSelector(`${severityBar}[aria-pressed="true"]`);
  const durationBar = '[aria-label="Days Open"] button[aria-label^="0–30 days,"]';
  await page.locator(durationBar).click();
  await page.waitForSelector(`${durationBar}[aria-pressed="true"]`);
  await page.waitForSelector('button[aria-label="Clear Severity table filter"]');
  await page.waitForSelector('button[aria-label="Clear Duration range filter"]');
  const matchingCount = openFindings.filter(finding => finding.severity === recent.severity && duration(finding) <= 30).length;
  await page.waitForFunction(count => document.querySelector('#finding-status-panel-open .endpoint-toolbar [role="status"]')
    ?.textContent?.startsWith(`${count.toLocaleString("en-AU")} matching records`), {}, matchingCount);
  await page.locator(durationBar).click();
  await page.waitForSelector('button[aria-label="Clear Duration range filter"]', { hidden: true });
  await page.locator('button[aria-label="Clear Severity table filter"]').click();
  await page.waitForSelector(`${severityBar}[aria-pressed="false"]`);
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
  assert.equal(new URL(page.url()).searchParams.get("asOf"), null);
  assert(await page.$eval(tab, button => button === document.activeElement), "Findings tabs retained keyboard focus");
  const query = `network=net-1&dataDate=${date}&findingsTab=closed`;
  const exported = await (await fetch(`${base}/api/findings/export?${query}`)).json();
  assert(exported.findings.length > 0);
  assert(exported.findings.every(finding => finding.openTimestamp === finding.timestamp && finding.closeTimestamp === finding.closedTimestamp &&
    finding.durationDays === Math.floor((Date.parse(finding.closedTimestamp) - Date.parse(finding.timestamp)) / 86_400_000)));
  const closedRange = await (await fetch(`${base}/api/findings/export?${query}&durationMin=${exported.findings[0].durationDays}&durationMax=${exported.findings[0].durationDays}`)).json();
  assert.deepEqual(closedRange.findings, exported.findings.filter(finding => finding.durationDays === exported.findings[0].durationDays));
  const csv = await (await fetch(`${base}/api/findings/export?${query}&format=csv`)).text();
  assert.match(csv.split("\r\n")[0], /"openTimestamp","closeTimestamp","durationDays"$/);
  const firstClosedRow = await page.$$eval("#finding-status-panel-closed tbody tr:first-child td", cells => cells.map(cell => cell.innerText));
  assert.match(firstClosedRow[4], /UTC$/);
  assert.match(firstClosedRow[5], /UTC$/);
  assert.equal(Number(firstClosedRow[6]), exported.findings[0].durationDays);
  await page.waitForFunction(count => document.querySelector(".findings-summary")?.textContent?.includes(
    `${count.toLocaleString("en-AU")} closed finding`), {}, exported.findings.length);
  const closedDurationBands = [[0, 30], [31, 60], [61, 90], [91, 180], [181, Infinity]];
  const closedBarCounts = await page.$$eval('[aria-label="Days Open"] .findings-summary-bars strong',
    bars => bars.map(bar => Number(bar.textContent.replaceAll(",", ""))));
  assert.deepEqual(closedBarCounts, closedDurationBands.map(([min, max]) =>
    exported.findings.filter(finding => finding.durationDays >= min && finding.durationDays <= max).length));
  await page.focus(durationBar);
  await page.keyboard.press("Enter");
  await page.waitForSelector(`${durationBar}[aria-pressed="true"]`);
  await page.waitForSelector('button[aria-label="Clear Duration range filter"]');
  await page.waitForFunction(count => document.querySelector('#finding-status-panel-closed .endpoint-toolbar [role="status"]')
    ?.textContent?.startsWith(`${count.toLocaleString("en-AU")} matching records`), {}, closedBarCounts[0]);
  await page.locator('button[aria-label="Clear Duration range filter"]').click();
  await page.waitForSelector(`${durationBar}[aria-pressed="false"]`);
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
    await page.locator(unknownBar).click();
    await page.waitForSelector(`${unknownBar}[aria-pressed="true"]`);
    const exportRequest = page.waitForRequest(request => request.method() === "POST" && request.url().endsWith("/api/findings/export"));
    await page.locator("#finding-status-panel-closed .endpoint-export:enabled").click();
    const exportBody = await (await exportRequest).fetchPostData();
    assert(exportBody, "Excel export sends the filtered finding IDs");
    const { asOf, scope, findingIds: exportedIds } = JSON.parse(exportBody);
    assert.equal(asOf, date, "The workbook uses the header snapshot date");
    assert.equal(scope.dataDate, date);
    assert.deepEqual([...exportedIds].sort(), exported.findings.filter(finding => finding.priorityRank === 90).map(finding => finding.id).sort(),
      "Chart filtering also limits Excel to the matching findings");
    const file = path.join(directory, `dct-findings-${date}.xlsx`);
    const bytes = await readDownload(file);
    assert.equal(bytes.readUInt32LE(0), 0x04034b50);
    assert(bytes.includes(Buffer.from("Affected CIs")), "Workbook includes the Affected CIs sheet");
    assert(bytes.includes(Buffer.from("Open Timestamp (UTC)")));
    assert(bytes.includes(Buffer.from("Close Timestamp (UTC)")));
    const firstExported = exported.findings.find(finding => finding.id === exportedIds[0]);
    assert.match(bytes.toString(), /<c r="H2" s="2"><v>[\d.]+<\/v><\/c>/, "The close timestamp is an Excel datetime");
    assert(bytes.includes(Buffer.from(`<c r="I2"><v>${firstExported.durationDays}</v></c>`)), "Excel contains the elapsed duration");
    assert(bytes.includes(Buffer.from(">Unknown</t>")), "Workbook shows the Unknown priority label");
    assert(!bytes.includes(Buffer.from(">90</v></c><c r=\"C")), "Workbook priority cells use display labels");
  } finally {
    await client.detach();
  }
  await page.setViewport({ width: 390, height: 844 });
  const spiId = openFindings[0].spiId;
  await page.goto(`${route}&spi=${spiId}`, { waitUntil: "networkidle0" });
  await page.waitForSelector('button[aria-label="Clear SPI table filter"]');
  const spiCodes = await page.$$eval("#finding-status-panel-open .findings-spi-code button", items => items.map(item => item.textContent));
  assert(spiCodes.length > 0 && spiCodes.every(code => code === `SPI ${spiId}`), "The SPI drill-through filters by code");
  assert(await page.$eval(".findings-summary-grid", grid => grid.scrollWidth === grid.clientWidth &&
    grid.getBoundingClientRect().right <= document.documentElement.clientWidth), "The summary charts fit a narrow viewport");
  const hideSidebar = 'button[aria-label="Hide sidebar"]';
  if (await page.$(hideSidebar)) await page.locator(hideSidebar).click();
  await page.waitForFunction(() => document.querySelector(".workspace-sidebar")?.getBoundingClientRect().width <= 45);
  await page.locator(trigger).click();
  await page.waitForSelector(affectedDialog);
  await page.$eval(affectedDialog, panel => Promise.all(panel.getAnimations().map(animation => animation.finished)));
  await openDeviceMenu(page, deviceTrigger);
  for (const size of [{ width: 390, height: 844 }, { width: 1024, height: 600 }, desktop]) {
    await page.setViewport(size);
    assert(await page.$eval(deviceMenu, menu => {
      const bounds = menu.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight;
    }), "Device actions fit the " + size.width + "x" + size.height + " viewport");
    assert(await page.$eval(affectedDialog + " .endpoint-table-scroll", panel =>
      panel.scrollWidth <= panel.clientWidth + 1), "The affected CI table fits the panel width");
  }
  await page.setViewport({ width: 390, height: 844 });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForSelector(affectedDialog, { hidden: true });
  await page.locator(`${spiNameTrigger}:enabled`).click();
  await page.waitForSelector(spiDetails);
  assert(await page.$eval(spiDetails, isCentred), "SPI details are centred on a narrow viewport");
  assert(await page.$eval(spiDetails, dialog => dialog.getBoundingClientRect().width < document.documentElement.clientWidth &&
    dialog.querySelector(".finding-spi-details-body").scrollHeight > dialog.querySelector(".finding-spi-details-body").clientHeight),
  "SPI details fit a narrow viewport with a scrollable body");
  await page.locator(`${spiDetails} header button`).click();
  await page.waitForSelector(spiDetails, { hidden: true });
  await page.goto(`${base}/findings?network=net-1&dataDate=${historicalDate}`, { waitUntil: "networkidle0" });
  const history = await (await fetch(`${base}/api/findings/export?network=net-1&dataDate=${historicalDate}`)).json();
  assert(history.findings.length > 0);
  const historicalDuration = await page.$eval("#finding-status-panel-open tbody tr:first-child td:nth-child(7)", cell => Number(cell.lastChild.textContent));
  assert.equal(historicalDuration, history.findings[0].durationDays, "Historical duration uses the snapshot date");
  const old = `${base}/findings?system=sys-1&securityDomain=NONE&dataDate=${historicalDate}`;
  assert.equal((await page.goto(old, { waitUntil: "networkidle0" })).status(), 200);
  if (await page.$(hideSidebar)) await page.locator(hideSidebar).click();
  await page.waitForSelector("h1");
  assert.match(await page.$eval("main", main => main.textContent), /No findings are available/);
  assert.equal(await page.$("#findings-date"), null);
  await page.setViewport(desktop);
}
