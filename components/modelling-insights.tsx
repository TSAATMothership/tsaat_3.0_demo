"use client";

import Image from "next/image";
import { FindingsDataTable } from "@/components/findings-data-table";
import { InsightsMasthead } from "@/components/insights-masthead";
import { ModellingHeroArt } from "@/components/modelling-hero-art";
import Link from "@/components/persona-link";
import type { ExplorerColumn } from "@/lib/explorer-table";
import type { ModellingInsightsData } from "@/lib/modelling-insights-data";

type EntityRow = ModellingInsightsData["networks"][number] & { kind: "Managed network" | "ICT system" };
type CiGap = ModellingInsightsData["ciGaps"][number];
type Segment = { label: string; count: number; tone: "mint" | "cyan" | "amber" | "rose" };

const title = "Modelling Insights";
const number = (value: number) => value.toLocaleString("en-AU");
const modelledLabel = (modelled: boolean) => modelled ? "Modelled" : "Not modelled";
const membershipLabels = { both: "Network and ICT system", networkOnly: "Network only", systemOnly: "ICT system only", none: "No recorded membership" };
const membershipTones = { both: "mint", networkOnly: "amber", systemOnly: "cyan", none: "rose" } as const;
const visibleLinks = (names: string[]) => names.length ? names.join(", ") : "None visible";

const entityColumns: ExplorerColumn<EntityRow>[] = [
  { key: "name", label: "Name", value: row => row.name },
  { key: "kind", label: "Type", value: row => row.kind },
  { key: "domain", label: "Security domain", value: row => row.domain },
  { key: "status", label: "Modelling status", value: row => modelledLabel(row.modelled) },
  { key: "members", label: "Linked CIs", value: row => row.memberCount,
    range: { value: row => row.memberCount, unit: "CIs", min: 0, sortable: true } },
  { key: "relationships", label: "Model links", value: row => row.relatedModels.length,
    range: { value: row => row.relatedModels.length, unit: "links", min: 0, sortable: true } }
];

const gapColumns: ExplorerColumn<CiGap>[] = [
  { key: "name", label: "CI name", value: row => row.name },
  { key: "type", label: "CI type", value: row => row.type },
  { key: "domain", label: "Security domain", value: row => row.domain },
  { key: "membership", label: "Recorded membership", value: row => membershipLabels[row.status] },
  { key: "network", label: "Linked networks", value: row => visibleLinks(row.networkNames),
    facetValues: row => row.networkNames.length ? row.networkNames : ["None visible"] },
  { key: "system", label: "Linked ICT systems", value: row => visibleLinks(row.systemNames),
    facetValues: row => row.systemNames.length ? row.systemNames : ["None visible"] }
];

function CoverageBand({ segments }: { segments: Segment[] }) {
  return <div className="model-insight-band">
    <div className="model-insight-track" aria-hidden="true">
      {segments.filter(item => item.count > 0).map(item =>
        <span key={item.label} className={`is-${item.tone}`} style={{ flexGrow: item.count }} />)}
    </div>
    <ul className="model-insight-legend">
      {segments.map(item => <li key={item.label} className={`is-${item.tone}`}>
        <span>{item.label}</span><strong>{number(item.count)}</strong>
      </li>)}
    </ul>
  </div>;
}

