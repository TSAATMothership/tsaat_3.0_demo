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
    const slider = trend + " input[type=range]";
    await page.focus(slider);
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.$eval(slider, node => Number(node.value)), 28);
    await page.keyboard.press("Escape");
    await page.waitForSelector(trend, { hidden: true });
    assert(await page.$eval(expand, node => node === document.activeElement));

    await page.focus("#network-risk-tab-profile");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.$eval("#network-risk-tab-explorer", node => node.getAttribute("aria-selected")), "true");
    const name = ".network-risk-name a";
    await page.waitForSelector(name);
    const link = await page.$eval(name, node => ({ href: node.getAttribute("href"), target: node.target, name: node.textContent.trim() }));
    const query = new URL(link.href, base).searchParams;
    assert.equal(link.target, "_blank");
    assert.equal(query.get("networkDetails"), "net-1");
    assert.equal(query.get("securityDomain"), "PROTECTED");
    assert.equal(query.get("dataDate"), date);
    const csv = await waitForDownload(page, directory, "#network-risk-panel-explorer .endpoint-export", "-" + date + ".csv");
    assert(csv.toString("utf8").includes("Aegis Mesh North"));
    assert(csv.toString("utf8").includes("SPI compliance (%)"));
    await navigate(link.href);
    await page.waitForSelector(details);
    assert.match(await page.$eval(details + " h2", node => node.textContent), /Aegis Mesh North/);
    await page.keyboard.press("Escape");
    await page.waitForSelector(details, { hidden: true });
    assert(await page.$eval("#network-risk-tab-explorer", node => node === document.activeElement));

    await page.keyboard.press("ArrowRight");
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
