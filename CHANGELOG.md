# Changelog

## 2026-12-10 - Topology Explorer dependency highlighting

- Selecting an endpoint, network, ICT system, business service or mission service highlights its upstream and downstream paths. Selecting infrastructure also highlights the mission and business services supported by its downstream ICT systems.

## 2026-12-10 - Topology Explorer filter reset

- **Clear filters** now clears the lookup and returns Impact Topology to **Start with a CI**. The current scope, snapshot and graph mode stay selected.

## 2026-12-10 - Topology Explorer upstream highlighting

- Selecting a CI highlights all visible upstream dependency paths through networks and ICT systems to their recorded mission and business services.

## 2026-12-10 - Topology Explorer downstream branches

- Each CI badge shows its direct downstream relationship count. Select the badge to collapse or expand its branch. Shared CIs stay visible through other open paths.

## 2026-12-10 - SPI CI breakdown

- Move the three outcome counts into each SPI's CI type breakdown. The table now shows Compliant, Non-compliant and Unknown in that order, with a Total row and endpoint drill-throughs for each count.
- Place the CI breakdown on the right of each expanded SPI. On the left, Success measure and Who to contact follow Remediation actions. On narrow screens the table follows the contacts.

## 2026-12-10 - KPI table columns

- Remove the Compliant, Non-compliant and Unknown count columns from the Key Performance Indicators table.

## 2026-12-10 - Findings Register device drill-throughs

- Enable search, column filters and pagination in the Affected CIs panel and remove the Discovered By column from its table and CSV.
- Add a device-name menu that opens CMDB on the left or opens End Point, Security Vulnerability, Discovery Compliance or Topology Explorer in a new browser window filtered to the selected CI.
- Extend the same menu to the device names in End Point, Installed Software, Security Vulnerability and Discovery Compliance Explorers and the Asset column in Discovery Tool Coverage's **Assets with missing coverage** panel.
- Add the device menu to **End Point Name** in Shadow IT Explorer for observations with an identified ARP table owner.

## 2026-12-06 - Sample CI modelling gaps

- Add a shared 5 December snapshot for SQL and No-SQL with an ICT-system-only printer and 80 of 1,602 CIs (about 5%) with neither model link.
- Include two of 100 managed network and ICT system records with zero linked CIs, and 17 of 85 ICT systems with neither a mission service nor a business service association.

## 2026-12-06 - Workspace service scope

- Add Mission Services and Business Service to the header and give ICT System the same searchable multi-select controls as Managed Network.
- Resolve service selections to their ICT systems, networks and CIs through the selected snapshot's Impact Topology, and carry that scope through workspace navigation and downloads.

## 2026-12-06 - Risk Profile

- Combine the Network and ICT System Risk Profiles into one Risk Profile under Cyber Security, with legacy bookmarks redirected.
- Add a Scope tab after Remediation Priorities with separate Networks and ICT Systems tables and row-level details actions.

## 2026-12-06 - Discovery and Modelling hero illustrations

- Give Discovery Compliance Insights and Modelling Insights animated hero artwork and move their data charts into the evidence chapters.

## 2026-12-06 - Modelling Insights

- Add a Governance Insights briefing comparing recorded network and ICT system modelling links, with a CI gap inventory and scoped Topology drill-throughs.

## 2026-12-06 - Discovery Compliance Insights

- Add a Governance Insights briefing for missing discovery evidence, CI compliance and discovery tool coverage, with scoped drill-throughs to matching records.

## 2026-12-06 - Workspace section names

- Rename the Observed Measures section to Goverance Measures and the Governance section to Governance Insights.

## 2026-12-06 - Governance hero illustrations

- Animate the software layers, endpoint evidence paths and vulnerability lens on the three Governance briefings.

## 2026-12-06 - Governance headings

- Align the heading, snapshot date and Generate PDF action across the three Governance briefings.

## 2026-12-06 - Governance scrollbars

- Use slim blue-grey scrollbars in the three Governance briefings.

## 2026-12-06 - Workspace layout

- Align workspace pages to the End Point Explorer height. Reflow content to fit without horizontal scrollbars and allow vertical scrolling within tables and sections.

## 2026-12-06 - Discovery Tool Coverage

- Widen the selected tool’s missing coverage panel and wrap its table content on narrow screens.

## 2026-12-05 - Risk Profile trend

- Fade the vertical trend guide in when the pointer enters the chart and out when it leaves.

## 2026-12-05 - Discovery Tool Coverage layout

- Align Discovery Tool Coverage with the Risk Profiles using Quick Drill Throughs, a coverage doughnut, the tool radar and a full-width details table.

## 2026-12-05 - Measures drill-throughs

- Combine the ID and measure name in the Indicator column on the KPI and SPI pages.
- Keep scrolling inside Security Posture Indicators so expanded rows fit the workspace.
- Remove the Trend report action from KPI and SPI tables.
- Expand all KPI and SPI table rows by default.
- Open filtered End Point Explorer views in a new window or tab from KPI and SPI assessment counts and SPI CI type breakdowns.

## 2026-12-05 - Measures navigation

- Retire Measures Summary. Existing summary links open the KPI explorer with the selected scope and snapshot.

## 2026-12-05 - Sidebar navigation

- Move Discovery Tool Coverage to the end of the Discovery sidebar group.
- Move Governance directly below Findings.
- Place Findings directly below Discovery.

## 2026-12-05 - Measures Summary layout

- Align Measures Summary with the Risk Profiles. Put Quick Drill Throughs above two responsive columns for posture and findings, and for priorities and indicator review.
- Remove the Open findings by severity and Findings by Duration panels from Measures Summary.
- Fit posture and priorities side by side above a full-width indicator review. Keep empty reviews compact and stack the panels at narrow widths.
- Show all priority bands in Priority focus, including zero-count bands, and let users expand populated bands to open individual SPIs.
- Match the height of Posture & performance and Priority focus when they appear side by side.
- Use the Risk Profile doughnut charts for KPI performance and security posture in Measures Summary.

## 2026-12-05 - Risk Profile tabs

- Remove the Compliance Heatmap from Network and ICT System Risk Profiles. Saved Heatmap links open the profile overview.

## 2026-12-05 - Findings SPI details

- Select SPI Name in the Findings Register to open a centred dialog with the configured measure definition, assessment rule, remediation and contacts.

## 2026-12-05 - Findings Register date selection

- Use the header snapshot date throughout the Findings Register and remove the separate As of control.
- Show the interactive Days Open chart on the Closed Findings tab using elapsed time to closure.

