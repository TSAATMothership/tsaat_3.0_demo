# Discovery

Discovery contains End Point Explorer, Installed Software Explorer, Security Vulnerability Explorer, Discovery Compliance Explorer, Shadow IT Explorer, Topology Explorer and Discovery Tool Coverage. Discovering inventory requires a network or ICT system selection. The views use the selected network or system, security domains and resolved snapshot through the shared SQL/JSON data facade.

For a briefing on missing inventory evidence, CI compliance and required tool checks, open [Discovery Compliance Insights](24-Discovery-Compliance-Insights.md) under Governance Insights.

## Device drill-throughs

Select a name in End Point Explorer or Discovery Compliance Explorer, an endpoint device name in Installed Software Explorer or Security Vulnerability Explorer, or an asset in Discovery Tool Coverage's **Assets with missing coverage** panel. Choose **CMDB** to open the left panel. Closing it returns focus to the device name. The other four options open End Point Explorer, Security Vulnerability Explorer, Discovery Compliance Explorer or Topology Explorer in a separate browser window. Each opens filtered to the device ID at the displayed snapshot and header scope. Topology also selects the device as the graph root. The active persona controls which options are available.

In Shadow IT Explorer, select **End Point Name** on an ARP Table row to open the same menu for the device that reported the observation. IP Scan rows show **N/A** in that column. An ARP observation with no identified owner shows **Not recorded**.

## Discovery Compliance Explorer

Open Discovery Compliance Explorer from Discovery or use `/discovery-coverage?discoveryView=compliance`. The search and column facets filter the same CI records as the four chart cards covering compliance, missing discovery tools, recorded discovery sources and UTC discovery dates. A CI can contribute to multiple missing-tool counts. Selecting chart values keeps the other filters, and the matching rows show the share of required tool checks covered. With no required checks, the page shows that no checks apply.

The browser generates an Excel workbook through `POST /api/discovery-coverage/compliance/export`. The download contains all matching records across table pages and includes a UTC export timestamp. The page and export use the same filters and resolve the same snapshot.

Discovery Coverage doughnut slices and legend links open Discovery Compliance Explorer with the corresponding Compliance filter. The table and Excel export use the applied scope, security domains and snapshot. Applicable CIs without evidence show Unknown. CIs with no required tools show Not applicable.

## Discovery Tool Coverage

Discovery Tool Coverage is the last item in Discovery at `/discovery-coverage?discoveryView=tools`. The `tools-2` and `tool-coverage` view aliases redirect here with scope and date intact. Bare `/discovery-coverage` continues to open End Point Explorer.

Quick Drill Throughs open Discovery Compliance Explorer for CIs meeting requirements, CIs with coverage gaps and CIs with no required tools. The coverage summary shows detected and missing required tool checks in a doughnut and lists applicable CIs by type. The coverage comparison radar sits alongside the summary on wide screens, with a full-width tool table below. The panels stack on narrow screens.

Coverage uses the saved tool applicability mapping and recorded detections. A CI with no required checks counts as compliant and contributes no checks to the coverage denominator. An empty denominator displays as N/A. The radar follows the tools matching the current table filters and animates into place on both risk profiles and this page when it becomes visible. Reduced-motion preferences show the final shape immediately. Select a tool name or percentage on the radar or in its list on narrow screens to open Discovery Compliance Explorer with Coverage gaps and that tool selected, using the current scope and snapshot.

Select a tool or its missing count to inspect the missing CIs from `GET /api/discovery-coverage/tool-assets`. The asset panel keeps the resolved scope and snapshot and supports search, facets, pagination and the device drill-through menu. The panel expands to fit the asset table on desktop, and table text wraps on narrower screens. Excel is available from the Compliance Explorer. CSV exports from Tool Coverage include all matching tools or all matching missing CIs for the selected tool.

Both views use header controls for workspace scope and support table facets for environment and CI type. Existing environment and asset-type query filters remain compatible. Loading, empty evidence and request failures have explicit states.

## Remaining coverage

The former Installed Software Dashboard, Patch Management Explorer and Life Cycle Management routes retain their retirement notices. Unrestored discovery report and template APIs continue to return HTTP 410. Shadow IT retains ARP-owner/system semantics and unidentified-node states.

See [Topology Explorer](20-Topology-Explorer.md), [Vulnerability Explorer](../docs/security-vulnerability-explorer.md), [providers](../docs/data-providers.md) and [upgrade and recovery](../docs/feature-retirement.md).
