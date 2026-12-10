"use client";

import { useId, useRef, useState } from "react";
import { useCmdbDrillThrough } from "@/components/cmdb-drill-through";
import PersonaLink from "@/components/persona-link";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import { deviceExplorerHref } from "@/lib/discovery-explorer-links";
import type { WorkspaceSearchParams } from "@/lib/workspace-navigation";

const explorers = [
  ["endpoints", "End Point Explorer"],
  ["security-vulnerabilities", "Security Vulnerability Explorer"],
  ["compliance", "Discovery Compliance Explorer"],
  ["topology", "Topology Explorer"]
] as const;

export function DeviceDrillThroughMenu({ assetId, name, scope }: {
  assetId: string; name: string; scope: WorkspaceSearchParams & { dataDate: string };
}) {
  const menuId = useId();
  const [hasOpened, setHasOpened] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const { openCmdbDrillThrough } = useCmdbDrillThrough();

  function dismiss() {
    menu.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }

  // React 18 forwards these native popover attributes using their HTML spelling.
  return <>
    <button ref={trigger} type="button" className="device-drill-trigger" data-asset-id={assetId}
      {...{ popovertarget: menuId }} aria-controls={menuId} onClick={() => setHasOpened(true)}>
      {name} <span aria-hidden="true">▾</span>
    </button>
    <div ref={menu} id={menuId} {...{ popover: "auto" }} className="device-drill-menu" role="group"
      aria-label={`Drill through for ${name}`}>
      {hasOpened && <>
        <PersonaPopupButton popup="cmdb-details" type="button" aria-haspopup="dialog" onClick={() => {
          dismiss();
          openCmdbDrillThrough(assetId, name, { dataDate: scope.dataDate });
        }}>CMDB</PersonaPopupButton>
        {explorers.map(([view, label]) =>
          <PersonaLink key={view} href={deviceExplorerHref(view, scope, scope.dataDate, assetId)}
            prefetch={false} target="_blank" rel="noopener" data-explorer-window=""
            aria-label={`${label} (opens in a new window)`} onClick={event => {
              dismiss();
              if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              window.open(event.currentTarget.href, "_blank", "popup,noopener");
            }}>
            {label}<span aria-hidden="true">↗</span>
          </PersonaLink>)}
      </>}
    </div>
  </>;
}
