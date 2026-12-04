"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CmdbDeviceName } from "@/components/cmdb-drill-through";
import { CoverageByToolRadar } from "@/components/coverage-by-tool-radar";
import { DiscoveryCoverageCiTotals } from "@/components/discovery-coverage-ci-totals";
import { FindingsDataTable } from "@/components/findings-data-table";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { ASSET_TYPES, ASSET_TYPE_LABELS } from "@/lib/asset-taxonomy";
import { TOOL_ASSET_COLUMNS, toolAssetValue, type CoverageToolAsset } from "@/lib/coverage-tool-assets";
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
              {key === "hostname" ? <><CmdbDeviceName assetId={row.assetId} name={row.hostname} /><small>{row.assetId}</small></> : toolAssetValue(row, key)}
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
  const summary = [
    { label: "Total assets in scope", value: number(total) },
    { label: "Coverage compliant assets", value: number(compliant) },
    { label: "Assets with coverage gaps", value: number(total - compliant) },
    { label: "Overall tool coverage", value: applicable ? `${(covered / applicable * 100).toFixed(1)}%` : "N/A" }
  ];
  const exportTools = (matching: ScopedDiscoveryToolCard[]) => downloadCsv(`discovery-tool-coverage-${scope.dataDate}.csv`, [
    [...toolColumns.map(({ label }) => label), ...ASSET_TYPES.map(type => `${ASSET_TYPE_LABELS[type]} CIs used`)],
    ...matching.map(tool => [...toolColumns.map(column => String(column.value(tool) ?? "")), ...ASSET_TYPES.map(type => tool.applicableByCiType[type])])
  ]);
  const close = () => {
    const trigger = selection?.trigger;
    setSelection(null);
    window.requestAnimationFrame(() => trigger?.focus());
  };

  return <div className="workspace-page coverage-explorer">
    <header className="endpoint-hero">
      <div><p className="endpoint-eyebrow">Observed Measures</p><h1>Discovery Tool Coverage</h1>
        <p className="endpoint-description">Compare discovery tools and investigate assets with missing coverage.</p></div>
      <div className="endpoint-total"><span>Discovery tools</span><strong>{number(tools.length)}</strong><small>Snapshot · {scope.dataDate}</small></div>
    </header>
    <section className="coverage-snapshot grid shrink-0 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Coverage snapshot">
      {summary.map(({ label, value }) => <div className="panel" key={label}><p className="text-[11px] uppercase tracking-wider text-slate-400">{label}</p><p className="mt-2 text-2xl font-semibold text-sky-100">{value}</p></div>)}
    </section>
    <DiscoveryCoverageCiTotals totals={totals} />
    <div className="coverage-tool-layout">
      <FindingsDataTable title="Coverage by tool" rows={orderedTools} columns={toolColumns} className="coverage-tool-results"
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
      <aside className="coverage-explorer-radar" aria-label="Tool coverage percentages radar chart">
        <CoverageByToolRadar data={visibleTools} scope={scope} />
        <p>Chart follows the table filters.</p>
      </aside>
    </div>
    {selection && <CoverageToolAssetsDialog tool={selection.tool} scope={scope} close={close} />}
  </div>;
}
