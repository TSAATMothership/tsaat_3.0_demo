import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/governance/discovery-compliance-insights/page";
import { isDataDateScopedPath } from "@/lib/data-date";
import { defaultPersonaSettings, parsePersonaSettings, personaAllowsHref } from "@/lib/personas";
import { activeWorkspaceItem } from "@/lib/workspace-navigation";

const { loadBriefing } = vi.hoisted(() => ({ loadBriefing: vi.fn() }));
vi.mock("@/lib/discovery-compliance-insights-data", () => ({ loadDiscoveryComplianceInsights: loadBriefing }));
vi.mock("@/components/discovery-compliance-insights", () => ({
  DiscoveryComplianceInsights: ({ data }: { data: { snapshotDate: string } }) =>
    React.createElement("time", { dateTime: data.snapshotDate }, data.snapshotDate)
}));
vi.mock("@/components/route-ready-marker", () => ({
  RouteReadyMarker: () => React.createElement("span", { "data-ready": true })
}));

const pathname = "/governance/discovery-compliance-insights";
const id = "governance-discovery-compliance-insights";
const scope = { network: undefined, system: "sys-1", securityDomain: "SECRET", dataDate: "2026-12-03" };

beforeEach(() => {
  vi.stubGlobal("React", React);
  loadBriefing.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

it("registers the briefing without repurposing the retired Discovery Insights bookmark", () => {
  expect(activeWorkspaceItem(pathname, new URLSearchParams())?.id).toBe(id);
  expect(isDataDateScopedPath(pathname)).toBe(true);
  expect(activeWorkspaceItem("/governance/discovery-insights", new URLSearchParams())).toBeUndefined();
});

it("requires an explicit permission for saved personas while allowing All sections", () => {
  const settings = defaultPersonaSettings();
  expect(personaAllowsHref(settings, null, pathname)).toBe(true);
  const entry = settings.personas[0];
  expect(entry.sections).toContain("governance");
  expect(personaAllowsHref(settings, entry.id, pathname)).toBe(false);
  const legacy = parsePersonaSettings({
    ...settings,
    schemaVersion: 1,
    personas: settings.personas.map(({ id, sections }) => ({ id, sections }))
  });
  expect(personaAllowsHref(legacy, entry.id, pathname)).toBe(false);
  entry.pages.push(id);
  expect(personaAllowsHref(parsePersonaSettings(settings, { forWrite: true }), entry.id, pathname)).toBe(true);
});

it("renders route readiness without loading evidence before scope selection", async () => {
  const html = renderToStaticMarkup(await Page({ searchParams: { dataDate: scope.dataDate } }));
  expect(html).toContain("data-ready");
  expect(loadBriefing).not.toHaveBeenCalled();
});

it("passes header scope to the reader and renders its resolved snapshot", async () => {
  loadBriefing.mockResolvedValue({ snapshotDate: "2026-11-21" });
  const html = renderToStaticMarkup(await Page({ searchParams: { ...scope, discoveryFilters: "ignored", environment: "Production" } }));
  expect(loadBriefing).toHaveBeenCalledExactlyOnceWith(scope);
  expect(html).toMatch(/datetime="2026-11-21"/i);
});

it("sanitizes load errors and preserves header scope on retry", async () => {
  loadBriefing.mockRejectedValue(new Error("Private connection details"));
  const html = renderToStaticMarkup(await Page({ searchParams: { ...scope, discoveryFilters: "ignored" } }));
  expect(html).toContain('role="alert"');
  expect(html).toContain(`${pathname}?system=sys-1&amp;securityDomain=SECRET&amp;dataDate=2026-12-03`);
  expect(html).not.toContain("Private connection details");
  expect(html).not.toContain("ignored");
});
