import "server-only";
import { readFile } from "node:fs/promises";
import { loadStoreManifest, storePath } from "./files";
import { parseSnapshotObservedEvidence, type SnapshotObservedMeasureEvidence } from "@/lib/snapshot-observed-evidence.mjs";

export async function loadJsonSnapshotObservedMeasureEvidence(snapshotId: number): Promise<SnapshotObservedMeasureEvidence> {
  if (!Number.isSafeInteger(snapshotId) || snapshotId <= 0) throw new Error("Invalid observed evidence snapshot ID.");
  const snapshot = (await loadStoreManifest()).snapshots.find(item => item.id === snapshotId);
  if (!snapshot) throw new Error("Unknown observed evidence snapshot ID.");
  try {
    const text = await readFile(storePath(snapshot.observedEvidenceFile ?? `analytics/${snapshotId}.json`), "utf8");
    return parseSnapshotObservedEvidence(JSON.parse(text.replace(/^\uFEFF/, "")), snapshot.date);
  } catch (error) {
    if (!snapshot.observedEvidenceFile && (error as NodeJS.ErrnoException).code === "ENOENT") return { findings: [], operatingSystems: {} };
    throw error;
  }
}
