import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveKpiScope } from "../lib/kpi-scope";
import { evaluateObservedKpis } from "../lib/measures";
import { isRealNetworkId } from "../lib/network-scope";
import { bundledObservedMeasuresConfiguration as configuration } from "../lib/observed-measures-configuration";
import { evaluateObservedMeasureEvidence } from "../lib/observed-measures-evidence";
import { buildRiskTrend } from "../lib/risk-profile";
import { auditSnapshotObservedEvidence, type SnapshotObservedEvidenceV1, type SnapshotObservedMeasureEvidence } from "../lib/snapshot-observed-evidence.mjs";
import { isSpiApplicableToAssetType } from "../lib/spi-definitions";
import type { Dataset, Finding, ICTSystem, ManagedNetwork, WorkstationAsset } from "../lib/types";
import { auditSampleEvidence, completeSampleEvidence } from "./sample-evidence.mjs";

export type SampleSnapshot = Dataset & { observedEvidence: SnapshotObservedEvidenceV1 };
const day = 86_400_000;
const firstObservation = "2026-09-19";
const evidenceLabel = "TSAAT synthetic measure exercise";
const sampleHost = "https://sample.example.test";
const packageName = "Sample Field Operations Client";
const packageVersion = "1.4-demo";
const spi = configuration.spiDefinitions.find(definition => definition.ruleKey === "production-workstation-critical-unsupported-software");

function offsetDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * day).toISOString().slice(0, 10);
}

function systemForNetwork(dataset: SampleSnapshot, network: ManagedNetwork, ordinal: number): ICTSystem {
  const candidate = dataset.ictSystems.find(system => system.networkId === network.id && system.modellingStatus
    && !system.id.startsWith("sys-demo-kpi-"));
  if (candidate) return candidate;

  const id = "sys-demo-kpi-" + network.id;
  const previous = dataset.ictSystems.find(system => system.id === id);
  if (previous) return previous;
  // Deliberate absence of ATO/DIIS in a few scenarios makes KPI failures visible.
  const hasAto = ordinal % 3 !== 0 || dataset.snapshotDate >= "2026-10-24";
  const diisDefined = ordinal % 4 !== 0 || (ordinal % 8 === 0 && dataset.snapshotDate >= "2026-10-31");
  const system: ICTSystem = {
    id, name: network.name + " Sample Operations", networkId: network.id,
    securityDomain: network.securityDomain, criticality: network.criticality,
    description: "Synthetic modelled service for the sample network's ATO and DIIS assessments.",
    owner: "TSAAT Sample Operations", supportEmail: "sample-operations@example.test",
    serviceCatalogueUrl: sampleHost + "/ict-systems/" + id,
    ...(hasAto ? { atoNumber: "DEMO-ATO-" + ordinal, grcUrl: sampleHost + "/ato/" + id } : {}),
    ...(diisDefined ? { diisId: "DEMO-DIIS-" + ordinal, diisUrl: sampleHost + "/diis/" + id } : {}),
    apmNumber: "APP-DEMO-" + ordinal,
    adfPlatform: false, enterprisePlatform: false, modellingStatus: true, diisDefined,
    missionCapabilities: [], businessServices: [], environments: []
  };
  network.ictSystemIds.push(id);
  dataset.ictSystems.push(system);
  return system;
}

function sampleWorkstation(network: ManagedNetwork, system: ICTSystem, ordinal: number, snapshotDate: string): WorkstationAsset {
  const id = "wks-demo-spi6-" + network.id;
  const observedAt = snapshotDate + "T08:00:00.000Z";
  return {
    id, name: network.name + " Sample Production Workstation", hostname: id + ".example.test",
    type: "workstation", ipAddress: "192.0.2." + (100 + ordinal),
    macAddress: "02:54:53:41:00:" + ordinal.toString(16).padStart(2, "0"),
    deviceModel: "Sample Operations Workstation", lastDiscoveredDate: observedAt,
    discoveredBy: "Demo: Endpoint Agent", cmdbRecordUrl: "https://cmdb.example.test/assets/" + id,
    networkId: network.id, securityDomain: system.securityDomain,
    systemContext: { systemId: system.id, environmentType: "Production" },
    lifecycle: { eolStatus: "Supported", warrantyStatus: "InWarranty" }, vulnerabilities: [],
    operatingSystem: { family: "Sample Desktop OS", vendor: "TSAAT Sample Lab", version: "11.0",
      supportStatus: "Supported", patchLevel: "DEMO-DESKTOP-R1" },
    installedSoftware: [{ name: packageName, version: packageVersion, filePath: "/opt/sample-field-client/bin/client",
      lastDiscoveredDate: observedAt, discoveredBy: "Demo: Software Scanner", supportStatus: "OutOfSupport" }]
  };
}

