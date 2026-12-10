import { expect, it } from "vitest";
import path from "node:path";
import { findingDurationDays, findingsByDuration } from "@/lib/findings-duration";
import { projectFindingsAsOf } from "@/lib/findings-register-data";
import { buildRemediationPriorities } from "@/lib/remediation-priorities";
import { buildRiskProfile, buildRiskTrend, riskProfileScope } from "@/lib/risk-profile";
import { buildAnalytics } from "@/lib/analytics";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";
import { buildDiscoveryComplianceRows } from "@/lib/discovery-compliance-explorer";
import { filterDiscoveryAssets } from "@/lib/discovery-filter-scope";
import * as json from "@/lib/json-store/data-loader";
import { loadJsonSnapshotObservedMeasureEvidence } from "@/lib/json-store/observed-evidence";
import { loadObservedMeasuresConfiguration as loadJsonConfiguration } from "@/lib/json-store/observed-measures-configuration";
import { resolveKpiScope } from "@/lib/kpi-scope";
import { buildKpiRows, buildSpiRows, evaluateObservedKpis } from "@/lib/measures";
import { buildSpiExplorerRows } from "@/lib/measures-explorer-model";
import { measureEndpointIds } from "@/lib/measure-endpoint-selection";
import { buildModellingInsights } from "@/lib/modelling-insights-data";
import type { MeasureEndpointAssessment } from "@/lib/endpoint-explorer";
import { evaluateObservedMeasureEvidence } from "@/lib/observed-measures-evidence";
import { applyAssetFilters, parseFilters } from "@/lib/selectors";
import { parseSnapshotObservedEvidence } from "@/lib/snapshot-observed-evidence.mjs";
import { loadObservedMeasuresConfiguration as loadSqlConfiguration } from "@/lib/sql-observed-measures-configuration";
import { loadSqlSnapshotObservedMeasureEvidence } from "@/lib/sql-observed-evidence";
import { resolveAppDatabaseName } from "@/lib/sql-server";
import * as sql from "@/lib/sql-data-loader";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";
import { resolveWorkspaceServiceScope } from "@/lib/workspace-service-scope";
import { parityValue } from "../scripts/check-evidence-parity";
import { auditSampleMeasureCoverage } from "../scripts/prepare-synthetic-measure-evidence";
import { initializeJsonStore } from "../scripts/setup-json-store.mjs";

const calendarDay = (timestamp: string) => Math.floor(Date.parse(timestamp) / 86_400_000);
const percent = (count: number, total: number) => total ? Math.round(count * 1000 / total) / 10 : null;

it("counts offset timestamps on their UTC dates when projecting open and closed totals", () => {
  const scope = { assetId: "ci", networkId: "net", systemId: null, environmentType: null };
  const base = { spiId: 1, priorityRank: 1, severity: "High Risk", complianceStatus: "Non-compliant",
    status: "open", evidence: {}, scope, title: "", recommendedAction: "" } as const;
  const findings = projectFindingsAsOf([
    { ...base, id: "utc-open", timestamp: "2026-12-04T04:00:00+11:00" },
    { ...base, id: "utc-future", timestamp: "2026-12-03T23:30:00-05:00" },
    { ...base, id: "utc-closed", timestamp: "2026-12-01T00:00:00Z", status: "closed",
      closedTimestamp: "2026-12-04T02:00:00+11:00" },
    { ...base, id: "utc-closure-pending", timestamp: "2026-12-01T00:00:00Z", status: "closed",
      closedTimestamp: "2026-12-03T23:30:00-05:00" }
  ], new Set(["ci"]), "2026-12-03");
  expect(findings.map(row => [row.id, row.status, row.closedTimestamp, findingDurationDays(row, "2026-12-03")])).toEqual([
    ["utc-open", "open", null, 0],
    ["utc-closed", "closed", "2026-12-04T02:00:00+11:00", 2],
    ["utc-closure-pending", "open", null, 2]
  ]);
});

