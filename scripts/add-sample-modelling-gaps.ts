import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { isRealNetworkId, UNASSIGNED_NETWORK_ID } from "../lib/network-scope";
import { auditSnapshotObservedEvidence } from "../lib/snapshot-observed-evidence.mjs";
import type { ICTSystem, ManagedNetwork, OtherAsset, PrinterDeviceAsset, StorageDeviceAsset } from "../lib/types";
import { addSyntheticMeasureEvidence, auditSampleMeasureCoverage, type SampleSnapshot } from "./prepare-synthetic-measure-evidence";
import { auditSampleEvidence, completeSampleEvidence } from "./sample-evidence.mjs";

const previous = new URL("../data/snapshots/week-12.json", import.meta.url);
const target = new URL("../data/snapshots/week-13.json", import.meta.url);
const current = new URL("../data/current.json", import.meta.url);
const snapshotDate = "2026-12-05";
const observedAt = `${snapshotDate}T08:00:00.000Z`;
const apply = process.argv[2] === "--apply";
if (process.argv.length > (apply ? 3 : 2)) throw new Error("Use --apply to write the reviewed modelling gap capture.");

const source: SampleSnapshot = JSON.parse(readFileSync(previous, "utf8"));
source.snapshotDate = source.observedEvidence.snapshotDate = snapshotDate;
source.generatedAt = `${snapshotDate}T10:00:00.000Z`;
const output = addSyntheticMeasureEvidence(source);
const printSystem = output.ictSystems.find(system => system.id === "sys-21");
assert(printSystem && !isRealNetworkId(printSystem.networkId), "The sample print system must have no managed network.");

type SampleDevice = PrinterDeviceAsset | StorageDeviceAsset | OtherAsset;

function sampleDevice(id: string, name: string, address: number, type: SampleDevice["type"], deviceModel: string): SampleDevice {
  const ipAddress = address < 255 ? `192.0.2.${address}` : `198.51.100.${address - 254}`;
  const macGroup = (1 + Math.floor(address / 256)).toString(16).padStart(2, "0");
  const macHost = (address % 256).toString(16).padStart(2, "0");
  return {
    id, name, hostname: `${id}.example.test`, type, networkId: UNASSIGNED_NETWORK_ID,
    securityDomain: "UNKNOWN", ipAddress, macAddress: `02:54:53:41:${macGroup}:${macHost}`,
    deviceModel, lastDiscoveredDate: observedAt, discoveredBy: "Demo: CMDB Import",
    cmdbRecordUrl: `https://cmdb.example.test/assets/${id}`,
    lifecycle: { eolStatus: "Supported", warrantyStatus: "InWarranty" }, vulnerabilities: []
  };
}

function addProductionMember(system: ICTSystem, asset: SampleDevice) {
  asset.networkId = system.networkId;
  asset.securityDomain = system.securityDomain;
  asset.systemContext = { systemId: system.id, environmentType: "Production" };
  system.environments.push({ id: `${system.id}-demo-production`, name: "Sample Production", type: "Production", assetIds: [asset.id] });
  output.assets.push(asset);
}

const systemOnly = sampleDevice("prd-demo-no-network", "Sample Printer with ICT System Only", 200, "printer-device", "Sample Print Device");
addProductionMember(printSystem, systemOnly);
printSystem.businessServices.push({ id: "svc-demo-unassigned-print", name: "Sample Print Service", criticality: "Non-Critical" });
printSystem.missionCapabilities.push({ id: "cap-demo-unassigned-print", name: "Sample Field Documentation", criticality: "Non-Critical" });

// Preserve the disabled reference network and add an empty ICT system with visible managed hosting.
const areas = ["Training", "Logistics"] as const;
const networks = areas.map((area): ManagedNetwork => ({
  id: `net-demo-ratios-${area.toLowerCase()}`, name: `Sample ${area} Network`,
  securityDomain: "UNKNOWN", criticality: "Non-Critical", classification: "Unclassified",
  adfPlatform: false, enterprisePlatform: true, modellingStatus: true, discoveryStatus: "Discovery Enabled",
  diisId: `DEMO-RATIOS-DIIS-${area.toUpperCase()}`, atoNumber: `DEMO-RATIOS-ATO-${area.toUpperCase()}`,
  ictSystemIds: [], assetIds: []
}));
const hostedSystems = output.ictSystems.filter(system => system.id !== printSystem.id && !isRealNetworkId(system.networkId));
const emptySystemId = "sys-demo-ratios-18";
const additionalSystems = Array.from({ length: 18 }, (_, index): ICTSystem => {
  const ordinal = String(index + 1).padStart(2, "0");
  const id = `sys-demo-ratios-${ordinal}`;
  return {
    id, name: id === emptySystemId ? "Sample Reserve Logistics System" : `Sample ${areas[index % areas.length]} System ${ordinal}`,
    networkId: networks[index % networks.length].id, securityDomain: "UNKNOWN", criticality: "Non-Critical",
    adfPlatform: false, enterprisePlatform: true, modellingStatus: true, diisDefined: true,
    atoNumber: `DEMO-RATIOS-ATO-${ordinal}`, diisId: `DEMO-RATIOS-DIIS-${ordinal}`, apmNumber: `DEMO-RATIOS-APP-${ordinal}`,
    missionCapabilities: [], businessServices: [], environments: []
  };
});

