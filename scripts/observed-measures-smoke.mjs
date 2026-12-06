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
  async function openAssessment(selector) {
    const target = page.browser().waitForTarget(candidate => candidate.opener() === page.target());
    await page.focus(selector);
    await page.keyboard.press("Enter");
    const opened = await (await target).page();
    await opened.waitForSelector('[aria-label="Assessment filter"]');
    return opened;
  }
  async function assertMeasuresExpanded() {
    const rows = await page.$$eval(".measures-name button[aria-expanded]", buttons =>
      buttons.map(button => button.getAttribute("aria-expanded") === "true" &&
        Boolean(document.getElementById(button.getAttribute("aria-controls")))));
    assert(rows.length > 0 && rows.every(Boolean), "All displayed measure details start expanded.");
  }
  async function assertCombinedIndicator(id) {
    const headers = await page.$$eval(".measures-results > .endpoint-table-scroll > table > thead th",
      cells => cells.map(cell => cell.querySelector("button > span").textContent));
    assert.equal(headers[0], "Indicator");
    assert.equal(headers[1], "ICT Systems");
    const label = await page.$eval(`.measures-name button[aria-label^="Details for ${id}:"] > span:last-child`,
      value => value.textContent.trim());
    assert(label.startsWith(id + " ") && label.length > id.length + 1);
  }
  async function assertCurrentReportActions() {
    const actions = await page.$$eval(".measures-report-links button", buttons =>
      buttons.map(button => button.getAttribute("aria-label")));
    assert(actions.some(label => /^Generate \S+ report$/.test(label)), "A current report is available.");
    assert(actions.some(label => /non-compliance only report$/.test(label)), "A non-compliance-only report is available.");
    assert(actions.every(label => !/trend report/i.test(label)), "Measure rows offer no trend reports.");
  }
  async function assertSpiScrollLayout(scrollTarget = "table") {
    const layout = await page.$eval(".spi-measures-page", spi => {
      const workspace = spi.closest(".workspace-content");
      const results = spi.querySelector(".measures-results");
      const table = results.querySelector(".endpoint-table-scroll");
      const pagination = spi.querySelector(".endpoint-pagination");
      const finish = pagination.getBoundingClientRect().bottom;
      table.scrollTop = table.scrollHeight;
      const tableScrolls = table.scrollTop > 0;
      const paginationStaysVisible = finish <= workspace.getBoundingClientRect().bottom + 1 &&
        Math.abs(pagination.getBoundingClientRect().bottom - finish) <= 1;
      table.scrollTop = 0;
      results.scrollTop = results.scrollHeight;
      const resultsScroll = results.scrollTop > 0;
      const bottomReachable = pagination.getBoundingClientRect().bottom <= results.getBoundingClientRect().bottom + 1;
      results.scrollTop = 0;
      return { outerOverflow: workspace.scrollHeight - workspace.clientHeight,
        pageOverflow: spi.scrollHeight - spi.clientHeight,
        horizontalOverflow: Math.max(workspace.scrollWidth - workspace.clientWidth,
          results.scrollWidth - results.clientWidth, table.scrollWidth - table.clientWidth),
        tableScrolls, resultsScroll, paginationStaysVisible, bottomReachable };
    });
    assert(layout.outerOverflow <= 1 && layout.pageOverflow <= 1, "Expanded SPI details fit the workspace.");
    assert(layout.horizontalOverflow <= 1, "Expanded SPI details fit the workspace width.");
    const tableScroll = layout.tableScrolls && !layout.resultsScroll && layout.paginationStaysVisible;
    const resultsScroll = layout.resultsScroll && !layout.tableScrolls && layout.bottomReachable;
    if (scrollTarget === "table") {
      assert(tableScroll, "The SPI table scrolls independently of pagination.");
    } else if (scrollTarget === "results") {
      assert(resultsScroll, "The short SPI results panel scrolls through pagination.");
    } else {
      assert(tableScroll || resultsScroll, "Phone SPI pagination stays visible or can be reached by scrolling the results.");
    }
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
    await assertCombinedIndicator("KPI-1");
    await assertMeasuresExpanded();
    await assertCurrentReportActions();
    const kpiEndpoint = await openAssessment('a.measure-assessment-link[aria-label^="KPI-1 Compliant:"]');
    try {
      assert.match(await kpiEndpoint.$eval('[aria-label="Assessment filter"]', node => node.textContent),
        /KPI-1: Compliant.*associated with matching ICT systems/s);
      assert.equal(new URL(kpiEndpoint.url()).searchParams.get("network"), "net-1");
      assert.equal(new URL(kpiEndpoint.url()).searchParams.get("dataDate"), date);
    } finally {
      await kpiEndpoint.close();
    }
    const detail = '.measures-name button[aria-label^="Details for KPI-1:"]';
    await page.focus(detail);
    await page.keyboard.press("Enter");
    await page.waitForSelector("#measure-detail-KPI-1", { hidden: true });
    assert.equal(await page.$eval(detail, button => button.getAttribute("aria-expanded")), "false");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#measure-detail-KPI-1");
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

    await navigate("measures-spi", { network: "net-1" }, historicalDate);
    await assertCombinedIndicator("SPI-1");
    await assertMeasuresExpanded();
    await assertCurrentReportActions();
    await assertSpiScrollLayout();
    await page.setViewport({ width: 1200, height: 760 });
    await assertSpiScrollLayout();
    await page.setViewport({ width: 1440, height: 1000 });
    const spiLink = 'a.measure-assessment-link[aria-label^="SPI-2 Non-compliant:"]';
    const expected = await page.$eval(spiLink, link => Number(link.textContent.replace(/[^0-9]/g, "")));
    assert(expected > 0);
    const spiEndpoint = await openAssessment(spiLink);
    try {
      assert.match(await spiEndpoint.$eval('[aria-label="Assessment filter"]', node => node.textContent), /SPI-2: Non-compliant/);
      assert.equal(new URL(spiEndpoint.url()).searchParams.get("dataDate"), historicalDate);
      assert.equal(await spiEndpoint.$eval(".endpoint-total strong", node => Number(node.textContent.replaceAll(",", ""))), expected);
    } finally {
      await spiEndpoint.close();
    }

    const indicatorRows = () => page.$$eval(".measures-name strong", nodes => nodes.map(node => node.textContent));
    const indicatorFilter = 'button[aria-label="Filter Indicator"]';
    await page.click(indicatorFilter);
    const indicatorOption = '[role="dialog"][aria-label="Filter Indicator"] label:has(span[title^="SPI-2 "]) input';
    await page.waitForSelector(indicatorOption, { visible: true });
    await page.click(indicatorOption);
    assert.deepEqual(await indicatorRows(), ["SPI-2"]);
    await page.click('button[aria-label="Clear Indicator table filter"]');
    assert((await indicatorRows()).length > 1);

    await page.setViewport({ width: 390, height: 850 });
    await hideSidebarWhenOpen();
    await assertSpiScrollLayout("phone");
    await page.setViewport({ width: 390, height: 640 });
    await assertSpiScrollLayout("results");
    await page.setViewport({ width: 390, height: 850 });
    await navigate("measures-spi", { network: "net-1", securityDomain: "NONE" }, date);
    await hideSidebarWhenOpen();
    await assertMeasuresExpanded();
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
    await navigate("measures-spi", { network: "net-1",
      measureFilters: JSON.stringify({ search: "", columns: { id: ["SPI-2"] } }) }, historicalDate);
    assert.deepEqual(await indicatorRows(), ["SPI-2"]);
  } finally {
    await client.detach();
    if (viewport) await page.setViewport(viewport);
    const showSidebar = collapsedSidebar && await page.$('button[aria-label="Show sidebar"]');
    if (showSidebar) await showSidebar.click();
  }
}
