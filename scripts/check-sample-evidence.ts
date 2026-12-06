import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { SAMPLE_EVIDENCE_PROFILE, auditSampleEvidence, auditSampleHistory } from './sample-evidence.mjs';
import { auditSnapshotObservedEvidence } from '../lib/snapshot-observed-evidence.mjs';
import type { Dataset } from '../lib/types';
import { modelledSystemMembership } from '../lib/modelled-system-membership';
import { isRealNetworkId } from '../lib/network-scope';
import { auditSampleMeasureCoverage } from './prepare-synthetic-measure-evidence';

function systemsWithoutServices(dataset: Dataset) {
  return dataset.ictSystems.filter(system => !system.missionCapabilities.length && !system.businessServices.length);
}

async function main() {
  const root = path.resolve('.'), references = path.join(root, 'Database Schema/data');
  const manifest = JSON.parse((await fs.readFile(path.join(references, 'database-build-manifest.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const files = (await fs.readdir(path.join(root, 'data/snapshots'))).filter(name => /^week-\d+\.json$/.test(name)).sort();
  assert.deepEqual(manifest.snapshotFiles, files, 'SQL manifest and JSON snapshot catalogue must match in snapshot ID order');
  const sqlLoader = await fs.readFile(path.join(root, 'Database Schema/loaders/load-data.sql'), 'utf8');
  const sqlFiles = [...sqlLoader.matchAll(/\((\d+),\s*N'(week-\d+\.json)'\)/g)].map(([, id, file]) => [Number(id), file]);
  assert.deepEqual(sqlFiles, files.map((file, index) => [index + 1, file]), 'SQL loader and JSON snapshot IDs must match');
  const datasets: Dataset[] = [];
  let latestSyntheticDays = 0;
  for (const file of manifest.snapshotFiles) {
    const dataset = JSON.parse(await fs.readFile(path.join(root, 'data/snapshots', file), 'utf8'));
    assert.equal(dataset.sampleDataProfile, SAMPLE_EVIDENCE_PROFILE, file + ': canonical evidence profile');
    const audit = auditSampleEvidence(dataset);
    assert.deepEqual(audit.errors, [], file + ': applicable attributes and dates');
    assert(systemsWithoutServices(dataset).some(system => system.modellingStatus && isRealNetworkId(system.networkId)),
      file + ': sample must include a modelled ICT system on a managed network with neither a mission nor a business service');
    const observed = auditSnapshotObservedEvidence(dataset.observedEvidence, dataset);
    assert(observed.findings.length > 0 && Object.keys(observed.operatingSystems).length > 0, file + ': restored measure and finding evidence');
    latestSyntheticDays = auditSampleMeasureCoverage(dataset, observed).syntheticDays;
    datasets.push(dataset);
  }
  assert(latestSyntheticDays >= 30, "The latest snapshot must cover at least 30 days of synthetic findings.");
  const history = auditSampleHistory(datasets);
  assert.deepEqual(history.errors, [], 'At least four complete weeks of evidence');
  const latest = datasets.at(-1);
  assert(latest, 'Sample bundle must include a current snapshot');
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, 'data/current.json'), 'utf8')), latest, 'Current dataset must equal latest SQL/JSON snapshot');
  const systems = new Set(latest.ictSystems.map(system => system.id));
  const environmentMembers = modelledSystemMembership(latest.ictSystems, [...systems]);
  const managedNetworks = latest.managedNetworks.filter(network => isRealNetworkId(network.id));
  const networks = new Set(managedNetworks.map(network => network.id));
  const declaredNetworkMembers = new Set(managedNetworks.flatMap(network => network.assetIds));
  const membership = { both: 0, networkOnly: 0, systemOnly: 0, neither: 0 };
  for (const asset of latest.assets) {
    const network = networks.has(asset.networkId) || declaredNetworkMembers.has(asset.id);
    const system = systems.has(asset.systemContext?.systemId ?? '') || environmentMembers.has(asset.id);
    membership[network ? (system ? 'both' : 'networkOnly') : (system ? 'systemOnly' : 'neither')]++;
  }
  for (const [kind, count] of Object.entries(membership)) assert(count > 0, `The current capture needs an example of CI membership ${kind}`);
  const unlinkedPercent = 100 * membership.neither / latest.assets.length;
  assert.equal(membership.neither, Math.round(latest.assets.length * 0.05), '5% of sample CIs should have neither model link, rounded to the nearest CI');
  const occupiedNetworkIds = new Set(latest.assets.map(asset => asset.networkId));
  const occupiedSystemIds = new Set(latest.assets.flatMap(asset => asset.systemContext ? [asset.systemContext.systemId] : []));
  const emptyNetworks = managedNetworks.filter(network => !network.assetIds.length && !occupiedNetworkIds.has(network.id));
  const emptySystems = latest.ictSystems.filter(system => !system.environments.some(environment => environment.assetIds.length) && !occupiedSystemIds.has(system.id));
  const modelCount = managedNetworks.length + latest.ictSystems.length;
  const emptyModelCount = emptyNetworks.length + emptySystems.length;
  assert.equal(emptyModelCount, Math.round(modelCount * 0.02), '2% of sample model records should have no CIs, rounded to the nearest model');
  const serviceGapCount = systemsWithoutServices(latest).length;
  assert.equal(serviceGapCount, Math.round(latest.ictSystems.length * 0.20), '20% of ICT systems should have neither service link, rounded to the nearest system');
  console.log(`Shared SQL/JSON evidence verified: ${datasets.length} snapshots, ${history.dates[0]} to ${history.dates.at(-1)}, complete applicable fields, retained relationships, applicable SPI findings, modelled network and ICT system KPIs, and daily synthetic evidence.`);
  console.log('Current CI model membership', membership);
  console.log(`Current CIs with neither model link: ${unlinkedPercent.toFixed(2)}%.`);
  console.log(`Current models without CIs: ${emptyModelCount} of ${modelCount} (managed networks: ${emptyNetworks.length}, ICT systems: ${emptySystems.length}).`);
  console.log(`Current ICT systems with neither service link: ${serviceGapCount} of ${latest.ictSystems.length}.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
