# UI design contract

Topology Explorer supports **Show all results in Impact Topology** across pagination and **Generate Impact Report** from the inline/full-screen graph. The PDF uses a consistent print theme, vector topology/category graphics, executive decisions and complete analyst registers. Captured positions match the displayed layout; the full graph fits to paper. Empty selections disable export; the shared document dialog preserves progress, cancellation, retry and focus return. See [Topology Impact Report](topology-impact-report.md).

The sidebar groups active pages into Cyber Security, Discovery, Findings, Goverance Measures and Governance Insights, in that order. Discovery Tool Coverage is the last item in Discovery. All available groups start expanded on initial load and refresh. They preserve their open or closed state during client-side navigation. Section controls support keyboard activation, visible focus and aria-expanded. Links and reports retain the selected entity scope, security domains and snapshot date.

Cyber Security uses one Risk Profile for network and ICT system scope. Its Scope tab follows Remediation Priorities and contains separate Networks and ICT Systems tables. Details open from each row and return focus when the panel closes. Legacy network and system pages open the shared profile or the corresponding details panel. Legacy installed software dashboard and other retired pages show the standard retirement notice. Their retired APIs return 410 before accessing data.

Selecting a retained page without an applied entity scope displays an illustrated notice inside the workspace. Its four keyboard-accessible actions open the Managed Network, ICT System, Mission Services and Business Service selectors. The notice stays until the user chooses records and applies Update. It preserves the selected page, date and security domains and distinguishes a missing selection from a selected scope with no records. On narrow screens, selecting an unscoped sidebar page closes the sidebar to reveal the notice. The initial landing workspace stays empty until a page is selected. Known unscoped workspace navigation, clearing the last selected entity, and unscoped date/domain changes skip the full-screen loading animation. Scoped route loading waits for route readiness and supports cancellation. Local option-loading feedback stays in the selector.

## Workspace layout

End Point Explorer defines the workspace height for every page. Use the shared workspace frame so the bottom edge of each page's final content container aligns with the bottom edge of the End Point Explorer table container at the same viewport size. Base the available space on the viewport and the rendered header so the layout follows changes in header height.

Fit toolbars, cards, charts and tables to the available width. Wrap labels and values, let controls reflow, stack panels as space narrows and present wide records in a readable layout that preserves access to every field. Pages and their containers must fit without horizontal scrollbars. Allow tables and sections to scroll vertically within the shared frame when their content requires it. Keep keyboard focus visible and all content reachable, including expanded rows, disclosures and the last records in a table.

Check new or changed workspaces against End Point Explorer at the same viewport size and zoom. Verify the final container's bottom edge, horizontal fit and vertical reachability on desktop, at 390px, and in a short viewport. Include long values and populated, loading, error and empty states.

## Insights and documents

Governance briefings use a shared masthead, chapter anchors, explicit counts and persona-aware Explorer links. Count links preserve resolved scope/date. Disclosures show complete distributions, including missing/unknown evidence. Insights retain their in-page coverage context. Animated hero illustrations play once and settle into their final composition. Reduced-motion settings show the finished artwork immediately.

Use the shared Governance masthead with the page heading on the left and the Snapshot label, date and page action in a consistent group on the right. On narrow workspaces, place that group below the heading. Where the action generates a PDF, use the shared progress, cancellation, retry and focus return behavior. Four inventory Explorers retain Excel downloads. Renderers use local workers/assets and the active provider's selected evidence. See [document contract](client-document-generation.md) and [report design](inventory-insights-reports.md).

## Tables, CMDB and Topology

Discovery Tool Coverage uses the Risk Profile snapshot header, Quick Drill Throughs, coverage doughnut and tool radar. The summary distinguishes CI totals from required tool checks. The full-width tool table sits below the overview and filters the radar.

The inventory, risk, measures and findings views use FindingsDataTable for shared table behavior. Keep native column filters, searchable facets, summary-chart filtering, pagination and export. Let rows scroll vertically when the table exceeds the space available. Labels and values complement chart colors. Unknown/inapplicable evidence remains explicit.

CMDB uses native modal behavior, loading/error/Retry/empty states and Escape/focus return. Endpoints, networks, ICT systems, business services and mission services keep applicable inventory fields and Topology links. The Findings Register's Affected CIs panel, the inventory tables in End Point, Installed Software, Security Vulnerability and Discovery Compliance Explorers, and Discovery Tool Coverage's missing-coverage panel share the same device-name menu. Shadow IT Explorer uses it for the identified ARP table owner. CMDB opens on the left and returns focus to the device name when closed. Explorer links open a separate window filtered to the selected device.

Topology uses Business Impact for higher-level model context and Dependencies for recorded model relationships down to member CIs, with a source/relationship/target/environment evidence table. Both retain scope/date/domain filters, layouts, search, selection, zoom/pan, Fit, full-screen and responsive controls. ARP ownership remains labelled Business Impact context only; Dependencies excludes CI-to-CI links. Shared graph styles remain where used by this feature. See the [Topology specification](../Requirements%20Documentation/20-Topology-Explorer.md).

## Header selection and accessibility

The header retains its compact wrapping layout and original control styling: a native Persona select with a cyan divider, boxed scope filters and an unboxed Date input. Controls on the same row align by their vertical centres while retaining their individual heights and widths. Branding and controls wrap naturally as space narrows. Long values remain available through native options, scope search and hover titles. Scope dropdowns reposition within the viewport on opening, resizing and header reflow, and scroll on short screens; Escape returns focus to their trigger.

Managed Network, ICT System, Mission Services and Business Service use the same searchable multi-select, Select All, clear and Update interactions. Each applies one entity scope type alongside the Security Domain selection. The service dropdown shows counts for its resolved networks, ICT systems and CIs. Retain the original service selection when linking to a scoped view. Recompute its derived scope when Date or Security Domain changes.

Both compilations remove Menu and the Settings modal/viewers. The header Persona selector retains All sections, saved labels/order, browser-local selection and loading/retry recovery. Old Settings bookmarks show a scoped retirement page. Shared rules and definitions remain available to retained runtime features; configuration maintenance remains outside the application UI.

Use WorkspaceTabs, native dialogs and app/globals.css conventions. Tabs support arrows/Home/End and aria-selected/controls. The header selector fits narrow layouts without obscuring scope/date controls. Verify keyboard traversal, Escape/focus return, 390px layouts, long names, layering and loading/error/empty states. SQL and JSON render the same interface; personas do not add authentication.
