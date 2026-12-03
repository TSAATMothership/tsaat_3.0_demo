"use client";

import { usePersonaAccess } from "@/components/persona-provider";
import { DocumentDownloadButton } from "@/components/document-download-button";

import Link from "@/components/persona-link";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { useMemo, useState, type ReactNode } from "react";
import { ComplianceHeatmap } from "@/components/compliance-heatmap";
import { FindingsDataTable } from "@/components/findings-data-table";
import { FindingsDurationPanel, severityBarColors } from "@/components/findings-duration-panel";
import { NetworkRiskTrend } from "@/components/network-risk-trend";
import { RiskEntityDetailsPanel } from "@/components/risk-entity-details-panel";
import { riskAssessmentHref, riskDiscoveryCoverageHref } from "@/lib/risk-assessment-links";
import type { EndpointAssessmentFilter } from "@/lib/endpoint-explorer";
import { riskProfileHref, type RiskProfileModel, type RiskProfileRow } from "@/lib/risk-profile";
import type { ExplorerColumn } from "@/lib/explorer-table";
import type { Filters } from "@/lib/types";

const number = (value: number) => value.toLocaleString("en-AU");
const criticalSeverity = "Critical Exposure";
const highSeverity = "High Risk";
const score = (value: number | null) => value === null ? "No assessments" : `${value}%`;
type Review = "all" | "severe" | "ageing" | "discovery" | "unassessed";
type RiskProfileTab = "profile" | "explorer" | "heatmap";

