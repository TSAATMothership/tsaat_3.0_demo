import "server-only";
import { executeSqlJson } from "@/lib/sql-server";
import { parseSnapshotObservedEvidence, type SnapshotObservedMeasureEvidence } from "@/lib/snapshot-observed-evidence.mjs";

export async function loadSqlSnapshotObservedMeasureEvidence(snapshotId: number): Promise<SnapshotObservedMeasureEvidence> {
  if (!Number.isSafeInteger(snapshotId) || snapshotId <= 0) throw new Error("Invalid observed evidence snapshot ID.");
  const rows = await executeSqlJson<Array<{ evidence: unknown; snapshotDate: string }>>(`
    IF OBJECT_ID(N'tsaat.snapshot_analytics_evidence', N'U') IS NULL
      SELECT N'[]';
    ELSE
      EXEC sys.sp_executesql N'
        SELECT JSON_QUERY(e.payload_json) AS evidence, CONVERT(char(10), s.snapshot_date, 23) AS snapshotDate
        FROM tsaat.snapshot_analytics_evidence e
        INNER JOIN tsaat.dataset_snapshot s ON s.snapshot_id = e.snapshot_id
        WHERE e.snapshot_id = @id
        FOR JSON PATH;', N'@id bigint', @id = ${snapshotId};
  `);
  const row = rows?.[0];
  return row ? parseSnapshotObservedEvidence(row.evidence, row.snapshotDate) : { findings: [], operatingSystems: {} };
}