## 2026-12-05 - Finding timestamps and duration

- Show open and close timestamps in the Findings Register and exports. Closed findings show their elapsed duration, and open findings age to the selected As of date.

## 2026-12-05 - Findings Register summary

- Summarize the scoped Findings Register by severity, priority and days open.
- Select chart bars to apply the same Severity, Priority and Duration filters used by the Findings table and its Excel export.
- Split SPI codes and configured SPI names into separately filterable columns.

## 2026-12-05 - Findings trend animation

- Animate a left-to-right glow along the critical and high findings trend lines on both risk profiles.
- Color Days Open bars red for age bands below the 31–60 day guide.

## 2026-12-05 - SPI assessment label

- Show the SPI compliance total as “SPI Assessments Completed” on Network and ICT System Risk Profiles.
- Show an N/A count for CIs with no required discovery tools in the Discovery coverage chart legend.
- Link the Discovery coverage N/A count to the filtered End Point Explorer.

## 2026-12-04 - Risk totals and finding filters

- Use UTC dates when counting findings as open or closed at the selected snapshot. Apply duration ranges and all selected severities in scoped Findings compatibility exports and affected-CI lookups.

## 2026-12-04 - Remediation priorities

- Animate a glowing pulse along the priority arrow line on both risk profiles.

- Highlight the 31 to 60 days-open row with a red guide across all priorities.

- Place Remediation Priorities before Compliance Heatmap on both risk profiles.

- Group the days-open charts into seven age bands and filter drill-throughs by the selected range.

- Add an animated Remediation Priorities tab to both risk profiles, with open finding totals by severity and a days-open distribution for each priority. Select chart bars to open the filtered Findings Register.

## 2026-12-04 - Findings priority labels

- Show P1 through P7 and Unknown in findings filters and reports. Existing P90 drill-through links select Unknown.

## 2026-12-03 - Restore scoped analytics workspaces

- Add an animated connected-node icon and the Explore Impact Topology label to the CMDB button.
- Add a scoped Shadow IT Quick Drill Through tile to both risk profiles.
- Let Network Details and ICT System Details switch between entities in the current scope.
- Match ICT System Risk Profile to the network profile layout, charts and drill-throughs.
- Clarify how to open coverage gaps from the radar.
- Animate the risk profile doughnuts, findings trend lines and Quick Drill Throughs accents on entry.
- Show 100% tool coverage values in green.
- Space tool names and percentages around the outside of the radar, with a list on narrow screens.
- Make radar tool labels larger and open their filtered coverage gaps in Discovery Compliance Explorer.
- Animate the observed coverage shape when the Coverage by tool radar comes into view.
- Align the bottoms of Discovery tool coverage and Findings by Duration on wide screens.
- Place Open findings by severity between posture and duration and show the Coverage by tool radar on Network Risk Profile.
- Reserve space for the daily findings counts beneath the inline trend chart.
- Group the Network Risk Profile tiles in a Quick Drill Throughs panel.
- Link the risk highlight tiles to filtered Findings Register and Discovery Compliance views.
- Match the Critical findings tile to the other Quick Drill Throughs tiles with a red top accent.
- Show open critical findings in a dedicated tile on Network Risk Profile.
- Remove the Network Explorer tab and link Network Risk Profile highlights to their supporting views.
- Refresh the expanded findings chart with an opaque plot, readable date labels and a fixed daily count readout.
- Swap the findings trend and severity panels on the risk profiles.
- Keep posture and coverage doughnuts visually steady when opening a filtered drill-through.
- Extend the shared sample history through 3 December and stagger critical and high finding openings and closures across the latest 90 days.
- End the risk findings trend on the header date and remove the Inspect day slider.
- Add daily synthetic findings, an SPI-6 workstation exercise, and KPI evidence for every modelled network and ICT system in the shared sample snapshots.
- Open SPI and discovery coverage chart selections in their respective filtered explorers. Start with all available sidebar sections expanded.
- Display SPI compliance and discovery coverage in side-by-side doughnut cards with aligned breakdowns and a separate modelling summary.
- Show gaps in the risk trend for days without critical or high findings for the corresponding severity.
- Placed Discovery Compliance Explorer directly above Shadow IT Explorer in the Discovery sidebar.
- Restored Network Risk Profile and ICT System Risk Profile under Cyber Security, including scoped evidence and remediation reports.
- Restored Measures Summary, KPIs, SPIs and the Findings Register. Discovery Tool Coverage appears under Observed Measures, and Discovery Compliance Explorer appears under Discovery.
- Restored original finding and operating system measure evidence for the eight bundled weekly snapshots. Existing stores retain their data and can add verified evidence through the documented upgrade.

## 2026-11-13 - Focused inventory reads and flexible build tooling

- Software report labels use a small metadata read. CMDB reads the selected endpoint, and Topology reads scoped endpoint evidence; neither detail path evaluates unrelated discovery coverage or reads unused CI communication records. SQL and JSON retain the same historical results.
- Bounded cache payloads and concurrent SQL requests, added query/process deadlines and optional payload diagnostics, and fixed pending-read cache invalidation.
- Accepted stable Node 24.13.1+ and npm 11.8.0+; direct library declarations now allow compatible newer releases while offline installations retain their exact reviewed lockfile and archives.


## 2026-11-13 - Remove Installed Software Dashboard

- Removed the hidden Dashboard component, exclusive styles and active navigation/persona page entry. Old Dashboard bookmarks now show the standard retirement notice with a scope/date-preserving return link.
- Retained Governance Installed Software Insights, its PDF export and Installed Software Explorer. Existing SQL/JSON persona values remain readable as inactive compatibility data, without rewriting preferences or granting replacement pages.

## 2026-11-12 - Persona recovery wording

- Removed the persona-loading error paragraph from the header while keeping Retry loading personas available. The sidebar now says: "Retry loading personas button in the header."

## 2026-11-12 - Workspace scope guidance

- Selecting a page without a managed network or ICT system now shows an illustrated workspace notice with shortcuts to the header selectors and clear Update guidance.
- Suppressed the full-screen loading animation for unscoped workspace navigation and empty-scope date/filter changes. Scoped data loading, cancellation, selected dates and security domains remain supported.

## 2026-11-12 - Header alignment

- Vertically centred Persona, scope filters and Date while retaining their original compact styling, widths and natural wrapping.
- Kept long values within their fields and constrained scope dropdowns to the viewport, including resizing and short screens. Native selection, keyboard focus, staged scope changes and snapshot dates are preserved.

## 2026-11-12 - Remove Menu and Settings

