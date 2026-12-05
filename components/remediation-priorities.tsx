import type { CSSProperties } from "react";
import Link from "@/components/persona-link";
import { usePersonaAccess } from "@/components/persona-provider";
import { severityBarColors } from "@/components/findings-duration-panel";
import { remediationAgeBands, type RemediationAgeBand, type RemediationPrioritiesModel } from "@/lib/remediation-priorities";

const number = (value: number) => value.toLocaleString("en-AU");
const bandOffset = (index: number) => (index + 0.5) / remediationAgeBands.length * 100;
const severityColor = (key: string) => severityBarColors[key] ?? "#94a3b8";

export function RemediationPriorities({ model, findingsHref }: {
  model: RemediationPrioritiesModel;
  findingsHref: (filters: Record<string, string>) => string;
}) {
  const { canNavigate } = usePersonaAccess();
  const canOpenFindings = canNavigate(findingsHref({}));
  const ageHref = (priority: string, { min, max }: RemediationAgeBand) => findingsHref({
    priority, durationMin: String(min), ...(max === undefined ? {} : { durationMax: String(max) })
  });
  const countStep = Math.max(1, Math.ceil(model.maxTotal / 4));
  const countTickCount = Math.ceil(model.maxTotal / countStep);
  const countScale = countStep * Math.max(countTickCount, 1);
  const countTicks = Array.from({ length: countTickCount + 1 }, (_, index) => index * countStep);
  const ageScale = Math.max(model.maxAgeCount, 1);
  const columns = model.priorities;
  const chartStyle = { "--priority-column-count": columns.length } as CSSProperties;
  const priorityStyle = (index: number) => ({ "--priority-delay": `${index * 42}ms` }) as CSSProperties;

  return <section className="discovery-overview-panel remediation-priorities">
    <header className="remediation-priorities-heading">
      <h2>Open findings by priority</h2>
      <p><strong>{number(model.total)}</strong> {model.total === 1 ? "open finding" : "open findings"}</p>
    </header>
    {model.severities.length > 0 && <ul className="remediation-priorities-legend" aria-label="Risk severity legend">
      {model.severities.map(({ key, label }) => <li key={key}>
        <span aria-hidden="true" style={{ backgroundColor: severityColor(key) }} />{label}
      </li>)}
    </ul>}
    {!model.total && <p className="discovery-overview-empty">No open findings in this scope.</p>}
    <figure className="remediation-priorities-figure">
      <p className="remediation-priorities-scroll-hint">Scroll to see all priorities.</p>
      <div className="remediation-priorities-scroll" role="region" aria-label="Priority charts" tabIndex={0}>
        <div className="remediation-priorities-graph" style={chartStyle}>
          <div className="remediation-priorities-axis remediation-priorities-total-axis">
            <span className="remediation-priorities-axis-name">Findings</span>
            {countTicks.map(tick => <span key={tick} style={{ bottom: `${tick / countScale * 100}%` }}>{number(tick)}</span>)}
          </div>
          <div className="remediation-priorities-counts">
            {countTicks.map(tick => <span className="remediation-priorities-rule" key={tick} style={{ bottom: `${tick / countScale * 100}%` }} />)}
            <div className="remediation-priorities-columns remediation-priorities-count-columns">
              {columns.map((column, index) => <div key={column.label} className="remediation-priorities-count-column" style={priorityStyle(index)}>
                {column.total > 0 && <div className="remediation-priorities-count-bar" data-priority={column.label} style={{ height: `${column.total / countScale * 100}%` }}>
                  <strong><Link href={findingsHref({ priority: column.label })} prefetch={false}
                    aria-label={`View ${number(column.total)} open ${column.label} findings`}>{number(column.total)}</Link></strong>
                  <div className="remediation-priorities-severity-stack">
                    {column.severities.map(severity => <Link key={severity.key} prefetch={false}
                      href={findingsHref({ priority: column.label, severity: severity.key })}
                      title={`${severity.label}: ${number(severity.count)}`}
                      aria-label={`View ${number(severity.count)} open ${column.label} findings with ${severity.label} severity`}
                      style={{ backgroundColor: severityColor(severity.key), height: `${severity.count / column.total * 100}%` }} />)}
                  </div>
                </div>}
              </div>)}
            </div>
          </div>
          <div className="remediation-priorities-axis remediation-priorities-rail-axis">Priority</div>
          <div className="remediation-priorities-rail">
            <div className="remediation-priorities-rail-track" />
            <div className="remediation-priorities-columns">
              {columns.map((column, index) => <div key={column.label} style={priorityStyle(index)}
                className="remediation-priorities-rail-step">
                <span className="remediation-priorities-rank" data-unknown={column.label === "Unknown" ? true : undefined}>{column.label}</span>
              </div>)}
            </div>
          </div>
          <div className="remediation-priorities-axis remediation-priorities-days-axis">Days open</div>
          <div className="remediation-priorities-age-axis-title">Findings per age band{model.maxAgeCount > 0 && <span>0 to {number(ageScale)} per lane</span>}</div>
          <div className="remediation-priorities-axis remediation-priorities-age-axis">
            {remediationAgeBands.map(({ label }, index) => <span key={label} style={{ top: `${bandOffset(index)}%` }}>{label}</span>)}
          </div>
          <div className="remediation-priorities-ages">
            {remediationAgeBands.map(({ label, min, max }, index) => <span className="remediation-priorities-rule" key={label}
              data-highlighted={min === 31 && max === 60 ? true : undefined}
              style={{ top: `${bandOffset(index)}%` }} aria-hidden="true" />)}
            <div className="remediation-priorities-columns">
              {columns.map((column, index) => <div key={column.label} className="remediation-priorities-age-column" style={priorityStyle(index)}>
                <svg viewBox={`0 0 ${ageScale} ${remediationAgeBands.length * 10}`} preserveAspectRatio="none" className="remediation-priorities-age-bars">
                  {column.ages.map(({ bandIndex, count }) => {
                    const band = remediationAgeBands[bandIndex];
                    const label = `${column.label} · ${band.label} days open · ${number(count)} ${count === 1 ? "finding" : "findings"}`;
                    const bar = <rect data-age-band={band.label} data-below-guide={band.min > 60 || undefined}
                      x={0} y={bandIndex * 10 + 2} width={count} height={6}><title>{label}</title></rect>;
                    return canOpenFindings
                      ? <a key={bandIndex} href={ageHref(column.label, band)} aria-label={`View findings for ${label}`}>{bar}</a>
                      : <g key={bandIndex}>{bar}</g>;
                  })}
                </svg>
              </div>)}
            </div>
          </div>
        </div>
      </div>
      {model.total > 0 && <figcaption>Select an age band to view its open findings.
        {columns.some(column => column.unknownAge > 0) && " Findings with unknown dates are included in the totals above."}</figcaption>}
    </figure>
    {model.total > 0 && <details className="discovery-overview-method remediation-priorities-data">
      <summary>View exact counts</summary>
      <div className="remediation-priorities-table-scroll">
        <table aria-label="Open findings by priority, severity and days open">
          <thead><tr><th scope="col">Priority</th><th scope="col">Total</th><th scope="col">By severity</th><th scope="col">By days open</th></tr></thead>
          <tbody>{columns.map(column => <tr key={column.label}>
            <th scope="row">{column.label}</th><td>{number(column.total)}</td>
            <td>{column.severities.filter(severity => severity.count > 0).map(severity => `${severity.label} ${number(severity.count)}`).join(", ") || "—"}</td>
            <td>{column.ages.length || column.unknownAge ? <ul className="remediation-priorities-age-links">
              {column.ages.map(({ bandIndex, count }) => <li key={bandIndex}><Link prefetch={false} href={ageHref(column.label, remediationAgeBands[bandIndex])}>
                {remediationAgeBands[bandIndex].label} days ({number(count)})
              </Link></li>)}
              {column.unknownAge > 0 && <li>Unknown date ({number(column.unknownAge)})</li>}
            </ul> : "—"}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>}
  </section>;
}
