import type { Finding } from "@/lib/types";
import type { ExplorerNumberRange } from "@/lib/explorer-table";

const dayMilliseconds = 86_400_000;

export function parseFindingDurationRange(minimum?: string, maximum?: string): ExplorerNumberRange {
  const parse = (value?: string) => value?.trim() && /^\d+$/.test(value.trim()) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
  const min = parse(minimum);
  const max = parse(maximum);
  return min !== undefined && max !== undefined && min > max ? {} : { min, max };
}

export function findingsByDuration(
  findings: Pick<Finding, "timestamp" | "closedTimestamp" | "status" | "severity">[],
  asOfDate: string,
  status: Finding["status"] = "open"
) {
  const buckets: Array<{ label: string; min?: number; max?: number; unknownDate?: boolean; total: number; severities: Record<string, number> }> = [
    { label: "0\u201330 days", min: 0, max: 30, total: 0, severities: {} },
    { label: "31\u201360 days", min: 31, max: 60, total: 0, severities: {} },
    { label: "61\u201390 days", min: 61, max: 90, total: 0, severities: {} },
    { label: "91\u2013180 days", min: 91, max: 180, total: 0, severities: {} },
    { label: "181+ days", min: 181, total: 0, severities: {} },
    { label: "Unknown date", unknownDate: true, total: 0, severities: {} }
  ];
  for (const finding of findings) {
    if (finding.status !== status) continue;
    const days = findingDurationDays(finding, asOfDate);
    const bucket = days === null ? buckets[5] : buckets.find(row => !row.unknownDate && days >= row.min! && (row.max === undefined || days <= row.max))!;
    bucket.total += 1;
    bucket.severities[finding.severity] = (bucket.severities[finding.severity] ?? 0) + 1;
  }
  return buckets.filter(bucket => !bucket.unknownDate || bucket.total > 0);
}

/** Open findings use UTC calendar age. Closed findings use whole elapsed days between recorded timestamps. */
export function findingDurationDays(
  finding: Pick<Finding, "timestamp" | "closedTimestamp" | "status">,
  asOfDate: string
): number | null {
  const opened = Date.parse(finding.timestamp);
  if (!Number.isFinite(opened)) return null;

  if (finding.status === "closed") {
    const closed = Date.parse(finding.closedTimestamp ?? "");
    return Number.isFinite(closed) && closed >= opened ? Math.floor((closed - opened) / dayMilliseconds) : null;
  }

  const asOf = Date.parse(`${asOfDate}T00:00:00.000Z`);
  if (!Number.isFinite(asOf)) return null;
  return Math.max(0, Math.floor(asOf / dayMilliseconds) - Math.floor(opened / dayMilliseconds));
}