- Removed the header Menu and both Settings viewers, their modal/tab code and exclusive styles. Old Settings bookmarks show a scoped retirement page; the discovery-settings API returns HTTP 410.
- Moved existing persona selection and loading recovery into the header, retaining All sections, saved navigation preferences, scope/date and keyboard/mobile support.
- Retained shared SQL/JSON persona definitions and discovery coverage rules used by remaining features. No database reset or storage upgrade is required.

## 2026-11-12 - Topology impact reports and all matching results

- Added **Show all results in Impact Topology**, including every lookup match across pagination, with shared CIs/links counted once and bookmark/filter support.
- Added **Generate Impact Report** for the displayed graph: executive brief, category breakdown, topology and service views, service narratives, cyber analyst guidance, and complete CI/relationship/software evidence registers.
- Modernised PDF styling with TSAAT branding, vector graphics, readable service labels, consistent colors and wrapped, paginated tables. Reports retain scope/date, mode, layout and moved-node positions, with progress, cancel/retry and keyboard focus support.
- Dependencies continues to exclude dynamic CI communication. Narratives explain recorded associations without claiming confirmed outages or vulnerability severity. SQL/JSON storage and offline dependencies are unchanged.

## 2026-11-12 - Topology model dependencies

- Renamed Mission Capabilities to Mission Services throughout Topology and CMDB, including the MS graph glyph. Existing saved filters under Mission Capability or Mission System and SQL/JSON records remain compatible; no migration is needed.

- Dependencies now shows recorded relationships between networks, ICT systems, business services, mission capabilities and member endpoint CIs. Business Impact keeps its higher-level view.
- Replaced communication observations with source/relationship/target/environment evidence. Multiple system memberships remain visible; header scope, security domains, snapshot dates and keyboard/CMDB navigation are preserved.
- CI-to-CI communication and ARP links are excluded from Dependencies. Existing SQL/JSON communication data is retained for future use; no database migration or JSON upgrade is required.

## 2026-11-12 - Database setup repair

- Existing-database replacement can now reuse the selected SQL login after password/SID verification, even when an older or interrupted setup left no database-user mapping or setup marker. Login passwords, server permissions and other databases are preserved; exact-name replacement acknowledgement and server-role rejection remain required.
- Fixed `setup:database` failing after inventory-v2 import because bootstrap still invoked population for the retired server-patch table. Setup now completes retained data validation, application-login provisioning and encrypted configuration saving.
- Updated `SqlServerFiles` preflight to select a retained reference from the build manifest instead of the retired reference-version file. Existing-database replacement acknowledgements and lower-level fresh-database guards remain required.

## 2026-11-11 - Retired analytics and aligned inventory storage

- Removed Governance Trends/Cyber Terrain/Discovery Insights; all Cyber Security, Findings and Observed Measures views; Discovery coverage/compliance, patch and lifecycle analytics; Briefs & Reports; and SPI risk/priority settings. Old pages show retirement notices and retired APIs return 410.
- Retained three Governance Insights, five Discovery Explorers, software Dashboard compatibility, PDF/Excel exports, CMDB, scope/date controls and read-only Personas/Discovery Tools Settings.
- Aligned SQL and JSON schemas, readers/writers, imports/exports, permissions and all eight weekly snapshots. Removed exclusive analytics structures, references, assets, styles and unused dependencies.
- Added backed-up SQL 033 and JSON storage-v2 upgrades. Builds preserve existing stores; deployment requires the [paired upgrade](docs/feature-retirement.md).

## 2026-11-11 - Read-only Settings

- Removed Database Settings and the No-SQL JSON Data Files tab; legacy database operations now return Gone. Command-line database setup remains available.
- Personas, Discovery Tools Settings, SPI Risk Matrix and SPI Priority Matrix display saved configuration read-only, and their APIs reject writes. Persona selection, tool filters, saved mappings, keyboard navigation and responsive views remain available. Existing configuration is preserved.


## 2026-11-11 - Portable Node for offline installation

- `npm run install:offline` now automatically switches from an incompatible host Node (including Node 22) to the verified offline Node 24 launcher, preserving cache arguments and failure exit codes.

- Added install-offline.cmd to bootstrap bundled Node.js 24.13.1/npm 11.8.0 without preinstalled Node/npm, administrator rights or persistent PATH changes. Use tsaat-npm.cmd for later commands; compileApp.cmd selects the same runtime.
- Added a local-input packager for an offline Windows x64 source ZIP with Node, locked npm archives, source provenance and a SHA-256 sidecar. Runtime binaries and distributions stay outside Git; credentials, mutable stores and installed dependencies stay out of the package.
- Preserved guarded npm ci, server shutdown, both builds and source-only host Node 24 support. Incorrect host Node versions now point to the portable launcher.
- Restored the missing application layout, stylesheet, CMDB details route and CI workflow from the matching recorded source baseline, allowing a complete application distribution.

## 2026-11-10 - Collapsed sidebar defaults

- All left-sidebar sections now start collapsed, including on direct bookmarks and reloads. Users can expand sections with the mouse or keyboard; opened sections remain open during client-side navigation.

## 2026-11-10 - Maintained lint dependencies

- Replaced ESLint 8 with ESLint 10.14.0 and the compatible Next lint configuration 16.4.6, removing the deprecated inflight, humanwhocodes config/schema, rimraf 3 and glob 7/10 dependency branches. Updated the lockfile, bundled archives and integrity/provenance manifest together.
- Kept application linting mandatory before both offline builds through a supported CLI preflight. Retained the existing React 18 lint policy and declaration-file coverage; runtime Next/React versions are unchanged.
- Offline archive checks now reject packages marked deprecated in the lockfile. Topology actions that change header scope use keyboard-accessible native links while retaining the existing full-document reset, snapshot, domains and graph mode.

## 2026-11-10 - Offline installation and active server recovery

- Added `npm run install:offline` to verify bundled dependencies, stop this checkout's recognized Next.js servers and workers, and run locked npm ci with network access blocked and lifecycle scripts disabled. Other checkouts remain running; active builds block installation.
- Routed compileApp.cmd and CI installation through the same preflight. Added install concurrency protection, actionable interrupted-install recovery and automatic inclusion of development/optional native compiler packages.
- Clarified that bare `npm ci --offline` still requires servers to be stopped manually because npm removes dependencies before project install hooks run. No dependencies, schemas, settings or application data changed.

## 2026-11-09 - Browser PDF and Excel generation

