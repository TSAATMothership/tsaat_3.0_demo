import assert from "node:assert/strict";

export const deviceMenu = ".device-drill-menu:popover-open";

export async function openDeviceMenu(page, trigger) {
  await page.waitForSelector(trigger);
  await page.focus(trigger);
  await page.keyboard.press("Enter");
  await page.waitForSelector(deviceMenu, { visible: true });
}

async function browserWindowId(page) {
  const client = await page.createCDPSession();
  try {
    return (await client.send("Browser.getWindowForTarget")).windowId;
  } finally {
    await client.detach();
  }
}

async function checkDeviceExplorers(page, trigger, date, assetId) {
  const destinations = [
    ["End Point Explorer", "endpoints"],
    ["Security Vulnerability Explorer", "security-vulnerabilities"],
    ["Discovery Compliance Explorer", "compliance"],
    ["Topology Explorer", "topology"]
  ];
  const source = new URL(page.url());
  const originalWindow = await browserWindowId(page);
  for (const [label, view] of destinations) {
    if (!await page.$(deviceMenu)) await openDeviceMenu(page, trigger);
    const link = deviceMenu + ' a[href*="discoveryView=' + view + '"]';
    assert.equal(await page.$eval(link, node => node.getAttribute("aria-label")), label + " (opens in a new window)");
    const href = new URL(await page.$eval(link, node => node.href));
    for (const key of ["network", "system", "missionService", "businessService", "securityDomain"]) {
      assert.deepEqual(href.searchParams.getAll(key), source.searchParams.getAll(key), label + " retains " + key);
    }
    assert.equal(href.searchParams.get("dataDate"), date);
    const [target] = await Promise.all([
      page.browser().waitForTarget(target => target !== page.target() && target.type() === "page" && target.url() === href.href),
      page.locator(link).click()
    ]);
    const explorer = await target.page();
    try {
      assert.notEqual(await browserWindowId(explorer), originalWindow, label + " opened a separate browser window");
      assert.equal(await explorer.evaluate(() => window.opener), null);
      if (view === "topology") {
        await explorer.waitForSelector("[data-topology-result]");
        assert.deepEqual(await explorer.$$eval("[data-topology-result]", buttons =>
          buttons.map(button => [button.dataset.topologyResult, button.getAttribute("aria-pressed")])),
        [["asset:" + assetId, "true"]], "Topology filters the CI list and selects the device");
      } else {
        await explorer.waitForSelector(".endpoint-results tbody tr");
        const devices = await explorer.$$eval(".endpoint-results tbody .device-drill-trigger", buttons =>
          buttons.map(button => button.dataset.assetId));
        if (view === "security-vulnerabilities") {
          const ids = key => source.searchParams.getAll(key).flatMap(value => value.split(","));
          const scope = { network: ids("network"), system: ids("system"), missionService: ids("missionService"),
            businessService: ids("businessService"), securityDomain: source.searchParams.get("securityDomain") ?? undefined, dataDate: date };
          const response = await fetch(new URL("/api/discovery-coverage/security-vulnerabilities/export", href), {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scope, filters: { search: "", columns: {} } })
          });
          assert.equal(response.status, 200);
          const { data } = await response.json();
          const count = data.rows.filter(row => row.assetId === assetId).length;
          const pageSize = await explorer.$eval(".vulnerability-results .endpoint-pagination select", select => Number(select.value));
          assert.equal(devices.length, Math.min(count, pageSize), "The selected snapshot's vulnerability observations are visible");
        } else {
          assert.equal(devices.length, 1, label + " has one matching device");
        }
        assert(devices.every(id => id === assetId), label + " only displays the selected CI");
      }
    } finally {
      await explorer.close();
    }
    assert.equal(page.url(), source.href, label + " kept the source page open");
    assert(await page.$(trigger), "The invoking device stays available in the source window");
  }
}

export async function openDeviceCmdb(page, trigger) {
  await openDeviceMenu(page, trigger);
  const cmdb = deviceMenu + ' button[data-persona-popup="cmdb-details"]';
  assert.equal(await page.$eval(cmdb, button => button.textContent.trim()), "CMDB");
  await page.keyboard.press("Tab");
  assert(await page.$eval(cmdb, button => button === document.activeElement), "Tab reaches the CMDB action");
  await page.keyboard.press("Enter");
}

