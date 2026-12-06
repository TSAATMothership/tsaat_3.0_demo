"use client";

import { useSearchParams } from "next/navigation";
import { WorkspaceFilters } from "@/components/workspace-filters";
import { normalizeDataDate, todayDateKey } from "@/lib/data-date";

export function WorkspaceHeaderControls() {
  const searchParams = useSearchParams();
  const selectedDataDate = normalizeDataDate(searchParams?.get("dataDate")) ?? todayDateKey();
  return <div className="workspace-header-controls"><WorkspaceFilters dataDate={selectedDataDate} /></div>;
}
