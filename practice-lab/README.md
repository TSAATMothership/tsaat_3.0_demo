# TSAAT browser practice lab

Open `TSAAT-User-Guide.html` in a browser and select **Practice lab**. **Open TSAAT practice lab** opens a new tab or window. If the browser blocks it, allow pop-ups for the guide and use the button again. You can keep the guide open alongside the app.

Start each independent session with the guide's launch button. Within a session, TSAAT can open a linked workspace in another tab with the relevant scope and active persona. The standalone HTML and copied session URLs show a guide-launch notice when opened directly.

Each HTML file includes the application code, styles, artwork, document worker, reference data and 13 sample snapshots from 19 September to 5 December 2026. Each snapshot includes observed findings and operating-system evidence. The lab starts at the source application's empty home workspace with the sidebar expanded. Choose a page and apply a scope to load records. To start another exercise in the same tab, choose **Reset lab** at the bottom of the sidebar. This restores the default settings and returns you to the empty workspace. Exported files remain wherever you save them.

The guide opens on **TSAAT v3.0 Phase 1 Overview**. Extract the complete ZIP into one folder. Keep its `overview-*.mp4` and `*-walkthrough.mp4` files alongside `TSAAT-User-Guide.html` when moving or saving a copy. Posters, captions and the interactive story are embedded.

The sidebar opens 16 views across the five workspace groups in the companion application.

| Workspace | Practice activities |
| --- | --- |
| Cyber Security | Read a network or ICT system risk profile, inspect scope and remediation priorities, follow links to findings and generate a remediation report. |
| Discovery | In the endpoint, software, vulnerability and compliance tables, select a device name for CMDB or a device-filtered explorer window. The Asset column in Assets with missing coverage offers the same menu. In Shadow IT, End Point Name opens the menu for the recorded ARP observer. IP scans show N/A for the owner. Select a CI in Topology Explorer to highlight its upstream and downstream dependencies. Selecting a network or ICT system also highlights mission and business services that depend on its downstream systems. Choose **Clear filters** to clear the lookup and return the chart to its starting view within the current scope and graph mode. Inspect required and missing detections in Discovery Tool Coverage. |
| Findings | Filter the Findings Register by status, search or filter affected CIs, select a device name to open CMDB in the left panel or a device-filtered explorer in a new window, follow a finding to its measure and export the matching evidence. |
| Goverance Measures | Compare KPIs and SPIs, open definitions, inspect the networks and ICT systems in scope and generate current or non-compliance-only PDF reports. In each SPI's CI type breakdown, select an outcome count for a group or the Total row to open its matching endpoints. The group name follows the application sidebar. |
| Governance Insights | Brief endpoint, software and vulnerability evidence with scoped PDFs. Use Discovery Compliance Insights to examine evidence gaps and Modelling Insights to examine CI membership and model relationships. |

Apply a Managed Network, ICT System, Mission Services or Business Service selection in the header. Service scope resolves to its modelled ICT systems for the selected date and security domains. The browser adapters use the companion application's No-SQL loaders, calculations, screen components and report renderers against read-only sample evidence.

The browser launch rule is not authentication.

## Maintaining this edition

The guide repository defines the five practice personas in `practice-lab/personas.json`. The build uses this catalogue for the application's initial settings and embeds it in the lab's sample store. The **Persona** entry in the guide glossary lists the workspaces each persona can see.

The source is in `practice-lab/browser/`. `scripts/build_browser_lab.mjs` bundles the sibling `DSMR_TSAAT` source using its already-installed esbuild, React, Tailwind, PostCSS and PDF dependencies. It initializes a fresh temporary sample store using the application's supported initializer; it never reads `NoSQL/data`, credentials or database configuration. The build does not alter the sibling application. `source-manifest.json` records the source revision, input hashes and evidence hashes.

The adapters replace filesystem access with a compressed embedded store, Next navigation with hash navigation, and API transport with in-window calls to the original route handlers. NoSQL filtering and calculations remain in the original provider. Source compatibility substitutions fail the build when their expected source changes. A content security policy prevents network connections.

Run `python scripts/build_practice_lab.py` to regenerate both HTML files and `releases/TSAAT-Practice-Lab-Browser.zip`. Use `--app-source` for a different source checkout. Building requires Node and Python; using the finished HTML files does not.

The practice regression checks the sample catalogue, offline launch, all sidebar destinations, historical snapshot counts, each scope type, search, CMDB and topology navigation, independent sessions, popup retry, direct-launch protection, mobile navigation and generated Excel and PDF downloads.