export function ModellingInsights({ data }: { data: ModellingInsightsData }) {
  const { snapshotDate, scopeLabels, ciTotal, ciCoverage, networks, systems, ciGaps, topologyHref } = data;
  const entityRows: EntityRow[] = [
    ...networks.map(row => ({ ...row, kind: "Managed network" as const })),
    ...systems.map(row => ({ ...row, kind: "ICT system" as const }))
  ];
  const modelledNetworks = networks.filter(row => row.modelled).length;
  const modelledSystems = systems.filter(row => row.modelled).length;
  const unlinkedCis = ciCoverage.find(item => item.status === "none")?.count ?? 0;
  const metrics = [
    { label: "Endpoint CIs in scope", value: ciTotal, note: "From Topology Explorer", tone: "cyan" },
    { label: "CIs without recorded membership", value: unlinkedCis, note: "Neither a network nor an ICT system link is visible", tone: "rose" },
    { label: "CIs with one membership type", value: ciGaps.length - unlinkedCis, note: "Network only or ICT system only", tone: "amber" },
    { label: "Entities marked not modelled", value: entityRows.length - modelledNetworks - modelledSystems, note: "Managed networks and ICT systems", tone: "slate" }
  ];
  const groups = [
    { label: "Managed networks", total: networks.length, modelled: modelledNetworks },
    { label: "ICT systems", total: systems.length, modelled: modelledSystems }
  ];
  const hasEvidence = ciTotal > 0 || entityRows.length > 0;

  return <article className="workspace-page modelling-insights" tabIndex={0} aria-label={title}>
    <InsightsMasthead id="modelling-insights-top" title={title} subtitle="Model status and recorded CI relationships"
      snapshotDate={snapshotDate} action={<Link className="endpoint-export" href={topologyHref} prefetch={false}>Open Topology Explorer</Link>} />

    <section className="insight-hero" aria-labelledby="modelling-insights-title">
      <div className="insight-hero-copy">
        <div className="insight-brand"><Image src="/tsaat-logo.png" width={34} height={34} alt="TSAAT" /></div>
        <h1 id="modelling-insights-title">Modelling <em>Insights</em></h1>
        <p className="insight-lead">See which networks and ICT systems are marked modelled and where CI membership links are missing.</p>
        {hasEvidence && <a className="insight-primary-link" href="#modelling-ci-membership">Review CI gaps <span aria-hidden="true">↓</span></a>}
      </div>
      <div className="insight-hero-graphic"><ModellingHeroArt /></div>
      <div className="insight-scope">
        <span>Applied scope</span>
        <p>{[...scopeLabels.networks, ...scopeLabels.systems].join(" · ")}</p>
        <div>{scopeLabels.domains.map(domain => <span className="insight-domain" key={domain}>{domain}</span>)}</div>
      </div>
    </section>

    {!hasEvidence ? <section className="insight-card discovery-insights-empty" role="status">
      <h2>No topology records in this scope</h2>
      <p>Choose a different network, ICT system, security domain or snapshot to review modelling evidence.</p>
    </section> : <>
      <section className="insight-headline-metrics" aria-label="Modelling at a glance">
        {metrics.map(metric => <div className={`insight-metric is-${metric.tone}`} key={metric.label}>
          <span>{metric.label}</span><strong>{number(metric.value)}</strong><small>{metric.note}</small>
        </div>)}
      </section>

      <nav className="insight-chapters model-insight-chapters" aria-label="Modelling Insights sections">
        <a href="#modelling-ci-membership">CI membership gaps</a>
        <a href="#modelling-networks-systems">Networks and ICT systems</a>
      </nav>

      <section className="insight-chapter" id="modelling-ci-membership" aria-labelledby="modelling-ci-title">
        <div className="insight-chapter-heading"><div>
          <h2 id="modelling-ci-title">CI membership gaps</h2>
          <p>Each endpoint CI is counted once based on its visible network and ICT system memberships. A link may be outside the selected scope, and some CIs may not need an ICT system association.</p>
        </div></div>
        <section className="insight-card model-insight-membership" aria-label="Recorded CI membership comparison">
          <h3>Recorded membership across {number(ciTotal)} endpoint CIs</h3>
          <CoverageBand segments={ciCoverage.map(item => ({
            label: membershipLabels[item.status], tone: membershipTones[item.status], count: item.count
          }))} />
        </section>
        <div className="model-insight-register">
          <FindingsDataTable title="CIs missing one or both memberships" rows={ciGaps} columns={gapColumns} defaultPageSize={25}
            searchText={row => row.sourceId}
            emptyMessage={ciTotal ? "Every visible endpoint CI has a recorded network and ICT system link." : "No endpoint CIs are visible in this scope."}
            renderRow={row => <tr key={row.id}>
              <td className="endpoint-name">
                <Link href={row.href} prefetch={false} className="insight-link">{row.name}</Link>
                {row.sourceId !== row.name && <small>{row.sourceId}</small>}
              </td>
              <td>{row.type}</td>
              <td>{row.domain || "Not recorded"}</td>
              <td><span className={`model-insight-status is-${membershipTones[row.status]}`}>{membershipLabels[row.status]}</span></td>
              <td>{visibleLinks(row.networkNames)}</td>
              <td>{visibleLinks(row.systemNames)}</td>
            </tr>} />
        </div>
      </section>

      <section className="insight-chapter" id="modelling-networks-systems" aria-labelledby="modelling-entities-title">
        <div className="insight-chapter-heading"><div>
          <h2 id="modelling-entities-title">Networks and ICT systems</h2>
          <p>Compare the recorded modelling flag with linked CIs and model relationships visible in this scope. Where a Topology node is available, select its name to open the Dependencies view.</p>
        </div></div>
        <section className="insight-card model-insight-flag-summary" aria-labelledby="modelling-flags-title">
          <h2 id="modelling-flags-title">Recorded modelling status</h2>
          <div className="model-insight-flag-grid">
            {groups.map(group => <section key={group.label}>
              <h3>{group.label}</h3>
              <CoverageBand segments={[
                { label: "Modelled", count: group.modelled, tone: "mint" },
                { label: "Not modelled", count: group.total - group.modelled, tone: "rose" }
              ]} />
            </section>)}
          </div>
        </section>
        <div className="model-insight-register">
          <FindingsDataTable title="Network and ICT system models" rows={entityRows} columns={entityColumns} defaultPageSize={25}
            searchText={row => [row.sourceId, ...row.relatedModels.map(link => link.name)].join(" ")}
            emptyMessage="No managed networks or ICT systems are visible in this scope."
            renderRow={row => <tr key={row.id}>
              <td className="endpoint-name">
                {row.href ? <Link href={row.href} prefetch={false} className="insight-link">{row.name}</Link> : <span>{row.name}</span>}
                {row.sourceId !== row.name && <small>{row.sourceId}</small>}
              </td>
              <td>{row.kind}</td>
              <td>{row.domain || "Not recorded"}</td>
              <td><span className={`model-insight-status is-${row.modelled ? "mint" : "rose"}`}>{modelledLabel(row.modelled)}</span></td>
              <td>{number(row.memberCount)}</td>
              <td>{row.relatedModels.length ? <details className="model-insight-relations">
                <summary>{number(row.relatedModels.length)} links</summary>
                <ul>{row.relatedModels.map(link => <li key={link.relationshipId}>
                  <Link href={link.href} prefetch={false} className="insight-link">{link.name}</Link>
                  <small>{link.label}</small>
                </li>)}</ul>
              </details> : "0"}</td>
            </tr>} />
        </div>
      </section>
    </>}

    <footer className="insight-footer"><div>
      <Image src="/tsaat-logo.png" width={30} height={30} alt="TSAAT" />
      <p>Modelling evidence for snapshot <time dateTime={snapshotDate}>{snapshotDate}</time></p>
      <a href="#modelling-insights-top">Back to top ↑</a>
    </div></footer>
  </article>;
}