function ExplorerDrillThrough({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return <Link href={href} target="_blank" rel="noopener noreferrer" prefetch={false}
    aria-label={label + " (opens in a new tab)"}>{children}</Link>;
}

function CoverageBar({ label, counts }: { label: string; counts: RiskProfileRow["spi"] }) {
  const description = `${number(counts.compliant)} compliant, ${number(counts.nonCompliant)} non-compliant and ${number(counts.unknown)} unknown of ${number(counts.total)} checks`;
  return <div className="measures-compliance-bar" role={counts.total ? "meter" : "img"} aria-label={label}
    aria-valuemin={counts.total ? 0 : undefined} aria-valuemax={counts.total ? 100 : undefined} aria-valuenow={counts.percent ?? undefined}
    aria-valuetext={counts.total ? description : "No assessments"} title={counts.total ? description : "No assessments"}>
    <span className="measures-compliance-good" style={{ width: `${counts.total ? counts.compliant / counts.total * 100 : 0}%` }} />
    <span className="measures-compliance-gap" style={{ width: `${counts.total ? counts.nonCompliant / counts.total * 100 : 0}%` }} />
    <span className="measures-compliance-value">{counts.percent === null ? "N/A" : `${counts.percent}%`}</span>
  </div>;
}

function doughnutSlice(start: number, end: number) {
  const point = (fraction: number, radius: number) => {
    const angle = fraction * Math.PI * 2 - Math.PI / 2;
    return `${50 + radius * Math.cos(angle)} ${50 + radius * Math.sin(angle)}`;
  };
  const middle = (start + end) / 2;
  return `M ${point(start, 49)} A 49 49 0 0 1 ${point(middle, 49)} A 49 49 0 0 1 ${point(end, 49)}
    L ${point(end, 39)} A 39 39 0 0 0 ${point(middle, 39)} A 39 39 0 0 0 ${point(start, 39)} Z`;
}

function CoverageDoughnut({ label, counts, note, assessmentHref }: {
  label: string; counts: RiskProfileRow["spi"]; note: string; assessmentHref: (status: EndpointAssessmentFilter["status"]) => string;
}) {
  const { canNavigate } = usePersonaAccess();
  const breakdown = [
    { key: "compliant", label: "Compliant", count: counts.compliant, start: 0 },
    { key: "nonCompliant", label: "Non-compliant", count: counts.nonCompliant, start: counts.compliant },
    { key: "unknown", label: "Unknown", count: counts.unknown, start: counts.compliant + counts.nonCompliant }
  ] as const;
  return <section className="network-risk-coverage" aria-label={label}>
    <header>
      <h3>{label}</h3>
      <p>{counts.total ? `${number(counts.total)} ${note}` : "No assessments"}</p>
    </header>
    <div className="network-risk-coverage-detail">
      <div className="network-risk-doughnut">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {breakdown.filter(item => item.count > 0).map(item => {
            const target = assessmentHref(item.key);
            const path = <path className={item.key} d={doughnutSlice(item.start / counts.total, (item.start + item.count) / counts.total)} />;
            return canNavigate(target) ? <a key={item.key} href={target} tabIndex={-1}>{path}</a>
              : <g key={item.key}>{path}</g>;
          })}
        </svg>
        <span>{counts.percent === null ? "N/A" : `${counts.percent}%`}</span>
      </div>
      <ul aria-label={label + " assessment breakdown"}>
        {breakdown.map(item => {
          const content = <><span><i className={item.key} aria-hidden="true" />{item.label}</span><strong>{number(item.count)}</strong></>;
          return <li key={item.key}>{item.count ? <Link href={assessmentHref(item.key)} prefetch={false}
            aria-label={`View ${label}: ${item.label}, ${number(item.count)} assessments`}>{content}</Link>
            : <span className="network-risk-coverage-count">{content}</span>}</li>;
        })}
      </ul>
    </div>
  </section>;
}

const systemColumns: ExplorerColumn<RiskProfileRow>[] = [
  { key: "system", label: "ICT System", value: row => row.name },
  { key: "status", label: "Posture", value: row => row.status },
  { key: "cis", label: "CIs", value: row => row.ciCount },
  { key: "spi", label: "SPI compliance", value: row => score(row.spi.percent) },
  { key: "discovery", label: "Discovery coverage", value: row => score(row.discovery.percent) },
  { key: "findings", label: "Open findings", value: row => row.openFindings, range: { value: row => row.openFindings, unit: "findings", min: 0, step: 1, sortable: true } },
  { key: "severe", label: "Critical / High", value: row => `${row.critical} / ${row.high}` },
  { key: "ageing", label: "Over 90 days", value: row => row.overdue, range: { value: row => row.overdue, unit: "findings", min: 0, step: 1, sortable: true } },
  { key: "ato", label: "ATO", value: row => row.atoNumber || "Not provided" },
  { key: "diis", label: "DIIS", value: row => row.diisId || "Not provided" },
  { key: "appId", label: "APP-ID", value: row => row.appId || "Not provided" },
  { key: "modelled", label: "Modelled", value: row => row.modellingStatus ? "Yes" : "No" }
];

export function RiskProfile({ model, filters, selectedDataDate, initialNetworkId, initialSystemId }: { model: RiskProfileModel; filters: Filters; selectedDataDate: string; initialNetworkId?: string; initialSystemId?: string }) {
  const isSystem = model.kind === "system";
  const entityLabel = isSystem ? "ICT System" : "Network";
  const entities = isSystem ? "ICT systems" : "networks";
  const entityCountLabel = model.entityCount === 1 ? (isSystem ? "ICT system" : "network") : entities;
  const otherEntityCount = isSystem ? model.networkCount : model.systemCount;
  const criticalFindings = model.severities.find(severity => severity.key === criticalSeverity)?.count ?? 0;
  const title = `${entityLabel} Risk Profile`;
  const explorerTitle = `${entityLabel} Explorer`;
  const idPrefix = isSystem ? "ict-system-risk" : "network-risk";
  const tabs = [
    { id: "profile", label: title },
    ...(isSystem ? [{ id: "explorer", label: explorerTitle } as const] : []),
    { id: "heatmap", label: "Compliance Heatmap" }
  ] as const;
  const initialDetails = model.rows.find(row => row.id === (isSystem ? initialSystemId : initialNetworkId));
  const networkDetails = !isSystem && model.rows.length === 1 ? model.rows[0] : undefined;
  const [activeTab, setActiveTab] = useState<RiskProfileTab>(isSystem && initialDetails ? "explorer" : "profile");
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(initialDetails?.id ?? null);
  const selectedRow = model.rows.find(row => row.id === selectedEntityId);
  const [review, setReview] = useState<Review>("all");
  const [order, setOrder] = useState("risk");
  const { canOpenPopup } = usePersonaAccess();
  const href = (path: string, entityId?: string, extra?: Record<string, string>) => riskProfileHref(path, filters, model.snapshotDate, model.kind, entityId, extra);
  const detailsHref = (entityId: string) => href("/ict-system-risk-profile", entityId, { systemDetails: entityId });
  const findingsHref = (entityId?: string, extra?: Record<string, string>) => href("/findings", entityId, { findingsTab: "open", asOf: model.snapshotDate, ...extra });
  const views = useMemo(() => [
    { id: "all" as const, label: `All ${entities}`, rows: model.rows },
    { id: "severe" as const, label: "Critical / high findings", rows: model.rows.filter(row => row.critical + row.high > 0) },
    { id: "ageing" as const, label: "Findings over 90 days", rows: model.rows.filter(row => row.overdue > 0) },
    { id: "discovery" as const, label: "Discovery gaps", rows: model.rows.filter(row => row.discovery.nonCompliant + row.discovery.unknown > 0) },
    { id: "unassessed" as const, label: "Missing SPI assessments", rows: model.rows.filter(row => row.spi.total === 0 || row.unassessedCis > 0) }
  ], [model.rows, entities]);
  const selected = views.find(view => view.id === review)!;
  const rows = useMemo(() => [...selected.rows].sort((a, b) => order === "name" ? a.name.localeCompare(b.name)
    : order === "compliance" ? (a.spi.percent ?? 101) - (b.spi.percent ?? 101) || a.name.localeCompare(b.name)
    : order === "findings" ? b.openFindings - a.openFindings || a.name.localeCompare(b.name) : 0), [selected.rows, order]);
  const openSystemExplorer = () => {
    setReview("all");
    setActiveTab("explorer");
    requestAnimationFrame(() => document.getElementById(idPrefix + "-tab-explorer")?.focus());
  };
  const exportCsv = (matching: RiskProfileRow[]) => {
    if (!matching.length) return;
    const data = matching.map(row => ({ "ICT System": row.name, "Security Domain": row.securityDomain, Criticality: row.criticality,
      Posture: row.status, CIs: row.ciCount, "Networks hosting CIs": row.networkCount, ATO: row.atoNumber, DIIS: row.diisId, "APP-ID": row.appId ?? "",
      "CIs without SPI assessments": row.unassessedCis, "SPI compliance (%)": row.spi.percent ?? "",
      "Discovery coverage (%)": row.discovery.percent ?? "", "Open findings": row.openFindings, "Critical Exposure": row.critical,
      "High Risk": row.high, "Open over 90 days": row.overdue, "Oldest open finding (days)": row.oldestDays ?? "",
      Modelled: row.modellingStatus ? "Yes" : "No", "Managed networks": row.context, Owner: row.owner, Snapshot: model.snapshotDate }));
    const quote = (value: unknown) => {
      const text = String(value ?? "");
      const safe = typeof value === "string" && /^[\s]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const csv = [Object.keys(data[0]), ...data.map(row => Object.values(row))].map(row => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `ict-system-risk-profile-${model.snapshotDate}.csv`;
    document.body.append(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className={`workspace-page discovery-overview network-risk-page${isSystem ? " ict-system-risk-page" : ""}`}>
    <header className="endpoint-hero discovery-overview-hero"><div><p className="endpoint-eyebrow">Cyber Security / {isSystem ? "ICT Systems" : "Networks"}</p><h1>{title}</h1>
      <div className="discovery-overview-context"><span><strong>{number(model.entityCount)}</strong> {entityCountLabel}</span><span><strong>{number(model.ciCount)}</strong> CIs</span><span><strong>{number(otherEntityCount)}</strong> {isSystem
        ? (otherEntityCount === 1 ? "network" : "networks") + " hosting these CIs"
        : (otherEntityCount === 1 ? "ICT system" : "ICT systems") + " using these CIs"}</span></div></div>
      <div className="network-risk-header-actions"><div className="discovery-overview-snapshot"><span>Snapshot</span><strong>{model.snapshotDate}</strong></div>
        {networkDetails && <PersonaPopupButton id="network-risk-details-button" popup="network-details" type="button"
          className="endpoint-export" aria-haspopup="dialog" onClick={() => setSelectedEntityId(networkDetails.id)}>Network details</PersonaPopupButton>}
        <DocumentDownloadButton className="report-generate" href={href(isSystem ? "/api/systems/remediation-report" : "/api/networks/remediation-report")}>Remediation report <span aria-hidden="true">↗</span></DocumentDownloadButton></div>
    </header>
    <WorkspaceTabs id={idPrefix} label={entityLabel + " risk views"} tabs={tabs} active={activeTab} onChange={setActiveTab} />
    <section className="network-risk-profile-panel" role="tabpanel" id={`${idPrefix}-panel-profile`} aria-labelledby={`${idPrefix}-tab-profile`} hidden={activeTab !== "profile"} tabIndex={0}>
    {!model.entityCount ? <section className="discovery-overview-panel"><h2>No {isSystem ? "ICT systems" : "managed networks"} in this scope</h2><p className="discovery-overview-note">Choose {isSystem ? "an ICT system" : "a managed network"} in the header or select a different snapshot.</p></section> : <>
      <section className={isSystem ? undefined : "discovery-overview-panel network-risk-quick-drill-throughs"}
        aria-label={isSystem ? "ICT System risk highlights" : undefined}
        aria-labelledby={isSystem ? undefined : "network-risk-quick-drill-throughs-title"}>
        {!isSystem && <header><h2 id="network-risk-quick-drill-throughs-title">Quick Drill Throughs</h2></header>}
        <div className="discovery-overview-metrics">{[
          { label: isSystem ? "ICT Systems in scope" : "Critical findings", value: isSystem ? model.entityCount : criticalFindings,
            note: isSystem ? `${number(model.compliantCount)} assessed and compliant` : "Open at this snapshot", view: "all" as const,
            tone: isSystem ? "cyan" : "critical", href: findingsHref(undefined, { severity: criticalSeverity }) },
          { label: "Critical & high findings", value: model.severeFindings, note: `${number(model.openFindings)} open findings overall`, view: "severe" as const, tone: "amber",
            href: `${findingsHref(undefined, { severity: criticalSeverity })}&${new URLSearchParams({ severity: highSeverity })}` },
          { label: "Open over 90 days", value: model.overdueFindings, note: "Review long-running findings", view: "ageing" as const, tone: "violet",
            href: findingsHref(undefined, { durationMin: "91" }) },
          { label: "CIs with discovery gaps", value: model.discovery.nonCompliant + model.discovery.unknown, note: `${number(model.discovery.unknown)} without an assessment`, view: "discovery" as const, tone: "teal",
            href: riskDiscoveryCoverageHref(["nonCompliant", "unknown"], filters, model.snapshotDate) }
        ].map(tile => {
          const className = `discovery-overview-metric tone-${tile.tone}`;
          const content = <><strong>{number(tile.value)}</strong><div><span>{tile.label}</span><small>{tile.note}</small></div></>;
          const arrow = <span aria-hidden="true">&#8594;</span>;
          if (isSystem && tile.view === "all") return <button key={tile.view} type="button" className={className} onClick={openSystemExplorer}
            aria-label={`${tile.label}: ${number(tile.value)}. Open ${explorerTitle} for matching ${entities}`}>{content}{arrow}</button>;
          return <Link key={tile.view} prefetch={false} href={tile.href} className={className}>{content}{arrow}</Link>;
        })}</div>
      </section>
      <div className="network-risk-overview-grid">
        <section className="discovery-overview-panel" aria-labelledby="network-risk-coverage-title"><header><h2 id="network-risk-coverage-title">Posture &amp; coverage</h2><Link href={href("/measures")} prefetch={false}>Measures ↗</Link></header>
          <div className="network-risk-coverage-grid">
            {([{ label: "SPI compliance", counts: model.spi, note: "CI and SPI assessments", assessment: "spi" }, { label: "Discovery coverage", counts: model.discovery, note: "CI discovery assessments", assessment: "coverage" }] as const).map(item => <CoverageDoughnut key={item.label} {...item} assessmentHref={status => riskAssessmentHref(item.assessment, status, filters, model.snapshotDate)} />)}
          </div>
          {model.unassessedCis > 0 && <p className="discovery-overview-note">{number(model.unassessedCis)} CIs have no SPI assessments and are excluded from the SPI percentage.</p>}
          <dl className="network-risk-metadata">{model.metadata.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{number(item.count)} <span>/ {number(item.total)}</span></dd></div>)}</dl>
        </section>
        <NetworkRiskTrend model={model} selectedDataDate={selectedDataDate} active={activeTab === "profile"} />
        <FindingsDurationPanel model={model} filters={filters} snapshotDate={model.snapshotDate} />
        <section className="discovery-overview-panel" aria-labelledby="network-risk-severity-title"><header><h2 id="network-risk-severity-title">Open findings by severity</h2><Link href={findingsHref()} prefetch={false}>Findings ↗</Link></header>
          <p className="discovery-overview-note">{number(model.openFindings)} open findings · {number(model.p1p2)} at priority P1 or P2.</p>
          <div className="measures-severity-bars">{model.severities.map(severity => <Link prefetch={false} key={severity.key} href={findingsHref(undefined, { severity: severity.key })}>
            <span>{severity.label}</span><div aria-hidden="true"><span style={{ width: `${model.openFindings ? severity.count / model.openFindings * 100 : 0}%`, backgroundColor: severityBarColors[severity.key] ?? "#94a3b8" }} /></div><strong>{number(severity.count)}</strong><span aria-hidden="true">↗</span>
          </Link>)}</div>{!model.openFindings && <p className="discovery-overview-empty">No open findings in this scope.</p>}
        </section>
      </div>
      <details className="discovery-overview-method"><summary>How to read this profile</summary><div>
        <p>All summaries use the {entities} and snapshot selected in the header. The remediation report uses the full header scope.</p>
        {isSystem && <p>Explorer focus, search, ordering and column filters apply to the ICT system table. CSV exports include all matching rows.</p>}
        <p>SPI compliance is compliant CI and SPI assessments divided by all recorded assessments, including unknowns. CIs with no SPI assessments are reported separately; no assessments show N/A. Discovery coverage is the share of applicable CIs meeting discovery requirements. Missing evaluations count as unknown and CIs with no required tools are excluded. Green shows compliance, red shows non-compliance and grey shows unknowns.</p>
        {isSystem && <p>Risk priority orders ICT systems by critical findings, high findings, findings over 90 days, then all open findings.</p>}
        <p>A CI can produce several findings. Age is measured in UTC calendar days at the snapshot. Trends reconstruct recorded opening and closure dates; they are not historical snapshots of previous severity settings.</p>
        {isSystem && <p>CI assessments and findings use the recorded ICT system association, matching the linked findings and endpoint explorers. CIs without a recorded ICT system are excluded. ATO, DIIS and APP-ID show the stored identifiers; missing values are not treated as provided.</p>}
      </div></details>
    </>}
    </section>
      {isSystem && <section className="network-risk-explorer" role="tabpanel" id={`${idPrefix}-panel-explorer`} aria-labelledby={`${idPrefix}-tab-explorer`} hidden={activeTab !== "explorer"} tabIndex={0}>
        <header><div><h2 id="network-risk-explorer-title">{explorerTitle}</h2><p>Drill-throughs open in new tabs with the selected ICT system, snapshot and matching filters.</p></div>
          <label>Order <select className="report-sort" aria-label={`Order ${entities}`} value={order} onChange={event => setOrder(event.target.value)}><option value="risk">Risk priority</option><option value="compliance">Lowest SPI compliance</option><option value="findings">Most open findings</option><option value="name">{entityLabel} name A–Z</option></select></label>
        </header>
        <div className="network-risk-views" role="group" aria-label={`${entityLabel} review focus`}>{views.map(view => <button type="button" key={view.id} aria-pressed={view.id === review} onClick={() => setReview(view.id)}>{view.label} <span>{number(view.rows.length)}</span></button>)}</div>
        <div className="network-risk-table-host"><FindingsDataTable key={`${review}:${order}`} title="ICT Systems" rows={rows} columns={systemColumns} paginate={false}
          className="network-risk-table ict-system-risk-table" searchText={row => `${row.id} ${row.securityDomain} ${row.classification} ${row.criticality} ${row.context} ${row.owner} ${row.description} ${row.atoNumber ?? ""} ${row.diisId ?? ""}`}
          emptyMessage={`No ${entities} match this review focus. Choose All ${entities} to see the selected scope. Define the scope in the header if none are available.`}
          actions={matching => <button type="button" className="endpoint-export" disabled={!matching.length} onClick={() => exportCsv(matching)}>Export CSV</button>}
          renderRow={row => <tr key={row.id}>
            <td className="network-risk-name"><ExplorerDrillThrough label={`Open ${entityLabel} Details for ${row.name}`} href={detailsHref(row.id)}>{row.name} <span aria-hidden="true">↗</span></ExplorerDrillThrough>
              <small>Security Domain: {row.securityDomain} · {row.criticality}</small><small>{row.context}</small></td>
            <td><span className={`network-risk-status ${row.status === "Compliant" ? "is-good" : row.status === "Non-compliant" ? "is-gap" : "is-unknown"}`}>{row.status}</span></td>
            <td><ExplorerDrillThrough label={`${row.name}: ${row.ciCount} CIs`} href={href("/discovery-coverage", row.id, { discoveryView: "endpoints" })}>{number(row.ciCount)}</ExplorerDrillThrough></td>
            <td className="network-risk-score"><ExplorerDrillThrough label={`Review ${row.name} SPI compliance`} href={href("/measures", row.id, { measuresTab: "measures-spi" })}><CoverageBar label={`${row.name} SPI compliance`} counts={row.spi} /></ExplorerDrillThrough></td>
            <td className="network-risk-score"><ExplorerDrillThrough label={`Review ${row.name} discovery coverage`} href={href("/discovery-coverage", row.id, { discoveryView: "compliance" })}><CoverageBar label={`${row.name} discovery coverage`} counts={row.discovery} /></ExplorerDrillThrough></td>
            <td><ExplorerDrillThrough label={`${row.name}: ${row.openFindings} open findings`} href={findingsHref(row.id)}>{number(row.openFindings)}</ExplorerDrillThrough></td>
            <td className="network-risk-severe"><ExplorerDrillThrough label={`${row.name}: ${row.critical} critical exposure findings`} href={findingsHref(row.id, { severity: criticalSeverity })}>{number(row.critical)}</ExplorerDrillThrough><span> / </span><ExplorerDrillThrough label={`${row.name}: ${row.high} high risk findings`} href={findingsHref(row.id, { severity: highSeverity })}>{number(row.high)}</ExplorerDrillThrough></td>
            <td><ExplorerDrillThrough label={`${row.name}: ${row.overdue} findings over 90 days`} href={findingsHref(row.id, { durationMin: "91" })}>{number(row.overdue)}</ExplorerDrillThrough></td>
            <td>{row.atoNumber || "Not provided"}</td><td>{row.diisId || "Not provided"}</td><td>{row.appId || "Not provided"}</td>
            <td>{row.modellingStatus ? "Yes" : "No"}</td>
          </tr>} /></div>
      </section>}
      <section role="tabpanel" id={`${idPrefix}-panel-heatmap`} aria-labelledby={`${idPrefix}-tab-heatmap`} hidden={activeTab !== "heatmap"}>
        <ComplianceHeatmap model={model.heatmap} active={activeTab === "heatmap"} />
      </section>
      {selectedRow && canOpenPopup(isSystem ? "ict-system-details" : "network-details") &&
        <RiskEntityDetailsPanel row={selectedRow} kind={model.kind} snapshotDate={model.snapshotDate} filters={filters}
          onClose={() => {
            setSelectedEntityId(null);
            requestAnimationFrame(() => {
              const returnId = isSystem ? idPrefix + "-tab-explorer" : "network-risk-details-button";
              (document.getElementById(returnId) ?? document.getElementById(idPrefix + "-tab-profile"))?.focus();
            });
          }} />}
  </div>;
}