- Moved all PDF and Excel generation into browser workers across Governance Insights, reports, measures, Explorers, findings tables and risk/dependency panels. The server supplies scoped document data through the existing SQL/No-SQL facades.
- Added a shared Generating Document animation with progress stages, cancellation, retry, duplicate prevention and keyboard focus return.
- Preserved report styling, full evidence tables, workbook sheets/types, applied filters, snapshots and filenames. Existing GET report bookmarks open a browser generation page; CSV exports retain their existing behavior.
- Made capped summary/remediation PDF evidence selection deterministic by priority and finding ID so SQL and No-SQL reports include the same records.

## 2026-11-09 - Governance Insights PDF presentation

- Restyled the Cyber Terrain, Installed Software, Discovery, End Point and Security Vulnerability PDFs with their page artwork, TSAAT logo, matching icons, charts and navy/mint theme.
- Added an opening page split equally between executive summary and recommendations, plus evidence-grounded narrative paragraphs throughout each report.
- Preserved applied scope, snapshot dates, existing measures, explicit empty evidence and complete detailed breakdowns.

## 2026-11-09 - Tableau Dashboard Extension solution design

- Updated the proposed design for on-premises Tableau Server: VDS reads as the viewer, browser-generated PDF/Excel files, and externally maintained persona/AD-group configuration.
- Documented the authentication/query gateway feasibility gate, current-code transformation, data contracts, feature boundaries, delivery phases and acceptance checks. No application behaviour or database changes are included.

## 2026-11-08 - Data-driven personas

- Persona names, order and permissions now come from the active SQL or JSON configuration. Settings supports adding, renaming and removing personas with reversible drafts and shared saves.
- Both fresh setups seed the same five defaults. Existing settings retain selections and upgrade on explicit save; removed personas stay removed and an unavailable active selection resets to All sections.
- Stale saves are rejected with a reload action. SQL preserves Unicode names and literal sqlcmd-like text through explicit UTF-8 query files.

## 2026-11-08 - Installed Software Insights heading

- Removed the duplicate Governance / Software intelligence title block above the infographic. The existing Software Insights hero remains the page's primary heading.

## 2026-11-08 - Endpoint and vulnerability Insights PDFs

- Added Generate PDF to End Point Insights and Security Vulnerability Insights, with the shared generating state, duplicate prevention, retry and keyboard-focus behavior.
- Reports retain the applied scope/domains and snapshot, cover all five chapters and include full field/distribution breakdowns, generation time and page numbers. Empty selections export explicit empty evidence.

## 2026-11-08 - Security Vulnerability Insights

- Added Security Vulnerability Insights below End Point Insights in Governance, with an infographic covering recorded CVEs, affected software and endpoints, missing evidence, source/date context and discovery tool coverage.
- Charts and field-gap actions open matching Explorer records with scope, domains and snapshot retained. Observations, CVEs, affected endpoints and discovery coverage remain explicitly distinct. Saved personas can enable the new page without changing existing selections.

## 2026-11-08 - End Point Insights

- Added End Point Insights below Discovery Insights in Governance, with an illustrated five-chapter briefing covering the endpoint estate, missing attributes, discovery freshness and sources, tool coverage context and follow-up actions.
- Chart and gap links open matching Explorer records with the applied scope, security domains and snapshot. Existing saved persona page selections remain unchanged; the new page can be enabled in Persona Settings.

## 2026-11-08 - Discovery Insights

- Replaced Discovery Overview with a five-chapter Discovery Insights infographic under Governance, immediately below Installed Software Insights. Removed Overview from the Discovery sidebar.
- Retained the existing scoped discovery counts, Explorer evidence links and PDF export, with a new illustrated briefing and Discovery Insights report title. Old Overview bookmarks redirect to the new page.
- Preserved the existing persona page ID and saved selections; Governance and the page must both be enabled for persona navigation.

## 2026-11-08 - Measures Trends viewport layout

- Redesigned Measures Trends around a compact toolbar and adjacent indicator/chart panels that fit the desktop workspace. Indicator lists and expanded details scroll inside their panels; definitions, guidance and snapshot evidence remain available on demand. Narrow screens retain a stacked layout.

## 2026-11-08 - Observed Measures navigation order

- Moved Measures Trends directly below Measures Summary in the left sidebar.

## 2026-11-07 - Business service and mission capability CMDB

- Added CMDB support for the existing Business Service and Mission Capability model CI records, with identity, type, recorded criticality and scoped system/network associations.
- Both Impact Topology views now offer CMDB drill-through for these CIs, including full screen, with Explore Topology returning to the same model CI and snapshot.
- Added SQL migration 032 and the explicit, backed-up `migrate:cmdb-model-cis` JSON reference upgrade. Existing endpoint fields, custom mappings and empty field sets are preserved.

## 2026-11-07 - Topology mouse-wheel zoom

- Added mouse-wheel zoom over the Impact Topology canvas in Topology Explorer, in both modes and full screen. Scroll up to zoom in and down to zoom out; scrolling outside the canvas remains available.

## 2026-11-07 - Impact Topology naming

- Standardised the name Impact Topology across Topology Explorer, Service Impact, accessible controls, persona settings, Cyber Terrain briefing/PDF and documentation.

## 2026-11-07 - Compact topology navigation controls

- Replaced the Topology Explorer's padded Layout & navigation card with a slim toolbar. Layout, zoom and Fit graph share a row where space permits and wrap on narrow screens, leaving more room for the graph.

## 2026-11-07 - Centred topology filter counts

- Centred the selected-count badge within each Find a configuration item filter, independently of its label width, while keeping labels readable and chevrons aligned right.

## 2026-11-07 - Graph mode controls inside Impact Topology

- Moved Business Impact and Dependencies into the Impact Topology header and removed their separate page row. Both tabs remain available in full screen, with mode changes keeping the expanded graph open.

## 2026-11-07 - Filter popup opening position

- Fixed the brief top-left flash when opening Topology lookup and shared Explorer filters by positioning each popup before paint and preventing its initial focus from scrolling the page.

## 2026-11-07 - Topology full-screen graph

- Added Full screen / Exit full screen to Topology Explorer's Impact Topology, with Escape and focus return. Layout, zoom, moved nodes, graph search and selection are retained; CMDB remains available while expanded.

## 2026-11-07 - Aligned Topology panels

- Matched the Impact Topology panel height to Matching CIs, with internal scrolling and aligned edges on desktop. Phone panels retain their stacked layout.

## 2026-11-07 - Consistent Impact Topology styling

