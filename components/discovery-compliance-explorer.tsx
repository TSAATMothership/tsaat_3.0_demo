"use client";

import { useState } from "react";
import { DeviceDrillThroughMenu } from "@/components/device-drill-through-menu";
import { FindingsDataTable } from "@/components/findings-data-table";
import { DISCOVERY_COMPLIANCE_COLUMNS, discoveryComplianceColumns, discoveryComplianceSearch, discoveryComplianceValue, type DiscoveryComplianceRecord } from "@/lib/discovery-compliance-explorer";
import { generateDocumentFromUrl } from "@/lib/documents/client";
import { NOT_RECORDED } from "@/lib/endpoint-explorer";
import type { ExplorerTableFilters } from "@/lib/explorer-table";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

const number = (value: number) => value.toLocaleString("en-AU");
const charts = [
  { key: "compliant", title: "Discovery compliance", subtitle: "CIs by required tool coverage", tone: "tone-cyan" },
  { key: "missingTools", title: "Missing discovery tools", subtitle: "CIs per missing tool · Counts can overlap", tone: "tone-blue" },
  { key: "discoveredBy", title: "Discovered by", subtitle: "Recorded discovery sources", tone: "tone-violet" },
  { key: "lastDiscoveredDate", title: "Last discovered", subtitle: "Recorded discovery dates (UTC)", tone: "tone-teal" }
];

export function DiscoveryComplianceExplorer({ rows, snapshotDate, scope, initialFilters }: {
  rows: DiscoveryComplianceRecord[];
  snapshotDate: string;
  scope: WorkspaceSearchParams & { dataDate: string };
  initialFilters: ExplorerTableFilters;
}) {
  const [filters, setFilters] = useState(initialFilters);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const exportRows = async () => {
    setExporting(true);
    setExportError("");
    try {
      await generateDocumentFromUrl("/api/discovery-coverage/compliance/export", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ scope, filters })
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setExportError(error instanceof Error ? error.message : "Unable to export records.");
      }
    } finally {
      setExporting(false);
    }
  };

  return <div className="workspace-page endpoint-explorer discovery-compliance-page">
    <header className="endpoint-hero">
      <div><p className="endpoint-eyebrow">Discovery</p><h1>Discovery Compliance Explorer</h1>
        <p className="endpoint-description">Explore CI discovery evidence and investigate missing tool coverage.</p></div>
      <div className="endpoint-total"><span>Total CI records in scope</span><strong>{number(rows.length)}</strong><small>Snapshot · {snapshotDate}</small></div>
    </header>
    {exportError && <p role="alert" className="endpoint-export-error">{exportError}</p>}
    <FindingsDataTable
      title="Discovery compliance" rows={rows} columns={discoveryComplianceColumns} className="discovery-compliance-results"
      initialFilters={initialFilters} onFiltersChange={setFilters} searchText={discoveryComplianceSearch}
      summaryCharts={charts} summaryTitle="Discovery across your CIs"
      footerNote={<p className="endpoint-export-note">Excel exports include every matching record and an export timestamp in UTC.</p>}
      emptyMessage="No CIs are available for this scope and snapshot."
      matchingSummary={matching => {
        const covered = matching.reduce((total, row) => total + row.coveredToolCount, 0);
        const applicable = matching.reduce((total, row) => total + row.applicableToolCount, 0);
        return <p>{applicable ? `${((covered / applicable) * 100).toFixed(1)}% of required tool checks covered across matching CIs` : "No required tool checks for matching CIs"}</p>;
      }}
      actions={matching => <button type="button" className="endpoint-export" onClick={() => void exportRows()} disabled={exporting || !matching.length}>
        {exporting ? "Generating Document..." : "Export Excel"}
      </button>}
      renderRow={row => <tr key={row.assetId}>{DISCOVERY_COMPLIANCE_COLUMNS.map(({ key }) => {
        const value = discoveryComplianceValue(row, key);
        return <td key={key} className={key === "hostname" ? "endpoint-name" : key === "ipAddress" ? "endpoint-address" : value === NOT_RECORDED ? "endpoint-missing" : undefined}>
          {key === "hostname" ? <><DeviceDrillThroughMenu assetId={row.assetId} name={row.hostname} scope={scope} /><small>{row.assetId}</small></>
            : key === "assetType" ? <span className="endpoint-type-badge">{value}</span>
            : key === "compliant" ? <span className={`coverage-status ${row.assessmentStatus === "compliant" ? "is-covered" : row.assessmentStatus === "nonCompliant" ? "has-gaps" : ""}`}>{value}</span> : value}
        </td>;
      })}</tr>}
    />
  </div>;
}
