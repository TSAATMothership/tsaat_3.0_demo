/// <reference lib="webworker" />
import type { WorkerRequest, WorkerResponse, AnyDocumentEnvelope } from "@/lib/documents/protocol";
import { INSIGHTS_DOCUMENT_KINDS, renderInsightsDocument, type InsightsDocumentJob } from "@/lib/documents/insights";
import { WORKBOOK_DOCUMENT_KINDS, renderWorkbookDocument, type WorkbookDocumentJob } from "@/lib/documents/workbooks";
import type { DocumentRenderContext } from "@/lib/documents/contracts";
import type { RiskRemediationReportData } from "@/lib/risk-remediation-report";
import type { TopologyImpactReportData } from "@/lib/topology-impact-report";
import type { TaskingPdfDocumentJob } from "@/lib/documents/tasking-pdf";

declare const self: DedicatedWorkerGlobalScope;
const isInsights = (job: AnyDocumentEnvelope): job is InsightsDocumentJob => INSIGHTS_DOCUMENT_KINDS.some(kind => kind === job.kind);
const isWorkbook = (job: AnyDocumentEnvelope): job is WorkbookDocumentJob => WORKBOOK_DOCUMENT_KINDS.some(kind => kind === job.kind);

self.onmessage = async ({ data: { id, job, assetBaseUrl } }: MessageEvent<WorkerRequest>) => {
  const post = (message: WorkerResponse) => self.postMessage(message);
  const context: DocumentRenderContext = { assetBaseUrl, onProgress: (message, completed, total) => post({ type: "progress", progress: { id, title: job.title, stage: "generating", message, completed, total } }) };
  try {
    context.onProgress("Building the document");
    const bytes = job.kind === "pdf-topology-impact" ? await (await import("@/lib/topology-impact-pdf")).createTopologyImpactPdf(job.data as TopologyImpactReportData, new Date(job.generatedAt), context)
      : job.kind === "pdf-risk-remediation" ? await (await import("@/lib/risk-remediation-pdf")).createRiskRemediationPdf(job.data as RiskRemediationReportData, new Date(job.generatedAt), context)
      : isInsights(job) ? await renderInsightsDocument(job, context)
      : isWorkbook(job) ? await renderWorkbookDocument(job, context)
      : job.kind.startsWith("pdf-tasking-") ? await (await import("@/lib/documents/tasking-pdf")).renderTaskingPdfDocument(job as TaskingPdfDocumentJob, context)
      : undefined;
    if (!bytes?.byteLength) throw new Error("Unsupported or empty document.");
    const contentType = job.filename.toLowerCase().endsWith(".pdf") ? "application/pdf" : job.filename.toLowerCase().endsWith(".xlsx")
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/vnd.ms-excel;charset=utf-8";
    const output = Uint8Array.from(bytes);
    self.postMessage({ type: "result", id, bytes: output, contentType } satisfies WorkerResponse, [output.buffer]);
  } catch {
    post({ type: "error", id, message: "Unable to generate this document. Try again or choose a smaller selection." });
  }
};