- Matched Topology Explorer's Impact Topology to the Service Impact Analyser with shared node visuals, canvas, relationship labels, controls, summary and inspector styling.
- Added graph-local CI search and connected-CI badges. Both topology modes retain their scope, communication direction and external-peer indicators; the inspector adapts to narrow panels.

## 2026-11-07 - Topology graph modes

- Added Business Impact and Dependencies modes, preserving the selected CI, filters and snapshot when switching.
- Business Impact now includes model relationships upstream and downstream. Dependencies shows incoming/outgoing communication and each peer's business context, including direct peers outside the selected network/system while respecting Security Domains.
- Added communication evidence with protocol, ports, source and observation time, outside-scope indicators, and explicit navigation into a peer's scope.

## 2026-11-07 - Topology lookup filters

- Updated Find a configuration item to use the End Point Explorer table-header filter menus, with searchable values, checkboxes, counts, multiple selection and clear controls.
- Added removable filter chips and reloadable selections while retaining legacy lookup bookmarks, selected CI, scope and snapshot.

## 2026-11-07 - Software dashboard sidebar removal

- Removed Installed Software Dashboard from the Discovery sidebar for every scope.
- Retained Installed Software Insights in Governance, the dashboard bookmark URL and existing persona preferences.

## 2026-11-07 - Software Insights in Governance

- Moved the Software Insights briefing into its own Installed Software Insights page below Cyber Terrain Insights in Governance, retaining Generate PDF.
- Kept the compact Installed Software Dashboard in Discovery above Installed Software Explorer and removed the tab strip.
- Preserved header scope, snapshot selection, evidence links and the existing dashboard URL. The new Governance page has its own persona preference; saved selections remain unchanged.

## 2026-11-07 - Software Insights PDF

- Added Generate PDF to the Software Insights tab, matching Cyber Terrain Insights' download interaction.
- The printable infographic includes software footprint, product concentration, version variation and evidence priorities for the selected scope and snapshot, with timestamps and page numbers.
- Downloads provide progress feedback, keyboard focus retention and retryable errors.

## 2026-11-07 - Discovery Compliance Explorer styling

- Aligned Discovery Compliance Explorer with Installed Software Explorer's header, four interactive chart cards, table controls and responsive layout.
- Chart bars filter compliance status, missing tools, discovery sources and discovery dates using the existing filters. Matching tool coverage, CMDB links and Excel export remain available.

## 2026-11-07 - Discovery Compliance Explorer filters

- Removed the Environment and Asset Type controls and their filter row from Discovery Compliance Explorer.

## 2026-11-07 - Discovery Tool Coverage filters

- Removed the Environment and Asset Type controls and their filter row from Discovery Tool Coverage.

## 2026-11-07 - Compact software dashboard

- Reduced the software dashboard header, metric cards and chart spacing; all six charts now share a three-column, two-row desktop layout.
- Kept evidence links and counts available, with responsive layouts for smaller screens. Software Insights retains its existing briefing design.

## 2026-11-07 - Software Insights visual refresh

- Renamed the Installed Software Insights tabs to Insalled Sofware Dashboard and Software Insights.
- Restyled Software Insights to match Cyber Terrain Insights, with an illustrated masthead, headline metrics, chapter navigation and evidence action cards. Existing scope, snapshot counts and Explorer links are preserved.

## 2026-11-07 - Explore Topology from CMDB

- Added an Explore Topology button to the CMDB popup. It opens Topology Explorer with the CI selected and preserves the originating scope, security domains and loaded snapshot.
- The action respects persona page access and remains disabled until CI details load. Stale lookup filters are cleared when opening the selected CI.

## 2026-11-07 - Topology Explorer

- Added Topology Explorer below Shadow IT Explorer in Discovery, with combined CI name/hostname/ID, installed software/version, CVE and IP lookup plus CI type filtering.
- Endpoint CIs trace upstream to recorded systems, networks, business services and mission capabilities. Model CIs show downstream systems and networks, including CIs without findings.
- Added interactive Impact Topology layouts, node inspection/CMDB, keyboard pan/zoom, a compact phone layout and exact path evidence. Header scope, security domains, snapshot and saved persona choices remain respected in both SQL and No-SQL builds.

## 2026-11-07 - Measures Trends

- Added Measures Trends above Measures Summary, with separate KPI and SPI tabs and 1 week, 4 weeks, 3 months, 6 months and 12 months ranges.
- Search and select any configured indicator to view dated compliance charts, percentage-point changes, populations, snapshot results and CSV evidence. Header scope, security domains and selected dates are preserved.
- Longer ranges show available history explicitly; missing evidence and empty denominators remain distinct from zero compliance. Both providers reuse the existing measure calculations.

## 2026-11-07 - Aligned weekly evidence

- SQL and JSON setup use the same eight weekly samples, from 19 September to 7 November, with endpoint/software discovery, ownership, patch, vulnerability, Shadow IT and applicable finding evidence.
- Fixed missing SQL software discovery/OS patch attributes, empty inventory scopes and raw finding classification parity. Meaningful unknowns remain visible; fictional vulnerability scenarios are labelled as samples.
- Added audited, backed-up append commands that preserve existing sample dates and settings. Builds preserve existing stores.
- SDLC now requires SQL and JSON data, structures, schema, snapshots and upgrades to evolve together, supported by cross-provider regression evidence.

## 2026-11-07 - Installed Software Insights

- Added Installed Software Insights immediately above Installed Software Explorer in Discovery.
- Dashboard Summary charts software footprint, discovery freshness, recorded versions, operating systems and discovery sources. Infographic Story explains concentration, version variation and evidence gaps in four visual chapters.
- Both tabs follow header scope and snapshot; chart/evidence links open matching Explorer records. Keyboard tabs, narrow layouts, empty/error states and persona preferences are supported in SQL and No-SQL builds.

## 2026-11-07 - Simplify Database Settings

- Removed the SSL/TLS checkbox, certificate-mode selector and separate Test SSL button from Database Settings.
- Connection testing automatically validates the saved transport policy when needed. Reset and save retain that policy; the form keeps connection/schema validation, masked-password handling and diagnostics.

## 2026-11-06 - Replace existing database during setup

- `setup:database` now detects an existing target, asks for its exact name, then deletes and rebuilds it with schema and bundled data. Replacement disconnects active sessions, discards existing data/settings, and does not create a backup.
- Unattended replacement requires `TSAAT_DB_REPLACE_EXISTING` to match the target name. Cancellation preserves the database and configuration; verified app logins retain their SID/password across a successful rebuild.

## 2026-11-06 - SQL username/password setup without SSL

