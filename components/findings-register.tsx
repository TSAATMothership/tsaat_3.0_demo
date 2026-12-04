"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { CmdbDeviceName } from "@/components/cmdb-drill-through";
import { FindingsDataTable } from "@/components/findings-data-table";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { generateDocumentFromUrl } from "@/lib/documents/client";
import type { ExplorerColumn, ExplorerTableFilters } from "@/lib/explorer-table";
import { findingPriorityLabel } from "@/lib/finding-priority";
import { csvCell } from "@/lib/findings-csv";
import { buildAssetDetailsRow, type AssetDetailsRow } from "@/lib/findings-assets";
import { buildConfiguredEvidencePreview, findingBucketsOfType, findingMatchesBucket, toneBadgeClass } from "@/lib/findings-config";
import { findingDurationDays } from "@/lib/findings-duration";
import type { loadFindingsRegisterData } from "@/lib/findings-register-data";
import type { Finding } from "@/lib/types";

const statuses = [{ id: "open", label: "Open" }, { id: "closed", label: "Closed" }] as const;
const assetColumns: ExplorerColumn<AssetDetailsRow>[] = [
  { key: "deviceName", label: "Device Name", value: row => row.deviceName },
  { key: "deviceIp", label: "Device IP", value: row => row.deviceIp },
  { key: "deviceModel", label: "Device Model", value: row => row.deviceModel },
  { key: "lastDiscoveredDate", label: "Last Discovered Date", value: row => row.lastDiscoveredDate },
  { key: "discoveredBy", label: "Discovered By", value: row => row.discoveredBy },
  { key: "assetType", label: "Asset Type", value: row => row.assetType }
];

