import type { ExplorerExportScope } from "@/lib/workspace-request-scope";

export interface FindingsExportContext {
  scope: ExplorerExportScope;
  asOf: string;
  status: "open" | "closed";
}
