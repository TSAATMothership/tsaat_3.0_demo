"use client";

import { useId } from "react";
import Link from "@/components/persona-link";
import { FindingsDataTable } from "@/components/findings-data-table";
import { RiskDialog } from "@/components/risk-dialog";
import { riskDetailsHref, type RiskProfileKind, type RiskProfileRow } from "@/lib/risk-profile";
import type { ExplorerColumn } from "@/lib/explorer-table";
import type { Filters } from "@/lib/types";

type RelatedEntity = RiskProfileRow["linked"][number];
const columns: ExplorerColumn<RelatedEntity>[] = [
  { key: "name", label: "Name", value: item => item.name },
  { key: "criticality", label: "Criticality", value: item => item.criticality }
];
const number = (value: number) => value.toLocaleString("en-AU");

function webUrl(value?: string): string | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch { /* Stored values need not be links. */ }
}

export function RiskEntityDetailsPanel({ row, kind, snapshotDate, filters, entitySelector, onClose }: {
  row: RiskProfileRow; kind: RiskProfileKind; snapshotDate: string; filters: Filters;
  entitySelector?: { options: ReadonlyArray<Pick<RiskProfileRow, "id" | "name">>; onChange: (id: string) => void };
  onClose: () => void;
}) {
  const titleId = useId();
  const isSystem = kind === "system";
  const label = isSystem ? "ICT System" : "Network";
  const relatedLabel = isSystem ? "Managed Networks" : "ICT Systems";
  const catalogue = webUrl(row.serviceCatalogueUrl);
  const relatedHref = (id: string) => riskDetailsHref(isSystem ? "network" : "system", id, snapshotDate, filters.securityDomain);
  return <RiskDialog className="measure-scope-panel network-details-panel" labelledBy={titleId} onClose={onClose}>
    <div className="measure-scope-content">
      <header>
        <div><p className="endpoint-eyebrow">{label} Details</p><h2 id={titleId}>{row.name}</h2>
          <p className="network-details-meta">{row.id} · Security Domain {row.securityDomain} · Snapshot {snapshotDate}</p></div>
        <button type="button" autoFocus onClick={onClose} aria-label={"Close " + label + " Details panel"}>Close</button>
      </header>
      {entitySelector && <label className="risk-details-picker">
        <span>{label}</span>
        <select className="report-sort" value={row.id} onChange={event => entitySelector.onChange(event.target.value)}>
          {entitySelector.options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
      </label>}
      <div key={row.id} className={"network-details-body" + (isSystem ? " network-details-with-app-id" : "")}>
        <section className="network-details-card network-details-wide"><h3>{label} Description</h3>
          <p className="network-details-description">{row.description || "No description recorded."}</p>
        </section>
        <section className="network-details-card network-details-wide"><h3>Operational Contacts</h3>
          <dl className="network-details-fields">
            <div><dt>Owner</dt><dd>{row.owner || "Not provided"}</dd></div>
            <div><dt>Support Email</dt><dd>{row.supportEmail ? <a href={"mailto:" + encodeURIComponent(row.supportEmail)}>{row.supportEmail}</a> : "Not provided"}</dd></div>
            <div><dt>Service Catalogue</dt><dd>{catalogue ? <a href={catalogue} target="_blank" rel="noopener noreferrer">Open service catalogue ↗</a> : "Not provided"}</dd></div>
          </dl>
        </section>
        {[{ label: "ATO", value: row.atoNumber }, { label: "DIIS", value: row.diisId }, ...(isSystem ? [{ label: "APP-ID", value: row.appId }] : [])]
          .map(identifier => <section className="network-details-card" key={identifier.label}><h3>{identifier.label}</h3>
            <dl><div><dt>{identifier.label} Number</dt><dd>{identifier.value || "Not provided"}</dd></div></dl>
          </section>)}
        <section className="network-details-card network-details-wide"><h3>Related {relatedLabel}</h3>
          <FindingsDataTable title={relatedLabel} rows={row.linked} columns={columns} className="network-details-systems"
            paginate={false} emptyMessage={"No related " + relatedLabel.toLowerCase() + " in this scope."}
            renderRow={item => <tr key={item.id}><td><Link href={relatedHref(item.id)} prefetch={false}
              target="_blank" rel="noopener noreferrer" aria-label={"Open " + item.name + " details in a new tab"}>{item.name} ↗</Link></td>
              <td>{item.criticality}</td></tr>} />
        </section>
        <section className="network-details-card network-details-wide"><h3>Asset Footprint <span>{number(row.ciCount)} CIs</span></h3>
          <dl className="network-details-footprint">{row.footprint.map(item => <div key={item.type}><dt>{item.label}</dt><dd>{number(item.count)}</dd></div>)}</dl>
        </section>
      </div>
    </div>
  </RiskDialog>;
}
