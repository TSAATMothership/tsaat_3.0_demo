import type { Dataset, Finding } from "@/lib/types";

export interface SnapshotObservedMeasureEvidence {
  findings: Finding[];
  operatingSystems: Record<string, { nMinus: number | null; currentSupportedMajor: number | null }>;
}
export interface SnapshotObservedEvidenceV1 extends SnapshotObservedMeasureEvidence {
  version: 1;
  snapshotDate: string;
}
export function parseSnapshotObservedEvidence(value: unknown, snapshotDate?: string): SnapshotObservedEvidenceV1;
export function auditSnapshotObservedEvidence(value: unknown, dataset: Pick<Dataset, "snapshotDate" | "assets">): SnapshotObservedEvidenceV1;