export async function checkDeviceDrillThroughs(page, trigger, date) {
  await openDeviceMenu(page, trigger);
  assert(await page.$eval(deviceMenu, node => {
    const bounds = node.getBoundingClientRect();
    return bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1;
  }), "The open device menu fits the viewport");
  await page.keyboard.press("Escape");
  await page.waitForSelector(deviceMenu, { hidden: true });
  assert(await page.$eval(trigger, button => button === document.activeElement), "Escape returns to the device");
  const assetId = await page.$eval(trigger, button => button.dataset.assetId);
  const [request] = await Promise.all([
    page.waitForRequest(request => new URL(request.url()).pathname === "/api/assets/cmdb-details"),
    openDeviceCmdb(page, trigger)
  ]);
  assert.equal(new URL(request.url()).searchParams.get("assetId"), assetId);
  assert.equal(new URL(request.url()).searchParams.get("dataDate"), date);
  await page.waitForSelector('dialog.cmdb-scope-panel[open][data-load-state="ready"]');
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog.cmdb-scope-panel[open]", { hidden: true });
  assert(await page.$eval(trigger, button => button === document.activeElement), "CMDB returned focus to the device");
  await checkDeviceExplorers(page, trigger, date, assetId);
  if (await page.$(deviceMenu)) await page.keyboard.press("Escape");
}

async function checkShadowEndpointCells(page, date) {
  const response = await fetch(new URL("/api/discovery-coverage/shadow-it/export", page.url()), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scope: { network: ["net-1"], system: [], securityDomain: "PROTECTED", dataDate: date },
      filters: { search: "", columns: {}, recency: [] }
    })
  });
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.snapshotDate, date);
  const pageSize = await page.$eval(".endpoint-results:has(.shadow-table) .endpoint-pagination select", select => Number(select.value));
  const records = data.rows.slice(0, pageSize);
  const visible = await page.$$eval(".shadow-table tbody tr", rows => rows.map(row => {
    const endpoint = row.querySelector(".endpoint-name");
    const trigger = endpoint.querySelector(".device-drill-trigger");
    return {
      observedIp: row.querySelector(".shadow-ip").textContent,
      targetId: trigger?.dataset.assetId ?? null,
      label: trigger ? trigger.firstChild.textContent.trim() : endpoint.querySelector("[title]").textContent
    };
  }));
  assert(records.some(row => row.discoveryApproach === "IP Scan"), "Fixture includes standalone scans");
  assert(records.some(row => row.discoveryApproach === "ARP Table" && row.ownerAssetId && row.ownerAssetId !== row.assetId),
    "Fixture distinguishes the reporting endpoint from the observed IP node");
  assert.deepEqual(visible, records.map(row => ({
    observedIp: row.ipAddress,
    targetId: row.ownerAssetId,
    label: row.discoveryApproach === "IP Scan" ? "N/A" : row.endpointName ?? "Not recorded"
  })), "Each visible observation links only its own reporting endpoint");
}

export async function checkDiscoveryDeviceMenus(page, { base, date, historicalDate }) {
  const desktop = { width: 1600, height: 1000 };
  const narrow = { width: 390, height: 844 };
  const cases = [
    ["endpoints", "network=net-1&securityDomain=PROTECTED", date, desktop],
    ["installed-software", "system=sys-1", historicalDate, narrow],
    ["security-vulnerabilities", "businessService=svc-secure-email-gateway", historicalDate, desktop],
    ["compliance", "missionService=cap-strategic-comms-resilience", date, desktop],
    ["shadow-it", "network=net-1&securityDomain=PROTECTED", historicalDate, narrow],
    ["tools", "network=net-1&securityDomain=PROTECTED", historicalDate, narrow]
  ];
  for (const [view, scope, snapshot, viewport] of cases) {
    await page.setViewport(viewport);
    await page.goto(base + "/discovery-coverage?discoveryView=" + view + "&" + scope + "&dataDate=" + snapshot,
      { waitUntil: "networkidle0", timeout: 120000 });
    await page.waitForSelector("dialog.loading-modal[open]", { hidden: true });
    const hideSidebar = 'button[aria-label="Hide sidebar"]';
    if (viewport === narrow) {
      if (await page.$(hideSidebar)) await page.locator(hideSidebar).click();
      await page.waitForFunction(() => document.querySelector(".workspace-sidebar").getBoundingClientRect().width <= 45);
    }

    let trigger = ".endpoint-results tbody .device-drill-trigger";
    if (view === "tools") {
      await page.$eval(".coverage-gap-link", button => button.scrollIntoView({ block: "center" }));
      await page.locator(".coverage-gap-link").click();
      const drawer = "dialog.coverage-explorer-drawer[open]";
      await page.waitForSelector(drawer);
      await page.$eval(drawer, node => Promise.all(node.getAnimations().map(animation => animation.finished)));
      trigger = drawer + " tbody .device-drill-trigger";
    }
    if (view === "shadow-it") await checkShadowEndpointCells(page, snapshot);
    await checkDeviceDrillThroughs(page, trigger, snapshot);
  }
  await page.setViewport(desktop);
}
