"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { DeviceDrillThroughMenu } from "@/components/device-drill-through-menu";
import { FindingSpiDetails } from "@/components/finding-spi-details";
import { FindingsDataTable } from "@/components/findings-data-table";
import { severityBarColors } from "@/components/findings-duration-panel";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { generateDocumentFromUrl } from "@/lib/documents/client";
import type { ExplorerColumn, ExplorerNumberRange, ExplorerTableFilters } from "@/lib/explorer-table";
import { findingPriorityLabel } from "@/lib/finding-priority";
import { csvCell } from "@/lib/findings-csv";
import { buildAssetDetailsRow, type AssetDetailsRow } from "@/lib/findings-assets";
import { buildConfiguredEvidencePreview, findingBucketsOfType, findingMatchesBucket, toneBadgeClass } from "@/lib/findings-config";
import { findingDurationDays, findingsByDuration } from "@/lib/findings-duration";
import type { loadFindingsRegisterData } from "@/lib/findings-register-data";
import { measuresHref } from "@/lib/measures-explorer";
import type { Finding } from "@/lib/types";
import type { ExplorerExportScope } from "@/lib/workspace-request-scope";

const statuses = [{ id: "open", label: "Open" }, { id: "closed", label: "Closed" }] as const;
const spiCode = (id: number) => `SPI ${id}`;
const number = (value: number) => value.toLocaleString("en-AU");
const assetColumns: ExplorerColumn<AssetDetailsRow>[] = [
  { key: "deviceName", label: "Device Name", value: row => row.deviceName },
  { key: "deviceIp", label: "Device IP", value: row => row.deviceIp },
  { key: "deviceModel", label: "Device Model", value: row => row.deviceModel },
  { key: "lastDiscoveredDate", label: "Last Discovered Date", value: row => row.lastDiscoveredDate },
  { key: "assetType", label: "Asset Type", value: row => row.assetType }
];