it("uses whole elapsed days for closed findings, including closures across UTC midnight", () => {
  const closed = { status: "closed", timestamp: "2026-12-01T23:00:00Z" } as const;
  expect(findingDurationDays({ ...closed, closedTimestamp: "2026-12-02T00:30:00Z" }, "2026-12-03")).toBe(0);
  expect(findingDurationDays({ ...closed, closedTimestamp: "2026-12-03T10:00:00+11:00" }, "2026-12-04")).toBe(1);
  expect(findingDurationDays(closed, "2026-12-03")).toBeNull();
  expect(findingDurationDays({ ...closed, closedTimestamp: "invalid" }, "2026-12-03")).toBeNull();
  expect(findingDurationDays({ ...closed, closedTimestamp: "2026-12-01T21:00:00Z" }, "2026-12-03")).toBeNull();
});

it("rejects finding evidence from the future and a payload attached to a different date", () => {
  const value = { version: 1, snapshotDate: "2026-11-07", findings: [], operatingSystems: {} };
  expect(parseSnapshotObservedEvidence(value, value.snapshotDate)).toEqual(value);
  expect(() => parseSnapshotObservedEvidence(value, "2026-10-31")).toThrow(/snapshot/);
  expect(() => parseSnapshotObservedEvidence({ ...value, findings: [{
    id: "future", spiId: 1, priorityRank: 1, severity: "High Risk", title: "Evidence", recommendedAction: "",
    complianceStatus: "Non-compliant", status: "open", evidence: {}, timestamp: "2026-11-08T00:00:00.000Z",
    scope: { assetId: "one", networkId: "network", systemId: null, environmentType: null }
  }] })).toThrow(/finding evidence/);
});

