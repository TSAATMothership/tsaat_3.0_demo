import { expect, it } from "vitest";
import path from "node:path";
import { projectFindingsAsOf } from "@/lib/findings-register-data";
import { buildRemediationPriorities } from "@/lib/remediation-priorities";
import { buildRiskTrend, riskProfileScope } from "@/lib/risk-profile";
import { buildAnalytics } from "@/lib/analytics";
import { buildScopedDiscoveryToolCoverage } from "@/lib/scoped-discovery-tool-coverage";
import { buildDiscoveryComplianceRows } from "@/lib/discovery-compliance-explorer";
import { filterDiscoveryAssets } from "@/lib/discovery-filter-scope";
import * as json from "@/lib/json-store/data-loader";
import { loadJsonSnapshotObservedMeasureEvidence } from "@/lib/json-store/observed-evidence";
import { loadObservedMeasuresConfiguration as loadJsonConfiguration } from "@/lib/json-store/observed-measures-configuration";
import { resolveKpiScope } from "@/lib/kpi-scope";
import { buildKpiRows, buildSpiRows, evaluateObservedKpis } from "@/lib/measures";
import { evaluateObservedMeasureEvidence } from "@/lib/observed-measures-evidence";
import { applyAssetFilters, parseFilters } from "@/lib/selectors";
import { parseSnapshotObservedEvidence } from "@/lib/snapshot-observed-evidence.mjs";
import { loadObservedMeasuresConfiguration as loadSqlConfiguration } from "@/lib/sql-observed-measures-configuration";
import { loadSqlSnapshotObservedMeasureEvidence } from "@/lib/sql-observed-evidence";
import { resolveAppDatabaseName } from "@/lib/sql-server";
import * as sql from "@/lib/sql-data-loader";
import { parityValue } from "../scripts/check-evidence-parity";
import { auditSampleMeasureCoverage } from "../scripts/prepare-synthetic-measure-evidence";
import { initializeJsonStore } from "../scripts/setup-json-store.mjs";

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
  expect(snapshots).toBe(12);
  const [sqlConfiguration, jsonConfiguration, sqlTools, jsonTools] = await Promise.all([
    loadSqlConfiguration(), loadJsonConfiguration(), sql.loadDiscoveryToolsSettings(), json.loadDiscoveryToolsSettings()
  ]);
  expect(sqlConfiguration).toEqual(jsonConfiguration);
  const dates = ["2026-09-19", "2026-09-26", "2026-10-03", "2026-10-10", "2026-10-17", "2026-10-24", "2026-10-31", "2026-11-07",
    "2026-11-14", "2026-11-21", "2026-11-28", "2026-12-03"];
  for (const date of dates) {
    const [left, right] = await Promise.all([
      sql.loadDatasetForDate(date, { profile: "full" }), json.loadDatasetForDate(date, { profile: "full" })
    ]);
    expect(left.snapshotDate).toBe(date);
    expect(right.snapshotDate).toBe(date);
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
    for (const scope of [{ network: "net-1" }, { system: "sys-1" }, { network: "net-new-1" }, { system: "sys-demo-kpi-net-new-1" },
      { network: "net-1", securityDomain: "PROTECTED" }, { network: "net-1", securityDomain: "NONE" }]) {
      const name = date + " " + JSON.stringify(scope);
      const filters = parseFilters(scope);
      const a = buildAnalytics(sqlDataset, sqlDataset.ictSystems, filters, sqlConfiguration.spiDefinitions);
      const b = buildAnalytics(jsonDataset, jsonDataset.ictSystems, filters, jsonConfiguration.spiDefinitions);
      expect(parityValue(a.statusTotals), name).toEqual(parityValue(b.statusTotals));
      expect(parityValue(a.findings), name).toEqual(parityValue(b.findings));
      expect(buildRiskTrend(a.findings, date), name).toEqual(buildRiskTrend(b.findings, date));
      for (const kind of ["network", "system"] as const) {
        const priorities = (dataset: typeof sqlDataset, definitions: typeof sqlConfiguration.severityDefinitions) => {
          const assets = riskProfileScope(dataset, filters, kind).assets;
          const findings = projectFindingsAsOf(dataset.findings ?? [], new Set(assets.map(asset => asset.id)), date);
          return buildRemediationPriorities(findings, date, definitions);
        };
        expect(priorities(sqlDataset, sqlConfiguration.severityDefinitions), name + " " + kind)
          .toEqual(priorities(jsonDataset, jsonConfiguration.severityDefinitions));
      }
      expect(parityValue(buildSpiRows(a, sqlConfiguration.spiDefinitions)), name)
        .toEqual(parityValue(buildSpiRows(b, jsonConfiguration.spiDefinitions)));
      const leftKpis = evaluateObservedKpis(sqlDataset, a, resolveKpiScope(sqlDataset, filters), sqlConfiguration.kpiDefinitions);
      const rightKpis = evaluateObservedKpis(jsonDataset, b, resolveKpiScope(jsonDataset, filters), jsonConfiguration.kpiDefinitions);
      expect(parityValue(buildKpiRows(sqlConfiguration.kpiDefinitions, leftKpis)), name)
        .toEqual(parityValue(buildKpiRows(jsonConfiguration.kpiDefinitions, rightKpis)));
      const leftAssets = filterDiscoveryAssets(applyAssetFilters(left.assets, left.ictSystems, filters));
      const rightAssets = filterDiscoveryAssets(applyAssetFilters(right.assets, right.ictSystems, filters));
      const leftCoverage = buildScopedDiscoveryToolCoverage(leftAssets, sqlTools, left.discoveryCoverageEvaluations);
      const rightCoverage = buildScopedDiscoveryToolCoverage(rightAssets, jsonTools, right.discoveryCoverageEvaluations);
      expect(parityValue(buildDiscoveryComplianceRows(leftAssets, leftCoverage, left)), name)
        .toEqual(parityValue(buildDiscoveryComplianceRows(rightAssets, rightCoverage, right)));
    }
  }
}, 600000);
