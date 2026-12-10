import type { ExplorerNumberRange } from "@/lib/explorer-table";
import type { SpiReportAssetTypeBreakdown } from "@/lib/spi-report-model";
import type { Filters } from "@/lib/types";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";
import type { TeamContact } from "@/lib/tasking";

export interface MeasureRecord {
  id: string;
  name: string;
  description: string;
  successMeasure: string;
  scorePercent: number;
  compliant: number;
  nonCompliant: number;
  unknown: number;
  total: number;
  reportHref: string | null;
  assetTypeBreakdown: Array<SpiReportAssetTypeBreakdown & { compliant: number }>;
  highPriorityCount?: number;
  ictSystems?: MeasureScopeItem[];
  networks?: MeasureScopeItem[];
  remediationActions?: string[];
  taskingTeams?: TeamContact[];
}
export interface MeasureScopeItem { id: string; name: string; atoNumber?: string; diisId?: string }
export const MEASURE_COLUMNS = [
  { key: "indicator", label: "Indicator" },
  { key: "ictSystems", label: "ICT Systems" }, { key: "networks", label: "Networks" },
  { key: "result", label: "Observed result" }, { key: "score", label: "Compliance" },
  { key: "total", label: "Assessed" }, { key: "compliant", label: "Compliant" },
  { key: "nonCompliant", label: "Non-compliant" }, { key: "unknown", label: "Unknown" },
  { key: "reports", label: "Reports" }
] as const;
export type MeasureColumn = typeof MEASURE_COLUMNS[number]["key"];
type MeasureFilterColumn = MeasureColumn | "id" | "name";
export interface MeasureFilters {
  search: string;
  columns: Partial<Record<MeasureFilterColumn, string[]>>;
  ranges?: Partial<Record<"compliant" | "nonCompliant" | "unknown", ExplorerNumberRange>>;
}

export function measureIndicator({ id, name }: Pick<MeasureRecord, "id" | "name">): string {
  return `${id} ${name}`;
}

export function measureResults(row: MeasureRecord): string[] {
  if (!row.total) return ["No assessments"];
  const values = [];
  if (row.nonCompliant > 0) values.push("Non-compliant");
  if (row.unknown > 0) values.push("Unknown");
  if (row.compliant === row.total) values.push("Fully compliant");
  return values.length ? values : ["Review"];
}
export function measureValues(row: MeasureRecord, column: MeasureColumn): string[] {
  if (column === "indicator") return [measureIndicator(row)];
  if (column === "ictSystems" || column === "networks") return [String(row[column]?.length ?? 0)];
  if (column === "result") return measureResults(row);
  if (column === "score") return [row.total ? `${row.scorePercent}%` : "N/A"];
  if (column === "reports") return row.reportHref ? ["Current report", "Non-Compliance Only"] : ["Unavailable"];
  return [String(row[column])];
}
export function parseMeasureFilters(value: unknown): MeasureFilters {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid measure filters.");
  const input = value as Record<string, unknown>;
  if (typeof input.search !== "string" || input.search.length > 500) throw new Error("Invalid measure search.");
  if (!input.columns || typeof input.columns !== "object" || Array.isArray(input.columns)) throw new Error("Invalid measure columns.");
  const columns: MeasureFilters["columns"] = {};
  for (const [key, values] of Object.entries(input.columns)) {
    if ((key !== "id" && key !== "name" && !MEASURE_COLUMNS.some(column => column.key === key)) || !Array.isArray(values) || values.length > 1000 ||
      !values.every((item) => typeof item === "string" && item.length <= 4096)) throw new Error("Invalid measure selection.");
    columns[key as MeasureFilterColumn] = [...new Set(values as string[])];
  }
  const ranges: NonNullable<MeasureFilters["ranges"]> = {};
  if (input.ranges !== undefined) {
    if (!input.ranges || typeof input.ranges !== "object" || Array.isArray(input.ranges)) throw new Error("Invalid measure ranges.");
    const source = input.ranges as Record<string, unknown>;
    for (const key of ["compliant", "nonCompliant", "unknown"] as const) {
      const value = source[key];
      if (value === undefined) continue;
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid measure range.");
      const { min, max } = value as Record<string, unknown>;
      if ((min !== undefined && (typeof min !== "number" || !Number.isSafeInteger(min) || min < 0)) ||
          (max !== undefined && (typeof max !== "number" || !Number.isSafeInteger(max) || max < 0)) ||
          (typeof min === "number" && typeof max === "number" && min > max)) throw new Error("Invalid measure range.");
      if (typeof min === "number" || typeof max === "number") ranges[key] = { min, max };
    }
  }
  return { search: input.search, columns, ...(Object.keys(ranges).length ? { ranges } : {}) };
}
export function initialMeasureFilters(params: WorkspaceSearchParams, selectedSpiId?: number): MeasureFilters {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const raw = first(params.measureFilters);
  if (raw && raw.length <= 12000) {
    try { return parseMeasureFilters(JSON.parse(raw)); } catch { /* Fall back to legacy links. */ }
  }
  return { search: (first(params.measureSearch) ?? "").slice(0, 500), columns: selectedSpiId ? { id: [`SPI-${selectedSpiId}`] } : {} };
}

/** Translate legacy ID and name selections to the combined table facet. */
export function resolveMeasureIndicatorFilters(filters: MeasureFilters, rows: readonly Pick<MeasureRecord, "id" | "name">[]): MeasureFilters {
  const { id, name, indicator, ...columns } = filters.columns;
  if (!id?.length && !name?.length) return filters;
  const matching = rows.filter(row => (!id?.length || id.includes(row.id)) &&
    (!name?.length || name.includes(row.name)) &&
    (!indicator?.length || indicator.includes(measureIndicator(row)))).map(measureIndicator);
  return { ...filters, columns: { ...columns, indicator: matching.length ? matching : ["No matching indicator"] } };
}
export function measuresScopeParams(filters: Filters, snapshotDate: string): URLSearchParams {
  const params = new URLSearchParams({ dataDate: snapshotDate });
  const fields = { managedNetwork: "network", ictSystem: "system", workspaceMissionService: "missionService",
    workspaceBusinessService: "businessService", systemCriticality: "criticality", securityDomain: "securityDomain",
    environment: "environment", assetType: "assetType", severity: "severity", missionCapability: "mission", businessService: "service" } as const;
  for (const [field, key] of Object.entries(fields)) {
    const value = filters[field as keyof Filters];
    if (value) params.set(key, value);
  }
  return params;
}
export function measuresHref(tab: "measures-kpi" | "measures-spi" | "spi-settings", filters: Filters, snapshotDate: string, selection?: MeasureFilters): string {
  const params = measuresScopeParams(filters, snapshotDate);
  if (tab === "spi-settings") {
    params.set("settingsTab", "spi-risk-matrix");
    return `/settings?${params}`;
  }
  params.set("measuresTab", tab);
  if (selection) params.set("measureFilters", JSON.stringify(selection));
  return `/measures?${params}`;
}
export function measuresFindingsHref(filters: Filters, snapshotDate: string, selection: { severity?: string; spi?: number; priority?: number; durationMin?: number; durationMax?: number } = {}): string {
  const params = measuresScopeParams(filters, snapshotDate);
  params.set("findingsTab", "open");
  for (const [key, value] of Object.entries(selection)) if (value !== undefined) params.set(key, String(value));
  return `/findings?${params}`;
}
