import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type { Dataset } from '../lib/types';
import { buildRiskTrend } from '../lib/risk-profile';
import type { SnapshotObservedEvidenceV1 } from '../lib/snapshot-observed-evidence.mjs';
import { auditSampleEvidence, auditSampleHistory, completeSampleEvidence, redateSampleDataset } from '../scripts/sample-evidence.mjs';
import { appendSampleEvidence } from '../scripts/append-sample-evidence.mjs';

const current: Dataset & { observedEvidence: SnapshotObservedEvidenceV1 } = JSON.parse(await fs.readFile('data/current.json', 'utf8'));
describe('common SQL and JSON weekly evidence', () => {
  it('requires four complete weeks, rejects gaps and duplicate dates', () => {
    const history = ['2026-11-07', '2026-11-14', '2026-11-21', '2026-11-28', '2026-12-05'].map(snapshotDate => ({ snapshotDate }));
    expect(auditSampleHistory(history).errors).toEqual([]);
    expect(auditSampleHistory([...history, { snapshotDate: '2026-12-11' }]).errors).toEqual([]);
    expect(auditSampleHistory([...history, { snapshotDate: '2026-12-03' }]).errors).toEqual([]);
    expect(auditSampleHistory([...history, { snapshotDate: '2026-11-08' }]).errors).toEqual([]);
    expect(auditSampleHistory([...history, { snapshotDate: '2026-12-03' }, { snapshotDate: '2026-12-11' }]).errors)
      .toContain('Snapshots must be exactly one week apart');
    expect(auditSampleHistory([...history, { snapshotDate: '2026-12-11' }, { snapshotDate: '2026-12-18' }]).errors)
      .toContain('Snapshots must be exactly one week apart');
    expect(auditSampleHistory(history.slice(0, 4)).errors).toContain('At least four complete weeks of weekly evidence are required');
    expect(auditSampleHistory([...history.slice(0, 4), { snapshotDate: '2026-12-03' }]).errors)
      .toContain('At least four complete weeks of weekly evidence are required');
    expect(auditSampleHistory([...history, history[0]]).errors).toContain('Duplicate snapshot dates');
    expect(auditSampleHistory([history[0], { snapshotDate: '2026-11-10' }, ...history.slice(2)]).errors)
      .toContain('Snapshots must be exactly one week apart');
  });
  it('captures 90 days of gradual increases and decreases in both severe series', async () => {
    const supplemental: Dataset & { observedEvidence: SnapshotObservedEvidenceV1 } =
      JSON.parse(await fs.readFile('data/snapshots/week-12.json', 'utf8'));
    const findings = supplemental.observedEvidence.findings.filter(finding => finding.scope.networkId === 'net-1');
    const points = buildRiskTrend(findings, supplemental.snapshotDate).points.slice(-90);
    expect(points).toHaveLength(90);
    expect(points[0].date).toBe('2026-09-05');
    expect(points.at(-1)?.date).toBe('2026-12-03');
    for (const severity of ['critical', 'high'] as const) {
      const changes = points.slice(1).map((point, index) => point[severity] - points[index][severity]);
      expect(changes.filter(change => change > 0).length).toBeGreaterThan(5);
      expect(changes.filter(change => change < 0).length).toBeGreaterThan(5);
      expect(Math.max(...changes.map(Math.abs))).toBeLessThanOrEqual(5);
    }
  });
  it('covers applicable attributes without inventing identity or patch completion and remains idempotent', () => {
    expect(auditSampleEvidence(current).errors).toEqual([]);
    expect(completeSampleEvidence(current)).toEqual(current);
    expect(current.assets.filter(asset => asset.type === 'ip-node').every(asset => !asset.macAddress && !asset.deviceModel)).toBe(true);
    const broken = structuredClone(current);
    delete broken.assets.find(asset => asset.type === 'server')!.deviceModel;
    expect(auditSampleEvidence(broken).errors).toContain('missingEndpointFields.deviceModel: 1');
  });
  it('shifts observation dates only and excludes future vulnerability observations', () => {
    const shifted = redateSampleDataset(current, 7);
    expect(shifted.snapshotDate).not.toBe(current.snapshotDate);
    expect(shifted.assets[0].vulnerabilities[0].cveCreatedDate).toBe(current.assets[0].vulnerabilities[0].cveCreatedDate);
    const input = structuredClone(current), asset = input.assets.find(asset => asset.vulnerabilities.length)!;
    asset.vulnerabilities.push({ ...asset.vulnerabilities[0], id: 'future-evidence', detectedDate: '2099-01-01', capturedAt: '2099-01-01T00:00:00Z' });
    expect(completeSampleEvidence(input).assets.flatMap(asset => asset.vulnerabilities).some(v => v.id === 'future-evidence')).toBe(false);
    expect(input.assets.flatMap(asset => asset.vulnerabilities).some(v => v.id === 'future-evidence')).toBe(true);
  });
  it('appends matching SQL identities with a backup and preserves existing history/settings on repeat', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'tsaat-evidence-'));
    try {
      const target = path.join(root, 'store');
      await fs.mkdir(path.join(target, 'snapshots'), { recursive: true }); await fs.mkdir(path.join(target, 'settings'));
      const { observedEvidence, ...sourceInventory } = current;
      const old = { ...redateSampleDataset(sourceInventory, -100), snapshotId: 1 };
      const original = JSON.stringify(old);
      await fs.writeFile(path.join(target, 'snapshots/old.json'), original);
      await fs.writeFile(path.join(target, 'settings/custom.json'), '{"keep":true}');
      await fs.writeFile(path.join(target, 'store.json'), JSON.stringify({ format: 'tsaat-json-store', schemaVersion: 2, snapshots: [{ id: 1, date: old.snapshotDate, file: 'snapshots/old.json' }] }));
      const catalogue = (await Promise.all((await fs.readdir('data/snapshots')).filter(name => /^week-\d+\.json$/.test(name)).sort().map(async (name, index) => ({ id: index + 2, date: JSON.parse(await fs.readFile(path.join('data/snapshots', name), 'utf8')).snapshotDate }))));
      expect((await appendSampleEvidence({ target, catalogue })).changedSnapshots).toBe(catalogue.length);
      await expect(appendSampleEvidence({ target, catalogue: catalogue.map(entry => ({ ...entry, id: -1 })) })).rejects.toThrow('Invalid source snapshot identity');
      await expect(appendSampleEvidence({ target, catalogue, apply: true })).rejects.toThrow('--apply --demo');
      const result = await appendSampleEvidence({ target, catalogue, apply: true, demo: true, backupDirectory: path.join(root, 'backup') });
      expect(result.applied).toBe(true);
      expect(await fs.readFile(path.join(result.backupDirectory!, 'snapshots/old.json'), 'utf8')).toBe(original);
      expect(await fs.readFile(path.join(target, 'snapshots/old.json'), 'utf8')).toBe(original);
      expect(await fs.readFile(path.join(target, 'settings/custom.json'), 'utf8')).toBe('{"keep":true}');
      const published = JSON.parse(await fs.readFile(path.join(target, 'store.json'), 'utf8'));
      expect(published.snapshots.map((entry: { id: number }) => entry.id)).toEqual([1, ...catalogue.map(entry => entry.id)]);
      expect(published.snapshots[0].observedEvidenceFile).toBeUndefined();
      const latest = published.snapshots.at(-1);
      const evidence = JSON.parse(await fs.readFile(path.join(target, latest.observedEvidenceFile), 'utf8'));
      expect(evidence).toEqual(observedEvidence);
      const inventory = JSON.parse(await fs.readFile(path.join(target, latest.file), 'utf8'));
      expect(inventory.observedEvidence).toBeUndefined();
      expect((await appendSampleEvidence({ target, catalogue, apply: true, demo: true })).changedSnapshots).toBe(0);
      await expect(appendSampleEvidence({ target, catalogue: catalogue.map(entry => ({ ...entry, id: entry.id + 1 })) })).rejects.toThrow('identity mismatch');
    } finally {
      if (path.dirname(root) !== os.tmpdir() || !path.basename(root).startsWith('tsaat-evidence-')) throw new Error('Unsafe cleanup');
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
