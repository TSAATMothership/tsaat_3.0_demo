import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

export async function checkObservedMeasures(page, { base, date, historicalDate, directory, artifacts }) {
  const viewport = page.viewport();
  const navigate = async (tab, scope, snapshot) => {
    const url = new URL("/measures", base);
    for (const [key, value] of Object.entries({ measuresTab: tab, ...scope, dataDate: snapshot })) url.searchParams.set(key, value);
    const response = await page.goto(url.href, { waitUntil: "networkidle0", timeout: 120000 });
    assert.equal(response.status(), 200, tab);
    await page.waitForSelector("dialog.loading-modal[open]", { hidden: true });
  };
  await fs.mkdir(directory, { recursive: true });
  const client = await page.createCDPSession();
  let collapsedSidebar = false;
  async function hideSidebarWhenOpen() {
    const hideSidebar = await page.$('button[aria-label="Hide sidebar"]');
    if (!hideSidebar) return;
    await hideSidebar.click();
    await page.waitForFunction(() => document.querySelector(".workspace-sidebar")?.getBoundingClientRect().width <= 45);
    collapsedSidebar = true;
  }
  try {
    await page.setViewport({ width: 1440, height: 1000 });
    await navigate("summary", { system: "sys-2", securityDomain: "PROTECTED" }, historicalDate);
    const { searchParams } = new URL(page.url());
    assert.equal(searchParams.get("measuresTab"), "measures-kpi");
    assert.equal(searchParams.get("system"), "sys-2");
    assert.equal(searchParams.get("securityDomain"), "PROTECTED");
    assert.equal(searchParams.get("dataDate"), historicalDate);
    assert.doesNotMatch(await page.$eval(".workspace-sidebar", sidebar => sidebar.textContent), /Measures Summary/);
    assert.match(await page.$eval("main h1", heading => heading.textContent), /Key Performance Indicators/);
    await navigate("measures-kpi", { network: "net-1" }, date);
    await page.waitForSelector(".measures-results tbody:has(th)");
    const detail = '.measures-name button[aria-label^="Details for KPI-1:"]';
    await page.focus(detail);
    await page.keyboard.press("Enter");
    assert.match(await page.$eval("#measure-detail-KPI-1", element => element.textContent), /Remediation actions.*Who to contact/s);
    const scope = 'button[aria-label="View ICT systems in scope for KPI-1"]';
    await page.focus(scope);
    await page.keyboard.press("Enter");
    await page.waitForSelector("dialog.measure-scope-panel[open]");
    assert.match(await page.$eval("dialog.measure-scope-panel", element => element.textContent), /ICT Systems.*ATO.*DIIS/s);
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog.measure-scope-panel[open]", { hidden: true });
    assert(await page.$eval(scope, element => element === document.activeElement), "KPI scope restores focus to its trigger.");

    await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: directory });
    const before = new Set(await fs.readdir(directory));
    await page.click('button[aria-label="Generate KPI-1 non-compliance only report"]');
    let downloaded;
    const deadline = Date.now() + 60000;
    while (!downloaded && Date.now() < deadline) {
      downloaded = (await fs.readdir(directory)).find(file => file.endsWith(".pdf") && !before.has(file));
      if (!downloaded) await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert(downloaded, "Scoped browser worker downloads the KPI PDF.");
    const pdf = await PDFDocument.load(await fs.readFile(path.join(directory, downloaded)));
    assert(pdf.getPageCount() > 0);

    await page.setViewport({ width: 390, height: 850 });
    await navigate("measures-spi", { network: "net-1", securityDomain: "NONE" }, date);
    await hideSidebarWhenOpen();
    const layout = await page.evaluate(() => ({
      title: document.querySelector("main h1")?.textContent,
      results: document.querySelector(".measures-results")?.textContent,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    }));
    assert.match(layout.title ?? "", /Security Posture Indicators/);
    assert.match(layout.results ?? "", /No assessments/);
    assert(layout.overflow <= 1, "Narrow SPI tables scroll within their container.");
    if (artifacts) {
      await fs.mkdir(artifacts, { recursive: true });
      await page.screenshot({ path: path.join(artifacts, "measures-spi-mobile.png") });
    }
  } finally {
    await client.detach();
    if (viewport) await page.setViewport(viewport);
    const showSidebar = collapsedSidebar && await page.$('button[aria-label="Show sidebar"]');
    if (showSidebar) await showSidebar.click();
  }
}