function syntheticFindings(workstations: WorkstationAsset[], snapshotDate: string): Finding[] {
  if (!spi) throw new Error("Missing SPI-6 production workstation rule.");
  const definition = spi;
  const classification = definition.classificationRules.find(rule => rule.enabled && rule.complianceStatus === "Non-compliant");
  if (!classification?.priorityRank || !classification.severityKey) throw new Error("No configured classification for SPI-6.");
  const findings: Finding[] = [];
  const elapsed = Math.round((Date.parse(snapshotDate) - Date.parse(firstObservation)) / day);
  for (let index = 0; index <= elapsed; index++) {
    const asset = workstations[index % workstations.length];
    const opened = offsetDate(firstObservation, index);
    // A rotation revisits a CI only after the previous exercise has closed.
    const closedOn = offsetDate(opened, 3 + index % 4);
    const closedTimestamp = closedOn <= snapshotDate ? closedOn + "T08:00:00.000Z" : null;
    const timestamp = opened + "T08:00:00.000Z";
    if (!closedTimestamp) asset.vulnerabilities.push({
      id: "demo-spi6-vulnerability-" + opened, assetId: asset.id, cve: "SAMPLE-SPI6-EXPOSURE",
      cveName: "Synthetic Field Operations Client exposure", cveCreatedDate: firstObservation,
      softwareName: packageName, softwareVersion: packageVersion,
      referenceUrl: sampleHost + "/scenarios/spi-6", description: "Fictional exposure for the production workstation exercise.",
      remediationGuidance: "Replace the synthetic unsupported client with a supported release.",
      criticality: "Critical", severity: "Critical", exploitability: "No Known Exploit",
      detectedDate: opened, capturedAt: timestamp, source: evidenceLabel
    });
    findings.push({
      id: "demo-spi6-finding-" + opened, spiId: definition.spiId, priorityRank: classification.priorityRank,
      severity: classification.severityKey, status: closedTimestamp ? "closed" : "open", complianceStatus: "Non-compliant",
      timestamp, closedTimestamp, sourceKind: "persisted",
      scope: { networkId: asset.networkId, systemId: asset.systemContext?.systemId ?? null,
        environmentType: "Production", assetId: asset.id },
      title: "Synthetic SPI-6 production workstation exposure",
      evidence: { source: evidenceLabel, assetName: asset.name, assetType: asset.type, productionContext: true,
        criticalVulnerability: true, outOfSupportSoftwareCount: 1 },
      recommendedAction: "Replace the synthetic unsupported client with a supported release."
    });
  }
  return findings;
}

export function addSyntheticMeasureEvidence(input: SampleSnapshot) {
  const dataset = structuredClone(input);
  const networks = dataset.managedNetworks.filter(network => network.modellingStatus && isRealNetworkId(network.id));
  if (networks.length < 7) throw new Error("The synthetic exercise requires at least seven sample networks.");
  const workstations = networks.map((network, index) => {
    const system = systemForNetwork(dataset, network, index + 1);
    const desired = sampleWorkstation(network, system, index + 1, dataset.snapshotDate);
    const previous = dataset.assets.findIndex(asset => asset.id === desired.id);
    if (previous !== -1) dataset.assets[previous] = desired;
    else dataset.assets.push(desired);
    if (!network.assetIds.includes(desired.id)) network.assetIds.push(desired.id);
    let production = system.environments.find(environment => environment.type === "Production");
    if (!production) {
      production = { id: system.id + "-demo-production", name: "Sample Production", type: "Production", assetIds: [] };
      system.environments.push(production);
    }
    if (!production.assetIds.includes(desired.id)) production.assetIds.push(desired.id);
    dataset.observedEvidence.operatingSystems[desired.id] = { nMinus: 0, currentSupportedMajor: 11 };
    return desired;
  });

  dataset.observedEvidence.findings = [
    ...dataset.observedEvidence.findings.filter(finding => !finding.id.startsWith("demo-spi6-finding-")),
    ...syntheticFindings(workstations, dataset.snapshotDate)
  ];
  return { ...completeSampleEvidence(dataset), observedEvidence: dataset.observedEvidence };
}

