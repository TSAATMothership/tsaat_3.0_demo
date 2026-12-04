const priorityLabels = ["Unknown", "P1", "P2", "P3", "P4", "P5", "P6", "P7"] as const;

export function findingPriorityLabel(rank: number | null | undefined): typeof priorityLabels[number] {
  return (rank == null ? undefined : priorityLabels[rank]) ?? "Unknown";
}

export function parseFindingPriorityFilter(value: string | undefined) {
  const normalized = value?.trim().toUpperCase();
  if (normalized === "UNKNOWN" || normalized === "90" || normalized === "P90") return "Unknown";
  const match = /^P?([1-7])$/.exec(normalized ?? "");
  return match ? findingPriorityLabel(Number(match[1])) : undefined;
}