- Database setup asks for a new application username/password and separate administrator connection, creates a dedicated SQL login/user for TSAATDB, and disables SSL for setup and the saved app connection.
- Existing data is preserved; reruns validate setup-managed logins without resetting passwords or adopting unrelated accounts. Administrator credentials are never saved, and DB_config is published only after app-login validation succeeds.
- Runtime SQL passwords use a child environment instead of process arguments. Falling back from a failed SQL login to Windows authentication now requires explicit opt-in.
- Fresh SQL databases correctly load default persona settings before the first settings save.

## 2026-11-06 - Database endpoint prompt and TSAATDB

- Ask whether the endpoint is `localhost\SQLEXPRESS` on each interactive database setup; ask for another endpoint after No.
- Resolve the local instance's configured TCP port when available and prepare `TSAATDB`, retaining the encrypted TLS default and validation before saving.
- Leave other databases intact and preserve explicit unattended configuration targets.

## 2026-11-06 - Complete database setup

- Explain that existing connection settings are reused, and provide server/port and certificate-policy recovery steps when setup cannot connect.
- Make `npm run setup:database` prompt for connection details, create a missing database, apply schema/migrations and bundled data, validate it, and save encrypted configuration so the app is ready to run.
- Default new database settings and database builds to SSL/TLS with Trust Server Certificate. Preserve saved policies and the Strict option; use TCP and correct the encryption diagnostic.
- Validate existing databases without rebuilding or reseeding them, and preserve DB_config if setup fails.

## 2026-11-05 - Weekly and monthly Trends history

- Replace snapshot-count history choices with 1 week and 1 month, defaulting to 1 month and ending on the selected header date.
- Update chart dates/points, baseline comparisons, snapshot inspection and CSV evidence together for the selected period; exclude older and future observations.

## 2026-11-05 - Remove Governance Overview

- Remove Governance Overview from the sidebar and persona page configuration. Governance now starts with Trends, followed by Cyber Terrain Insights.
- Redirect old Overview bookmarks to Trends while retaining query selections. Discard the retired permission from older persona settings without enabling any replacement page.

## 2026-11-05 - Executive Trends briefing

- Replace the Governance Trends placeholder with an infographic covering compliance, lifecycle and discovery direction, counts and management priorities.
- Compare 6, 12 or 24 recorded snapshots within the selected scope/date, with interactive charts, explicit evidence gaps, population changes and downloadable CSV evidence.
- Preserve persona-controlled navigation and support keyboard and narrow-screen use.

## 2026-11-05 - Compact Personas layout

- Group persona permissions into section and popup views, with compact grids, visible Save/Discard actions and more usable dialog space.
- Use a group selector and Previous/Next permission pages on smaller screens so the controls fit without vertical scrolling at standard laptop and phone sizes.

## 2026-11-05 - Business Reporting persona

- Add Business Reporting to Menu → Settings → Personas with configurable sections, pages and popups, and a browser-remembered active selection in the header.
- Start the new persona with all options enabled. Preserve existing four-persona configurations on read and reject incomplete saves from stale clients.

## 2026-11-05 - Cyber Terrain Insights navigation label

- Rename the Governance page link from Insights to Cyber Terrain Insights, including its label in Personas settings.

## 2026-11-05 - Focused persona configuration

- Show only the selected persona's configuration in Menu → Settings → Personas. Keep unsaved edits when switching personas and save or discard them together.
- Display the active persona immediately to the left of Security Domain in the header, while keeping persona selection exclusively in Settings.

## 2026-11-05 - Discovery Life Cycle Management

- Add a server attention queue and hardware warranty, software support and OS-version registers under Discovery.
- Highlight overlapping lifecycle issues, include exactly N-2 and older OS versions, and distinguish missing evidence from confirmed problems.
- Preserve scope/snapshot and persona controls; support keyboard navigation, narrow layouts and matching CSV exports using existing SQL/JSON evidence.

## 2026-11-05 - Impact Topology view controls

- Add a Full screen / Exit full screen toggle to expand the Impact Topology across the browser window and restore its normal dialog size. Escape exits full screen before closing the graph.
- Minimise Filters and Layout & view by default, with a Show/Hide filters & layout toggle. Both view toggles preserve filters, graph layout, node selection, zoom, pan and applied scope/date.

## 2026-11-05 - Persona pages and popup permissions

- Configure individual sidebar pages within each section, with mixed-state section checkboxes. Disable drill-through links to unavailable pages, including new-tab links.
- Configure twelve popup families independently of page visibility; disable their buttons/chart actions while keeping Menu and Settings available.
- Upgrade existing section-only settings without changing their visible pages or popup behavior. Both providers write version 2 only on explicit save; no additional SQL migration is required.

## 2026-11-05 - Persona navigation settings

- Add Menu → Settings → Personas for Analyst, Life Cycle Management, Configuration Management and DSOC Analyst, with per-section checkboxes, Show all/Hide all, Save and Discard.
- Keep persona selection and configuration exclusively in Menu → Settings → Personas. The browser-remembered selection filters the left navigation while preserving scope, date, direct page access and access to Settings. All sections are enabled initially.
- Persist shared configurations in both providers: SQL forward migration 031 and an optional No-SQL persona settings file created on the first save. Preserve existing stores, calculations and the login-free access model.

## 2026-11-04 - Insights infographic PDF

- Add Generate PDF to Governance Insights, with progress and retry handling, preserving applied scope, security domains and snapshot.
- Export every infographic chapter as a clean A4 report with vector artwork/charts, tool coverage cards, page numbering and the recorded snapshot timestamp. Label PDF generation time separately; unavailable source timestamps remain Not recorded.

## 2026-11-04 - Executive Governance Insights

- Replace the Insights placeholder with a vertically scrolling Cyber Terrain Posture infographic: local branding/terrain imagery, coverage rings and tool cards, finding/CVE exposure, service context, patch assurance and leadership priorities.
- Use existing scoped data at one resolved snapshot, retain domains/date in evidence links, and distinguish empty evidence, unavailable data and zero findings. Overview and Trends remain placeholders.
- Support desktop and narrow layouts with keyboard chapter navigation and accessible text for all charts. No schema, provider-rule, package or persistent-data changes.

## 2026-11-04 - Preserve Impact Topology zoom on selection

- Keep the current zoom and pan when selecting graph nodes, search results or connected-node links. Fit graph and the 0 key remain explicit view resets.

## 2026-11-04 - Default Impact Topology severities

- Open and reset the Impact Topology with Critical Exposure and High Risk selected and a minimum of one matching finding per node. Other severities and Select all remain available.

