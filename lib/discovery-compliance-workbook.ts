import { DISCOVERY_COMPLIANCE_COLUMNS, discoveryComplianceValue, type DiscoveryComplianceRecord } from "@/lib/discovery-compliance-explorer";
import { NOT_RECORDED } from "@/lib/endpoint-explorer";
import { buildInventoryWorkbookSheets } from "@/lib/inventory-explorer-workbook";

export function buildDiscoveryComplianceWorkbook(rows: DiscoveryComplianceRecord[], generatedAt: Date) {
  return buildInventoryWorkbookSheets([{
    name: "Discovery Compliance",
    columns: DISCOVERY_COMPLIANCE_COLUMNS.map(({ key, label, width }) => ({ label, width, date: key === "lastDiscoveredDate" })),
    rows: rows.map(row => DISCOVERY_COMPLIANCE_COLUMNS.map(({ key }) =>
      key === "lastDiscoveredDate" ? row.lastDiscoveredDate?.trim() || NOT_RECORDED : discoveryComplianceValue(row, key)))
  }], generatedAt);
}
