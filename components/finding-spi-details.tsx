"use client";

import Link from "@/components/persona-link";
import { RiskDialog } from "@/components/risk-dialog";
import { formatAssetTypeLabel } from "@/lib/asset-taxonomy";
import { findingPriorityLabel } from "@/lib/finding-priority";
import type { FindingSpiMeasure } from "@/lib/findings-register-data";
import type { Finding } from "@/lib/types";

const actionConditions = {
  always: "Always",
  when_unknown: "When results are unknown",
  when_fully_compliant: "When fully compliant"
};

export function FindingSpiDetails({ finding, measure, measuresHref, onClose }: {
  finding: Finding; measure?: FindingSpiMeasure; measuresHref: string; onClose: () => void;
}) {
  return <RiskDialog labelledBy="finding-spi-details-title" className="measure-scope-panel finding-spi-details" onClose={onClose}>
    <div className="measure-scope-content">
      <header>
        <h2 id="finding-spi-details-title">SPI {finding.spiId}: {measure?.name ?? finding.title}</h2>
        <button type="button" onClick={onClose}>Close</button>
      </header>
      <div className="finding-spi-details-body">
        {measure ? <>
          <div className="measures-definition">
            <section><h3>Description</h3><p>{measure.description}</p></section>
            <section><h3>Success measure</h3><p>{measure.successMeasure}</p></section>
            <section>
              <h3>Applicability and defaults</h3>
              <dl className="finding-spi-detail-values">
                <div><dt>Applicable CI types</dt><dd>{measure.applicableAssetTypes.map(formatAssetTypeLabel).join(", ") || "None configured"}</dd></div>
                <div><dt>Default severity</dt><dd>{measure.severity}</dd></div>
                <div><dt>Default priority</dt><dd>{findingPriorityLabel(measure.priority)}</dd></div>
                <div><dt>Measure status</dt><dd>{measure.enabled ? "Enabled" : "Disabled"}</dd></div>
              </dl>
            </section>
            <section>
              <h3>Assessment rule</h3>
              <p><strong>{measure.ruleName}</strong></p>
              <p>{measure.ruleDescription}</p>
              {measure.parameters.length > 0 && <dl className="finding-spi-detail-values">
                {measure.parameters.map(({ key, description, value }) => <div key={key}>
                  <dt>{description || key}</dt><dd>{value == null ? "Not configured" : String(value)}</dd>
                </div>)}
              </dl>}
            </section>
            {measure.outcomeMessages.length > 0 && <section>
              <h3>Assessment outcomes</h3>
              <ul className="finding-spi-detail-list">{measure.outcomeMessages.map(({ key, complianceStatus, message }) =>
                <li key={key}><strong>{complianceStatus}</strong><p>{message}</p></li>)}</ul>
            </section>}
            {measure.classificationRules.length > 0 && <section>
              <h3>Classification rules</h3>
              <ul className="finding-spi-detail-list">{measure.classificationRules.map(({ id, description }) =>
                <li key={id}>{description}</li>)}</ul>
            </section>}
            <section>
              <h3>Remediation actions</h3>
              <p>{measure.recommendedAction}</p>
              <ul className="finding-spi-detail-list">{measure.taskingActions
                .filter(action => action.conditionKey !== "always" || action.actionText !== measure.recommendedAction)
                .map(({ displayOrder, conditionKey, actionText }) =>
                  <li key={displayOrder}><strong>{actionConditions[conditionKey]}</strong><p>{actionText}</p></li>)}</ul>
            </section>
            <section>
              <h3>Who to contact?</h3>
              {measure.taskingTeams.length ? <ul className="measures-tasking-teams">{measure.taskingTeams.map(team =>
                <li key={team.team}><strong>{team.team}</strong><p>Support queue {team.supportQueue}</p>
                  <a href={`mailto:${team.contactEmail}`}>{team.contactEmail}</a></li>)}</ul> : <p>No contact details available.</p>}
            </section>
          </div>
          <Link className="endpoint-export finding-spi-measures-link" href={measuresHref} prefetch={false}>View in Security Posture Indicators</Link>
        </> : <div className="discovery-overview-empty">
          <p>The configured SPI definition is unavailable. This finding retains its recorded title.</p>
          {finding.recommendedAction && <p>{finding.recommendedAction}</p>}
        </div>}
      </div>
    </div>
  </RiskDialog>;
}