function AffectedCiDialog({ row, onClose }: { row: AssetDetailsRow; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);
  function exportAffectedCi() {
    const rows = [assetColumns.map(column => column.label), assetColumns.map(column => column.value(row))];
    const csv = rows.map(values => values.map(csvCell).join(",")).join("\r\n");
    const download = document.createElement("a");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    download.href = url;
    download.download = "finding-affected-ci.csv";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return createPortal(<dialog ref={dialog} className="measure-scope-panel measure-scope-panel-systems"
    aria-labelledby="finding-affected-ci" onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="measure-scope-content">
      <header><h2 id="finding-affected-ci">Affected CIs</h2><button type="button" onClick={onClose}>Close</button></header>
      <FindingsDataTable title="Affected CI" columns={assetColumns} rows={[row]} paginate={false} searchable={false} columnFilters={false}
        actions={() => <button className="endpoint-export" type="button" onClick={exportAffectedCi}>Export CSV</button>}
        renderRow={asset => <tr key={asset.assetId}>
          <td><CmdbDeviceName assetId={asset.assetId} name={asset.deviceName} /></td>
          {assetColumns.slice(1).map(column => <td key={column.key}>{column.value(asset)}</td>)}
        </tr>} />
    </div>
  </dialog>, document.body);
}

function formatTimestamp(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year} ${value.slice(11, 16)} UTC`;
}

export function FindingsRegister(data: Awaited<ReturnType<typeof loadFindingsRegisterData>>) {
  const { findings, findingDisplayConfiguration: configuration, selectedAsOf, selectedStatus } = data;
  const router = useRouter();
  const params = useSearchParams();
  const [asOf, setAsOf] = useState(selectedAsOf);
  const [active, setActive] = useState<Finding | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const label = (finding: Finding) => `SPI ${finding.spiId} ? ${finding.title}`;
  const severityBuckets = findingBucketsOfType(configuration, "severity");
  const initialFilters = useMemo<ExplorerTableFilters>(() => {
    const columns: ExplorerTableFilters["columns"] = {};
    if (data.selectedSpi) {
      const measures = [...new Set(findings.filter(row => row.spiId === data.selectedSpi).map(label))];
      columns.measure = measures.length ? measures : [`SPI ${data.selectedSpi}`];
    }
    if (data.selectedPriority) columns.priority = [data.selectedPriority];
    const requestedSeverities = params?.getAll("severity") ?? [data.selectedSeverity ?? ""];
    const severities = [...new Set(requestedSeverities.map(value => value.trim()).filter(Boolean))];
    if (severities.length) columns.severity = severities;
    return { search: "", columns, ranges: { duration: data.selectedDurationRange } };
  }, [data.selectedPriority, data.selectedSeverity, data.selectedSpi, data.selectedDurationRange, findings, params]);
  const columns: ExplorerColumn<Finding>[] = [
    { key: "measure", label: "SPI", value: label },
    { key: "priority", label: "Priority", value: row => findingPriorityLabel(row.priorityRank) },
    { key: "severity", label: "Severity", value: row => row.severity },
    { key: "timestamp", label: "Timestamp", value: row => formatTimestamp(row.timestamp) },
    { key: "duration", label: "Duration", value: row => findingDurationDays(row, selectedAsOf)?.toString() ?? "?",
      range: { value: row => findingDurationDays(row, selectedAsOf), unit: "days", min: 0, step: 1, sortable: true } },
    { key: "status", label: "Status", value: row => row.status === "open" ? "Open" : "Closed" },
    { key: "evidence", label: "Evidence", value: row => buildConfiguredEvidencePreview(row, configuration) }
  ];
  function navigate(key: "asOf" | "findingsTab", value: string) {
    const query = new URLSearchParams(params?.toString());
    query.set(key, value);
    router.replace(`/findings?${query}`, { scroll: false });
  }
  async function exportRows(rows: Finding[]) {
    setExporting(true);
    setError("");
    try {
      await generateDocumentFromUrl("/api/findings/export", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ ...data.exportContext, findingIds: rows.map(row => row.id) })
      });
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError")) {
        setError(failure instanceof Error ? failure.message : "Unable to export findings.");
      }
    } finally {
      setExporting(false);
    }
  }
  return <div className="findings-register">
    <section className="panel shrink-0 p-3">
      <h1 className="text-xl font-semibold">Findings Register</h1>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <WorkspaceTabs id="finding-status" label="Finding status" tabs={statuses} active={selectedStatus}
          onChange={value => navigate("findingsTab", value)} />
        <form className="flex flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); navigate("asOf", asOf); }}>
          <label htmlFor="findings-date">As of</label>
          <input className="rounded border border-slate-600 bg-slate-900 px-2 py-1" id="findings-date" type="date" required
            min={data.historyStart} max={data.today} value={asOf} onChange={event => setAsOf(event.target.value)} />
          <button className="endpoint-export" type="submit" disabled={asOf === selectedAsOf}>Apply</button>
        </form>
      </div>
    </section>
    {error && <p role="alert" className="endpoint-export-error">{error}</p>}
    {statuses.map(({ id }) => <div key={id} id={`finding-status-panel-${id}`} role="tabpanel"
      aria-labelledby={`finding-status-tab-${id}`} hidden={id !== selectedStatus}
      className={id === selectedStatus ? "findings-table-host" : undefined}>
      {id === selectedStatus && <FindingsDataTable key={JSON.stringify([selectedAsOf, initialFilters])} title={id === "open" ? "Open findings" : "Closed findings"} rows={findings} columns={columns}
        initialFilters={initialFilters} searchText={row => [row.id, ...Object.values(row.scope), ...Object.values(row.evidence)].join(" ")}
        actions={rows => <button type="button" className="endpoint-export" disabled={exporting || !rows.length}
          onClick={() => void exportRows(rows)}>{exporting ? "Generating Document..." : "Export Excel"}</button>}
        emptyMessage="No findings are available for the selected scope, status, and date."
        renderRow={row => <tr key={row.id}>
          <td><PersonaPopupButton popup="affected-cis" className="text-left text-cyan-200" type="button"
            onClick={() => setActive(row)}>{label(row)}</PersonaPopupButton></td>
          <td>{findingPriorityLabel(row.priorityRank)}</td>
          <td><span className={`inline-block rounded-full border px-2 py-0.5 ${toneBadgeClass(severityBuckets.find(bucket => findingMatchesBucket(row, bucket))?.toneKey ?? "info")}`}>{row.severity}</span></td>
          <td className="whitespace-nowrap">{formatTimestamp(row.timestamp)}</td>
          <td>{findingDurationDays(row, selectedAsOf) ?? "?"}</td>
          <td>{row.status === "open" ? "Open" : "Closed"}</td>
          <td>{buildConfiguredEvidencePreview(row, configuration)}</td>
        </tr>} />}
    </div>)}
    {active && <AffectedCiDialog row={buildAssetDetailsRow(active, data.assetDetailsByAssetId, configuration)} onClose={() => setActive(null)} />}
  </div>;
}
