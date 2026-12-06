"use client";

import { usePersonaAccess } from "@/components/persona-provider";
import { DocumentDownloadButton } from "@/components/document-download-button";

import Link from "@/components/persona-link";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { CoverageByToolRadar, type CoverageByToolPoint } from "@/components/coverage-by-tool-radar";
import { CoverageDoughnut } from "@/components/coverage-doughnut";
import { FindingsDurationPanel, severityBarColors } from "@/components/findings-duration-panel";
import { NetworkRiskTrend } from "@/components/network-risk-trend";
import { QuickDrillThroughs } from "@/components/quick-drill-throughs";
import { RemediationPriorities } from "@/components/remediation-priorities";
import { RiskEntityDetailsPanel } from "@/components/risk-entity-details-panel";
import { RiskScopeTables } from "@/components/risk-scope-tables";
import { riskAssessmentHref, riskDiscoveryCoverageHref } from "@/lib/risk-assessment-links";
import type { RemediationPrioritiesModel } from "@/lib/remediation-priorities";
import { riskProfileHref, type RiskProfileKind, type RiskProfileModel, type RiskProfileRow } from "@/lib/risk-profile";
import type { Filters } from "@/lib/types";
import { serviceScopeFromFilters } from "@/lib/workspace-navigation";

const number = (value: number) => value.toLocaleString("en-AU");
const criticalSeverity = "Critical Exposure";
const highSeverity = "High Risk";

