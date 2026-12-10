import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MeasuresExplorer } from "@/components/measures-explorer";
import { PersonaProvider } from "@/components/persona-provider";
import { initialMeasureFilters, type MeasureFilters, type MeasureRecord } from "@/lib/measures-explorer";

const indicator: MeasureRecord = {
  id: "KPI-1", name: "Test indicator", description: "What is assessed", successMeasure: "Expected result",
  scorePercent: 50, compliant: 2, nonCompliant: 1, unknown: 1, total: 4,
  reportHref: null, assetTypeBreakdown: []
};
function render(mode: "kpi" | "spi", rows: MeasureRecord[], initialFilters: MeasureFilters = { columns: {}, search: "" }) {
  return renderToStaticMarkup(React.createElement(PersonaProvider, {
    children: React.createElement(MeasuresExplorer, { mode, rows, initialFilters, endpointScope: "system=sys-1&dataDate=2026-11-28" })
  }));
}
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

describe("measure table layouts", () => {
  it.each(["kpi", "spi"] as const)("aligns %s headers, responsive cell labels and expanded details", mode => {
    const id = mode.toUpperCase() + "-1";
    const html = render(mode, [{ ...indicator, id }]);
    const labels = ["Indicator", "ICT Systems", "Networks", "Observed result", "Compliance", "Assessed", "Reports"];
    expect([...html.matchAll(/aria-label="Filter ([^"]+)"/g)].map(match => match[1])).toEqual(labels);
    expect([...html.matchAll(/class="endpoint-record-label" aria-hidden="true">([^<]+)</g)].map(match => match[1])).toEqual(labels);
    expect(html).toMatch(new RegExp(`id="measure-detail-${id}"><td[^>]+colspan="${labels.length}"`, "i"));
    expect(html.slice(0, html.indexOf(`id="measure-detail-${id}"`))).not.toContain("measure-assessment-link");
  });

  it("links each SPI group and total to the corresponding scoped assessment", () => {
    const id = "SPI-2";
    const groups: MeasureRecord["assetTypeBreakdown"] = [
      { id: "server", label: "Servers", compliant: 2, nonCompliant: 0, unknown: 1 },
      { id: "workstation", label: "Workstations", compliant: 0, nonCompliant: 1, unknown: 0 }
    ];
    const html = render("spi", [{ ...indicator, id, assetTypeBreakdown: groups }]);
    const rows = html.match(/<tr\b[^>]*><th\b[^>]*scope="row"[^>]*>(?:Servers|Workstations|Total)<\/th>.*?<\/tr>/g) ?? [];
    expect(rows).toHaveLength(3);
    expect(html).toMatch(/<tfoot[^>]*><tr[^>]*><th[^>]*scope="row"[^>]*>Total<\/th>/);
    const statuses = ["compliant", "nonCompliant", "unknown"] as const;
    for (const [index, row] of rows.entries()) {
      const group = groups[index];
      const counts = group ?? indicator;
      const links = [...row.matchAll(/<a\b([^>]+)>(.*?)<\/a>/g)];
      expect(links).toHaveLength(statuses.length);
      for (const [position, status] of statuses.entries()) {
        const [, attributes, label] = links[position];
        const href = /href="([^"]+)"/.exec(attributes)?.[1] ?? "";
        const url = new URL(href.replaceAll("&amp;", "&"), "http://localhost");
        expect(url.pathname).toBe("/discovery-coverage");
        expect(Object.fromEntries(url.searchParams)).toMatchObject({ discoveryView: "endpoints", assessment: "spi",
          system: "sys-1", dataDate: "2026-11-28", indicatorId: id, assessmentStatus: status });
        expect(url.searchParams.get("assetGroup")).toBe(group?.id ?? null);
        expect(attributes).toContain('target="_blank"');
        expect(label.replace(/<[^>]+>/g, "").match(/\d+/)?.[0]).toBe(String(counts[status]));
      }
    }
  });

  it.each(["kpi", "spi"] as const)("keeps saved %s count filters effective and removable", mode => {
    const prefix = mode.toUpperCase();
    const filters = initialMeasureFilters({ measureFilters: JSON.stringify({
      search: "", columns: { nonCompliant: ["1"] }, ranges: { compliant: { min: 2 } }
    }) });
    const html = render(mode, [
      { ...indicator, id: `${prefix}-1` },
      { ...indicator, id: `${prefix}-2`, compliant: 3, nonCompliant: 0, scorePercent: 75 },
      { ...indicator, id: `${prefix}-3`, compliant: 1, unknown: 2, scorePercent: 25 }
    ], filters);
    expect([...html.matchAll(/id="measure-detail-([^"]+)"/g)].map(match => match[1])).toEqual([`${prefix}-1`]);
    expect(html).toContain('aria-label="Clear Non-compliant table filter"');
    expect(html).toContain('aria-label="Clear Compliant range filter"');
    expect(html).not.toMatch(/aria-label="Filter (?:Compliant|Non-compliant|Unknown)[,"]/);
  });
});
