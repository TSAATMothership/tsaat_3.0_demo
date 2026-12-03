import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

const desktop = { width: 1600, height: 1000 };
const profile = ".network-risk-page";
const trend = "dialog.risk-trend-dialog[open]";
const details = "dialog.network-details-panel[open]";

async function waitForDownload(page, directory, button, suffix) {
  const before = new Set(fs.readdirSync(directory));
  await page.click(button);
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const found = fs.readdirSync(directory).find(name => !before.has(name) && name.endsWith(suffix));
    if (found) return fs.readFileSync(path.join(directory, found));
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Risk profile download did not complete: " + suffix);
}

export async function checkRiskProfiles(page, { base, date, historicalDate, artifacts, directory }) {
  fs.mkdirSync(directory, { recursive: true });
  if (artifacts) fs.mkdirSync(artifacts, { recursive: true });
  const client = await page.createCDPSession();
  await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
  async function navigate(url) {
    const response = await page.goto(new URL(url, base).href, { waitUntil: "networkidle0", timeout: 120000 });
    assert.equal(response.status(), 200, url);
    await page.waitForSelector("dialog.loading-modal[open]", { hidden: true });
    await page.waitForSelector(profile);
  }

  try {
    await page.setViewport(desktop);
    await navigate("/network-risk-profile?network=net-1&securityDomain=PROTECTED&dataDate=" + date);
    assert.equal(await page.$eval(profile + " h1", node => node.textContent), "Network Risk Profile");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), date);
    assert(await page.$eval(".network-risk-trend", node => node.width > 0 && node.height > 0));
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "network-risk-profile.png"), fullPage: true });
    const expand = "button[data-persona-popup='risk-trend']";
    await page.waitForFunction(selector => !document.querySelector(selector)?.disabled, {}, expand);
    await page.focus(expand);
    await page.keyboard.press("Enter");
    await page.waitForSelector(trend);
    await page.select(trend + " select", "30");
    const [startDate, endDate] = await page.$$eval(trend + " .risk-trend-range time", nodes => nodes.map(node => node.dateTime));
    assert.equal(endDate, date);
    assert.equal(Date.parse(endDate) - Date.parse(startDate), 29 * 86400000);
    assert.equal(await page.$eval(trend + " .risk-trend-readout time", node => node.dateTime), date);
    assert.equal(await page.$(trend + " input[type=range]"), null);
    assert((await page.$eval(trend + " canvas", node => node.getAttribute("aria-label"))).endsWith(date));
    await page.keyboard.press("Escape");
    await page.waitForSelector(trend, { hidden: true });
    assert(await page.$eval(expand, node => node === document.activeElement));

    assert.deepEqual(await page.$$eval("#network-risk-tab-profile, #network-risk-tab-heatmap", nodes => nodes.map(node => node.textContent)),
      ["Network Risk Profile", "Compliance Heatmap"]);
    assert.equal(await page.$("#network-risk-tab-explorer, #network-risk-panel-explorer"), null);
    const networkDetails = "#network-risk-details-button";
    await page.waitForFunction(selector => !document.querySelector(selector)?.disabled, {}, networkDetails);
    await page.focus(networkDetails);
    await page.keyboard.press("Enter");
    await page.waitForSelector(details);
    assert.match(await page.$eval(details + " h2", node => node.textContent), /Aegis Mesh North/);
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, {}, networkDetails);

    const quickDrillThroughs = '.network-risk-quick-drill-throughs[aria-labelledby="network-risk-quick-drill-throughs-title"]';
    assert.equal(await page.$eval(quickDrillThroughs + " > header > h2", node => node.textContent), "Quick Drill Throughs");
    const highlights = quickDrillThroughs + " .discovery-overview-metrics";
    const [critical, severe, ageing, gaps] = await page.$$eval(highlights + " a[href^='/']", nodes => nodes.map(node => node.href));
    const criticalTile = highlights + " a.tone-critical";
    assert.equal(await page.$eval(criticalTile + " > div > span", node => node.textContent), "Critical findings");
    assert.equal(await page.$eval(criticalTile, node => getComputedStyle(node).borderTopColor), "rgb(239, 68, 68)");
    assert.equal(await page.$eval(criticalTile, node => getComputedStyle(node).borderLeftColor),
      await page.$eval(highlights + " a.tone-amber", node => getComputedStyle(node).borderLeftColor));
    const severityCount = await page.$eval(".measures-severity-bars a[href*='severity=Critical+Exposure'] strong", node => node.textContent);
    assert.equal(await page.$eval(criticalTile + " > strong", node => node.textContent), severityCount);
    const criticalLink = new URL(critical), severeLink = new URL(severe), ageingLink = new URL(ageing), gapsLink = new URL(gaps);
    assert.equal(criticalLink.pathname, "/findings");
    assert.equal(criticalLink.searchParams.get("findingsTab"), "open");
    assert.deepEqual(criticalLink.searchParams.getAll("severity"), ["Critical Exposure"]);
    assert.equal(severeLink.pathname, "/findings");
    assert.equal(severeLink.searchParams.get("findingsTab"), "open");
    assert.equal(severeLink.searchParams.get("asOf"), date);
    assert.deepEqual(severeLink.searchParams.getAll("severity"), ["Critical Exposure", "High Risk"]);
    assert.equal(ageingLink.pathname, "/findings");
    assert.equal(ageingLink.searchParams.get("durationMin"), "91");
    assert.equal(ageingLink.searchParams.get("asOf"), date);
    assert.equal(gapsLink.pathname, "/discovery-coverage");
    assert.equal(gapsLink.searchParams.get("discoveryView"), "compliance");
    assert.deepEqual(JSON.parse(gapsLink.searchParams.get("discoveryFilters")).columns.compliant, ["Coverage gaps", "Unknown"]);
    for (const link of [criticalLink, severeLink, ageingLink, gapsLink]) {
      assert.equal(link.searchParams.get("network"), "net-1");
      assert.equal(link.searchParams.get("securityDomain"), "PROTECTED");
      assert.equal(link.searchParams.get("dataDate"), date);
    }

    const severeTile = highlights + " a.tone-amber";
    const severeCount = await page.$eval(severeTile + " > strong", node => node.textContent);
    await page.focus(severeTile);
    await page.keyboard.press("Enter");
    const severityFilter = '#finding-status-panel-open [aria-label="Clear Severity table filter"]';
    await page.waitForSelector(severityFilter);
    assert.match(await page.$eval(severityFilter, node => node.textContent), /2 selected/);
    assert.match(await page.$eval("#finding-status-panel-open [role=status]", node => node.textContent),
      new RegExp("^" + severeCount + " matching records"));
    const findingSeverities = await page.$$eval("#finding-status-panel-open tbody td:nth-child(3)", cells => cells.map(cell => cell.textContent));
    assert(findingSeverities.every(value => value === "Critical Exposure" || value === "High Risk"));

    const legacyNetwork = new URL("/networks/net-1?dataDate=" + date + "&securityDomain=PROTECTED", base);
    try {
      await page.goto(legacyNetwork.href, { waitUntil: "domcontentloaded", timeout: 120000 });
    } catch (error) {
      if (!String(error).includes("net::ERR_ABORTED")) throw error;
    }
    await page.waitForFunction(() => location.pathname === "/network-risk-profile");
    await page.waitForSelector(details);
    const query = new URL(page.url()).searchParams;
    assert.equal(query.get("networkDetails"), "net-1");
    assert.equal(query.get("securityDomain"), "PROTECTED");
    assert.equal(query.get("dataDate"), date);
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    assert.equal(await page.$eval("#network-risk-tab-profile", node => node.getAttribute("aria-selected")), "true");

    await page.focus("#network-risk-tab-profile");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.$eval("#network-risk-tab-heatmap", node => node.getAttribute("aria-selected")), "true");
    const grid = ".compliance-heatmap-viewport";
    await page.waitForSelector(grid, { visible: true });
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "network-risk-heatmap.png"), fullPage: true });
    const previous = await page.$eval(grid, node => node.getAttribute("aria-activedescendant"));
    await page.focus(grid);
    await page.keyboard.press("ArrowRight");
    assert.notEqual(await page.$eval(grid, node => node.getAttribute("aria-activedescendant")), previous);
    const cmdb = ".compliance-heatmap-detail [data-cmdb-asset-id]";
    await page.focus(cmdb);
    await page.keyboard.press("Enter");
    await page.waitForSelector("dialog.cmdb-scope-panel[open]");
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog.cmdb-scope-panel[open]", { hidden: true });
    assert(await page.$eval(cmdb, node => node === document.activeElement));

    await navigate("/systems/sys-1?dataDate=" + historicalDate + "&securityDomain=PROTECTED,UNKNOWN");
    await page.waitForSelector(details);
    assert.equal(await page.$eval(profile + " h1", node => node.textContent), "ICT System Risk Profile");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), historicalDate);
    assert.match(await page.$eval(details, node => node.textContent), /APP-ID/);
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "ict-system-risk-details.png"), fullPage: true });
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    const systemExplorer = "#ict-system-risk-tab-explorer";
    assert.equal(await page.$eval(systemExplorer, node => node.getAttribute("aria-selected")), "true");
    const csv = await waitForDownload(page, directory, "#ict-system-risk-panel-explorer .endpoint-export", "-" + historicalDate + ".csv");
    assert(csv.toString("utf8").includes("Falcon Ops Hub"));
    assert(csv.toString("utf8").includes("SPI compliance (%)"));
    const source = "button[data-document-source*='/api/systems/remediation-report']";
    const href = await page.$eval(source, node => node.dataset.documentSource);
    const response = await fetch(new URL(href, base));
    assert.equal(response.status, 200);
    const job = await response.json();
    assert.equal(job.kind, "pdf-risk-remediation");
    assert.equal(job.data.snapshotDate, historicalDate);
    assert.deepEqual(job.data.entities.map(entity => entity.name), ["Falcon Ops Hub"]);
    const report = await waitForDownload(page, directory, source, "-" + historicalDate + ".pdf");
    const pdf = await PDFDocument.load(report);
    assert.equal(pdf.getTitle(), "ICT System Scope Remediation Report");
    assert(pdf.getPageCount() >= 3);

    await page.setViewport({ width: 390, height: 844 });
    await navigate("/network-risk-profile?network=net-1&securityDomain=NONE&dataDate=" + historicalDate);
    await page.click("button[aria-label='Hide sidebar']");
    await page.waitForFunction(() => document.querySelector(".workspace-sidebar")?.getBoundingClientRect().width <= 45);
    assert.match(await page.$eval(profile, node => node.textContent), /No managed networks in this scope/);
    assert(await page.$eval(profile, node => node.scrollWidth <= node.clientWidth + 2));
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "risk-profile-narrow-empty.png"), fullPage: true });
  } finally {
    await page.setViewport(desktop);
    await client.detach();
  }
}
