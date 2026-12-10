"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DeviceDrillThroughMenu } from "@/components/device-drill-through-menu";
import { CoverageByToolRadar } from "@/components/coverage-by-tool-radar";
import { CoverageDoughnut } from "@/components/coverage-doughnut";
import { DiscoveryCoverageCiTotals } from "@/components/discovery-coverage-ci-totals";
import { FindingsDataTable } from "@/components/findings-data-table";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import Link from "@/components/persona-link";
import { QuickDrillThroughs } from "@/components/quick-drill-throughs";
import { ASSET_TYPES, ASSET_TYPE_LABELS } from "@/lib/asset-taxonomy";
import { TOOL_ASSET_COLUMNS, toolAssetValue, type CoverageToolAsset } from "@/lib/coverage-tool-assets";
import { discoveryComplianceLabels } from "@/lib/discovery-compliance-explorer";
import { discoveryComplianceHref } from "@/lib/discovery-explorer-links";
import type { ExplorerColumn } from "@/lib/explorer-table";
import type { DiscoveryCoverageCiTypeTotal, ScopedDiscoveryToolCard } from "@/lib/scoped-discovery-tool-coverage";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

const number = (value: number) => value.toLocaleString("en-AU");
const toolStatus = (tool: ScopedDiscoveryToolCard) => tool.missing ? "Coverage gaps" : "Fully covered";
const toolColumns: ExplorerColumn<ScopedDiscoveryToolCard>[] = [
  { key: "label", label: "Discovery tool", value: tool => tool.label },
  { key: "status", label: "Status", value: toolStatus },
  { key: "applicable", label: "Applicable CIs", value: tool => tool.applicable },
  { key: "covered", label: "Covered assets", value: tool => tool.covered },
  { key: "missing", label: "Missing coverage", value: tool => tool.missing },
  { key: "coveragePercent", label: "Coverage", value: tool => `${tool.coveragePercent}%` }
];
const assetColumns: ExplorerColumn<CoverageToolAsset>[] = TOOL_ASSET_COLUMNS.map(({ key, label }) => ({
  key, label, value: asset => toolAssetValue(asset, key)
}));
const toolSearch = (tool: ScopedDiscoveryToolCard) => tool.id;
const assetSearch = (asset: CoverageToolAsset) => asset.assetId;

