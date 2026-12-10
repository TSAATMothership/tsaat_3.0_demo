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
  async function assertIndicatorTable(id) {
    const expected = ["Indicator", "ICT Systems", "Networks", "Observed result", "Compliance", "Assessed", "Reports"];
    const table = await page.$eval(".measures-results > .endpoint-table-scroll > table", element => {
      const rows = [...element.tBodies[0].rows];
      return {
        headers: [...element.tHead.rows[0].cells].map(cell => cell.querySelector("button > span").textContent),
        recordLabels: rows.filter(row => !row.classList.contains("measures-detail-row")).map(row =>
          [...row.cells].map(cell => cell.querySelector(":scope > .endpoint-record-label")?.textContent)),
        spans: rows.filter(row => row.classList.contains("measures-detail-row")).map(row => row.cells[0].colSpan)
      };
    });
    assert.deepEqual(table.headers, expected);
    assert(table.recordLabels.length && table.spans.length === table.recordLabels.length, "Each indicator has an expanded detail row");
    for (const labels of table.recordLabels) assert.deepEqual(labels, expected, "Responsive cells match their column headers");
    assert(table.spans.every(span => span === expected.length), "Expanded details span the entire visible table");
    const label = await page.$eval(`.measures-name button[aria-label^="Details for ${id}:"] > span:last-child`,
      value => value.textContent.trim());
    assert(label.startsWith(id + " ") && label.length > id.length + 1);
  }
  async function assertSpiBreakdowns() {
    const breakdowns = await page.$$eval(".measures-detail-row", details => details.map(detail => {
      const table = detail.querySelector(".measures-ci-breakdown table");
      const counts = row => [...row.cells].slice(1).map(cell => {
        const link = cell.querySelector("a[href]");
        return { value: Number(link.textContent.replace(/[^0-9]/g, "")), href: link.getAttribute("href") };
      });
      return {
        id: detail.id.slice("measure-detail-".length),
        assessed: Number(detail.previousElementSibling.cells[5].textContent.replace(/[^0-9]/g, "")),
        headers: [...table.tHead.rows[0].cells].map(cell => cell.textContent.trim()),
        groups: [...table.tBodies[0].rows].map(counts),
        footerLabel: table.tFoot.rows[0].cells[0].textContent.trim(),
        totals: counts(table.tFoot.rows[0])
      };
    }));
    const statuses = ["compliant", "nonCompliant", "unknown"];
    assert(breakdowns.length > 0);
    for (const { id, assessed, headers, groups, footerLabel, totals } of breakdowns) {
      assert.deepEqual(headers, ["CI type", "Compliant", "Non-compliant", "Unknown"]);
      assert.equal(footerLabel, "Total");
      assert(groups.length > 0);
      for (const [index, status] of statuses.entries()) {
        const groupIds = new Set();
        for (const group of groups) {
          const params = new URL(group[index].href, base).searchParams;
          assert.equal(params.get("indicatorId"), id);
          assert.equal(params.get("assessmentStatus"), status);
          assert(params.get("assetGroup"));
          groupIds.add(params.get("assetGroup"));
        }
        assert.equal(groupIds.size, groups.length);
        const total = totals[index];
        assert.equal(total.value, groups.reduce((sum, group) => sum + group[index].value, 0), id + " " + status);
        const params = new URL(total.href, base).searchParams;
        assert.equal(params.get("indicatorId"), id);
        assert.equal(params.get("assessmentStatus"), status);
        assert.equal(params.has("assetGroup"), false);
      }
      assert.equal(totals.reduce((sum, total) => sum + total.value, 0), assessed, id + " assessed total");
    }
    return breakdowns;
  }
  async function assertSpiDetailLayout(sideBySide) {
    const rows = await page.$$eval(".measures-detail-row", details => details.map(detail => {
      const breakdown = detail.querySelector(".measures-ci-breakdown");
      const definitionHeadings = [...detail.querySelectorAll("h3")].filter(heading => !breakdown.contains(heading));
      const sections = definitionHeadings.map(heading => ({
        label: heading.textContent, ...heading.parentElement.getBoundingClientRect().toJSON()
      }));
      return { sections, breakdown: breakdown.getBoundingClientRect().toJSON() };
    }));
    assert(rows.length > 0);
    for (const { sections, breakdown } of rows) {
      assert.deepEqual(sections.map(section => section.label), ["Description", "Remediation actions", "Success measure", "Who to contact?"]);
      for (const [index, section] of sections.entries()) {
        assert(Math.abs(section.left - sections[0].left) <= 1, "SPI text sections align on the left");
        if (index) assert(section.top >= sections[index - 1].bottom - 1, "SPI text sections stack in reading order");
      }
      if (sideBySide) {
        assert(breakdown.left >= sections[0].right - 1 && breakdown.top < sections[1].top, "CI breakdown starts beside the description");
      } else {
        assert(breakdown.top >= sections.at(-1).bottom - 1, "Narrow CI breakdown follows the contact details");
      }
    }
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
    await navigate("measures-kpi", { network: "net-1",
      measureFilters: JSON.stringify({ search: "", columns: {}, ranges: { compliant: { min: 1000000 } } }) }, date);
    const empty = await page.waitForSelector(".measures-results .endpoint-empty");
    assert.equal(await empty.evaluate(node => node.closest("td").colSpan), 7, "Saved KPI count filters still limit rows");
    await page.locator('button[aria-label="Clear Compliant range filter"]').click();
    await page.waitForSelector(".measures-results tbody:has(th)");
    await assertIndicatorTable("KPI-1");
    assert.deepEqual(await page.$$eval("#measure-detail-KPI-1 h3", headings => headings.map(heading => heading.textContent)),
      ["Description", "Success measure", "Remediation actions", "Who to contact?"]);
    await page.setViewport({ width: 390, height: 850 });
    await hideSidebarWhenOpen();
    assert(await page.$eval(".measures-results .endpoint-table-scroll", table => table.scrollWidth <= table.clientWidth + 1),
      "KPI table fits the narrow viewport");
    await page.setViewport({ width: 1440, height: 1000 });
    await assertMeasuresExpanded();
    await assertCurrentReportActions();
    const kpiEndpoint = await page.browser().newPage();
    try {
      const savedAssessment = new URLSearchParams({ discoveryView: "endpoints", assessment: "kpi", indicatorId: "KPI-1",
        assessmentStatus: "compliant", network: "net-1", dataDate: date });
      await kpiEndpoint.goto(new URL("/discovery-coverage?" + savedAssessment, base).href, { waitUntil: "networkidle0" });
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
    for (const [label, content] of [["ICT systems", /ICT Systems.*ATO.*DIIS/s], ["networks", /Networks.*Managed networks/s]]) {
      const trigger = 'button[aria-label="View ' + label + ' in scope for KPI-1"]';
      await page.focus(trigger);
      await page.keyboard.press("Enter");
      await page.waitForSelector("dialog.measure-scope-panel[open]");
      assert.match(await page.$eval("dialog.measure-scope-panel", element => element.textContent), content);
      await page.keyboard.press("Escape");
      await page.waitForSelector("dialog.measure-scope-panel[open]", { hidden: true });
      assert(await page.$eval(trigger, element => element === document.activeElement), "KPI scope restores focus to its trigger");
    }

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

    const spiScope = { network: "net-1", securityDomain: "PROTECTED" };
    await navigate("measures-spi", { ...spiScope,
      measureFilters: JSON.stringify({ search: "", columns: {}, ranges: { nonCompliant: { min: 1 } } }) }, historicalDate);
    const filtered = await assertSpiBreakdowns();
    assert(filtered.every(row => row.totals[1].value >= 1), "Risk-profile count links retain mixed-outcome SPIs");
    await page.locator('button[aria-label="Clear Non-compliant range filter"]').click();
    await assertIndicatorTable("SPI-1");
    const breakdowns = await assertSpiBreakdowns();
    await assertSpiDetailLayout(true);
    await assertMeasuresExpanded();
    await assertCurrentReportActions();
    await assertSpiScrollLayout();
    await page.setViewport({ width: 1200, height: 760 });
    await assertSpiScrollLayout();
    await page.setViewport({ width: 1440, height: 1000 });
    const compliantGroup = breakdowns.flatMap(row => row.groups).map(group => group[0]).find(count => count.value > 0);
    const nonCompliantTotal = breakdowns.find(row => row.id === "SPI-2").totals[1];
    assert(compliantGroup && nonCompliantTotal.value > 0);
    for (const count of [compliantGroup, nonCompliantTotal]) {
      const spiEndpoint = await openAssessment(`a[href="${count.href}"]`);
      try {
        const params = new URL(spiEndpoint.url()).searchParams;
        assert.equal(params.get("network"), spiScope.network);
        assert.equal(params.get("securityDomain"), spiScope.securityDomain);
        assert.equal(params.get("dataDate"), historicalDate);
        const original = new URL(count.href, base).searchParams;
        for (const key of ["assessmentStatus", "indicatorId", "assetGroup"]) assert.equal(params.get(key), original.get(key));
        assert.equal(await spiEndpoint.$eval(".endpoint-total strong", node => Number(node.textContent.replaceAll(",", ""))), count.value);
      } finally {
        await spiEndpoint.close();
      }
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
    await assertSpiDetailLayout(false);
    await page.setViewport({ width: 390, height: 640 });
    await assertSpiScrollLayout("results");
    await page.setViewport({ width: 390, height: 850 });
    await navigate("measures-spi", { network: "net-1", securityDomain: "NONE" }, date);
    await hideSidebarWhenOpen();
    await assertMeasuresExpanded();
    const zeroBreakdowns = await assertSpiBreakdowns();
    assert(zeroBreakdowns.every(row => row.assessed === 0), "Empty scope yields zero counts in every breakdown");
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
