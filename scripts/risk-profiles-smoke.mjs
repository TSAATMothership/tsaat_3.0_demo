import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

const desktop = { width: 1600, height: 1000 };
const profile = ".network-risk-page";
const trend = "dialog.risk-trend-dialog[open]";
const details = "dialog.network-details-panel[open]";
const networksInScope = '[aria-label="Networks in scope results"]';
const systemsInScope = '[aria-label="ICT systems in scope results"]';
const networkDetails = networksInScope + ' button[data-persona-popup="network-details"]';
const systemDetails = systemsInScope + ' button[data-persona-popup="ict-system-details"]';
const overviewColumns = ".network-risk-overview-grid > .network-risk-overview-column";
const overviewHeadings = [
  ["Posture & coverage", "Open findings by severity", "Findings by Duration"],
  ["Critical & high findings over time", "Discovery tool coverage"]
];
const quickDrillThroughs = '.network-risk-quick-drill-throughs[aria-labelledby="network-risk-quick-drill-throughs-title"]';
const highlights = quickDrillThroughs + " .discovery-overview-metrics";
const toolCoverage = ".network-risk-tool-coverage";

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

export async function checkRemediationPriorities(page, { base, date, historicalDate, artifacts }) {
  const chart = ".remediation-priorities";
  const labels = chart + " .remediation-priorities-rank";
  const bars = chart + " .remediation-priorities-count-bar";
  const stacks = bars + " .remediation-priorities-severity-stack";
  const histogram = chart + " .remediation-priorities-age-bars rect";
  const viewport = chart + " .remediation-priorities-scroll";
  const rail = chart + " .remediation-priorities-rail-track";
  const priorityOrder = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "Unknown"];

  try {
    await page.setViewport(desktop);
    for (const [prefix, pathname, scope, snapshot] of [
      ["network-risk", "/network-risk-profile", "network=net-1", date],
      ["ict-system-risk", "/network-risk-profile", "system=sys-1", historicalDate]
    ]) {
      const url = `${base}${pathname}?${scope}&dataDate=${snapshot}`;
      assert.equal((await page.goto(url, { waitUntil: "networkidle0" })).status(), 200);
      const tab = `#${prefix}-tab-remediation-priorities`;
      const profileTab = `#${prefix}-tab-profile`;
      const profileNote = await page.$eval("#network-risk-severity-title", node => node.closest("section").querySelector("p").textContent);
      const expectedTotal = Number(profileNote.match(/^[\d,]+/)[0].replaceAll(",", ""));
      await page.focus(profileTab);
      await page.keyboard.press("ArrowRight");
      await page.waitForSelector(`${tab}[aria-selected="true"]`);
      assert(await page.$eval(tab, node => node === document.activeElement));
      await page.waitForSelector(histogram);
      assert.deepEqual(await page.$$eval(labels, nodes => nodes.map(node => node.textContent)), priorityOrder);
      assert.equal(await page.$eval(rail, node => getComputedStyle(node, "::after").animationName), "remediation-priorities-rail-pulse");
      const counts = await page.$$eval(bars, nodes => nodes.map(node => ({
        label: node.dataset.priority, count: Number(node.querySelector("strong").textContent.replaceAll(",", "")),
        segments: node.querySelectorAll(".remediation-priorities-severity-stack > a").length
      })));
      assert(counts.length > 0 && counts.length < priorityOrder.length, "Empty priorities omit the finding bar");
      assert(counts.every(row => row.count > 0 && row.segments > 0));
      assert.equal(counts.reduce((sum, row) => sum + row.count, 0), expectedTotal);
      assert.deepEqual(await page.$$eval(chart + " .remediation-priorities-age-axis > span",
        nodes => nodes.map(node => node.textContent.replaceAll("–", "-"))),
      ["0-7", "8-15", "16-30", "31-60", "61-90", "91-180", "181+"]);
      assert(await page.$eval(chart + " .remediation-priorities-rule[data-highlighted]", guide => {
        const style = getComputedStyle(guide);
        return guide.style.top === "50%" && style.borderTopColor === "rgb(239, 68, 68)" &&
          style.pointerEvents === "none" && Math.abs(guide.clientWidth - guide.parentElement.clientWidth) <= 1;
      }));
      await page.waitForFunction(selector => {
        const plot = document.querySelector(selector);
        return [...plot.querySelectorAll("svg")].every(svg => Math.abs(svg.clientHeight - plot.clientHeight) <= 1);
      }, {}, chart + " .remediation-priorities-ages");
      assert.notEqual(await page.$eval(stacks, node => getComputedStyle(node).animationName), "none");
      assert.equal(new URL(page.url()).searchParams.get("riskView"), "remediation-priorities");
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector(`${tab}[aria-selected="true"]`);
      assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), snapshot);
      assert.notEqual(await page.$eval(stacks, node => getComputedStyle(node).animationName), "none");
      if (artifacts) {
        await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations().every(animation => animation.playState === "finished"),
          {}, chart + " .remediation-priorities-age-column:last-child svg");
        await page.screenshot({ path: path.join(artifacts, `${prefix}-remediation-priorities.png`), fullPage: true });
      }
      const chartUrl = page.url();
      const ageLinks = await page.$$eval(chart + " .remediation-priorities-age-bars a[href]", nodes => nodes.map(node => ({
        href: node.getAttribute("href"), band: node.querySelector("rect").dataset.ageBand
      })));
      for (const { href, band } of ageLinks) {
        const { searchParams } = new URL(href, chartUrl);
        const [min, max] = band.replace("+", "").split("–");
        assert.equal(searchParams.get("durationMin"), min);
        assert.equal(searchParams.get("durationMax"), max ?? null);
      }
      for (const selector of [stacks + " a[href]", chart + " .remediation-priorities-age-bars a[href]"]) {
        const href = await page.$eval(selector, node => node.getAttribute("href"));
        const { searchParams } = new URL(href, chartUrl);
        const [scopeKey, scopeId] = scope.split("=");
        assert.equal(searchParams.get(scopeKey), scopeId);
        assert.equal(searchParams.get("dataDate"), snapshot);
        assert.equal(searchParams.get("asOf"), null);
        assert(await page.$eval(selector, node => { node.focus(); return document.activeElement === node; }));
        await page.keyboard.press("Enter");
        await page.waitForFunction(expected => location.pathname === "/findings" &&
          new URLSearchParams(location.search).toString() === expected, {}, searchParams.toString());
        await page.waitForSelector('button[aria-label="Clear Priority table filter"]');
        await page.waitForSelector("#finding-status-panel-open tbody tr td:nth-child(3)");
        const rows = await page.$$eval("#finding-status-panel-open tbody tr", nodes =>
          nodes.filter(node => node.cells.length > 1).map(node => Array.from(node.cells, cell => cell.innerText)));
        assert(rows.length > 0 && rows.every(row => row[2] === searchParams.get("priority")), href);
        const severity = searchParams.get("severity");
        if (severity) assert(rows.every(row => row[3] === severity));
        if (searchParams.has("durationMin")) {
          const min = Number(searchParams.get("durationMin"));
          const max = searchParams.has("durationMax") ? Number(searchParams.get("durationMax")) : Infinity;
          assert(rows.every(row => Number(row[6]) >= min && Number(row[6]) <= max));
        }
        await page.goto(chartUrl, { waitUntil: "networkidle0" });
      }

      if (prefix === "network-risk") {
        await page.$eval('[aria-label="Data date"]', (input, selectedDate) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, selectedDate);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, historicalDate);
        await page.waitForFunction(selectedDate => document.querySelector(".discovery-overview-snapshot strong")?.textContent === selectedDate, {}, historicalDate);
        assert.equal(await page.$eval(tab, node => node.getAttribute("aria-selected")), "true");
        assert.deepEqual(await page.$$eval(labels, nodes => nodes.map(node => node.textContent)), priorityOrder);
      }
    }

    await page.setViewport({ width: 390, height: 844 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(`${base}/network-risk-profile?network=net-1&dataDate=${date}&riskView=remediation-priorities`, { waitUntil: "networkidle0" });
    if (await page.$('button[aria-label="Hide sidebar"]')) {
      await page.click('button[aria-label="Hide sidebar"]');
      await page.waitForFunction(() => document.querySelector(".workspace-sidebar")?.getBoundingClientRect().width <= 45);
    }
    assert.equal(await page.$eval(stacks, node => getComputedStyle(node).animationName), "none");
    assert.equal(await page.$eval(rail, node => getComputedStyle(node, "::after").animationName), "none");
    assert(await page.$eval(viewport, node => node.scrollWidth <= node.clientWidth + 1), "All priority lanes fit the narrow workspace");
    assert(await page.$eval(profile, node => node.scrollWidth <= node.clientWidth + 2));
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "remediation-priorities-narrow.png"), fullPage: true });
    assert.deepEqual(await page.$$eval(labels, nodes => nodes.map(node => node.textContent)), priorityOrder);

    await page.goto(`${base}/network-risk-profile?network=net-1&securityDomain=NONE&dataDate=${historicalDate}&riskView=remediation-priorities`,
      { waitUntil: "networkidle0" });
    assert.match(await page.$eval(chart, node => node.textContent), /No open findings in this scope/);
    assert.equal(await page.$(bars), null);
    assert.equal(await page.$(histogram), null);
  } finally {
    await page.emulateMediaFeatures([]);
    await page.setViewport(desktop);
  }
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

  async function navigateLegacy(url, pathname) {
    try {
      await page.goto(new URL(url, base).href, { waitUntil: "domcontentloaded", timeout: 120000 });
    } catch (error) {
      if (!String(error).includes("net::ERR_ABORTED")) throw error;
    }
    await page.waitForFunction(expected => location.pathname === expected, {}, pathname);
    await page.waitForSelector(details);
  }

  async function assertOverview() {
    assert.deepEqual(await page.$$eval(overviewColumns, columns => columns.map(column =>
      [...column.children].map(panel => panel.querySelector("h2")?.textContent))), overviewHeadings);
    assert.equal(await page.$eval(quickDrillThroughs + " > header > h2", node => node.textContent), "Quick Drill Throughs");
    assert.match(await page.$eval(toolCoverage + " canvas", chart => chart.getAttribute("aria-label")), /^Target 100% coverage\. .+: [0-9.]+%/);
  }

  async function assertTrendGuide(chart) {
    await page.$eval(chart, canvas => canvas.scrollIntoView({ block: "center" }));
    const bounds = await page.$eval(chart, canvas => canvas.getBoundingClientRect().toJSON());
    const guide = chart + " + .risk-trend-guide";
    const waitForOpacity = opacity => page.waitForFunction((selector, value) =>
      Number(getComputedStyle(document.querySelector(selector)).opacity) === value, {}, guide, opacity);
    const y = bounds.top + bounds.height / 2;
    await page.mouse.move(bounds.left - 2, y);
    await waitForOpacity(0);
    assert(await page.$eval(guide, line => {
      const style = getComputedStyle(line);
      return style.transitionProperty === "opacity" && parseFloat(style.transitionDuration) > 0;
    }));
    await page.mouse.move(bounds.left + bounds.width * .35, y);
    await waitForOpacity(1);
    const position = await page.$eval(guide, line => line.style.left);
    await page.mouse.move(bounds.left - 2, y);
    await waitForOpacity(0);
    assert.equal(await page.$eval(guide, line => line.style.left), position);
    await page.mouse.move(bounds.left + bounds.width * .7, y);
    await waitForOpacity(1);
    assert.notEqual(await page.$eval(guide, line => line.style.left), position);
    await page.mouse.move(bounds.left - 2, y);
    await waitForOpacity(0);
  }

  try {
    await page.setViewport(desktop);
    await navigate("/network-risk-profile?network=net-1&securityDomain=PROTECTED&dataDate=" + date);
    assert.equal(await page.$eval(profile + " h1", node => node.textContent), "Risk Profile");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), date);
    assert(await page.$eval(".network-risk-trend", node => node.width > 0 && node.height > 0));
    await assertTrendGuide(".network-risk-trend");
    await assertOverview();
    const toolLink = new URL(await page.$eval(toolCoverage + " header a", link => link.href));
    assert.equal(toolLink.searchParams.get("discoveryView"), "tools");
    assert.equal(toolLink.searchParams.get("dataDate"), date);
    assert.equal(toolLink.searchParams.get("network"), "net-1");
    assert.equal(toolLink.searchParams.get("securityDomain"), "PROTECTED");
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
    await assertTrendGuide(trend + " .network-risk-trend");
    assert.equal(await page.$eval(trend + " .risk-trend-readout time", node => node.dateTime), date);
    await page.keyboard.press("Escape");
    await page.waitForSelector(trend, { hidden: true });
    assert(await page.$eval(expand, node => node === document.activeElement));

    assert.deepEqual(await page.$$eval('.network-risk-tabs [role="tab"]', nodes => nodes.map(node => node.textContent)),
      ["Risk Profile", "Remediation Priorities", "Scope"]);
    assert.equal(await page.$("#network-risk-tab-explorer, #network-risk-panel-explorer"), null);
    assert.equal(await page.$(".network-risk-header-actions [data-persona-popup]"), null);
    await page.focus("#network-risk-tab-profile");
    await page.keyboard.press("End");
    await page.waitForSelector('#network-risk-tab-scope[aria-selected="true"]');
    assert.equal(new URL(page.url()).searchParams.get("riskView"), "scope");
    await page.waitForSelector(networksInScope);
    await page.waitForSelector(systemsInScope);
    await page.waitForFunction(selector => !document.querySelector(selector)?.disabled, {}, networkDetails);
    await page.focus(networkDetails);
    await page.keyboard.press("Enter");
    await page.waitForSelector(details);
    assert.match(await page.$eval(details + " h2", node => node.textContent), /Aegis Mesh North/);
    const networkPicker = details + " .risk-details-picker select";
    assert.equal(await page.$(networkPicker), null);
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, {}, networkDetails);
    await page.click("#network-risk-tab-profile");

    const [critical, severe, ageing, gaps, shadow] = await page.$$eval(highlights + " a[href^='/']", nodes => nodes.map(node => node.href));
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
    assert.equal(severeLink.searchParams.get("asOf"), null);
    assert.deepEqual(severeLink.searchParams.getAll("severity"), ["Critical Exposure", "High Risk"]);
    assert.equal(ageingLink.pathname, "/findings");
    assert.equal(ageingLink.searchParams.get("durationMin"), "91");
    assert.equal(ageingLink.searchParams.get("asOf"), null);
    assert.equal(gapsLink.pathname, "/discovery-coverage");
    assert.equal(gapsLink.searchParams.get("discoveryView"), "compliance");
    assert.deepEqual(JSON.parse(gapsLink.searchParams.get("discoveryFilters")).columns.compliant, ["Coverage gaps", "Unknown"]);
    const shadowLink = new URL(shadow);
    assert.equal(shadowLink.pathname, "/discovery-coverage");
    assert.equal(shadowLink.searchParams.get("discoveryView"), "shadow-it");
    const shadowTile = highlights + " a.tone-blue";
    assert.equal(await page.$eval(shadowTile + " > div > span", node => node.textContent), "Shadow IT");
    assert.match(await page.$eval(shadowTile + " > strong", node => node.textContent), /^[0-9,]+$/);
    for (const link of [criticalLink, severeLink, ageingLink, gapsLink, shadowLink]) {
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
    const findingSeverities = await page.$$eval("#finding-status-panel-open tbody td:nth-child(4)", cells => cells.map(cell => cell.innerText));
    assert(findingSeverities.every(value => value === "Critical Exposure" || value === "High Risk"));

    await navigateLegacy("/networks/net-1?dataDate=" + date + "&securityDomain=PROTECTED", "/network-risk-profile");
    const query = new URL(page.url()).searchParams;
    assert.equal(query.get("networkDetails"), "net-1");
    assert.equal(query.get("securityDomain"), "PROTECTED");
    assert.equal(query.get("dataDate"), date);
    assert.equal(query.get("riskView"), "scope");
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForSelector('#network-risk-tab-scope[aria-selected="true"]');
    await page.waitForFunction(() => document.activeElement?.id === "network-risk-tab-scope");

    await navigate("/network-risk-profile?network=net-1&securityDomain=PROTECTED&dataDate=" + date + "&riskView=heatmap");
    assert.equal(await page.$eval("#network-risk-tab-profile", node => node.getAttribute("aria-selected")), "true");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), date);
    assert.equal(await page.$("#network-risk-panel-heatmap"), null);
    await page.focus("#network-risk-tab-profile");
    await page.keyboard.press("End");
    await page.waitForSelector('#network-risk-tab-scope[aria-selected="true"]');
    await page.keyboard.press("ArrowLeft");
    await page.waitForSelector('#network-risk-tab-remediation-priorities[aria-selected="true"]');

    const domains = "PROTECTED,UNKNOWN";
    await navigateLegacy("/systems/sys-1?dataDate=" + historicalDate + "&securityDomain=" + domains, "/network-risk-profile");
    assert.equal(new URL(page.url()).searchParams.get("systemDetails"), "sys-1");
    assert.equal(await page.$eval(profile + " h1", node => node.textContent), "Risk Profile");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), historicalDate);
    assert.match(await page.$eval(details, node => node.textContent), /APP-ID/);
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "ict-system-risk-details.png"), fullPage: true });
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForFunction(() => document.activeElement?.id === "ict-system-risk-tab-scope");
    assert.deepEqual(await page.$$eval('.network-risk-tabs [role="tab"]', nodes => nodes.map(node => node.textContent)),
      ["Risk Profile", "Remediation Priorities", "Scope"]);
    assert.equal(await page.$("#ict-system-risk-panel-explorer"), null);
    await page.waitForSelector(systemDetails + ":enabled");
    await page.click("#ict-system-risk-tab-profile");
    await assertOverview();
    assert.deepEqual(await page.$$eval(highlights + " a > div > span", nodes => nodes.map(node => node.textContent)),
      ["Critical findings", "Critical & high findings", "Open over 90 days", "CIs with discovery gaps", "Shadow IT"]);
    assert.equal(new URL(await page.$eval(shadowTile, node => node.href)).searchParams.get("discoveryView"), "shadow-it");
    const scopedLinks = await page.$$eval(highlights + " a, " + toolCoverage + " a", nodes => nodes.map(node => node.href));
    for (const link of scopedLinks) {
      const { searchParams } = new URL(link);
      assert.equal(searchParams.get("system"), "sys-1");
      assert.equal(searchParams.get("securityDomain"), domains);
      assert.equal(searchParams.get("dataDate"), historicalDate);
    }
    await navigate("/ict-system-risk-profile?system=sys-1&securityDomain=" + domains + "&dataDate=" + historicalDate + "&riskView=heatmap");
    assert.equal(new URL(page.url()).pathname, "/network-risk-profile");
    await assertTrendGuide(".network-risk-trend");
    assert.equal(await page.$eval("#ict-system-risk-tab-profile", node => node.getAttribute("aria-selected")), "true");
    assert.equal(await page.$eval(".discovery-overview-snapshot strong", node => node.textContent), historicalDate);
    assert.equal(await page.$("#ict-system-risk-panel-heatmap"), null);
    await page.focus("#ict-system-risk-tab-profile");
    await page.keyboard.press("End");
    await page.waitForSelector('#ict-system-risk-tab-scope[aria-selected="true"]');
    await page.keyboard.press("ArrowLeft");
    await page.waitForSelector('#ict-system-risk-tab-remediation-priorities[aria-selected="true"]');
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

    await navigate("/network-risk-profile?system=sys-2,sys-3&securityDomain=PROTECTED&riskView=scope&dataDate=" + date);
    await page.waitForSelector(systemDetails + ":enabled");
    const systemRow = await page.$eval(systemDetails, button => button.closest("tr").querySelector("td:first-child small").textContent);
    await page.focus(systemDetails);
    await page.keyboard.press("Enter");
    await page.waitForSelector(networkPicker);
    assert.equal(await page.$eval(details + " .risk-details-picker > span", node => node.textContent), "ICT System");
    const systemOptions = await page.$$eval(networkPicker + " option", nodes =>
      nodes.map(node => ({ id: node.value, name: node.textContent })));
    assert.deepEqual(systemOptions.map(option => option.id).sort(), ["sys-2", "sys-3"]);
    const originalSystemUrl = page.url();
    assert.equal(await page.$eval(networkPicker, node => node.value), systemRow);
    const nextSystem = systemOptions.find(option => option.id !== systemRow);
    await page.select(networkPicker, nextSystem.id);
    await page.waitForFunction((selector, name) => document.querySelector(selector)?.textContent === name, {}, details + " h2", nextSystem.name);
    assert.equal(page.url(), originalSystemUrl);
    assert.match(await page.$eval(details, node => node.textContent), /APP-ID/);
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, {}, systemDetails);

    const multiNetwork = "/network-risk-profile?network=net-1,net-2&securityDomain=PROTECTED&dataDate=" + date;
    await navigate(multiNetwork + "&riskView=scope");
    await page.waitForSelector(networkDetails + ":enabled");
    const networkRow = await page.$eval(networkDetails, button => button.closest("tr").querySelector("td:first-child small").textContent);
    await page.focus(networkDetails);
    await page.keyboard.press("Enter");
    await page.waitForSelector(networkPicker);
    const originalUrl = page.url();
    const choices = await page.$$eval(networkPicker + " option", options =>
      options.map(option => ({ id: option.value, name: option.textContent })));
    assert.deepEqual(choices.map(option => option.id).sort(), ["net-1", "net-2"]);
    assert.equal(await page.$eval(networkPicker, node => node.value), networkRow);
    const nextNetwork = choices.find(option => option.id !== networkRow);
    await page.focus(networkPicker);
    await page.select(networkPicker, nextNetwork.id);
    await page.waitForFunction((selector, name) => document.querySelector(selector)?.textContent === name, {}, details + " h2", nextNetwork.name);
    assert(await page.$eval(networkPicker, node => node === document.activeElement));
    assert.equal(page.url(), originalUrl);
    assert.match(await page.$eval(details + " .network-details-meta", node => node.textContent), new RegExp(date));
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, {}, networkDetails);

    await page.setViewport({ width: 390, height: 844 });
    await navigate(multiNetwork + "&networkDetails=net-2");
    await page.waitForSelector(networkPicker);
    assert.equal(await page.$eval(networkPicker, node => node.value), "net-2");
    assert(await page.$eval(details, node => node.scrollWidth <= node.clientWidth + 1));
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    await navigate("/network-risk-profile?network=net-1&securityDomain=NONE&dataDate=" + historicalDate);
    await page.click("button[aria-label='Hide sidebar']");
    await page.waitForFunction(() => document.querySelector(".workspace-sidebar")?.getBoundingClientRect().width <= 45);
    assert.match(await page.$eval(profile, node => node.textContent), /No managed networks in this scope/);
    assert(await page.$eval(profile, node => node.scrollWidth <= node.clientWidth + 2));
    if (artifacts) await page.screenshot({ path: path.join(artifacts, "risk-profile-narrow-empty.png"), fullPage: true });
    await checkRemediationPriorities(page, { base, date, historicalDate, artifacts });
  } finally {
    await page.setViewport(desktop);
    await client.detach();
  }
}