it.skipIf(!process.env.TSAAT_EVIDENCE_PARITY_DATABASE)("compares restored evidence and visible calculations across SQL and No-SQL", async () => {
  const database = process.env.TSAAT_EVIDENCE_PARITY_DATABASE;
  const directory = process.env.TSAAT_JSON_DATA_DIR;
  expect(database).toMatch(/^TSAAT_(?:EvidenceParity|ObservedPort)_[A-Za-z0-9_]+$/);
  expect(await resolveAppDatabaseName()).toBe(database);
  if (!directory || !path.isAbsolute(directory)) throw Error("Select an isolated No-SQL store.");
  const { snapshots } = await initializeJsonStore({ target: directory });
  const dates = ["2026-09-19", "2026-09-26", "2026-10-03", "2026-10-10", "2026-10-17", "2026-10-24", "2026-10-31", "2026-11-07",
    "2026-11-14", "2026-11-21", "2026-11-28", "2026-12-03", "2026-12-05"];
  expect(snapshots).toBe(dates.length);
  const [sqlConfiguration, jsonConfiguration, sqlTools, jsonTools] = await Promise.all([
    loadSqlConfiguration(), loadJsonConfiguration(), sql.loadDiscoveryToolsSettings(), json.loadDiscoveryToolsSettings()
  ]);
  expect(sqlConfiguration).toEqual(jsonConfiguration);
  for (const date of dates) {
    const [left, right] = await Promise.all([
      sql.loadDatasetForDate(date, { profile: "full" }), json.loadDatasetForDate(date, { profile: "full" })
    ]);
    expect(left.snapshotDate).toBe(date);
    expect(right.snapshotDate).toBe(date);
    if (date === "2026-12-05") {
      const selectedService = { businessService: "svc-demo-unassigned-print", securityDomain: "UNKNOWN", dataDate: date };
      for (const [provider, inventory] of [[sql, left], [json, right]] as const) {
        const scope = resolveWorkspaceServiceScope(inventory, selectedService);
        expect(scope).toEqual({ snapshotDate: date, systemIds: ["sys-21"], networkIds: [], assetIds: ["prd-demo-no-network"] });
        const params = { ...selectedService, system: scope.systemIds };
        const model = buildModellingInsights(await provider.loadTopologyDatasetForDate(date, params), params);
        expect(model.ciTotal).toBe(1);
        expect(model.ciGaps).toMatchObject([{ sourceId: "prd-demo-no-network", status: "systemOnly", networkNames: [] }]);
        expect(model.networks).toEqual([]);
      }
    }
    if (left.snapshotId === undefined || right.snapshotId === undefined) throw Error("Missing snapshot identity.");
    const [sqlEvidence, jsonEvidence] = await Promise.all([
      loadSqlSnapshotObservedMeasureEvidence(left.snapshotId), loadJsonSnapshotObservedMeasureEvidence(right.snapshotId)
    ]);
    expect(sqlEvidence).toEqual(jsonEvidence);
    expect(sqlEvidence.findings.length).toBeGreaterThan(0);
    const registrations = (data: typeof left) => data.ictSystems.filter(system => system.id.startsWith("sys-demo-kpi-"))
      .map(system => ({ id: system.id, atoNumber: system.atoNumber, diisId: system.diisId, diisDefined: system.diisDefined }));
    expect(parityValue(registrations(left)), date).toEqual(parityValue(registrations(right)));
    const sqlCoverage = auditSampleMeasureCoverage(left, sqlEvidence);
    expect(sqlCoverage).toEqual(auditSampleMeasureCoverage(right, jsonEvidence));
    if (date === dates.at(-1)) expect(sqlCoverage.syntheticDays).toBeGreaterThanOrEqual(30);
    const sqlDataset = evaluateObservedMeasureEvidence(left, sqlConfiguration, sqlEvidence);
    const jsonDataset = evaluateObservedMeasureEvidence(right, jsonConfiguration, jsonEvidence);
    const scopes: WorkspaceSearchParams[] = [{ network: "net-1" }, { system: "sys-1" }, { network: "net-new-1" }, { system: "sys-demo-kpi-net-new-1" },
      { network: "net-1,net-2" }, { system: "sys-1,sys-2" },
      { network: "net-1", securityDomain: "PROTECTED" }, { network: "net-1", securityDomain: "SECRET" },
      { network: "net-1", securityDomain: "NONE" }];
    if (date === dates[0] || date === dates.at(-1)) {
      scopes.push({ system: "sys-1", missionService: "cap-air-tasking-management" },
        { system: "sys-1,sys-2", businessService: "svc-command-portal", securityDomain: "PROTECTED" },
        { missionService: "missing" });
    }
    for (const scope of scopes) {
      const name = date + " " + JSON.stringify(scope);
      const filters = parseFilters(scope);
      const a = buildAnalytics(sqlDataset, sqlDataset.ictSystems, filters, sqlConfiguration.spiDefinitions);
      const b = buildAnalytics(jsonDataset, jsonDataset.ictSystems, filters, jsonConfiguration.spiDefinitions);
      expect(parityValue(a.statusTotals), name).toEqual(parityValue(b.statusTotals));
      expect(parityValue(a.findings), name).toEqual(parityValue(b.findings));
      expect(buildRiskTrend(a.findings, date), name).toEqual(buildRiskTrend(b.findings, date));
      for (const kind of ["network", "system"] as const) {
        const audit = (dataset: typeof sqlDataset, configuration: typeof sqlConfiguration, analytics: typeof a, settings: typeof sqlTools) => {
          const scope = riskProfileScope(dataset, filters, kind);
          const ids = new Set(scope.assets.map(asset => asset.id));
          const evidence = (dataset.findings ?? []).filter(finding => ids.has(finding.scope.assetId));
          const findings = projectFindingsAsOf(evidence, ids, date);
          const model = buildRiskProfile({ dataset, scope, settings, kind, evaluations: analytics.evaluations, findings,
            severityDefinitions: configuration.severityDefinitions });
          const priorities = buildRemediationPriorities(findings, date, configuration.severityDefinitions);
          const context = name + " " + kind;
          const end = calendarDay(date);
          const durations = findings.map(row => {
            const duration = findingDurationDays(row, date);
            if (row.status === "open") {
              expect(row.closedTimestamp, context).toBeNull();
              expect(duration, context).toBe(end - calendarDay(row.timestamp));
            } else {
              expect(row.closedTimestamp, context).toBeTruthy();
              const elapsed = Date.parse(row.closedTimestamp ?? "") - Date.parse(row.timestamp);
              expect(duration, context).toBe(Math.floor(elapsed / 86_400_000));
            }
            return { id: row.id, openTimestamp: row.timestamp, closeTimestamp: row.closedTimestamp, duration };
          });
          const opened = evidence.filter(row => calendarDay(row.timestamp) <= end &&
            (!row.closedTimestamp || calendarDay(row.closedTimestamp) > end));
          const severe = opened.filter(row => row.severity === "Critical Exposure" || row.severity === "High Risk");

          expect(model.rows.reduce((sum, row) => sum + row.ciCount, 0), context).toBe(ids.size);
          expect(model.rows.reduce((sum, row) => sum + row.openFindings, 0), context).toBe(opened.length);
          expect(model.openFindings, context).toBe(opened.length);
          expect(model.severeFindings, context).toBe(severe.length);
          expect(model.overdueFindings, context).toBe(opened.filter(row => end - calendarDay(row.timestamp) > 90).length);
          expect(model.p1p2, context).toBe(opened.filter(row => [1, 2].includes(row.priorityRank)).length);
          expect(model.severities.reduce((sum, row) => sum + row.count, 0), context).toBe(opened.length);
          for (const { key, count } of model.severities) {
            expect(count, context).toBe(opened.filter(row => row.severity === key).length);
          }
          expect(model.findingsByDuration.reduce((sum, row) => sum + row.total, 0), context).toBe(opened.length);
          expect(priorities.priorities.reduce((sum, row) => sum + row.total, 0), context).toBe(opened.length);
          const ageBounds = [[0, 7], [8, 15], [16, 30], [31, 60], [61, 90], [91, 180], [181, Infinity]];
          for (const row of priorities.priorities) {
            const group = opened.filter(finding => row.label === "Unknown"
              ? !Number.isInteger(finding.priorityRank) || finding.priorityRank < 1 || finding.priorityRank > 7
              : row.label === "P" + finding.priorityRank);
            expect(row.total, context).toBe(group.length);
            expect(row.ages.reduce((sum, band) => sum + band.count, row.unknownAge), context).toBe(row.total);
            expect(row.severities.reduce((sum, severity) => sum + severity.count, 0), context).toBe(row.total);
            for (const { bandIndex, count } of row.ages) {
              const [min, max] = ageBounds[bandIndex];
              expect(count, context).toBe(group.filter(finding => {
                const age = end - calendarDay(finding.timestamp);
                return age >= min && age <= max;
              }).length);
            }
          }
          for (const point of model.trend.points.filter((_, index) => [0, 275, 335, 364].includes(index))) {
            const day = calendarDay(point.date);
            const active = evidence.filter(row => calendarDay(row.timestamp) <= day &&
              (!row.closedTimestamp || calendarDay(row.closedTimestamp) > day));
            expect(point, context).toEqual({ date: point.date,
              critical: active.filter(row => row.severity === "Critical Exposure").length,
              high: active.filter(row => row.severity === "High Risk").length });
          }

          const spiChecks = (dataset.spiEvaluations ?? []).filter(row => ids.has(row.assetId));
          const compliant = spiChecks.filter(row => row.status === "Compliant").length;
          expect(model.spi, context).toEqual({ compliant,
            nonCompliant: spiChecks.filter(row => row.status === "Non-compliant").length,
            unknown: spiChecks.filter(row => row.status === "Unknown").length,
            total: spiChecks.length, percent: percent(compliant, spiChecks.length) });

          const coverage = new Map(dataset.discoveryCoverageEvaluations?.map(row => [row.assetId, row.toolValues]));
          const counts = { compliant: 0, nonCompliant: 0, unknown: 0, inapplicable: 0 };
          for (const asset of scope.assets) {
            const tools = settings.tools.filter(tool => tool.assetTypeScope[asset.type] === "required");
            const detected = coverage.get(asset.id);
            if (!tools.length) counts.inapplicable++;
            else if (!detected) counts.unknown++;
            else if (tools.every(tool => detected[tool.id] === 1)) counts.compliant++;
            else counts.nonCompliant++;
          }
          const total = ids.size - counts.inapplicable;
          expect(model.discovery, context).toEqual({ ...counts, total, percent: percent(counts.compliant, total) });
          const radar = buildScopedDiscoveryToolCoverage(scope.assets, settings, dataset.discoveryCoverageEvaluations);
          for (const tool of settings.tools) {
            const applicable = scope.assets.filter(asset => tool.assetTypeScope[asset.type] === "required");
            const card = radar.toolCards.find(card => card.id === tool.id);
            const covered = applicable.filter(asset => coverage.get(asset.id)?.[tool.id] === 1).length;
            expect(card && { applicable: card.applicable, covered: card.covered, missing: card.missing, percent: card.coveragePercent }, context)
              .toEqual(applicable.length ? { applicable: applicable.length, covered, missing: applicable.length - covered,
                percent: Number((covered / applicable.length * 100).toFixed(1)) } : undefined);
          }
          const closedDurationBands = findingsByDuration(findings, date, "closed");
          const closed = evidence.filter(row => row.closedTimestamp && calendarDay(row.closedTimestamp) <= end)
            .map(row => Math.floor((Date.parse(row.closedTimestamp ?? "") - Date.parse(row.timestamp)) / 86_400_000));
          for (const { min, max, total, unknownDate } of closedDurationBands) {
            expect(total, context).toBe(unknownDate ? 0 : closed.filter(days => days >= (min ?? 0) && days <= (max ?? Infinity)).length);
          }
          expect(closedDurationBands.reduce((sum, band) => sum + band.total, 0), context).toBe(closed.length);
          return { model, priorities, durations: parityValue(durations), closedDurationBands };
        };
        expect(audit(sqlDataset, sqlConfiguration, a, sqlTools), name + " " + kind)
          .toEqual(audit(jsonDataset, jsonConfiguration, b, jsonTools));
      }
      expect(parityValue(buildSpiRows(a, sqlConfiguration.spiDefinitions)), name)
        .toEqual(parityValue(buildSpiRows(b, jsonConfiguration.spiDefinitions)));
      const sqlSpis = buildSpiExplorerRows(sqlDataset, a, sqlConfiguration.spiDefinitions, filters);
      const jsonSpis = buildSpiExplorerRows(jsonDataset, b, jsonConfiguration.spiDefinitions, filters);
      expect(sqlSpis.map(row => row.assetTypeBreakdown), name).toEqual(jsonSpis.map(row => row.assetTypeBreakdown));
      const leftKpis = evaluateObservedKpis(sqlDataset, a, resolveKpiScope(sqlDataset, filters), sqlConfiguration.kpiDefinitions);
      const rightKpis = evaluateObservedKpis(jsonDataset, b, resolveKpiScope(jsonDataset, filters), jsonConfiguration.kpiDefinitions);
      expect(parityValue(buildKpiRows(sqlConfiguration.kpiDefinitions, leftKpis)), name)
        .toEqual(parityValue(buildKpiRows(jsonConfiguration.kpiDefinitions, rightKpis)));
      const [sqlEndpoints, jsonEndpoints] = await Promise.all([
        sql.loadEndpointExplorerData({ ...scope, dataDate: date }),
        json.loadEndpointExplorerData({ ...scope, dataDate: date })
      ]);
      const selections: MeasureEndpointAssessment[] = (["compliant", "nonCompliant", "unknown"] as const).flatMap(status => [
        ...sqlConfiguration.kpiDefinitions.map(item => ({ assessment: "kpi" as const, indicatorId: item.id, status })),
        ...sqlConfiguration.spiDefinitions.map(item => ({ assessment: "spi" as const, indicatorId: `SPI-${item.spiId}`, status })),
        { assessment: "spi" as const, indicatorId: "SPI-2", status, assetGroup: "server" }
      ]);
      for (const selection of selections) {
        const sqlMatches = measureEndpointIds(selection, sqlDataset, filters, a.evaluations, sqlConfiguration);
        const jsonMatches = measureEndpointIds(selection, jsonDataset, filters, b.evaluations, jsonConfiguration);
        expect(sqlEndpoints.rows.map(row => row.assetId).filter(id => sqlMatches.has(id)).sort(), name + " " + JSON.stringify(selection))
          .toEqual(jsonEndpoints.rows.map(row => row.assetId).filter(id => jsonMatches.has(id)).sort());
      }
      const leftAssets = filterDiscoveryAssets(applyAssetFilters(left.assets, left.ictSystems, filters), scope);
      const rightAssets = filterDiscoveryAssets(applyAssetFilters(right.assets, right.ictSystems, filters), scope);
      const leftCoverage = buildScopedDiscoveryToolCoverage(leftAssets, sqlTools, left.discoveryCoverageEvaluations);
      const rightCoverage = buildScopedDiscoveryToolCoverage(rightAssets, jsonTools, right.discoveryCoverageEvaluations);
      expect(parityValue(buildDiscoveryComplianceRows(leftAssets, leftCoverage, left)), name)
        .toEqual(parityValue(buildDiscoveryComplianceRows(rightAssets, rightCoverage, right)));
    }
  }
}, 600000);
