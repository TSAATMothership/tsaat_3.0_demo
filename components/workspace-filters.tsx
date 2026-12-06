"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  activeWorkspaceItem, sameWorkspaceScope, scopeIds, updateWorkspaceScope,
  WORKSPACE_SERVICE_SCOPE_KEYS, workspaceHref, workspaceScopeUpdateHref, type WorkspaceScopeKind
} from "@/lib/workspace-navigation";
import { normalizeDataDate } from "@/lib/data-date";
import { buildLocationKey } from "@/lib/location-key";
import { startRouteLoading } from "@/lib/route-loading";
import { PersonaSelector } from "@/components/persona-selector";
import { matchesSecurityDomain, SECURITY_DOMAINS, securityDomainSelection, type SecurityDomain } from "@/lib/security-domain.mjs";

interface Option { id: string; label: string; securityDomain?: SecurityDomain; securityDomains?: SecurityDomain[] }
interface Options { networks: Option[]; systems: Option[]; missionServices: Option[]; businessServices: Option[] }
interface ServiceScope { systemIds: string[]; networkIds: string[]; assetIds: string[] }
interface ScopeDraft { locationKey: string; query: string; edited: WorkspaceScopeKind }

const entityFilters = [
  { kind: "network", id: "managed-network-options", label: "Managed Network", options: "networks" },
  { kind: "system", id: "ict-system-options", label: "ICT System", options: "systems" },
  { kind: "missionService", id: "mission-services-options", label: "Mission Services", options: "missionServices" },
  { kind: "businessService", id: "business-service-options", label: "Business Service", options: "businessServices" }
] as const;

function serviceScopeQuery(params: URLSearchParams, dataDate: string) {
  const modelQuery = new URLSearchParams({ dataDate });
  for (const key of WORKSPACE_SERVICE_SCOPE_KEYS) {
    const ids = scopeIds(params.getAll(key));
    if (ids.length) modelQuery.set(key, ids.join(","));
  }
  if (modelQuery.size === 1) return "";
  for (const domain of params.getAll("securityDomain")) modelQuery.append("securityDomain", domain);
  return modelQuery.toString();
}

function applyResolvedSystems(params: URLSearchParams, scope: ServiceScope): boolean {
  const systems = scopeIds(scope.systemIds).join(",");
  if (scopeIds(params.getAll("system")).join(",") === systems) return false;
  if (systems) params.set("system", systems);
  else params.delete("system");
  return true;
}

async function resolveServiceScope(query: string, signal: AbortSignal): Promise<ServiceScope> {
  const response = await fetch(`/api/workspace-service-scope?${query}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Unable to resolve service scope. Try again.");
  return response.json();
}

// Closed controls render on the server; popup placement is only needed in the browser.
const useClientLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function ScopeSelect({ id, label, options, selected, pending, loading, error, summaryDetail, onChange, onUpdate }: {
  id: string; label: string; options: Option[]; selected: string[]; pending: boolean; loading: boolean; error: string;
  summaryDetail?: string;
  onChange: (ids: string[]) => void;
  onUpdate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  useClientLayoutEffect(() => {
    if (!open) return;
    const placePopover = () => {
      if (!trigger.current || !popover.current) return;
      const bounds = trigger.current.getBoundingClientRect();
      const margin = 16, gap = 8;
      const viewportWidth = Math.min(document.documentElement.clientWidth, document.documentElement.getBoundingClientRect().width);
      const width = Math.min(336, viewportWidth - margin * 2);
      const below = window.innerHeight - bounds.bottom - gap - margin;
      const above = bounds.top - gap - margin;
      const opensAbove = above > below;
      Object.assign(popover.current.style, {
        width: `${width}px`,
        left: `${Math.max(margin, Math.min(bounds.left, viewportWidth - width - margin))}px`,
        top: opensAbove ? "auto" : `${bounds.bottom + gap}px`,
        bottom: opensAbove ? `${window.innerHeight - bounds.top + gap}px` : "auto",
        maxHeight: `${Math.max(0, opensAbove ? above : below)}px`
      });
    };
    placePopover();
    const header = trigger.current?.closest(".workspace-header");
    const resizeObserver = new ResizeObserver(placePopover);
    if (header) resizeObserver.observe(header);
    window.addEventListener("resize", placePopover);
    window.addEventListener("scroll", placePopover, true);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", placePopover);
      window.removeEventListener("scroll", placePopover, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const dismiss = (event: PointerEvent) => { if (!container.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);
  const allSelected = selected.length === options.length && options.every(option => selected.includes(option.id));
  const visible = options.filter((option) => `${option.label} ${option.id}`.toLowerCase().includes(query.toLowerCase().trim()));
  const summary = selected.length === 0 ? "none" : selected.length === 1 ? options.find((option) => option.id === selected[0])?.label ?? selected[0] : `${selected.length} selected`;
  return <div className="workspace-scope-select" ref={container} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} type="button" className="workspace-scope-trigger" aria-expanded={open} aria-controls={id}
      aria-label={`${label}: ${summary}`} title={summary} onClick={() => { setOpen(!open); setQuery(""); }}>
      <span className="min-w-0"><span className="workspace-field-label">{label}</span><span className="block truncate">{summary}</span></span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && <div ref={popover} id={id} className="workspace-scope-popover" role="group" aria-label={`${label} options`}>
      <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}...`} aria-label={`Search ${label}`} />
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="workspace-scope-none" disabled={pending} onClick={() => onChange([])}>none — clear selection</button>
        <button type="button" className="workspace-scope-none disabled:opacity-40 aria-disabled:opacity-40"
          disabled={pending || loading || Boolean(error) || options.length === 0} aria-disabled={allSelected || undefined}
          title={`Select all ${label.toLowerCase()} options, including those hidden by the search`}
          onClick={() => { if (!allSelected) onChange(options.map((option) => option.id)); }}>Select All</button>
      </div>
      <div className="workspace-scope-options" aria-busy={loading || pending}>
        {loading ? <p role="status">Loading options…</p> : error ? <p role="alert">{error}</p> : visible.length === 0 ? <p>No matches</p> : visible.map((option) => <label key={option.id}>
          <input type="checkbox" checked={selected.includes(option.id)} disabled={pending} onChange={(event) => onChange(event.target.checked ? [...selected, option.id] : selected.filter((id) => id !== option.id))} />
          <span>{option.label}</span>
        </label>)}
      </div>
      {onUpdate && <div className="workspace-scope-update-row">
        <span role="status">Changes not applied</span>
        <button type="button" className="workspace-scope-update" disabled={pending}
          aria-label={`Update ${label} filter`} onClick={() => {
            onUpdate();
            setOpen(false);
            trigger.current?.focus();
          }}>Update</button>
      </div>}
      <p className="workspace-scope-help">{label === "Security Domain" ? "Select multiple. Applies alongside the selected entity scope." : "Select multiple. Choosing this scope clears the other entity filters."}</p>
      {summaryDetail && <p className="workspace-scope-help" role="status">{summaryDetail}</p>}
    </div>}
  </div>;
}