function AffectedCiDialog({ row, scope, onClose }: { row: AssetDetailsRow; scope: ExplorerExportScope; onClose: () => void }) {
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
  function exportAffectedCi(matches: AssetDetailsRow[]) {
    const rows = [assetColumns.map(column => column.label), ...matches.map(asset => assetColumns.map(column => column.value(asset)))];
    const csv = rows.map(values => values.map(csvCell).join(",")).join("\r\n");
    const download = document.createElement("a");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    download.href = url;
    download.download = "finding-affected-ci.csv";
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return createPortal(<dialog ref={dialog} className="measure-scope-panel finding-affected-panel"
    aria-labelledby="finding-affected-ci" onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="measure-scope-content">
      <header><h2 id="finding-affected-ci">Affected CIs</h2><button type="button" onClick={onClose}>Close</button></header>
      <FindingsDataTable title="Affected CI" columns={assetColumns} rows={[row]}
        actions={matches => <button className="endpoint-export" type="button" disabled={!matches.length}
          onClick={() => exportAffectedCi(matches)}>Export CSV</button>}
        renderRow={asset => <tr key={asset.assetId}>
          <td><DeviceDrillThroughMenu assetId={asset.assetId} name={asset.deviceName} scope={scope} /></td>
          {assetColumns.slice(1).map(column => <td key={column.key}>{column.value(asset)}</td>)}
        </tr>} />
    </div>
  </dialog>, document.body);
}

function formatTimestamp(value: string | null | undefined) {
  if (value == null) return "";
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return "Unknown";
  const utc = timestamp.toISOString();
  const [year, month, day] = utc.slice(0, 10).split("-");
  return `${day}/${month}/${year} ${utc.slice(11, 19)} UTC`;
}

function FindingsSummaryChart({ title, bars }: {
  title: string;
  bars: { key: string; label: string; count: number; color?: string; selected?: boolean; onSelect?: () => void }[];
}) {
  const maximum = Math.max(1, ...bars.map(bar => bar.count));
  return <section className="discovery-overview-panel" aria-label={title}>
    <h2>{title}</h2>
    <ul className="findings-summary-bars">
      {bars.map(bar => {
        const content = <>
          <span>{bar.label}</span>
          <span className="findings-summary-track" aria-hidden="true">
            <span style={{ width: `${bar.count / maximum * 100}%`, backgroundColor: bar.color }} />
          </span>
          <strong>{number(bar.count)}</strong>
        </>;
        return <li key={bar.key}>{bar.onSelect
          ? <button className="findings-summary-row" type="button" aria-pressed={bar.selected ?? false}
              aria-label={`${bar.label}, ${number(bar.count)} ${bar.count === 1 ? "finding" : "findings"}`}
              onClick={bar.onSelect}>{content}</button>
          : <span className="findings-summary-row">{content}</span>}</li>;
      })}
    </ul>
  </section>;
}

function FindingsSummary({ findings, severityLabels, selectedStatus, snapshotDate, filters, setFilters }: Pick<
  Awaited<ReturnType<typeof loadFindingsRegisterData>>, "findings" | "severityLabels" | "selectedStatus"
> & { snapshotDate: string; filters: ExplorerTableFilters; setFilters: Dispatch<SetStateAction<ExplorerTableFilters>> }) {
  const severities = new Map(severityLabels.map(({ key, label }) =>
    [key, { label, count: 0, color: severityBarColors[key] }]));
  const priorities = new Map<string, number>();
  for (const finding of findings) {
    const severity = severities.get(finding.severity);
    if (severity) severity.count++;
    else severities.set(finding.severity, { label: finding.severity, count: 1, color: severityBarColors[finding.severity] });
    const priority = findingPriorityLabel(finding.priorityRank);
    priorities.set(priority, (priorities.get(priority) ?? 0) + 1);
  }
  function categoryFilter(column: "priority" | "severity", key: string) {
    return {
      selected: filters.columns[column]?.includes(key) ?? false,
      onSelect: () => setFilters(current => {
        const values = current.columns[column] ?? [];
        const next = values.includes(key) ? values.filter(value => value !== key) : [...values, key];
        return { ...current, columns: { ...current.columns, [column]: next } };
      })
    };
  }
  function durationFilter(range: ExplorerNumberRange) {
    const matches = (duration?: ExplorerNumberRange) => duration?.min === range.min && duration?.max === range.max;
    return {
      selected: matches(filters.ranges?.duration),
      onSelect: () => setFilters(current => ({
        ...current, ranges: { ...current.ranges, duration: matches(current.ranges?.duration) ? {} : range }
      }))
    };
  }
  const priorityBars = Array.from(priorities, ([label, count]) => ({ key: label, label, count, ...categoryFilter("priority", label) }))
    .sort((left, right) => left.label.localeCompare(right.label));
  return <div className="findings-summary" aria-label="Findings summary" role="group">
    <p className="discovery-overview-note">
      {number(findings.length)} {selectedStatus} {findings.length === 1 ? "finding" : "findings"} in current scope
      {findings.length > 0 && " · Select a bar to filter the table."}
    </p>
    {findings.length > 0 && <div className="findings-summary-grid">
      <FindingsSummaryChart title="By Severity" bars={Array.from(severities, ([key, severity]) =>
        ({ key, ...severity, ...categoryFilter("severity", key) }))} />
      <FindingsSummaryChart title="By Priority" bars={priorityBars} />
      <FindingsSummaryChart title="Days Open"
        bars={findingsByDuration(findings, snapshotDate, selectedStatus).map(({ label, total, min, max, unknownDate }) => ({
          key: label, label, count: total, ...(unknownDate ? {} : durationFilter({ min, max }))
        }))} />
    </div>}
  </div>;
}

export function FindingsRegister(data: Awaited<ReturnType<typeof loadFindingsRegisterData>>) {
  const { findings, findingDisplayConfiguration: configuration, today: snapshotDate, selectedStatus } = data;
  const router = useRouter();
  const params = useSearchParams();
  const [active, setActive] = useState<{ kind: "ci" | "spi"; finding: Finding } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const spiName = (finding: Finding) => data.spiMeasures[finding.spiId]?.name ?? finding.title;
  const severityBuckets = findingBucketsOfType(configuration, "severity");
  const initialFilters = useMemo<ExplorerTableFilters>(() => {
    const columns: ExplorerTableFilters["columns"] = {};
    if (data.selectedSpi) columns.measure = [spiCode(data.selectedSpi)];
    if (data.selectedPriority) columns.priority = [data.selectedPriority];
    if (data.selectedSeverities.length) columns.severity = data.selectedSeverities;
    return { search: "", columns, ranges: { duration: data.selectedDurationRange } };
  }, [data.selectedPriority, data.selectedSeverities, data.selectedSpi, data.selectedDurationRange]);
  const filterKey = JSON.stringify([selectedStatus, snapshotDate, initialFilters]);
  const [presetKey, setPresetKey] = useState(filterKey);
  const [tableFilters, setTableFilters] = useState(initialFilters);
  if (presetKey !== filterKey) {
    setPresetKey(filterKey);
    setTableFilters(initialFilters);
  }
  const columns: ExplorerColumn<Finding>[] = [
    { key: "measure", label: "SPI", value: row => spiCode(row.spiId) },
    { key: "spiName", label: "SPI Name", value: spiName },
    { key: "priority", label: "Priority", value: row => findingPriorityLabel(row.priorityRank) },
    { key: "severity", label: "Severity", value: row => row.severity },
    { key: "timestamp", label: "Open Timestamp", value: row => formatTimestamp(row.timestamp) },
    { key: "closedTimestamp", label: "Close Timestamp", value: row => formatTimestamp(row.closedTimestamp) },
    { key: "duration", label: "Duration", value: row => findingDurationDays(row, snapshotDate)?.toString() ?? "?",
      range: { value: row => findingDurationDays(row, snapshotDate), unit: "days", min: 0, step: 1, sortable: true } },
    { key: "status", label: "Status", value: row => row.status === "open" ? "Open" : "Closed" },
    { key: "evidence", label: "Evidence", value: row => buildConfiguredEvidencePreview(row, configuration) }
  ];
  function selectStatus(value: string) {
    const query = new URLSearchParams(params?.toString());
    query.delete("asOf");
    query.set("findingsTab", value);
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
  const scope = data.exportContext.scope;
  return <div className="findings-register">
    <section className="panel shrink-0 p-3">
      <h1 className="text-xl font-semibold">Findings Register</h1>
      <div className="mt-3">
        <WorkspaceTabs id="finding-status" label="Finding status" tabs={statuses} active={selectedStatus}
          onChange={selectStatus} />
      </div>
      <FindingsSummary findings={findings} severityLabels={data.severityLabels} selectedStatus={selectedStatus} snapshotDate={snapshotDate}
        filters={tableFilters} setFilters={setTableFilters} />
    </section>
    {error && <p role="alert" className="endpoint-export-error">{error}</p>}
    {statuses.map(({ id }) => <div key={id} id={`finding-status-panel-${id}`} role="tabpanel"
      aria-labelledby={`finding-status-tab-${id}`} hidden={id !== selectedStatus}
      className={id === selectedStatus ? "findings-table-host" : undefined}>
      {id === selectedStatus && <FindingsDataTable key={filterKey} title={id === "open" ? "Open findings" : "Closed findings"} rows={findings} columns={columns}
        filterState={{ value: tableFilters, set: setTableFilters }} searchText={row => [row.id, row.title, ...Object.values(row.scope), ...Object.values(row.evidence)].join(" ")}
        actions={rows => <button type="button" className="endpoint-export" disabled={exporting || !rows.length}
          onClick={() => void exportRows(rows)}>{exporting ? "Generating Document..." : "Export Excel"}</button>}
        emptyMessage="No findings are available for the selected scope, status, and date."
        renderRow={row => <tr key={row.id}>
          <td className="findings-spi-code"><PersonaPopupButton popup="affected-cis" className="text-left text-cyan-200" type="button" aria-haspopup="dialog"
            aria-label={`View affected CIs for ${spiCode(row.spiId)}: ${spiName(row)}`}
            onClick={() => setActive({ kind: "ci", finding: row })}>{spiCode(row.spiId)}</PersonaPopupButton></td>
          <td><PersonaPopupButton popup="measure-scope" className="text-left text-cyan-200" type="button" aria-haspopup="dialog"
            aria-label={`View measure details for ${spiCode(row.spiId)}: ${spiName(row)}`}
            onClick={() => setActive({ kind: "spi", finding: row })}>{spiName(row)}</PersonaPopupButton></td>
          <td>{findingPriorityLabel(row.priorityRank)}</td>
          <td><span className={`inline-block rounded-full border px-2 py-0.5 ${toneBadgeClass(severityBuckets.find(bucket => findingMatchesBucket(row, bucket))?.toneKey ?? "info")}`}>{row.severity}</span></td>
          <td className="whitespace-nowrap">{formatTimestamp(row.timestamp)}</td>
          <td className="whitespace-nowrap">{formatTimestamp(row.closedTimestamp)}</td>
          <td>{findingDurationDays(row, snapshotDate) ?? "?"}</td>
          <td>{row.status === "open" ? "Open" : "Closed"}</td>
          <td>{buildConfiguredEvidencePreview(row, configuration)}</td>
        </tr>} />}
    </div>)}
    {active?.kind === "ci" && <AffectedCiDialog scope={scope} row={buildAssetDetailsRow(active.finding, data.assetDetailsByAssetId, configuration)}
      onClose={() => setActive(null)} />}
    {active?.kind === "spi" && <FindingSpiDetails finding={active.finding} measure={data.spiMeasures[active.finding.spiId]}
      measuresHref={measuresHref("measures-spi", {
        managedNetwork: scope.network.join(","), ictSystem: scope.system.join(","), securityDomain: scope.securityDomain
      }, snapshotDate, { search: "", columns: { id: [`SPI-${active.finding.spiId}`] } })}
      onClose={() => setActive(null)} />}
  </div>;
}
