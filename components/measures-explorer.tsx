"use client";

import { Fragment, useState } from "react";
import { DocumentDownloadButton } from "@/components/document-download-button";
import { FindingsDataTable } from "@/components/findings-data-table";
import { MeasureScopePanel } from "@/components/measure-scope-panel";
import Link from "@/components/persona-link";
import { endpointAssessmentStatuses, type MeasureAssessmentStatus } from "@/lib/endpoint-explorer";
import type { ExplorerColumn } from "@/lib/explorer-table";
import { MEASURE_COLUMNS, measureResults, measureValues, type MeasureFilters, type MeasureRecord } from "@/lib/measures-explorer";
import { nonCompliantTaskingReportHref } from "@/lib/tasking-report-links";

const number = (value: number) => value.toLocaleString("en-AU");
const spiOutcomeColumns = [
  { key: "compliant", className: "measure-good" },
  { key: "nonCompliant", className: "measure-gap" },
  { key: "unknown", className: "measure-unknown" }
] as const;
const columns: ExplorerColumn<MeasureRecord>[] = MEASURE_COLUMNS.map(({ key, label }) => ({
  key, label,
  value: (row) => measureValues(row, key).join(" "),
  facetValues: (row) => measureValues(row, key),
  ...(key === "score" ? { range: { value: (row: MeasureRecord) => row.total ? row.scorePercent : null, unit: "%", min: 0, step: 0.1, sortable: true } }
    : key === "total" || key === "compliant" || key === "nonCompliant" || key === "unknown"
      ? { range: { value: (row: MeasureRecord) => row[key], unit: "checks", min: 0, sortable: true } } : {})
}));
const visibleColumns = columns.filter(column => !spiOutcomeColumns.some(outcome => outcome.key === column.key));
const searchDetails = (row: MeasureRecord) => [row.description, row.successMeasure, ...(row.remediationActions ?? []),
  ...(row.taskingTeams ?? []).flatMap(({ team, supportQueue, contactEmail }) => [team, supportQueue, contactEmail])].join(" ");

function AssessmentCount({ id, status, count, scope, group }: {
  id: string; status: MeasureAssessmentStatus; count: number; scope: string;
  group?: { id: string; label: string };
}) {
  const params = new URLSearchParams(scope);
  params.set("discoveryView", "endpoints");
  params.set("assessment", "spi");
  params.set("indicatorId", id);
  params.set("assessmentStatus", status);
  if (group) params.set("assetGroup", group.id);
  const label = `${id} ${endpointAssessmentStatuses[status]}: ${number(count)} CI checks${group ? ` for ${group.label}` : ""}`;
  return <Link className="measure-assessment-link" href={`/discovery-coverage?${params}`} prefetch={false}
    target="_blank" rel="noopener" aria-label={`${label}. Open related endpoints in a new window or tab`}>
    {number(count)} <span aria-hidden="true">↗</span>
  </Link>;
}

function BreakdownRow({ row, scope, group }: {
  row: MeasureRecord; scope: string; group?: MeasureRecord["assetTypeBreakdown"][number];
}) {
  const counts = group ?? row;
  return <tr>
    <th scope="row">{group?.label ?? "Total"}</th>
    {spiOutcomeColumns.map(({ key, className }) => <td key={key} className={className}>
      <AssessmentCount id={row.id} status={key} count={counts[key]} scope={scope} group={group} />
    </td>)}
  </tr>;
}

function MeasureDetails({ row, mode, endpointScope, columnCount }: {
  row: MeasureRecord; mode: "kpi" | "spi"; endpointScope: string; columnCount: number;
}) {
  const successMeasure = <div><h3>Success measure</h3><p>{row.successMeasure}</p></div>;
  const definition = <div className="measures-definition">
    <div><h3>Description</h3><p>{row.description}</p></div>
    {mode === "kpi" && successMeasure}
    <div><h3>Remediation actions</h3>{row.remediationActions?.length
      ? <ul className="measures-remediation-actions">{row.remediationActions.map((action, index) => <li key={index}>{action}</li>)}</ul>
      : <p>No remediation actions available.</p>}</div>
    {mode === "spi" && successMeasure}
    <div><h3>Who to contact?</h3>{row.taskingTeams?.length
      ? <ul className="measures-tasking-teams">{row.taskingTeams.map(team => <li key={team.team}>
        <strong>{team.team}</strong><p>Support queue {team.supportQueue}</p><a href={`mailto:${team.contactEmail}`}>{team.contactEmail}</a>
      </li>)}</ul> : <p>No contact details available.</p>}</div>
  </div>;
  return <tr role="row" className="measures-detail-row" id={`measure-detail-${row.id}`}><td role="cell" colSpan={columnCount}>
    {mode === "spi" ? <div className="spi-measure-details">
      {definition}
      {row.assetTypeBreakdown.length > 0 && <div className="measures-ci-breakdown">
        <h3>CI type breakdown</h3>
        <table><caption className="sr-only">CI assessment counts by type for {row.id}</caption>
          <thead><tr><th scope="col">CI type</th>{spiOutcomeColumns.map(({ key, className }) =>
            <th key={key} scope="col" className={className}>{endpointAssessmentStatuses[key]}</th>)}</tr></thead>
          <tbody>{row.assetTypeBreakdown.map(group =>
            <BreakdownRow key={group.id} row={row} scope={endpointScope} group={group} />)}</tbody>
          <tfoot><BreakdownRow row={row} scope={endpointScope} /></tfoot>
        </table>
      </div>}
    </div> : definition}
    {row.highPriorityCount !== undefined && <p className="measures-detail-note">High-priority findings for this KPI {number(row.highPriorityCount)}</p>}
  </td></tr>;
}