// Keep the existing managed-network service gaps and ten newly hosted examples.
const withoutService = new Set(hostedSystems.slice(-10).map(system => system.id));
for (const [index, system] of [...hostedSystems, ...additionalSystems].entries()) {
  const areaIndex = index < hostedSystems.length ? index % networks.length : (index - hostedSystems.length) % networks.length;
  const network = networks[areaIndex];
  const area = areas[areaIndex];
  system.networkId = network.id;
  system.description = `Sample ICT system for ${area.toLowerCase()} activities on ${network.name}.`;
  network.ictSystemIds.push(system.id);
  if (!withoutService.has(system.id)) {
    const key = area.toLowerCase();
    system.missionCapabilities.push({ id: `cap-demo-ratios-${key}`, name: `Sample ${area} Operations`, criticality: "Non-Critical" });
    system.businessServices.push({ id: `svc-demo-ratios-${key}`, name: `Sample ${area} Support`, criticality: "Non-Critical" });
  }
  if (system.id !== emptySystemId) {
    const asset = sampleDevice(`prd-demo-model-${system.id}`, `${system.name} Sample Printer`, 400 + index, "printer-device", "Sample Print Device");
    addProductionMember(system, asset);
    network.assetIds.push(asset.id);
  }
}
output.managedNetworks.push(...networks);
output.ictSystems.push(...additionalSystems);

// Complete applicable inventory and discovery evidence before sizing the fully unlinked sample.
const { observedEvidence, ...preparedInventory } = output;
const inventory = completeSampleEvidence(preparedInventory);
// One fully unlinked CI per nineteen linked CIs gives a 5% share of the total.
const linkedCount = inventory.assets.length;
const fullyUnlinkedCount = Math.round(linkedCount / 19);
const unlinkedPrinter = sampleDevice("prd-demo-no-model", "Sample Printer without Model Links", 201, "printer-device", "Sample Print Device");
const unlinkedGroups = [
  { prefix: "prd", type: "printer-device", label: "Printer", model: "Sample Print Device" },
  { prefix: "std", type: "storage-device", label: "Storage Appliance", model: "Sample Storage Array" },
  { prefix: "oth", type: "other", label: "Console", model: "Sample Management Console" }
] as const;
const previousUnlinked = unlinkedGroups.flatMap(({ prefix, type, label, model }, groupIndex) =>
  Array.from({ length: 4 }, (_, index) => sampleDevice(
    `${prefix}-demo-no-model-${index + 1}`, `Sample Unassigned ${label} ${index + 1}`, 202 + groupIndex * 4 + index, type, model
  )));
const additionalUnlinked = Array.from({ length: fullyUnlinkedCount - 1 - previousUnlinked.length }, (_, index) => {
  const { prefix, type, label, model } = unlinkedGroups[index % unlinkedGroups.length];
  const ordinal = 5 + Math.floor(index / unlinkedGroups.length);
  return sampleDevice(`${prefix}-demo-no-model-${ordinal}`, `Sample Unassigned ${label} ${ordinal}`, 255 + index, type, model);
});
inventory.assets.push(unlinkedPrinter, ...previousUnlinked, ...additionalUnlinked);

const evidence = auditSnapshotObservedEvidence(observedEvidence, inventory);
assert.deepEqual(auditSampleEvidence(inventory).errors, []);
console.log(snapshotDate, auditSampleMeasureCoverage(inventory, evidence), {
  systemOnly: systemOnly.id, fullyUnlinked: fullyUnlinkedCount, totalCis: inventory.assets.length
});
if (apply) {
  // Keep the bundle's inventory layout and compact analytics payload.
  const text = JSON.stringify(inventory, null, 2).slice(0, -2) + ',\n  "observedEvidence": ' + JSON.stringify(evidence) + "\n}\n";
  writeFileSync(target, text);
  writeFileSync(current, text);
}