export function auditSampleMeasureCoverage(snapshot: Dataset, evidence: SnapshotObservedMeasureEvidence) {
  const dataset = evaluateObservedMeasureEvidence(snapshot, configuration, evidence);
  const scopedFindings = new Set(dataset.findings?.map(finding => JSON.stringify([finding.scope.assetId, finding.spiId])));
  const evaluations = dataset.spiEvaluations ?? [];
  const byAsset = new Map<string, number[]>();
  for (const evaluation of evaluations) {
    const sequence = byAsset.get(evaluation.assetId) ?? [];
    sequence.push(evaluation.spiId);
    byAsset.set(evaluation.assetId, sequence);
    if (evaluation.status !== "Compliant") assert(scopedFindings.has(JSON.stringify([evaluation.assetId, evaluation.spiId])),
      `${snapshot.snapshotDate}: missing finding for SPI-${evaluation.spiId} on ${evaluation.assetId}`);
  }
  assert(evaluations.length > 0);
  for (const asset of dataset.assets) assert.deepEqual(byAsset.get(asset.id) ?? [],
    configuration.spiDefinitions.filter(definition => isSpiApplicableToAssetType(definition, asset.type)).map(definition => definition.spiId),
    `${asset.id}: applicable SPI evaluations`);
  const findings = dataset.findings ?? [];
  for (const definition of configuration.spiDefinitions) assert(findings.some(finding => finding.spiId === definition.spiId),
    `${snapshot.snapshotDate}: no sample findings for SPI-${definition.spiId}`);

  const networks = dataset.managedNetworks.filter(network => network.modellingStatus && isRealNetworkId(network.id));
  const systems = dataset.ictSystems.filter(system => system.modellingStatus);
  const selections = [...networks.map(network => ({ managedNetwork: network.id })), ...systems.map(system => ({ ictSystem: system.id }))];
  for (const selection of selections) {
    const scope = resolveKpiScope(dataset, selection);
    assert(scope.systems.some(system => system.modellingStatus), JSON.stringify(selection) + ": no modelled KPI subjects");
    const results = evaluateObservedKpis(dataset, { findings: [], evaluations: [] }, scope, configuration.kpiDefinitions);
    assert.equal(results.length, configuration.kpiDefinitions.length);
    assert(results.every(result => result.applicableCount > 0), JSON.stringify(selection) + ": no assessed KPI results");
  }
  const expectedDays = Math.min(30, Math.round((Date.parse(snapshot.snapshotDate) - Date.parse(firstObservation)) / day) + 1);
  if (expectedDays > 0) {
    const dates = new Set(findings.filter(finding => finding.id.startsWith("demo-spi6-finding-")).map(finding => finding.timestamp.slice(0, 10)));
    const trend = buildRiskTrend(findings, snapshot.snapshotDate).points.slice(-expectedDays);
    assert.equal(trend.length, expectedDays);
    for (const point of trend) assert(dates.has(point.date) && point.high > 0, point.date + ": missing dated sample high-risk findings");
  }
  const syntheticDays = new Set(findings.filter(finding => finding.id.startsWith("demo-spi6-finding-"))
    .map(finding => finding.timestamp.slice(0, 10))).size;
  return { findings: findings.length, evaluations: evaluations.length, networks: networks.length, systems: systems.length, syntheticDays };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const apply = process.argv[2] === "--apply";
  if (process.argv.length > (apply ? 3 : 2)) throw new Error("Use --apply to write the reviewed repository sample fixtures.");
  const root = fileURLToPath(new URL("../data/", import.meta.url));
  const files = readdirSync(path.join(root, "snapshots")).filter(name => /^week-\d+\.json$/.test(name)).sort();
  const prepared = files.map(file => {
    const target = path.join(root, "snapshots", file);
    const input: SampleSnapshot = JSON.parse(readFileSync(target, "utf8"));
    const output = addSyntheticMeasureEvidence(input);
    const evidence = auditSnapshotObservedEvidence(output.observedEvidence, output);
    assert.deepEqual(auditSampleEvidence(output).errors, []);
    console.log(output.snapshotDate, auditSampleMeasureCoverage(output, evidence));
    const { observedEvidence, ...inventory } = output;
    // Keep the established pretty-printed inventory and compact evidence payload.
    const text = JSON.stringify(inventory, null, 2).slice(0,-2) + ',\n  "observedEvidence": ' + JSON.stringify(observedEvidence) + "\n}\n";
    return { target, text };
  });
  assert(prepared.length >= 5);
  if (apply) {
    for (const { target, text } of prepared) writeFileSync(target, text);
    writeFileSync(path.join(root, "current.json"), prepared.at(-1)!.text);
  }
}
