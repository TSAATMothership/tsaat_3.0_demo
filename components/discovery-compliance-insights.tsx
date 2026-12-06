import Image from "next/image";
import { CoverageDoughnut } from "@/components/coverage-doughnut";
import { DiscoveryComplianceHeroArt } from "@/components/discovery-compliance-hero-art";
import { InsightsMasthead } from "@/components/insights-masthead";
import Link from "@/components/persona-link";
import type { DiscoveryComplianceInsightsData } from "@/lib/discovery-compliance-insights-data";

const title = "Discovery Compliance Insights";
const number = (value: number) => value.toLocaleString("en-AU");

const assessmentDetail = {
  compliant: { description: "Evidence was recorded for every required tool.", action: "View compliant CIs" },
  nonCompliant: { description: "An assessment was recorded and at least one required tool is missing.", action: "View CIs with coverage gaps" },
  unknown: { description: "Required tools apply, but no assessment was recorded.", action: "View CIs with unknown assessments" },
  inapplicable: { description: "No discovery tools are required for these CIs.", action: "View CIs with no required tools" }
};

export function DiscoveryComplianceInsights({ data }: { data: DiscoveryComplianceInsightsData }) {
  const { snapshotDate, scopeLabels, total, coverage, assessments, quality, tools, explorerHref, toolCoverageHref } = data;
  const statusCount = (status: keyof typeof assessmentDetail) => assessments.find(item => item.status === status)?.count ?? 0;
  const metrics = [
    { label: "Configuration items", value: total, detail: "In the selected scope", tone: "cyan" },
    { label: "CIs with coverage gaps", value: statusCount("nonCompliant"), detail: "Assessed CIs missing a required tool", tone: "rose" },
    { label: "Unknown assessments", value: statusCount("unknown"), detail: "Required tools apply, but no assessment was recorded", tone: "slate" },
    { label: "Missing discovery source", value: quality.find(field => field.key === "discoveredBy")?.count ?? 0, detail: "CIs without a recorded collection source", tone: "amber" }
  ];

  return <article className="workspace-page discovery-compliance-insights" tabIndex={0} aria-label={title}>
    <InsightsMasthead id="discovery-compliance-insights-top" title={title} subtitle="Discovery evidence and required tool checks"
      snapshotDate={snapshotDate} action={<Link className="endpoint-export" href={explorerHref} prefetch={false}>Open Compliance Explorer</Link>} />

    <section className="insight-hero" aria-labelledby="discovery-compliance-insights-title">
      <div className="insight-hero-copy">
        <div className="insight-brand"><Image src="/tsaat-logo.png" width={34} height={34} alt="TSAAT" /></div>
        <h1 id="discovery-compliance-insights-title">Discovery Compliance <em>Insights</em></h1>
        <p className="insight-lead">Find missing inventory details and see which required discovery tools lack evidence.</p>
        {total > 0 && <a className="insight-primary-link" href="#discovery-compliance-quality">Review data quality <span aria-hidden="true">↓</span></a>}
      </div>
      <div className="insight-hero-graphic"><DiscoveryComplianceHeroArt /></div>
      <div className="insight-scope">
        <span>Applied scope</span>
        <p>{[...scopeLabels.networks, ...scopeLabels.systems].join(" · ")}</p>
        <div>{scopeLabels.domains.map(domain => <span className="insight-domain" key={domain}>{domain}</span>)}</div>
      </div>
    </section>

    {total === 0 ? <section className="insight-card discovery-insights-empty" role="status">
      <h2>No configuration items in this scope</h2>
      <p>Choose a different network, ICT system, security domain or snapshot to review discovery evidence.</p>
    </section> : <>
      <section className="insight-headline-metrics" aria-label="Discovery compliance at a glance">
        {metrics.map(metric => <div className={`insight-metric is-${metric.tone}`} key={metric.label}>
          <span>{metric.label}</span><strong>{number(metric.value)}</strong><small>{metric.detail}</small>
        </div>)}
      </section>

      <nav className="insight-chapters compliance-insight-chapters" aria-label="Discovery Compliance Insights sections">
        <a href="#discovery-compliance-quality">Data quality</a>
        <a href="#discovery-compliance-assessments">Assessment status</a>
        <a href="#discovery-compliance-tools">Discovery tool gaps</a>
      </nav>

      <section className="insight-chapter" id="discovery-compliance-quality" aria-labelledby="discovery-compliance-quality-title">
        <div className="insight-chapter-heading"><div>
          <h2 id="discovery-compliance-quality-title">Where inventory details are missing</h2>
          <p>A CI can appear in more than one row. Open a count to inspect the records and check whether the field applies.</p>
        </div></div>
        <ul className="insight-card compliance-insight-list">
          {quality.map(field => <li key={field.key}>
            <div className="compliance-insight-line">
              <h3>{field.label}</h3>
              {field.count > 0
                ? <Link className="insight-link" href={field.href} prefetch={false} aria-label={`View ${number(field.count)} matching CIs for ${field.label}`}>
                  <strong>{number(field.count)}</strong> matching CIs <span aria-hidden="true">↗</span>
                </Link>
                : <span><strong>0</strong> matching CIs</span>}
            </div>
            <progress max={total} value={field.count} aria-label={field.label} />
          </li>)}
        </ul>
      </section>

      <section className="insight-chapter" id="discovery-compliance-assessments" aria-labelledby="discovery-compliance-assessment-title">
        <div className="insight-chapter-heading"><div>
          <h2 id="discovery-compliance-assessment-title">Discovery assessment status</h2>
          <p>Each CI has one status. Check unknown assessments separately from confirmed coverage gaps.</p>
        </div></div>
        <div className="compliance-insight-status-grid">
          {assessments.map(item => <section className={`insight-card compliance-insight-status is-${item.status}`} key={item.status}>
            <h3>{item.label}</h3>
            <strong>{number(item.count)}</strong>
            <p>{assessmentDetail[item.status].description}</p>
            {item.count > 0 && <Link className="insight-link" href={item.href} prefetch={false}>{assessmentDetail[item.status].action} <span aria-hidden="true">↗</span></Link>}
          </section>)}
        </div>
      </section>

      <section className="insight-chapter" id="discovery-compliance-tools" aria-labelledby="discovery-compliance-tools-title">
        <div className="insight-chapter-heading"><div>
          <h2 id="discovery-compliance-tools-title">Discovery tool coverage and gaps</h2>
          <p>Missing detections include CIs without an assessment. Per-tool links open confirmed gaps for that tool. One CI can require several tools.</p>
        </div></div>
        <CoverageDoughnut className="compliance-insight-checks" label="Required tool checks"
          note="required CI–tool checks" emptyLabel="No required checks in this scope"
          labels={{ compliant: "Detected", nonCompliant: "Missing detection" }}
          counts={{ total: coverage.applicableChecks, percent: coverage.percent, compliant: coverage.coveredChecks,
            nonCompliant: coverage.missingChecks, unknown: 0 }} />
        {tools.length ? <ul className="insight-card compliance-insight-list compliance-insight-tools">
          {tools.map(tool => <li key={tool.id}>
            <div className="compliance-insight-line"><h3>{tool.label}</h3>
              <span><strong>{number(tool.missing)}</strong> without detection · {number(tool.applicable)} required</span>
            </div>
            <progress max={tool.applicable} value={tool.covered} aria-label={`${tool.label} detections for required checks`} />
            <div className="compliance-insight-line">
              <span>{tool.coveragePercent}% detected</span>
              {tool.confirmedGaps > 0
                ? <Link className="insight-link" href={tool.href} prefetch={false}>View {number(tool.confirmedGaps)} confirmed gaps <span aria-hidden="true">↗</span></Link>
                : <span>No confirmed gaps</span>}
            </div>
          </li>)}
        </ul> : <p className="insight-callout">No discovery tools are required for the CIs in this selection.</p>}
        <Link className="insight-link" href={toolCoverageHref} prefetch={false}>Open Discovery Tool Coverage <span aria-hidden="true">↗</span></Link>
      </section>
    </>}

    <footer className="insight-footer"><div>
      <Image src="/tsaat-logo.png" width={30} height={30} alt="TSAAT" />
      <p>Evidence for snapshot <time dateTime={snapshotDate}>{snapshotDate}</time></p>
      <a href="#discovery-compliance-insights-top">Back to top ↑</a>
    </div></footer>
  </article>;
}
