import type { ReactNode } from "react";
import { DocumentDownloadButton } from "@/components/document-download-button";
import { INSIGHTS_SECTION_LABEL } from "@/lib/workspace-navigation";

export function InsightsMasthead({ id, title, subtitle, snapshotDate, reportHref, reportTitle = title, action }: {
  id: string;
  title: string;
  subtitle: string;
  snapshotDate: string;
  reportHref?: string;
  action?: ReactNode;
  reportTitle?: string;
}) {
  return <header className="insight-masthead" id={id}>
    <div className="insight-masthead-copy">
      <p className="insight-kicker">{INSIGHTS_SECTION_LABEL} / {title}</p>
      <span>{subtitle}</span>
    </div>
    <div className="insight-masthead-actions">
      <div className="insight-edition">
        <span className="insight-status-dot" aria-hidden="true" />
        Snapshot <time dateTime={snapshotDate}>{snapshotDate}</time>
      </div>
      {action}
      {reportHref && <div className="insight-report-download">
        <DocumentDownloadButton href={reportHref} className="endpoint-export" insights ariaLabel={`Generate ${reportTitle} PDF`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></svg>
          Generate PDF
        </DocumentDownloadButton>
      </div>}
    </div>
  </header>;
}
