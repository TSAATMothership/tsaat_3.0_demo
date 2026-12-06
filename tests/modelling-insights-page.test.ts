import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/governance/modelling-insights/page";
import { isDataDateScopedPath } from "@/lib/data-date";
import { defaultPersonaSettings, parsePersonaSettings, personaAllowsHref } from "@/lib/personas";
import { activeWorkspaceItem } from "@/lib/workspace-navigation";

const { loadBriefing } = vi.hoisted(() => ({ loadBriefing: vi.fn() }));
vi.mock("@/lib/modelling-insights-data", () => ({ loadModellingInsights: loadBriefing }));
vi.mock("@/components/modelling-insights", () => ({
  ModellingInsights: ({ data }: { data: { snapshotDate: string } }) =>
    React.createElement("time", { dateTime: data.snapshotDate }, data.snapshotDate)
}));
vi.mock("@/components/route-ready-marker", () => ({
  RouteReadyMarker: () => React.createElement("span", { "data-ready": true })
}));

const pathname = "/governance/modelling-insights";
const id = "governance-modelling-insights";
const scope = { network: ["net-1", "net-2"], system: "sys-1", securityDomain: "SECRET", dataDate: "2026-11-24" };

beforeEach(() => {
  vi.stubGlobal("React", React);
  loadBriefing.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

it("adds Modelling Insights to scoped navigation while retaining the Discovery Insights bookmark", () => {
  expect(activeWorkspaceItem(pathname, new URLSearchParams())).toMatchObject({ id, label: "Modelling Insights" });
  expect(isDataDateScopedPath(pathname)).toBe(true);
  expect(activeWorkspaceItem("/governance/discovery-insights", new URLSearchParams())).toBeUndefined();
});

it("allows All sections while keeping existing and legacy persona selections intact", () => {
  const settings = defaultPersonaSettings();
  const entry = settings.personas[0];
  expect(entry.sections).toContain("governance");
  expect(personaAllowsHref(settings, null, pathname)).toBe(true);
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

it("waits for header scope before loading modelling evidence", async () => {
  const html = renderToStaticMarkup(await Page({ searchParams: { dataDate: scope.dataDate } }));
  expect(html).toContain("data-ready");
  expect(loadBriefing).not.toHaveBeenCalled();
});

it("reads the selected header scope and uses the reader's resolved snapshot", async () => {
  loadBriefing.mockResolvedValue({ snapshotDate: "2026-11-21" });
  const html = renderToStaticMarkup(await Page({ searchParams: {
    ...scope, topology_filters: "ignored", topologyCi: "asset:ignored", environment: "Production"
  } }));
  expect(loadBriefing).toHaveBeenCalledExactlyOnceWith(scope);
  expect(html).toMatch(/datetime="2026-11-21"/i);
});

it("offers a scoped retry without exposing private error details", async () => {
  loadBriefing.mockRejectedValue(new Error("Private connection details"));
  const html = renderToStaticMarkup(await Page({ searchParams: { ...scope, topologyCi: "ignored" } }));
  expect(html).toContain('role="alert"');
  expect(html).toContain(`${pathname}?network=net-1%2Cnet-2&amp;system=sys-1&amp;securityDomain=SECRET&amp;dataDate=2026-11-24`);
  expect(html).not.toContain("Private connection details");
  expect(html).not.toContain("ignored");
});
