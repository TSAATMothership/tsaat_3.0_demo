import { describe, expect, it } from "vitest";
import { buildRemediationPriorities } from "@/lib/remediation-priorities";

const snapshotDate = "2026-12-04";
const severityDefinitions = [
  { severityKey: "High Risk", label: "High", displayOrder: 20 },
  { severityKey: "Critical Exposure", label: "Critical", displayOrder: 10 },
  { severityKey: "Moderate", label: "Moderate", displayOrder: 30 }
];

type PriorityFinding = Parameters<typeof buildRemediationPriorities>[0][number];
const finding = (fields: Partial<PriorityFinding> = {}): PriorityFinding => ({
  priorityRank: 1, severity: "High Risk", timestamp: "2026-12-03T23:59:59Z", status: "open", ...fields
});

describe("remediation priorities", () => {
  it("retains every priority marker when the selected scope has no open findings", () => {
    const model = buildRemediationPriorities([finding({ status: "closed" })], snapshotDate, severityDefinitions);
    expect(model.priorities.map(row => row.label)).toEqual(["P1", "P2", "P3", "P4", "P5", "P6", "P7", "Unknown"]);
    expect(model.priorities.every(({ total, severities, ages, unknownAge }) =>
      total === 0 && severities.length === 0 && ages.length === 0 && unknownAge === 0)).toBe(true);
    expect(model).toMatchObject({ severities: [], total: 0, maxTotal: 0, maxAgeCount: 0 });
  });

  it("groups configured and unrecognised severities and gives unset and legacy priorities a common lane", () => {
    const model = buildRemediationPriorities([
      finding(), finding({ severity: "Critical Exposure" }), finding({ priorityRank: 2, severity: "Other Risk" }),
      finding({ priorityRank: 90 }), finding({ priorityRank: null }), finding({ priorityRank: undefined }),
      finding({ priorityRank: 11 }), finding({ priorityRank: 7, status: "closed" })
    ], snapshotDate, severityDefinitions);

    expect(model.priorities[0]).toMatchObject({ total: 2, severities: [
      { key: "Critical Exposure", label: "Critical", count: 1 }, { key: "High Risk", label: "High", count: 1 }
    ] });
    expect(model.priorities[1].severities).toEqual([{ key: "Other Risk", label: "Other Risk", count: 1 }]);
    expect(model.priorities.at(-1)).toMatchObject({ label: "Unknown", total: 4 });
    expect(model.severities.map(row => row.label)).toEqual(["Critical", "High", "Other Risk"]);
    expect(model).toMatchObject({ maxTotal: 4, maxAgeCount: 4, total: 7 });
  });

  it("uses inclusive age bands, counts unknown ages separately and retains all 181+ days", () => {
    const dates = [0, 7, 8, 15, 16, 30, 31, 60, 61, 90, 91, 180, 181, 900].map(days =>
      new Date(Date.parse(snapshotDate) - days * 86_400_000).toISOString());
    const model = buildRemediationPriorities([
      ...dates.map(timestamp => finding({ timestamp })),
      finding({ timestamp: "invalid" }), finding({ priorityRank: 4 }), finding({ status: "closed" })
    ], snapshotDate, severityDefinitions);

    expect(model.priorities[0].ages).toEqual(Array.from({ length: 7 }, (_, bandIndex) => ({ bandIndex, count: 2 })));
    expect(model.priorities[0].unknownAge).toBe(1);
    expect(model.priorities[3]).toMatchObject({ ages: [{ bandIndex: 0, count: 1 }], total: 1 });
    expect(model.maxAgeCount).toBe(2);
    expect(model.priorities.reduce((sum, row) => sum + row.total, 0)).toBe(model.total);
    for (const row of model.priorities) {
      expect(row.ages.reduce((sum, age) => sum + age.count, row.unknownAge)).toBe(row.total);
      expect(row.severities.reduce((sum, severity) => sum + severity.count, 0)).toBe(row.total);
    }
  });
});