## 2026-11-04 - Expand all affected CIs

- Added an Expand all affected CIs / Collapse all affected CIs toggle to the Impact Topology Filters card, preserving severity and finding-count filters.
- Bulk expansion leaves connection focus and fits the scene; existing rendering limits and individual system expansion remain supported.

## 2026-11-04 - Left CMDB drawer and nested findings

- Move CMDB drill-through to the left edge and reduce its width by 20% on desktop and narrow screens.
- Keep Service Impact finding details open when launching CMDB from a device, preserving the active tab, filters, scroll and expanded evidence. Closing CMDB returns focus to that device.

## 2026-11-04 - Graph focus control position

- Moved Focus connections / Show scope to the top-right corner of the graph workspace, retaining its selection, toggle and keyboard behavior.

## 2026-11-04 - Default Impact Topology layout

- Open the Impact Topology in Hierarchical layout with Top down direction. Other layouts remain selectable.
- Presentation default only; no SQL/JSON data, schema, provider or dependency changes.

## 2026-11-04 - Impact Topology control alignment

- Grouped severity/count/reset controls under Filters and layout/direction/zoom/fit controls under Layout & view, with aligned fields and responsive stacking.
- Aligned range limits, exact node badges and finding details with the selected risk severities. Removed the 99+ badge cap and added the selected severity breakdown and counting context.
- No SQL/JSON data, schema, provider or dependency changes.

## 2026-11-04 - Remove application login

- Open pages, data, settings and report APIs directly without a login or session cookie in both providers.
- Removed Signed in, Logout, Password Settings, credential provisioning and background session polling.
- Retained safe legacy-login redirects and explicit retired-API responses; SQL credential protection and TLS remain unchanged. Existing logindetails files are ignored and left untouched.


## 2026-11-04 - Impact Topology filters and animated layouts

- Added dynamic severity selection and an inclusive finding-count range with sliders and numeric inputs. Graph counts, search and finding details follow the selected severities and range.
- Keep matching devices visible when count filters exclude their parent system, without restoring excluded nodes or connections.
- Added Force-Directed, four Hierarchical directions, Circular/Radial and Coordinate/Spatial layouts with interruptible transitions and reduced-motion support.
- Generate stable X/Y workspace positions for spatial views, with optional node edits retained while the popup is open. No geographic locations are inferred or persisted.
- Retained header/table scope, modal sizing and keyboard behavior. No SQL/JSON schema, provider, package or build changes.

## 2026-11-04 - Service Impact Topology popup

- Replaced the Explore the Impact tab with a Settings-sized Impact Topology popup opened by Explore selection.
- Added interactive service, capability, ICT system and affected-device nodes with risk counts, search, connection inspection, expansion, focus, pan/zoom and finding details.
- Preserved applied scope, table filters, selections, snapshot and severity calculations, with keyboard controls, focus return and narrow layouts. No SQL/JSON data, schema or dependency changes.

## 2026-11-04 - Retire Network Impact Analyser

- Removed Network Impact Analyser from navigation, the workspace and the CMDB launch actions.
- Redirected old bookmarks to the matching risk profile while retaining header scope, security domains and snapshot date.
- Kept existing analyser data APIs compatible. No SQL/JSON data or schema changes are required.


## 2026-11-04 - ICT impact sidebar visibility

- Hide ICT System Impact Analyser whenever the applied header scope contains a managed network, including when that analyser was already active.
- Restore the entry when managed-network scope is cleared or replaced with ICT-system scope.

## 2026-11-04 - Standalone ICT System Dependencies

- Moved ICT System Dependencies from the impact analyser overlay into its own sidebar view, directly beneath ICT System Impact Analyser.
- Defaulted dependency Environment to Production and ICT impact Findings Severity to Critical Exposure and High Risk, with editable filters.
- Retained scoped systems without findings, snapshot/domain scope, dependency exports and drill-throughs. No SQL/JSON data or structure changes.


## 2026-11-04 - Validation by change impact

- Require an impact assessment before selecting checks; skip SQL/JSON and documentation gates when those areas are unaffected.
- Added conditional CI selection and escalation labels, preserving full offline validation for releases and dependency/build changes.
- Made documentation path mappings and source fingerprints informational so unchanged behavior does not force documentation edits.


## 2026-11-04 - Discovery Overview PDF

- Added Download overview PDF with charts and tables covering all Overview sections, per-tool coverage report cards, suggested actions and calculation notes.
- Shared the page/report data loader to preserve scope, security domains, resolved snapshot and existing calculations in SQL and No-SQL.
- Added accessible progress/error handling, empty-scope N/A values, full-label tables, pagination and PDF/browser regression coverage. No data or schema migration is required.


## 2026-11-03 - Global Security Domain filter

- Added PROTECTED, SECRET and UNKNOWN to the header, all selected by default, with staged Update and retained scope/date across pages, impact windows and exports.
- Added canonical domains to every endpoint, ICT system and network model, including historical JSON snapshots; displayed domains in endpoint/model views.
- Added forward SQL migration 030, matching fresh-schema/import/export handling, and a backed-up, idempotent JSON migration that preserves settings and observations.


## 2026-11-03 - Remove demo-data notices

- Removed the sample-observation and simulated-patch notices from Discovery Overview and related notices in the vulnerability and patch explorers.
- Kept the existing records, calculations, evidence fields and exports unchanged in both providers.

## 2026-11-03 - Consistent vulnerability and patch explorer design

- Aligned Security Vulnerability Explorer and Patch Management Explorer with End Point Explorer's hero, interactive chart cards, toolbar, table spacing and pagination.
- Constrained patch results to the available panel height with internal scrolling and the same narrow-layout table cap as End Point Explorer.
- Connected chart selections to table filters and Excel export, preserving patch-tab filters, scope/date, sample labels, evidence and CMDB actions in both providers.

## 2026-11-03 - Governance navigation placeholders

- Added Governance as the first sidebar section, with empty Overview, Trends and Insights pages.
- Preserved authentication, applied scope/date, active-page highlighting, keyboard navigation and blank content without scope. Both providers use the same pages with no data migration.
- Corrected the root legacy-dependency ignore rule so the existing impact-analyser dependency API is included in fresh checkouts.

## 2026-11-03 - Discovery Overview security and patch summaries

- Added vulnerability observation/severity/remediation summaries and server patch status, verified percentage, overdue and unknown-evidence summaries to Discovery Overview.
- Added matching explorer drill-throughs and suggested actions, preserving header scope, the resolved snapshot, sample labels and existing discovery calculations.
- Patch Management Explorer now accepts validated Overview filter presets, retaining them across tab switches and Excel export. Both providers use existing data; no migration or population is required for this update.