export function MeasuresExplorer({ rows, mode, initialFilters, endpointScope }: {
  rows: MeasureRecord[]; mode: "kpi" | "spi"; initialFilters: MeasureFilters; endpointScope: string;
}) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [scope, setScope] = useState<{ row: MeasureRecord; kind: "ictSystems" | "networks" } | null>(null);
  return <div className="measures-explorer">
    <FindingsDataTable title={`${mode.toUpperCase()} indicators`} rows={rows} columns={columns} visibleColumns={visibleColumns} searchText={searchDetails}
      initialFilters={{ search: initialFilters.search, ranges: initialFilters.ranges, columns: Object.fromEntries(Object.entries(initialFilters.columns).filter((entry): entry is [string, string[]] => !!entry[1])) }}
      defaultPageSize={25} pageSizeOptions={[10, 25, 50, 100]} className="measures-results"
      summaryTitle="Observed results" summaryCharts={[{ key: "result", title: "Indicator results", subtitle: "Filter indicators by assessment result", tone: "cyan" }]}
      emptyMessage="No evaluated indicator definitions are available for this scope and snapshot."
      renderRow={row => {
        const open = !collapsed.includes(row.id);
        return <Fragment key={row.id}>
          <tr>
            <th scope="row" className="measures-name"><button type="button" aria-expanded={open} aria-controls={open ? `measure-detail-${row.id}` : undefined}
              aria-label={`Details for ${row.id}: ${row.name}`}
              onClick={() => setCollapsed(current => current.includes(row.id)
                ? current.filter(id => id !== row.id)
                : [...current, row.id])}>
              <span className="measure-disclosure-icon" aria-hidden="true">{open ? "▾" : "▸"}</span>
              <span><strong>{row.id}</strong> {row.name}</span>
            </button></th>
            {(["ictSystems", "networks"] as const).map(kind => <td key={kind} className="measures-numeric">
              <button type="button" className="measure-scope-link" aria-haspopup="dialog"
                aria-label={`View ${kind === "ictSystems" ? "ICT systems" : "networks"} in scope for ${row.id}`}
                onClick={() => setScope({ row, kind })}>{number(row[kind]?.length ?? 0)}</button>
            </td>)}
            <td><div className="measure-result-badges">{measureResults(row).map(result =>
              <span key={result} className={`measure-result ${result === "Non-compliant" ? "is-gap" : result === "Unknown" ? "is-unknown" : result === "Fully compliant" ? "is-good" : "is-empty"}`}>{result}</span>)}</div></td>
            <td className="measures-score"><strong>{measureValues(row, "score")[0]}</strong>
              {row.total > 0 && <progress max={100} value={row.scorePercent} aria-label={`${row.id} compliance`} />}
            </td>
            <td className="measures-numeric">{number(row.total)}</td>
            <td><div className="measures-report-links">
              {row.reportHref ? <>
                <DocumentDownloadButton href={row.reportHref} ariaLabel={`Generate ${row.id} report`}>Generate report ↗</DocumentDownloadButton>
                <DocumentDownloadButton href={nonCompliantTaskingReportHref(row.reportHref)} ariaLabel={`Generate ${row.id} non-compliance only report`}>Non-Compliance Only ↗</DocumentDownloadButton>
              </> : <span className="endpoint-missing">Unavailable</span>}
            </div></td>
          </tr>
          {open && <MeasureDetails row={row} mode={mode} endpointScope={endpointScope} columnCount={visibleColumns.length} />}
        </Fragment>;
      }}
    />
    {scope && <MeasureScopePanel indicatorId={scope.row.id} mode={mode} kind={scope.kind} items={scope.row[scope.kind] ?? []} onClose={() => setScope(null)} />}
  </div>;
}
