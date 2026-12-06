import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as sql from '../lib/sql-data-loader';
import * as json from '../lib/json-store/data-loader';
import { resolveAppDatabaseName } from '../lib/sql-server';
import { buildInstalledSoftwareInsights } from '../lib/installed-software-insights';
import { buildTopologyExplorer } from '../lib/topology-explorer';
import { buildCmdbAssetDetails } from '../lib/cmdb-drill-through';
import { buildCmdbModelCiDetails } from '../lib/cmdb-model-ci';
import { isRealNetworkId } from '../lib/network-scope';
import { matchesSecurityDomain } from '../lib/security-domain.mjs';
import type { Dataset } from '../lib/types';
import { hasWorkspaceServiceScope, scopeIds, type WorkspaceSearchParams } from '../lib/workspace-navigation';
import { resolveWorkspaceServiceScope } from '../lib/workspace-service-scope';

/** Representation-only normalization: absent optional values, object/row order and UTC formatting. */
export function parityValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    const key = (item: unknown) => {
      if (item && typeof item === 'object') {
        const row = item as Record<string, unknown>;
        if (row.id !== undefined) return String(row.id);
        if (row.assetId !== undefined) return JSON.stringify([row.assetId, row.softwareOrdinal, row.vulnerabilityId, row.cve]);
        if (row.name !== undefined) return JSON.stringify([row.name, row.version]);
      }
      return JSON.stringify(item);
    };
    return value.map(parityValue).sort((a, b) => key(a).localeCompare(key(b)));
  }
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, parityValue(item)]));
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return value;
}
function firstDifference(a: unknown, b: unknown, prefix = ''): string | undefined {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      const difference = firstDifference(left[key], right[key], prefix + '.' + key);
      if (difference) return difference;
    }
  }
  return `${prefix}: SQL=${JSON.stringify(a)?.slice(0, 180)} JSON=${JSON.stringify(b)?.slice(0, 180)}`;
}

function modellingCoverage(dataset: Dataset) {
  const assetIds = new Set(dataset.assets.map(asset => asset.id));
  const networks = dataset.managedNetworks.filter(network => isRealNetworkId(network.id));
  const networkIds = new Set(networks.map(network => network.id));
  const systemIds = new Set(dataset.ictSystems.map(system => system.id));
  const networkMembers = new Set(networks.flatMap(network => network.assetIds));
  const systemMembers = new Set(dataset.ictSystems.flatMap(system => system.environments.flatMap(environment => environment.assetIds)));
  const assetNetworkIds = new Set(dataset.assets.map(asset => asset.networkId));
  const assetSystemIds = new Set(dataset.assets.map(asset => asset.systemContext?.systemId));
  const ciIds: Record<'both' | 'networkOnly' | 'systemOnly' | 'neither', string[]> = { both: [], networkOnly: [], systemOnly: [], neither: [] };
  for (const asset of dataset.assets) {
    const network = networkIds.has(asset.networkId) || networkMembers.has(asset.id);
    const system = systemIds.has(asset.systemContext?.systemId ?? '') || systemMembers.has(asset.id);
    ciIds[network ? (system ? 'both' : 'networkOnly') : (system ? 'systemOnly' : 'neither')].push(asset.id);
  }
  const serviceSystemIds: Record<'both' | 'missionOnly' | 'businessOnly' | 'neither', string[]> = { both: [], missionOnly: [], businessOnly: [], neither: [] };
  for (const system of dataset.ictSystems) {
    const mission = system.missionCapabilities.length > 0;
    const business = system.businessServices.length > 0;
    serviceSystemIds[mission ? (business ? 'both' : 'missionOnly') : (business ? 'businessOnly' : 'neither')].push(system.id);
  }
  const emptyNetworks = networks.filter(network => !assetNetworkIds.has(network.id) && !network.assetIds.some(id => assetIds.has(id))).map(network => network.id);
  const emptySystems = dataset.ictSystems.filter(system => !assetSystemIds.has(system.id) &&
    !system.environments.some(environment => environment.assetIds.some(id => assetIds.has(id)))).map(system => system.id);
  return { ciIds, emptyNetworks, emptySystems, serviceSystemIds, networkCount: networks.length, systemCount: dataset.ictSystems.length };
}

