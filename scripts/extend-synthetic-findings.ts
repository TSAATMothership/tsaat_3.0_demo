import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { evaluateObservedMeasureEvidence } from "../lib/observed-measures-evidence";
import { bundledObservedMeasuresConfiguration } from "../lib/observed-measures-configuration";
import { auditSnapshotObservedEvidence } from "../lib/snapshot-observed-evidence.mjs";
import type { Finding } from "../lib/types";
import { auditSampleEvidence } from "./sample-evidence.mjs";
import { addSyntheticMeasureEvidence, auditSampleMeasureCoverage, type SampleSnapshot } from "./prepare-synthetic-measure-evidence";

const dayMs = 86_400_000;
const endDate = "2026-12-03";
const start = Date.parse(endDate) - 89 * dayMs;
const captures = ["2026-11-14", "2026-11-21", "2026-11-28", endDate];
const currentPath = "data/current.json";
const seed: SampleSnapshot = JSON.parse(readFileSync("data/snapshots/week-08.json", "utf8"));
const evaluated = evaluateObservedMeasureEvidence(seed, bundledObservedMeasuresConfiguration, seed.observedEvidence);
const groups = new Map<string, Finding[]>();
for (const finding of evaluated.findings ?? []) {
  if (finding.id.startsWith("demo-spi6-finding-") || !["Critical Exposure", "High Risk"].includes(finding.severity)) continue;
  const key = JSON.stringify([finding.scope.networkId, finding.scope.systemId, finding.severity]);
  const group = groups.get(key) ?? [];
  group.push(finding);
  groups.set(key, group);
}
const dateAt = (offset: number) => new Date(start + offset * dayMs).toISOString().slice(0, 10);
const exemplarIds = new Set([...groups.values()].flat().map(finding => finding.id));

function exerciseFindings(snapshotDate: string): Finding[] {
  return [...groups.values()].flatMap(group => [...group].sort((left, right) => left.id.localeCompare(right.id)).map((finding, index) => {
    // Overlapping cohorts stagger openings and closures independently in each scope.
    const cohort = index % 5;
    const cyclePosition = Math.floor(index / 5);
    const phase = [0, 5, 29, 46, 64][cohort];
    const openingOffset = cohort === 0 ? -100 : phase + cyclePosition % 18;
    const closingOffset = cohort === 0 ? 120 : openingOffset + 14 + cyclePosition % 12;
    const pending = dateAt(openingOffset) > snapshotDate;
    const opened = dateAt(pending ? -105 - index % 9 : openingOffset);
    const closed = dateAt(pending ? -93 - index % 5 : closingOffset);
    const closedTimestamp = closed <= snapshotDate ? closed + "T05:00:00.000Z" : null;
    return { ...finding, id: (pending ? "demo-trend-prior-" : "demo-trend-") + finding.id,
      timestamp: opened + "T05:00:00.000Z", closedTimestamp, status: closedTimestamp ? "closed" : "open",
      evidence: { ...finding.evidence, timeline: "Synthetic 90-day trend exercise", originalFindingId: finding.id } };
  }));
}

const apply = process.argv[2] === "--apply";
if (process.argv.length > (apply ? 3 : 2)) throw new Error("Use --apply to write the bundled exercise snapshots.");
const currentDate = existsSync(currentPath) ? JSON.parse(readFileSync(currentPath, "utf8")).snapshotDate : undefined;
for (const [index, date] of captures.entries()) {
  const source = structuredClone(seed);
  source.snapshotDate = source.observedEvidence.snapshotDate = date;
  source.generatedAt = date + "T10:00:00.000Z";
  source.observedEvidence.findings = [
    ...source.observedEvidence.findings.filter(finding => !exemplarIds.has(finding.id)),
    ...exerciseFindings(date)
  ];
  const output = addSyntheticMeasureEvidence(source);
  const evidence = auditSnapshotObservedEvidence(output.observedEvidence, output);
  assert.deepEqual(auditSampleEvidence(output).errors, []);
  console.log(date, auditSampleMeasureCoverage(output, evidence));
  if (apply) {
    const { observedEvidence, ...inventory } = output;
    const text = JSON.stringify(inventory, null, 2).slice(0, -2) + ',\n  "observedEvidence": ' + JSON.stringify(observedEvidence) + "\n}\n";
    writeFileSync("data/snapshots/week-" + String(index + 9).padStart(2, "0") + ".json", text);
    if (date === endDate && (!currentDate || currentDate <= endDate)) writeFileSync(currentPath, text);
  }
}
