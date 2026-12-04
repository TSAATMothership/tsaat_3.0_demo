import { PDFDocument, StandardFonts } from "pdf-lib";
import { InventoryReportPdf } from "@/lib/inventory-report-layout";
import { findingPriorityLabel } from "@/lib/finding-priority";
import type { DocumentRenderContext } from "@/lib/documents/contracts";
import type { RiskRemediationReportData } from "@/lib/risk-remediation-report";

const percent = (value: number | null) => value === null ? "N/A" : value + "%";

export async function createRiskRemediationPdf(data: RiskRemediationReportData, generatedAt: Date, context: DocumentRenderContext) {
  const doc = await PDFDocument.create();
  const [regular, bold] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);
  doc.setTitle(data.title);
  doc.setAuthor("TSAAT");
  doc.setCreationDate(generatedAt);
  const { summary } = data;
  const pdf = new InventoryReportPdf(doc, regular, bold, data.snapshotDate, data.title);
  pdf.pageFor("Scope and executive summary");
  context.onProgress("Drawing the scoped risk summary");
  for (const label of data.scope) pdf.paragraph(label);
  pdf.cards([
    { label: "Entities in scope", value: String(summary.entityCount) },
    { label: "CIs in scope", value: String(summary.ciCount) },
    { label: "SPI compliance", value: percent(summary.spi.percent) },
    { label: "Open findings", value: String(summary.openFindings) }
  ], 2);
  pdf.paragraph(summary.p1p2 + " open findings have priority P1 or P2. " + summary.overdueFindings + " have been open for over 90 days.");
  pdf.paragraph("Discovery coverage: " + percent(summary.discovery.percent) + " of applicable CIs compliant, with " + summary.discovery.unknown + " missing evaluations.");
  pdf.heading("Open findings by severity");
  pdf.bars(summary.severities.map(row => ({ label: row.label, count: row.count })), summary.openFindings);

  pdf.pageFor("Entity posture and remediation actions");
  pdf.table(["Entity", "Domain", "Posture", "Open", "Over 90 days"],
    data.entities.map(row => [row.name, row.securityDomain, row.status, String(row.openFindings), String(row.overdue)]), [175, 85, 120, 57, 94]);
  pdf.heading("Required actions for non-compliance");
  pdf.table(["Recorded action", "Findings"], data.actions.map(row => [row.action, String(row.count)]), [451, 80]);

  pdf.pageFor("Scoped findings register");
  context.onProgress("Drawing the findings register");
  pdf.table(["Finding / CI", "Severity / Priority", "Workflow", "Remediation"],
    data.findings.map(row => [row.id + " - " + row.asset + " - " + row.title,
      row.severity + " / " + findingPriorityLabel(row.priority), row.status === "closed" ? "Closed" : row.days === null ? "Open (age unknown)" : "Open (" + row.days + " days)", row.action || "Not recorded"]),
    [172, 103, 73, 183]);

  pdf.heading("Server discovery coverage gaps");
  pdf.table(["Server", "Missing required discovery tools"], data.discoveryGaps.map(row => [row.asset, row.missingTools.join(", ")]), [171, 360]);
  context.onProgress("Saving the remediation report");
  return doc.save();
}