export function WorkspaceFilters({ dataDate }: { dataDate: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const query = searchParams?.toString() ?? "";
  const locationKey = buildLocationKey(pathname, query);
  const appliedParams = new URLSearchParams(query);
  const [draft, setDraft] = useState<ScopeDraft | null>(null);
  // Discard unapplied edits after navigation, Back/Forward, or a date change.
  if (draft && draft.locationKey !== locationKey) setDraft(null);
  const currentDraft = draft?.locationKey === locationKey ? draft : null;
  const selectedParams = new URLSearchParams(currentDraft?.query ?? query);
  const selectedDomains = securityDomainSelection(selectedParams.has("securityDomain") ? selectedParams.getAll("securityDomain") : undefined);
  const [pending, startTransition] = useTransition();
  const [options, setOptions] = useState<Options>({ networks: [], systems: [], missionServices: [], businessServices: [] });
  const [resolving, setResolving] = useState(false);
  const [resolutionError, setResolutionError] = useState("");
  const resolutionRequest = useRef<AbortController | null>(null);
  const [resolvedScope, setResolvedScope] = useState<{ query: string; scope: ServiceScope } | null>(null);
  const appliedServiceQuery = serviceScopeQuery(appliedParams, dataDate);
  const selectedServiceQuery = serviceScopeQuery(selectedParams, dataDate);
  const busy = pending || resolving;

  useEffect(() => () => resolutionRequest.current?.abort(), [locationKey]);
  useEffect(() => {
    if (busy || !appliedServiceQuery || resolvedScope?.query === appliedServiceQuery) return;
    const controller = new AbortController();
    resolveServiceScope(appliedServiceQuery, controller.signal)
      .then(scope => { if (!controller.signal.aborted) setResolvedScope({ query: appliedServiceQuery, scope }); })
      .catch(() => { if (!controller.signal.aborted) setResolutionError("Unable to resolve service scope. Try again."); });
    return () => controller.abort();
  }, [appliedServiceQuery, busy, resolvedScope?.query]);
  // Resolve copied service links and repair a derived system scope from a different snapshot.
  useEffect(() => {
    if (busy || !appliedServiceQuery || resolvedScope?.query !== appliedServiceQuery) return;
    const params = new URLSearchParams(query);
    if (pathname !== "/" && !activeWorkspaceItem(pathname, params)) return;
    if (!applyResolvedSystems(params, resolvedScope.scope)) return;

    const source = new URL(window.location.href);
    if (buildLocationKey(source.pathname, source.search) !== locationKey) return;
    params.set("dataDate", dataDate);
    const href = workspaceScopeUpdateHref(pathname, params);
    startRouteLoading({ href, message: "Updating workspace filters..." });
    startTransition(() => router.replace(href, { scroll: false }));
  }, [appliedServiceQuery, busy, dataDate, locationKey, pathname, query, resolvedScope, router]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    fetch(`/api/workspace-options?dataDate=${encodeURIComponent(dataDate)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("Unable to load options. Try another date or check database settings."); return response.json() as Promise<Options>; })
      .then((nextOptions) => {
        if (!controller.signal.aborted) setOptions({ ...nextOptions,
          missionServices: nextOptions.missionServices ?? [], businessServices: nextOptions.businessServices ?? [] });
      })
      .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [dataDate]);
  async function navigate(params: URLSearchParams, target: string, message: string) {
    if (busy || resolutionRequest.current) return;
    const sourceHref = window.location.pathname + window.location.search + window.location.hash;
    const modelQuery = serviceScopeQuery(params, params.get("dataDate") ?? dataDate);
    setResolutionError("");
    if (modelQuery) {
      const controller = new AbortController();
      resolutionRequest.current = controller;
      setResolving(true);
      try {
        const scope = await resolveServiceScope(modelQuery, controller.signal);
        if (controller.signal.aborted || sourceHref !== window.location.pathname + window.location.search + window.location.hash) return;
        applyResolvedSystems(params, scope);
        setResolvedScope({ query: modelQuery, scope });
      } catch {
        if (!controller.signal.aborted) setResolutionError("Unable to resolve service scope. Try again.");
        return;
      } finally {
        resolutionRequest.current = null;
        setResolving(false);
      }
    }
    const href = target === "/" ? workspaceHref("/", params) : workspaceScopeUpdateHref(target, params);
    startRouteLoading({ href, cancelHref: sourceHref, message });
    startTransition(() => router.replace(href, { scroll: false }));
  }

  const change = (kind: WorkspaceScopeKind, ids: string[]) => {
    const params = updateWorkspaceScope(selectedParams, kind, ids);
    if (sameWorkspaceScope(params, selectedParams)) return;
    params.set("dataDate", dataDate);
    setResolutionError("");
    if (activeWorkspaceItem(pathname, appliedParams)) {
      setDraft(sameWorkspaceScope(params, appliedParams) ? null : { locationKey, query: params.toString(), edited: kind });
      return;
    }
    // Before a sidebar view is selected, keep the workspace empty.
    void navigate(params, "/", "Updating workspace filters...");
  };
  const applyDraft = () => {
    if (currentDraft) void navigate(selectedParams, pathname, "Updating workspace filters...");
  };
  const summary = selectedServiceQuery && selectedServiceQuery === appliedServiceQuery && resolvedScope?.query === appliedServiceQuery
    ? resolvedScope.scope : null;
  const serviceSummary = summary
    ? `Modelled scope: ${summary.networkIds.length.toLocaleString()} networks, ${summary.systemIds.length.toLocaleString()} ICT systems and ${summary.assetIds.length.toLocaleString()} CIs.`
    : undefined;
  return <>
    <div className="workspace-filters" aria-busy={busy}>
      <PersonaSelector />
      <ScopeSelect id="security-domain-options" label="Security Domain" options={SECURITY_DOMAINS.map(domain => ({ id: domain, label: domain }))}
        selected={selectedDomains} pending={busy} loading={false} error="" onChange={ids => change("securityDomain", ids)}
        onUpdate={currentDraft?.edited === "securityDomain" ? applyDraft : undefined} />
      {entityFilters.map(({ kind, id, label, options: key }) => {
        const selected = kind === "system" && selectedServiceQuery ? [] : scopeIds(selectedParams.getAll(kind));
        const visibleOptions = options[key].filter(option => selected.includes(option.id) ||
          (option.securityDomains ?? [option.securityDomain]).some(domain => matchesSecurityDomain(domain, selectedDomains)));
        return <ScopeSelect key={kind} id={id} label={label} options={visibleOptions} selected={selected}
          pending={busy} loading={loading} error={error} onChange={ids => change(kind, ids)}
          onUpdate={currentDraft?.edited === kind ? applyDraft : undefined}
          summaryDetail={selected.length > 0 && (kind === "missionService" || kind === "businessService") ? serviceSummary : undefined} />;
      })}
      <span className="sr-only" role="status">{resolving ? "Resolving service scope" : pending ? "Updating workspace" : ""}</span>
    </div>
    <label className="workspace-date"><span className="workspace-field-label">Date</span>
      <input type="date" aria-label="Data date" value={dataDate} disabled={busy} onChange={event => {
        if (!normalizeDataDate(event.target.value)) return;
        const params = new URLSearchParams(appliedParams);
        params.set("dataDate", event.target.value);
        void navigate(params, pathname, "Loading selected date...");
      }} />
    </label>
    {resolutionError && <p className="workspace-scope-resolution-error" role="alert">{resolutionError}</p>}
  </>;
}