export function RiskProfile({ model, filters, remediationPriorities, toolCoverage, shadowItCount, selectedDataDate, scopeRows, initialEntity }: {
  model: RiskProfileModel; filters: Filters; remediationPriorities: RemediationPrioritiesModel; toolCoverage: CoverageByToolPoint[];
  shadowItCount: number | null; selectedDataDate: string;
  scopeRows: Record<RiskProfileKind, RiskProfileRow[]>;
  initialEntity?: { kind: RiskProfileKind; id: string };
}) {
  const isSystem = model.kind === "system";
  const entities = isSystem ? "ICT systems" : "networks";
  const entityCountLabel = model.entityCount === 1 ? (isSystem ? "ICT system" : "network") : entities;
  const otherEntityCount = isSystem ? model.networkCount : model.systemCount;
  const criticalFindings = model.severities.find(severity => severity.key === criticalSeverity)?.count ?? 0;
  const idPrefix = isSystem ? "ict-system-risk" : "network-risk";
  const tabs = [
    { id: "profile", label: "Risk Profile" },
    { id: "remediation-priorities", label: "Remediation Priorities" },
    { id: "scope", label: "Scope" }
  ] as const;
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("riskView");
  const hasDetailBookmark = searchParams.has("networkDetails") || searchParams.has("systemDetails");
  const activeTab = tabs.find(tab => tab.id === requestedTab)?.id ?? (hasDetailBookmark ? "scope" : "profile");
  const [selectedEntity, setSelectedEntity] = useState(initialEntity);
  const detailsTrigger = useRef<HTMLButtonElement | null>(null);
  const detailsKind = selectedEntity?.kind;
  const options = detailsKind ? scopeRows[detailsKind] : [];
  const selectedRow = options.find(row => row.id === selectedEntity?.id);
  const detailsPopup = detailsKind === "system" ? "ict-system-details" : "network-details";
  const { canOpenPopup } = usePersonaAccess();

  function selectTab(tab: typeof tabs[number]["id"]) {
    const url = new URL(window.location.href);
    if (tab === "profile") url.searchParams.delete("riskView");
    else url.searchParams.set("riskView", tab);
    url.searchParams.delete("networkDetails");
    url.searchParams.delete("systemDetails");
    window.history.replaceState(null, "", url);
  }

  function openDetails(kind: RiskProfileKind, id: string, trigger: HTMLButtonElement) {
    detailsTrigger.current = trigger;
    setSelectedEntity({ kind, id });
  }

  function closeDetails() {
    setSelectedEntity(undefined);
    if (hasDetailBookmark) selectTab(activeTab);
    requestAnimationFrame(() => {
      const trigger = detailsTrigger.current;
      detailsTrigger.current = null;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else document.getElementById(`${idPrefix}-tab-${activeTab}`)?.focus();
    });
  }

  const href = (path: string, extra?: Record<string, string>) => riskProfileHref(path, filters, model.snapshotDate, model.kind, undefined, extra);
  const findingsHref = (extra?: Record<string, string>) => href("/findings", { findingsTab: "open", ...extra });
  const posturePanel = <section className="discovery-overview-panel" aria-labelledby="network-risk-coverage-title"><header><h2 id="network-risk-coverage-title">Posture &amp; coverage</h2><Link href={href("/measures")} prefetch={false}>Measures ↗</Link></header>
    <div className="network-risk-coverage-grid">
      {([
        { label: "SPI compliance", counts: model.spi, note: "SPI Assessments Completed", assessment: "spi" },
        { label: "Discovery coverage", counts: model.discovery, note: "CI discovery assessments", assessment: "coverage" }
      ] as const).map(({ label, counts, note, assessment }) => <CoverageDoughnut key={label} label={label} counts={counts} note={note}
        assessmentHrefs={{
          compliant: riskAssessmentHref(assessment, "compliant", filters, model.snapshotDate),
          nonCompliant: riskAssessmentHref(assessment, "nonCompliant", filters, model.snapshotDate),
          unknown: riskAssessmentHref(assessment, "unknown", filters, model.snapshotDate)
        }}
        inapplicableHref={assessment === "coverage" ? href("/discovery-coverage", {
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
    <header className="endpoint-hero discovery-overview-hero"><div><p className="endpoint-eyebrow">Cyber Security / {isSystem ? "ICT Systems" : "Networks"}</p><h1>Risk Profile</h1>
      <div className="discovery-overview-context"><span><strong>{number(model.entityCount)}</strong> {entityCountLabel}</span><span><strong>{number(model.ciCount)}</strong> CIs</span><span><strong>{number(otherEntityCount)}</strong> {isSystem
        ? (otherEntityCount === 1 ? "network" : "networks") + " hosting these CIs"
        : (otherEntityCount === 1 ? "ICT system" : "ICT systems") + " using these CIs"}</span></div></div>
      <div className="network-risk-header-actions"><div className="discovery-overview-snapshot"><span>Snapshot</span><strong>{model.snapshotDate}</strong></div>
        <DocumentDownloadButton className="report-generate" href={href(isSystem ? "/api/systems/remediation-report" : "/api/networks/remediation-report")}>Remediation report <span aria-hidden="true">↗</span></DocumentDownloadButton></div>
    </header>
    <WorkspaceTabs id={idPrefix} label="Risk Profile views" tabs={tabs} active={activeTab} onChange={selectTab} />
    <section className="network-risk-profile-panel" role="tabpanel" id={`${idPrefix}-panel-profile`} aria-labelledby={`${idPrefix}-tab-profile`} hidden={activeTab !== "profile"} tabIndex={0}>
    {!model.entityCount ? <section className="discovery-overview-panel"><h2>No {isSystem ? "ICT systems" : "managed networks"} in this scope</h2><p className="discovery-overview-note">Choose {isSystem ? "an ICT system" : "a managed network"} in the header or select a different snapshot.</p></section> : <>
      <QuickDrillThroughs titleId="network-risk-quick-drill-throughs-title" className="network-risk-quick-drill-throughs" items={[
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
      ]} />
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
              network: filters.managedNetwork, system: filters.ictSystem, ...serviceScopeFromFilters(filters),
              securityDomain: filters.securityDomain, dataDate: model.snapshotDate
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
      <section role="tabpanel" id={`${idPrefix}-panel-remediation-priorities`} aria-labelledby={`${idPrefix}-tab-remediation-priorities`}
        hidden={activeTab !== "remediation-priorities"} tabIndex={0}>
        {activeTab === "remediation-priorities" && <RemediationPriorities model={remediationPriorities} findingsHref={findingsHref} />}
      </section>
      <section role="tabpanel" id={`${idPrefix}-panel-scope`} aria-labelledby={`${idPrefix}-tab-scope`}
        hidden={activeTab !== "scope"} tabIndex={0}>
        {activeTab === "scope" && <RiskScopeTables networks={scopeRows.network} systems={scopeRows.system} onOpen={openDetails} />}
      </section>
      {selectedRow && detailsKind && canOpenPopup(detailsPopup) &&
        <RiskEntityDetailsPanel row={selectedRow} kind={detailsKind} snapshotDate={model.snapshotDate} filters={filters}
          entitySelector={options.length > 1 ? {
            options: [...options].sort((left, right) => left.name.localeCompare(right.name, "en-AU") || left.id.localeCompare(right.id)),
            onChange: id => setSelectedEntity({ kind: detailsKind, id })
          } : undefined}
          onClose={closeDetails} />}
  </div>;
}