## 2026-11-03 - Patch Management Explorer

- Added a Discovery page below Security Vulnerability Explorer for server patch status, installation/restart dates, patch levels, missing updates, overdue actions, ownership, maintenance windows and exceptions.
- Added evidence-aware status and three searchable/filterable table views with CMDB impact navigation and full-field Excel export. Missing/stale evidence stays Unknown; exceptions do not hide overdue work.
- Added optional JSON observations, forward SQL migration 029 and explicit backed-up, labelled sample population. Existing inventory, settings, findings and network-device patch rules are preserved; both builds remain offline.

## 2026-11-03 - CMDB asset impact navigation

- Added Open Network Impact Analyser to CMDB slide-out panels. It requests a new window, retains the selected snapshot/header scope and automatically loads the selected asset's network.
- Added exact asset filtering for diagrams, finding counts and drill-throughs, a visible selection banner and Clear asset filter. Unavailable assets show an empty state; normal sidebar entry keeps manual Run behavior.
- Shared behavior across SQL and No-SQL without schema or stored-data changes.

## 2026-11-03 - Security Vulnerability Explorer

- Added a Discovery view below Installed Software Explorer with CVE metadata, remediation, affected software and endpoint/OS context, searchable column facets, CMDB drill-through and filtered Excel export.
- Added four sourced public CVEs matched to seven exact inventory versions, with explicit sample-exposure provenance and backed-up No-SQL population. Existing observations and settings are preserved; ambiguous versions remain unmatched.
- Added forward SQL migration 028, matching SQL/JSON loaders and a separate opt-in SQL sample population script. Creation/reservation dates remain distinct from detection dates. Builds remain offline and preserve existing stores.

## 2026-11-03 - Missing dependency startup recovery

- SQL and No-SQL dev/start/build commands now explain how to repair a missing or incomplete Next.js installation with `npm ci --offline` instead of an unhandled module stack trace.
- Dependency validation happens before JSON initialization or build setup; existing data, settings and credentials are preserved.

## 2026-11-02 - Risk explorer drill-through tabs

- Network and ICT System Explorer names, CI counts, compliance links and finding counts now open new browser tabs with the selected row, snapshot and matching filters preset. Name links open the existing details panel in the new tab.
- Preserved the originating explorer's scope, search and order, native keyboard/context-menu behavior and accessible new-tab announcements. Both SQL and No-SQL builds use the shared implementation.


## 2026-11-02 - Complete known-endpoint finding coverage

- Added explicit backed-up No-SQL sample enrichment that fills missing known-endpoint inventory fields and ensures an open finding for each non-compliant or unknown applicable SPI result across every snapshot. Fully compliant endpoints receive no new findings.
- Preserved original finding history, local settings, and unidentified Shadow IT nodes; new sample observations include provenance and deterministic identities.
- Shared the JSON SPI evaluator with maintenance tooling and added historical/open-state, configurable-rule, coverage and idempotence tests plus enriched-data browser/report validation.


## 2026-11-02 - SQL data population for No-SQL

- Added explicit SQL-export conversion and backed-up No-SQL population, preserving source snapshots, entity relationships, inventory metadata, vulnerabilities and persisted finding history while retaining local settings/reference mappings.
- Enriched fresh sample stores and explicitly populated stores with endpoint/software details, entity profiles, example CMDB links and 240 Shadow IT observations per sample snapshot. Builds retain existing data.
- Fixed No-SQL Shadow IT system filtering to include ARP observations through their owner, consistent with SQL. Added data-preservation, coverage, recovery and import tests and an imported-data production smoke option.

## 2026-11-02 - Login setup correction

- Fixed npm run setup:login to set or replace the application username and password when logindetails already exists. Typed passwords are hidden and confirmed.
- Invalid input preserves existing credentials; successful updates invalidate old sessions. Automatic validation still retains usable credentials. SQL and No-SQL share the same behavior and encrypted file format.

## 2026-11-02 - Mandatory offline compilation

- Included all locked application, development and native compiler package archives in vendor/npm with original source URLs and SHA-512 verification. npm ci installs offline without a prewarmed cache.
- Enforced local archive verification and network-denied compilation for SQL and No-SQL; disabled npm lifecycle downloads and build telemetry. compileApp.cmd now performs the offline install before validation.
- Added archive/network regression tests, empty-cache offline CI, and mandatory SDLC, agent, contribution, release and review obligations for every future change. No SQL schema, JSON format or calculation changes.

## 2026-11-02 - SQL and No-SQL compilation paths

- Removed the rejected standalone Demo app and folder.
- Added SQL and JSON-backed No-SQL builds of the same authenticated app, with separate output directories and shared pages, APIs, reports and settings.
- Added persistent server-side JSON snapshots/reference data, atomic settings saves, restart persistence and per-type CMDB mappings. Existing SQL data and strict TLS are unchanged.
- Updated SDLC, contribution/agent guidance, CI, build scripts and release/data documentation to require both builds and No-SQL runtime validation for future changes.

## 2026-11-02 - Standalone browser demo

- Added Demo/index.html: a portable, offline JSON-backed version of the current workspace, reports, risk profiles and impact analysers.
- Reused shared UI/report code with browser data/settings/navigation adapters and synthetic historical data.
- Added demo build/freshness/browser tests, SQL calculation review checks and SDLC/CI obligations to keep both versions aligned.

## Unreleased

- Removed 42 unreachable legacy modules, obsolete private helpers, an unused logo and the unused direct zod dependency; current navigation, APIs and report behavior are preserved.
- Added migration 027 to remove retired KPI structures/configuration and the unused network APP-ID field. ICT-system APP-ID remains available. KPI procedures retain current results while avoiding retired calculations.
- Added unused-code gates and aligned fresh-install validation, tests, ERD and operational documentation with the current two-KPI app.

## 1.0.0 — 2026-11-02 development baseline

- Imported the latest TSAAT app, including Settings-sized compliance dialogs, Security Posture/Findings/Discovery Coverage tabs, standard tables and evidence/remediation drill-through.
- Added locked installation, source/documentation quality gates, CI and lifecycle documentation.
- Aligned retired-page assertions and typed fixtures with current routes and contracts; bounded Windows test concurrency.
- Retained schema, migrations through 026, reference configuration, snapshots and design documentation. Excluded local credentials, vendored packages and generated outputs.

This baseline identifies source readiness, not production deployment approval.
