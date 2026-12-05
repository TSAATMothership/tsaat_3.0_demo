"use client";

import { usePersonaAccess } from "@/components/persona-provider";
import { DocumentDownloadButton } from "@/components/document-download-button";

import Link from "@/components/persona-link";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ComplianceHeatmap } from "@/components/compliance-heatmap";
import { CoverageByToolRadar, type CoverageByToolPoint } from "@/components/coverage-by-tool-radar";
import { FindingsDurationPanel, severityBarColors } from "@/components/findings-duration-panel";
import { NetworkRiskTrend } from "@/components/network-risk-trend";
import { RemediationPriorities } from "@/components/remediation-priorities";
import { RiskEntityDetailsPanel } from "@/components/risk-entity-details-panel";
import { riskAssessmentHref, riskDiscoveryCoverageHref } from "@/lib/risk-assessment-links";
import type { EndpointAssessmentFilter } from "@/lib/endpoint-explorer";
import type { RemediationPrioritiesModel } from "@/lib/remediation-priorities";
import { riskProfileHref, type RiskProfileModel, type RiskProfileRow } from "@/lib/risk-profile";
import type { Filters } from "@/lib/types";

const number = (value: number) => value.toLocaleString("en-AU");
const criticalSeverity = "Critical Exposure";
const highSeverity = "High Risk";
type RiskProfileTab = "profile" | "heatmap" | "remediation-priorities";

function doughnutSlice(start: number, end: number) {
  const point = (fraction: number, radius: number) => {
    const angle = fraction * Math.PI * 2 - Math.PI / 2;
    return `${50 + radius * Math.cos(angle)} ${50 + radius * Math.sin(angle)}`;
  };
  const middle = (start + end) / 2;
  return `M ${point(start, 49)} A 49 49 0 0 1 ${point(middle, 49)} A 49 49 0 0 1 ${point(end, 49)}
    L ${point(end, 39)} A 39 39 0 0 0 ${point(middle, 39)} A 39 39 0 0 0 ${point(start, 39)} Z`;
}

