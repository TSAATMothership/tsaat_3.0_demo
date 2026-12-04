import { findingPriorityLabel } from "@/lib/finding-priority";
import { findingDurationDays } from "@/lib/findings-duration";
import type { SeverityDefinition } from "@/lib/spi-definitions";
import type { Finding } from "@/lib/types";

export type RemediationAgeBand = { min: number; max?: number; label: string };

export const remediationAgeBands: readonly RemediationAgeBand[] = [
  { min: 0, max: 7, label: "0–7" },
  { min: 8, max: 15, label: "8–15" },
  { min: 16, max: 30, label: "16–30" },
  { min: 31, max: 60, label: "31–60" },
  { min: 61, max: 90, label: "61–90" },
  { min: 91, max: 180, label: "91–180" },
  { min: 181, label: "181+" }
];

type PriorityLabel = ReturnType<typeof findingPriorityLabel>;
type SeverityLabel = { key: string; label: string };
type PriorityFinding = Pick<Finding, "severity" | "timestamp" | "status"> & { priorityRank?: number | null };

export type RemediationPrioritiesModel = {
  priorities: {
    label: PriorityLabel;
    total: number;
    severities: (SeverityLabel & { count: number })[];
    ages: { bandIndex: number; count: number }[];
    unknownAge: number;
  }[];
  severities: SeverityLabel[];
  total: number;
  maxTotal: number;
  maxAgeCount: number;
};

export function buildRemediationPriorities(
  findings: readonly PriorityFinding[],
  snapshotDate: string,
  severityDefinitions: readonly Pick<SeverityDefinition, "severityKey" | "label" | "displayOrder">[]
): RemediationPrioritiesModel {
  const labels = [1, 2, 3, 4, 5, 6, 7, undefined].map(findingPriorityLabel);
  const priorities = new Map(labels.map(label => [label, {
    label,
    total: 0,
    severityCounts: new Map<string, number>(),
    ageCounts: new Map<number, number>(),
    unknownAge: 0
  }]));
  const severityLabels = new Map([...severityDefinitions].sort((a, b) => a.displayOrder - b.displayOrder)
    .map(({ severityKey, label }) => [severityKey, label]));
  const observedSeverities = new Set<string>();
  let total = 0;
  let maxTotal = 0;
  let maxAgeCount = 0;

  for (const finding of findings) {
    if (finding.status !== "open") continue;

    const priority = priorities.get(findingPriorityLabel(finding.priorityRank))!;
    priority.total += 1;
    total += 1;
    maxTotal = Math.max(maxTotal, priority.total);

    const severity = finding.severity;
    if (!severityLabels.has(severity)) severityLabels.set(severity, severity);
    observedSeverities.add(severity);
    priority.severityCounts.set(severity, (priority.severityCounts.get(severity) ?? 0) + 1);

    const openDays = findingDurationDays(finding, snapshotDate);
    if (openDays === null) {
      priority.unknownAge += 1;
      continue;
    }

    const bandIndex = remediationAgeBands.findIndex(({ max }) => max === undefined || openDays <= max);
    const count = (priority.ageCounts.get(bandIndex) ?? 0) + 1;
    priority.ageCounts.set(bandIndex, count);
    maxAgeCount = Math.max(maxAgeCount, count);
  }

  const severities = [...severityLabels].filter(([key]) => observedSeverities.has(key))
    .map(([key, label]) => ({ key, label }));
  return {
    priorities: [...priorities.values()].map(priority => ({
      label: priority.label,
      total: priority.total,
      severities: severities.flatMap(severity => {
        const count = priority.severityCounts.get(severity.key);
        return count ? [{ ...severity, count }] : [];
      }),
      ages: [...priority.ageCounts].sort(([a], [b]) => a - b).map(([bandIndex, count]) => ({ bandIndex, count })),
      unknownAge: priority.unknownAge
    })),
    severities,
    total,
    maxTotal,
    maxAgeCount
  };
}