function downloadCsv(filename: string, records: (string | number)[][]) {
  const csv = records.map(row => row.map(value => {
    const raw = String(value);
    const prefix = typeof value === "string" && /^\s*[=+@-]|^[\t\r\n]/.test(raw) ? "'" : "";
    return `"${prefix}${raw.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CoverageToolAssetsDialog({ tool, scope, close }: {
  tool: ScopedDiscoveryToolCard; scope: WorkspaceSearchParams & { dataDate: string }; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; error: string } | { status: "ready"; rows: CoverageToolAsset[] }>({ status: "loading" });
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    closeButton.current?.focus();
    return () => node?.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    const params = new URLSearchParams({ toolId: tool.id, pageSize: "5000" });
    for (const [key, value] of Object.entries(scope)) {
      for (const item of Array.isArray(value) ? value : [value]) if (item) params.append(key, item);
    }
    const load = async () => {
      const rows: CoverageToolAsset[] = [];
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page += 1) {
        params.set("page", String(page));
        const response = await fetch(`/api/discovery-coverage/tool-assets?${params}`, { signal: controller.signal, cache: "no-store" });

        if (!response.ok) throw new Error("Unable to load assets with missing coverage.");
        const payload: { rows: CoverageToolAsset[]; snapshotDate: string; pagination: { totalPages: number } } = await response.json();
        if (payload.snapshotDate !== scope.dataDate) throw new Error("The selected snapshot changed. Reload the page to refresh coverage.");
        totalPages = payload.pagination.totalPages;
        rows.push(...payload.rows);
      }
      if (!controller.signal.aborted) setState({ status: "ready", rows });
    };
    void load().catch(error => {
      if (!controller.signal.aborted) setState({ status: "error", error: error instanceof Error ? error.message : "Unable to load tool assets." });
    });
    return () => controller.abort();
  }, [attempt, scope, tool.id]);

  const exportAssets = (rows: CoverageToolAsset[]) => {
    const name = tool.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "tool";
    downloadCsv(`coverage-by-tool-${name}-${scope.dataDate}.csv`, [
      TOOL_ASSET_COLUMNS.map(({ label }) => label),
      ...rows.map(row => TOOL_ASSET_COLUMNS.map(({ key }) => toolAssetValue(row, key)))
    ]);
  };

  return createPortal(<dialog ref={dialog} className="measure-scope-panel measure-scope-panel-systems coverage-explorer-drawer"
    aria-labelledby={titleId} aria-busy={state.status === "loading"} onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.currentTarget === event.target) close(); }}>
    <div className="measure-scope-content">
      <header><div><p className="endpoint-eyebrow">Discovery tool coverage</p><h2 id={titleId}>{tool.label}</h2></div>
        <button ref={closeButton} type="button" onClick={close} aria-label="Close discovery tool details">Close</button></header>
      <p>{number(tool.missing)} CIs with missing coverage · {number(tool.applicable)} applicable · Snapshot · {scope.dataDate}</p>
      {state.status === "loading" ? <div className="cmdb-scope-state" role="status">Loading discovery tool assets…</div>
        : state.status === "error" ? <div className="cmdb-scope-state is-error" role="alert"><p>{state.error}</p>
          <button type="button" onClick={() => { setAttempt(attempt + 1); closeButton.current?.focus(); }}>Retry</button></div>
        : <FindingsDataTable title="Assets with missing coverage" rows={state.rows} columns={assetColumns}
          className="measure-scope-table coverage-assets-results" searchText={assetSearch}
          emptyMessage="This tool has no missing coverage in the selected scope and snapshot."
          actions={rows => <button type="button" className="endpoint-export" disabled={!rows.length} onClick={() => exportAssets(rows)}>Export CSV</button>}
          renderRow={row => <tr key={row.assetId}>{TOOL_ASSET_COLUMNS.map(({ key }) =>
            <td key={key} className={key === "hostname" ? "endpoint-name" : key === "ipAddress" ? "endpoint-address" : undefined}>
              {key === "hostname" ? <><DeviceDrillThroughMenu assetId={row.assetId} name={row.hostname} scope={scope} /><small>{row.assetId}</small></> : toolAssetValue(row, key)}
            </td>)}</tr>} />}
    </div>
  </dialog>, document.body);
}

export function DiscoveryToolCoverage({ tools, totals, compliant, total, scope }: {
  tools: ScopedDiscoveryToolCard[]; totals: DiscoveryCoverageCiTypeTotal[]; compliant: number; total: number;
  scope: WorkspaceSearchParams & { dataDate: string };
}) {
  const [selection, setSelection] = useState<{ tool: ScopedDiscoveryToolCard; trigger: HTMLButtonElement } | null>(null);
  const [order, setOrder] = useState("gaps");
  const [visibleTools, setVisibleTools] = useState(tools);
  const orderedTools = useMemo(() => [...tools].sort((left, right) => {
    const difference = order === "gaps" ? right.missing - left.missing
      : order === "coverage" ? left.coveragePercent - right.coveragePercent : 0;
    return difference || left.label.localeCompare(right.label);
  }), [tools, order]);
  const applicable = tools.reduce((sum, tool) => sum + tool.applicable, 0);
  const covered = tools.reduce((sum, tool) => sum + tool.covered, 0);
  const exempt = total - totals.reduce((sum, item) => sum + item.usedInCalculations, 0);
  const complianceHref = (...statuses: (keyof typeof discoveryComplianceLabels)[]) => discoveryComplianceHref(scope, {
    search: "", columns: { compliant: statuses.map(status => discoveryComplianceLabels[status]) }
  });
  const exportTools = (matching: ScopedDiscoveryToolCard[]) => downloadCsv(`discovery-tool-coverage-${scope.dataDate}.csv`, [
    [...toolColumns.map(({ label }) => label), ...ASSET_TYPES.map(type => `${ASSET_TYPE_LABELS[type]} CIs used`)],
    ...matching.map(tool => [...toolColumns.map(column => String(column.value(tool) ?? "")), ...ASSET_TYPES.map(type => tool.applicableByCiType[type])])
  ]);
  const close = () => {
    const trigger = selection?.trigger;
    setSelection(null);
    window.requestAnimationFrame(() => trigger?.focus());
  };

  return <div className="workspace-page discovery-overview coverage-explorer">
    <header className="endpoint-hero discovery-overview-hero">
      <div>
        <p className="endpoint-eyebrow">Discovery</p>
        <h1>Discovery Tool Coverage</h1>
        <div className="discovery-overview-context">
          <span><strong>{number(total)}</strong> CIs in scope</span>
          <span><strong>{number(tools.length)}</strong> applicable discovery {tools.length === 1 ? "tool" : "tools"}</span>
        </div>
      </div>
      <div className="discovery-overview-snapshot"><span>Snapshot</span><strong>{scope.dataDate}</strong></div>
    </header>
    <div className="workspace-overview" role="region" aria-label="Tool coverage overview">
      <QuickDrillThroughs titleId="tool-coverage-drill-throughs-title" className="coverage-drill-throughs" items={[
        { label: "CIs meeting requirements", value: compliant, note: "Includes CIs with no required tools", tone: "teal",
          href: complianceHref("compliant", "inapplicable") },
        { label: "CIs with coverage gaps", value: total - compliant, note: "Missing required checks or evidence", tone: "amber",
          href: complianceHref("nonCompliant", "unknown") },
        { label: "CIs with no required tools", value: exempt, note: "Not applicable to coverage checks", tone: "violet",
          href: complianceHref("inapplicable") }
      ]} />
      <div className="coverage-tool-overview">
        <section className="discovery-overview-panel coverage-summary" aria-labelledby="tool-coverage-summary-title">
          <header>
            <h2 id="tool-coverage-summary-title">Coverage summary</h2>
            <Link href={discoveryComplianceHref(scope)} prefetch={false}>Compliance Explorer <span aria-hidden="true">↗</span></Link>
          </header>
          <CoverageDoughnut label="Overall tool coverage" note="required tool checks" emptyLabel="No required tool checks"
            labels={{ compliant: "Detected", nonCompliant: "Missing" }}
            counts={{ compliant: covered, nonCompliant: applicable - covered, unknown: 0, total: applicable,
              percent: applicable ? Number((covered / applicable * 100).toFixed(1)) : null }} />
          <DiscoveryCoverageCiTotals totals={totals} />
        </section>
        <section className="discovery-overview-panel coverage-explorer-radar" aria-labelledby="tool-coverage-radar-title">
          <header>
            <h2 id="tool-coverage-radar-title">Coverage comparison</h2>
            <a href="#discovery-tool-results">Tool details <span aria-hidden="true">↓</span></a>
          </header>
          {visibleTools.length > 0 && visibleTools.length < tools.length &&
            <p className="discovery-overview-note" role="status">{number(visibleTools.length)} of {number(tools.length)} tools match the table filters.</p>}
          {visibleTools.length
            ? <CoverageByToolRadar data={visibleTools} scope={scope} />
            : <p className="discovery-overview-empty">{tools.length
              ? "No discovery tools match the table filters."
              : "No discovery tools apply to this scope and snapshot."}</p>}
        </section>
      </div>
      <details className="discovery-overview-method">
        <summary>How coverage is calculated</summary>
        <div>
          <p>Overall tool coverage is detected checks divided by all required tool checks. Each CI can contribute one check per applicable tool.</p>
          <p>The CI type totals count each CI with a required tool mapping once. The coverage comparison follows the tool table filters.</p>
        </div>
      </details>
    </div>
    <div id="discovery-tool-results" className="coverage-tool-table-host">
      <FindingsDataTable title="Tool coverage details" rows={orderedTools} columns={toolColumns} className="coverage-tool-results"
        searchText={toolSearch} defaultPageSize={25} onFilteredRowsChange={setVisibleTools}
        emptyMessage="No discovery tools apply to the CIs in this scope and snapshot."
        actions={matching => <>
          <label className="coverage-sort">Sort by <select value={order} onChange={event => setOrder(event.target.value)}>
            <option value="gaps">Most coverage gaps</option><option value="coverage">Lowest coverage</option><option value="name">Tool name</option>
          </select></label>
          <button type="button" className="endpoint-export" disabled={!matching.length} onClick={() => exportTools(matching)}>Export CSV</button>
        </>}
        renderRow={tool => <tr key={tool.id}>
          <td className="endpoint-name"><PersonaPopupButton popup="discovery-tool-details" type="button" className="coverage-tool-link"
            onClick={event => setSelection({ tool, trigger: event.currentTarget })}>{tool.label}</PersonaPopupButton><small>{tool.id}</small></td>
          <td><span className={`coverage-status ${tool.missing ? "has-gaps" : "is-covered"}`}>{toolStatus(tool)}</span></td>
          <td className="coverage-number">{number(tool.applicable)}<details className="coverage-ci-breakdown"><summary>By CI type</summary>
            <dl>{ASSET_TYPES.filter(type => tool.applicableByCiType[type] > 0).map(type => <div key={type}>
              <dt>{ASSET_TYPE_LABELS[type]}</dt><dd>{number(tool.applicableByCiType[type])}</dd>
            </div>)}</dl></details></td>
          <td className="coverage-number">{number(tool.covered)}</td>
          <td className="coverage-number"><PersonaPopupButton popup="discovery-tool-details" type="button" className={tool.missing ? "coverage-gap-link" : "coverage-tool-link"}
            aria-label={`${number(tool.missing)} missing for ${tool.label}`} onClick={event => setSelection({ tool, trigger: event.currentTarget })}>
            {number(tool.missing)}</PersonaPopupButton></td>
          <td><div className="coverage-percent"><span>{tool.coveragePercent}%</span><progress max={100} value={tool.coveragePercent} aria-label={`${tool.label} coverage`} /></div></td>
        </tr>} />
    </div>
    {selection && <CoverageToolAssetsDialog tool={selection.tool} scope={scope} close={close} />}
  </div>;
}