function CoverageDoughnut({ label, counts, note, assessmentHref, inapplicableHref }: {
  label: string; counts: RiskProfileRow["spi"] & { inapplicable?: number }; note: string;
  assessmentHref: (status: EndpointAssessmentFilter["status"]) => string;
  inapplicableHref?: string;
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
        {counts.inapplicable !== undefined && <li>
          {counts.inapplicable > 0 && inapplicableHref && canNavigate(inapplicableHref)
            ? <Link href={inapplicableHref} prefetch={false} aria-label={`View ${number(counts.inapplicable)} CIs with no required discovery tools in End Point Explorer`}>
              <span>N/A</span><strong>{number(counts.inapplicable)}</strong>
            </Link>
            : <span className="network-risk-coverage-count"><span>N/A</span><strong>{number(counts.inapplicable)}</strong></span>}
        </li>}
      </ul>
    </div>
  </section>;
}

export function RiskProfile({ model, filters, remediationPriorities, toolCoverage, shadowItCount, selectedDataDate, initialEntityId }: {
  model: RiskProfileModel; filters: Filters; remediationPriorities: RemediationPrioritiesModel; toolCoverage: CoverageByToolPoint[];
  shadowItCount: number | null; selectedDataDate: string;
  initialEntityId?: string;
}) {
  const isSystem = model.kind === "system";
  const entityLabel = isSystem ? "ICT System" : "Network";
  const entities = isSystem ? "ICT systems" : "networks";
  const entityCountLabel = model.entityCount === 1 ? (isSystem ? "ICT system" : "network") : entities;
  const otherEntityCount = isSystem ? model.networkCount : model.systemCount;
  const criticalFindings = model.severities.find(severity => severity.key === criticalSeverity)?.count ?? 0;
  const title = `${entityLabel} Risk Profile`;
  const idPrefix = isSystem ? "ict-system-risk" : "network-risk";
  const detailsButtonId = idPrefix + "-details-button";
  const detailsPopup = isSystem ? "ict-system-details" : "network-details";
  const tabs = [{ id: "profile", label: title }, { id: "remediation-priorities", label: "Remediation Priorities" },
    { id: "heatmap", label: "Compliance Heatmap" }] as const;
  const requestedTab = useSearchParams().get("riskView");
  const activeTab = tabs.find(tab => tab.id === requestedTab)?.id ?? "profile";
  const detailOptions = useMemo(() => [...model.rows].sort((left, right) =>
    left.name.localeCompare(right.name, "en-AU") || left.id.localeCompare(right.id)), [model.rows]);
  const defaultDetails = detailOptions[0];
  const [selectedEntityId, setSelectedEntityId] = useState(initialEntityId);
  const selectedRow = model.rows.find(row => row.id === selectedEntityId);
  const { canOpenPopup } = usePersonaAccess();
  function selectTab(tab: RiskProfileTab) {
    const url = new URL(window.location.href);
    if (tab === "profile") url.searchParams.delete("riskView");
    else url.searchParams.set("riskView", tab);
    window.history.replaceState(null, "", url);
  }
  const href = (path: string, extra?: Record<string, string>) => riskProfileHref(path, filters, model.snapshotDate, model.kind, undefined, extra);
  const findingsHref = (extra?: Record<string, string>) => href("/findings", { findingsTab: "open", asOf: model.snapshotDate, ...extra });
  const posturePanel = <section className="discovery-overview-panel" aria-labelledby="network-risk-coverage-title"><header><h2 id="network-risk-coverage-title">Posture &amp; coverage</h2><Link href={href("/measures")} prefetch={false}>Measures ↗</Link></header>
    <div className="network-risk-coverage-grid">
      {([{ label: "SPI compliance", counts: model.spi, note: "SPI Assessments Completed", assessment: "spi" }, { label: "Discovery coverage", counts: model.discovery, note: "CI discovery assessments", assessment: "coverage" }] as const).map(item => <CoverageDoughnut key={item.label} {...item} assessmentHref={status => riskAssessmentHref(item.assessment, status, filters, model.snapshotDate)}
        inapplicableHref={item.assessment === "coverage" ? href("/discovery-coverage", {
          discoveryView: "endpoints", assessment: "coverage", assessmentStatus: "inapplicable", profile: model.kind
        }) : undefined} />)}
    </div>
    {model.unassessedCis > 0 && <p className="discovery-overview-note">{number(model.unassessedCis)} CIs have no SPI assessments and are excluded from the SPI percentage.</p>}
    <dl className="network-risk-metadata">{model.metadata.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{number(item.count)} <span>/ {number(item.total)}</span></dd></div>)}</dl>
  </section>;
  const severityPanel = <section className="discovery-overview-panel" aria-labelledby="network-risk-severity-title"><header><h2 id="network-risk-severity-title">Open findings by severity</h2><Link href={findingsHref()} prefetch={false}>Findings ↗</Link></header>
    <p className="discovery-overview-note">{number(model.openFindings)} open findings · {number(model.p1p2)} at priority P1 or P2.</p>
    <div className="measures-severity-bars">{model.severities.map(severity => <Link prefetch={false} key={severity.key} href={findingsHref({ severity: severity.key })}>
      <span>{severity.label}</span><div aria-hidden="true"><span style={{ width: `${model.openFindings ? severity.count / model.openFindings * 100 : 0}%`, backgroundColor: severityBarColors[severity.key] ?? "#94a3b8" }} /></div><strong>{number(severity.count)}</strong><span aria-hidden="true">↗</span>
    </Link>)}</div>{!model.openFindings && <p className="discovery-overview-empty">No open findings in this scope.</p>}
  </section>;
  const durationPanel = <FindingsDurationPanel model={model} filters={filters} snapshotDate={model.snapshotDate} />;
  const trendPanel = <NetworkRiskTrend model={model} selectedDataDate={selectedDataDate} active={activeTab === "profile"} />;
  return <div className={`workspace-page discovery-overview network-risk-page${isSystem ? " ict-system-risk-page" : ""}`}>
    <header className="endpoint-hero discovery-overview-hero"><div><p className="endpoint-eyebrow">Cyber Security / {isSystem ? "ICT Systems" : "Networks"}</p><h1>{title}</h1>
      <div className="discovery-overview-context"><span><strong>{number(model.entityCount)}</strong> {entityCountLabel}</span><span><strong>{number(model.ciCount)}</strong> CIs</span><span><strong>{number(otherEntityCount)}</strong> {isSystem
        ? (otherEntityCount === 1 ? "network" : "networks") + " hosting these CIs"
        : (otherEntityCount === 1 ? "ICT system" : "ICT systems") + " using these CIs"}</span></div></div>
      <div className="network-risk-header-actions"><div className="discovery-overview-snapshot"><span>Snapshot</span><strong>{model.snapshotDate}</strong></div>
        {defaultDetails && <PersonaPopupButton id={detailsButtonId} popup={detailsPopup} type="button"
          className="endpoint-export" aria-haspopup="dialog" onClick={() => setSelectedEntityId(defaultDetails.id)}>
          {isSystem ? "ICT system details" : "Network details"}
        </PersonaPopupButton>}
        <DocumentDownloadButton className="report-generate" href={href(isSystem ? "/api/systems/remediation-report" : "/api/networks/remediation-report")}>Remediation report <span aria-hidden="true">↗</span></DocumentDownloadButton></div>
    </header>
    <WorkspaceTabs id={idPrefix} label={entityLabel + " risk views"} tabs={tabs} active={activeTab} onChange={selectTab} />
    <section className="network-risk-profile-panel" role="tabpanel" id={`${idPrefix}-panel-profile`} aria-labelledby={`${idPrefix}-tab-profile`} hidden={activeTab !== "profile"} tabIndex={0}>
    {!model.entityCount ? <section className="discovery-overview-panel"><h2>No {isSystem ? "ICT systems" : "managed networks"} in this scope</h2><p className="discovery-overview-note">Choose {isSystem ? "an ICT system" : "a managed network"} in the header or select a different snapshot.</p></section> : <>
      <section className="discovery-overview-panel network-risk-quick-drill-throughs"
        aria-labelledby="network-risk-quick-drill-throughs-title">
        <header><h2 id="network-risk-quick-drill-throughs-title">Quick Drill Throughs</h2></header>
        <div className="discovery-overview-metrics">{[
          { label: "Critical findings", value: criticalFindings, note: "Open at this snapshot", tone: "critical",
            href: findingsHref({ severity: criticalSeverity }) },
          { label: "Critical & high findings", value: model.severeFindings, note: `${number(model.openFindings)} open findings overall`, tone: "amber",
            href: `${findingsHref({ severity: criticalSeverity })}&${new URLSearchParams({ severity: highSeverity })}` },
          { label: "Open over 90 days", value: model.overdueFindings, note: "Review long-running findings", tone: "violet",
            href: findingsHref({ durationMin: "91" }) },
          { label: "CIs with discovery gaps", value: model.discovery.nonCompliant + model.discovery.unknown, note: `${number(model.discovery.unknown)} without an assessment`, tone: "teal",
            href: riskDiscoveryCoverageHref(["nonCompliant", "unknown"], filters, model.snapshotDate) },
          { label: "Shadow IT", value: shadowItCount, note: shadowItCount === null ? "Open Shadow IT Explorer" : "Unclassified IP nodes",
            tone: "blue", href: href("/discovery-coverage", { discoveryView: "shadow-it" }) }
        ].map(tile => <Link key={tile.tone} prefetch={false} href={tile.href} className={`discovery-overview-metric tone-${tile.tone}`}>
          <strong>{tile.value === null ? "—" : number(tile.value)}</strong><div><span>{tile.label}</span><small>{tile.note}</small></div><span aria-hidden="true">&#8594;</span>
        </Link>)}</div>
      </section>
      <div className="network-risk-overview-grid">
        <div className="network-risk-overview-column">
          {posturePanel}
          {severityPanel}
          {durationPanel}
        </div>
        <div className="network-risk-overview-column">
          {trendPanel}
          <section className="discovery-overview-panel network-risk-tool-coverage" aria-labelledby="network-risk-tool-coverage-title">
            <header><h2 id="network-risk-tool-coverage-title">Discovery tool coverage</h2>
              <Link href={href("/discovery-coverage", { discoveryView: "tools" })} prefetch={false}>View tool coverage &#8599;</Link>
            </header>
            <CoverageByToolRadar data={toolCoverage} scope={{
              network: filters.managedNetwork, system: filters.ictSystem, securityDomain: filters.securityDomain, dataDate: model.snapshotDate
            }} />
          </section>
        </div>
      </div>
      <details className="discovery-overview-method"><summary>How to read this profile</summary><div>
        <p>All summaries use the {entities} and snapshot selected in the header. The remediation report uses the full header scope.</p>
        <p>SPI compliance is compliant CI and SPI assessments divided by all recorded assessments, including unknowns. CIs with no SPI assessments are reported separately; no assessments show N/A. Discovery coverage is the share of applicable CIs meeting discovery requirements. Missing evaluations count as unknown and CIs with no required tools are excluded. Green shows compliance, red shows non-compliance and grey shows unknowns.</p>
        <p>A CI can produce several findings. Age is measured in UTC calendar days at the snapshot. Trends reconstruct recorded opening and closure dates; they are not historical snapshots of previous severity settings.</p>
        {isSystem && <p>CI assessments and findings use the recorded ICT system association, matching the linked findings and endpoint explorers. CIs without a recorded ICT system are excluded. ATO, DIIS and APP-ID show the stored identifiers; missing values are not treated as provided.</p>}
      </div></details>
    </>}
    </section>
      <section role="tabpanel" id={`${idPrefix}-panel-heatmap`} aria-labelledby={`${idPrefix}-tab-heatmap`} hidden={activeTab !== "heatmap"}>
        <ComplianceHeatmap model={model.heatmap} active={activeTab === "heatmap"} />
      </section>
      <section role="tabpanel" id={`${idPrefix}-panel-remediation-priorities`} aria-labelledby={`${idPrefix}-tab-remediation-priorities`}
        hidden={activeTab !== "remediation-priorities"} tabIndex={0}>
        {activeTab === "remediation-priorities" && <RemediationPriorities model={remediationPriorities} findingsHref={findingsHref} />}
      </section>
      {selectedRow && canOpenPopup(detailsPopup) &&
        <RiskEntityDetailsPanel row={selectedRow} kind={model.kind} snapshotDate={model.snapshotDate} filters={filters}
          entitySelector={detailOptions.length > 1 ? { options: detailOptions, onChange: setSelectedEntityId } : undefined}
          onClose={() => {
            setSelectedEntityId(undefined);
            requestAnimationFrame(() => {
              (document.getElementById(detailsButtonId) ?? document.getElementById(idPrefix + "-tab-profile"))?.focus();
            });
          }} />}
  </div>;
}