export async function checkEvidenceParity() {
  const database = process.env.TSAAT_EVIDENCE_PARITY_DATABASE;
  if (!database || !/^TSAAT_EvidenceParity_[A-Za-z0-9_]+$/.test(database)) throw new Error('Select an explicitly disposable TSAAT_EvidenceParity_* database using TSAAT_EVIDENCE_PARITY_DATABASE.');
  process.env.TSAAT_APP_DATABASE = database;
  const target = process.env.TSAAT_JSON_DATA_DIR;
  if (!target || !path.isAbsolute(target)) throw new Error('Select an isolated absolute TSAAT_JSON_DATA_DIR.');
  assert.equal(await resolveAppDatabaseName(), database);
  execFileSync(process.execPath, ['scripts/setup-json-store.mjs'], { stdio: 'inherit', windowsHide: true });
  const manifest = JSON.parse(await fs.readFile(path.join(target, 'store.json'), 'utf8'));
  const bundledCurrent = JSON.parse(await fs.readFile('data/current.json', 'utf8')) as Dataset;
  assert.equal(manifest.snapshots.at(-1).date, bundledCurrent.snapshotDate, 'Use the current bundled snapshot in the parity stores');
  const bundledMissingNetworkIds = bundledCurrent.assets.filter(asset => !isRealNetworkId(asset.networkId)).map(asset => asset.id).sort();
  const bundledCoverage = modellingCoverage(bundledCurrent);
  const failures: string[] = [];
  const compare = (label: string, left: unknown, right: unknown) => {
    const difference = firstDifference(parityValue(left), parityValue(right));
    if (difference) failures.push(`${label}${difference}`);
  };
  compare('Discovery settings', await sql.loadDiscoveryToolsSettings(), await json.loadDiscoveryToolsSettings());
  for (const { date } of manifest.snapshots) {
    const [left, right] = await Promise.all([sql.loadDatasetForDate(date, { profile: 'full' }), json.loadDatasetForDate(date, { profile: 'full' })]);
    for (const key of ['assets', 'managedNetworks', 'ictSystems', 'ciDependencies', 'discoveryCoverageEvaluations'] as const) compare(`${date} ${key}`, left[key], right[key]);
    compare(`${date} metadata`, await sql.loadSnapshotMetadataForDate(date), await json.loadSnapshotMetadataForDate(date));
    const coverage = modellingCoverage(left);
    compare(`${date} modelling and service coverage`, coverage, modellingCoverage(right));
    // Compare targeted reads with BOTH complete-snapshot baselines, not just with each other.
    const missingNetwork = date === manifest.snapshots.at(-1).date
      ? left.assets.filter(asset => !isRealNetworkId(asset.networkId)) : [];
    if (date === manifest.snapshots.at(-1).date) {
      assert.deepEqual(parityValue(coverage), parityValue(bundledCoverage), `${date} providers must retain all bundled model and service links`);
      assert.equal(coverage.ciIds.neither.length, Math.round(left.assets.length * 0.05), `${date} approximately 5% CIs without model links`);
      assert.equal(coverage.emptyNetworks.length + coverage.emptySystems.length, Math.round((coverage.networkCount + coverage.systemCount) * 0.02), `${date} approximately 2% models without CIs`);
      assert(coverage.emptyNetworks.length && coverage.emptySystems.length, `${date} needs both an empty network and an empty ICT system`);
      assert.equal(coverage.serviceSystemIds.neither.length, Math.round(coverage.systemCount * 0.20), `${date} approximately 20% ICT systems without service links`);
      assert.equal(coverage.serviceSystemIds.missionOnly.length + coverage.serviceSystemIds.businessOnly.length, 0, `${date} service-covered models have both service links`);
      assert.deepEqual(missingNetwork.map(asset => asset.id).sort(), bundledMissingNetworkIds, `${date} SQL must retain the bundled CIs without managed networks`);
      const environmentMembers = new Set(left.ictSystems.flatMap(system => system.environments.flatMap(environment => environment.assetIds)));
      const hasSystem = (asset: (typeof missingNetwork)[number]) => Boolean(asset.systemContext) || environmentMembers.has(asset.id);
      assert(missingNetwork.some(hasSystem), `${date} needs a sample CI with ICT system membership and no managed network`);
      assert(missingNetwork.some(asset => !hasSystem(asset)), `${date} needs a sample CI with neither modelling link`);
    }
    const examples = new Set([...left.assets.filter((asset, index, all) => all.findIndex(other => other.type === asset.type) === index), ...missingNetwork]);
    for (const asset of examples) {
      const [a, b] = await Promise.all([sql.loadCmdbDatasetForDate(date, asset.id), json.loadCmdbDatasetForDate(date, asset.id)]);
      compare(`${date} CMDB SQL ${asset.id}`, buildCmdbAssetDetails(a, asset.id), buildCmdbAssetDetails(left, asset.id));
      compare(`${date} CMDB JSON ${asset.id}`, buildCmdbAssetDetails(b, asset.id), buildCmdbAssetDetails(right, asset.id));
    }
    const scopes: WorkspaceSearchParams[] = [{ network: 'net-1' }, { system: 'sys-1' }, { network: 'net-1', securityDomain: 'UNKNOWN' }, { network: 'net-1', securityDomain: 'NONE' }];
    if (date === manifest.snapshots.at(-1).date) {
      scopes.push(...coverage.emptyNetworks.map(network => ({ network })), ...coverage.emptySystems.map(system => ({ system })));
    }
    for (const system of new Set(missingNetwork.flatMap(asset => asset.systemContext ? [asset.systemContext.systemId] : []))) {
      scopes.push({ system });
    }
    if (date === '2026-12-05') {
      scopes.push({ system: 'sys-21', businessService: 'svc-demo-unassigned-print', securityDomain: 'UNKNOWN' });
      const logistics = { businessService: 'svc-demo-ratios-logistics', securityDomain: 'UNKNOWN' };
      const logisticsScope = resolveWorkspaceServiceScope(left, logistics);
      compare(`${date} Logistics service scope`, logisticsScope, resolveWorkspaceServiceScope(right, logistics));
      assert(logisticsScope.systemIds.includes('sys-demo-ratios-18'), 'Service scope must retain the ICT system without assigned CIs');
      scopes.push({ ...logistics, system: logisticsScope.systemIds });
    }
    if (date === manifest.snapshots[0].date || date === manifest.snapshots.at(-1).date) {
      scopes.push(
        { missionService: 'cap-air-tasking-management', system: 'sys-1' },
        { businessService: 'svc-command-portal', system: 'sys-1,sys-2', network: 'net-1', securityDomain: 'PROTECTED' },
        { businessService: 'missing', network: 'net-1' }
      );
    }
    for (const scope of scopes) {
      const params = { ...scope, dataDate: date };
      const [topologySql, topologyJson] = await Promise.all([sql.loadTopologyDatasetForDate(date, params), json.loadTopologyDatasetForDate(date, params)]);
      compare(`${date} Topology SQL ${JSON.stringify(scope)}`, buildTopologyExplorer(topologySql, params), buildTopologyExplorer(left, params));
      compare(`${date} Topology JSON ${JSON.stringify(scope)}`, buildTopologyExplorer(topologyJson, params), buildTopologyExplorer(right, params));
      const [modelSql, modelJson] = await Promise.all([sql.loadCmdbDatasetForDate(date), json.loadCmdbDatasetForDate(date)]);
      for (const type of ['business-service', 'mission-capability'] as const) {
        const records = left.ictSystems.flatMap(system => type === 'business-service' ? system.businessServices : system.missionCapabilities);
        for (const id of new Set(records.map(record => record.id))) {
          compare(`${date} model SQL ${type}/${id}`, buildCmdbModelCiDetails(modelSql, type, id, params), buildCmdbModelCiDetails(left, type, id, params));
          compare(`${date} model JSON ${type}/${id}`, buildCmdbModelCiDetails(modelJson, type, id, params), buildCmdbModelCiDetails(right, type, id, params));
        }
      }
      for (const operation of ['loadEndpointExplorerData', 'loadInstalledSoftwareExplorerData', 'loadSecurityVulnerabilityExplorerData', 'loadShadowItExplorerData'] as const) {
        const [sqlRows, jsonRows] = await Promise.all([sql[operation](params), json[operation](params)]).catch(async error => {
          await fs.writeFile('.local/evidence-parity-results.json', JSON.stringify({ database, failures }, null, 2));
          throw new Error(`${date} ${JSON.stringify(scope)} ${operation}: ${error.message}`);
        });
        compare(`${date} ${JSON.stringify(scope)} ${operation}`, sqlRows, jsonRows);
        if (operation === 'loadEndpointExplorerData' && hasWorkspaceServiceScope(params)) {
          const systemIds = scopeIds(scope.system), networkIds = scopeIds(scope.network);
          const environmentAssets = new Set(left.ictSystems.filter(system => systemIds.includes(system.id))
            .flatMap(system => system.environments.flatMap(environment => environment.assetIds)));
          const expectedIds = left.assets.filter(asset => (!networkIds.length || networkIds.includes(asset.networkId))
            && matchesSecurityDomain(asset.securityDomain, scope.securityDomain)
            && (systemIds.includes(asset.systemContext?.systemId ?? '') || environmentAssets.has(asset.id))).map(asset => asset.id);
          compare(`${date} service endpoint membership ${JSON.stringify(scope)}`, sqlRows.rows.map(row => row.assetId), expectedIds);
        }
        if (operation === 'loadInstalledSoftwareExplorerData') {
          const a = await sql.loadInstalledSoftwareExplorerData(params), b = await json.loadInstalledSoftwareExplorerData(params);
          compare(`${date} software insights`, buildInstalledSoftwareInsights(a.rows, a.snapshotDate), buildInstalledSoftwareInsights(b.rows, b.snapshotDate));
        }
      }
    }
    console.log(`Compared ${date}: ${left.assets.length} SQL / ${right.assets.length} JSON assets; ${failures.length} differences so far.`);
  }
  await fs.mkdir('.local', { recursive: true });
  await fs.writeFile('.local/evidence-parity-results.json', JSON.stringify({ database, snapshots: manifest.snapshots.map((entry: { date: string }) => entry.date), failures }, null, 2));
  if (failures.length) throw new Error(`${failures.length} parity differences:\n${failures.slice(0, 25).join('\n')}`);
  console.log('SQL/JSON evidence parity passed across all bundled snapshots and selected scopes.');
}
