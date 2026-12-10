# TSAAT browser practice lab

Open `TSAAT-User-Guide.html` in a browser and select **Practice lab**. **Open TSAAT practice lab** opens a new tab or window. If the browser blocks it, allow pop-ups for the guide and use the button again. You can keep the guide open alongside the app.

Start each independent session with the guide's launch button. Within a session, TSAAT can open a linked workspace in another tab with the relevant scope and active persona. The standalone HTML and copied session URLs show a guide-launch notice when opened directly.

Each HTML file includes the application code, styles, artwork, document worker, reference data and 13 sample snapshots from 19 September to 5 December 2026. Each snapshot includes observed findings and operating-system evidence. The lab starts at the source application's empty home workspace with the sidebar expanded. Choose a page and apply a scope to load records. To start another exercise in the same tab, choose **Reset lab** at the bottom of the sidebar. This restores the default settings and returns you to the empty workspace. Exported files remain wherever you save them.

The guide opens on **TSAAT v3.0 Phase 1 Overview**. Extract the complete ZIP into one folder. Keep its `overview-*.mp4` and `*-walkthrough.mp4` files alongside `TSAAT-User-Guide.html` when moving or saving a copy. Posters, captions and the interactive story are embedded.

## Workspace and guide audit

The 10 December 2026 audit covered all 16 sidebar pages in the bundled lab from TSAAT revision `f3ba627`. The guide also has a walkthrough for the Remediation Priorities tab. Five shared walkthroughs cover scope selection, navigation and personas, table filters, CMDB details and downloads. Each of the 22 walkthroughs opens from its topic in **TSAAT User Guide**.

| Workspace | Page | Workflow checked in the lab |
| --- | --- | --- |
| Cyber Security | Risk Profile | Compare posture and discovery coverage, expand the findings trend, inspect scope, then follow a Remediation Priorities column, severity segment or age bar into the register. Generate the remediation PDF. |
| Discovery | End Point Explorer | Filter by CI type or discovery age, open a device’s CMDB record and export matching endpoints. |
| Discovery | Installed Software Explorer | Filter installations by product and version, compare host and path, then export the matching rows. |
| Discovery | Security Vulnerability Explorer | Find a CVE, inspect the affected device and distinguish its detection date from the date the identifier was reserved. Export matching observations. |
| Discovery | Discovery Compliance Explorer | Select a populated assessment category, inspect missing tools on the matching CIs and export them to Excel. |
| Discovery | Shadow IT Explorer | Compare IP Scan and ARP Table observations. For an ARP record, use End Point Name to open the observer’s record. Export the filtered addresses. |
| Discovery | Topology Explorer | Choose starting CIs, compare Business Impact and Dependencies, expand or collapse a downstream branch and generate an impact report. Clear filters resets the lookup within the active scope and mode. |
| Discovery | Discovery Tool Coverage | Inspect required and missing checks by tool, open a gap or a missing-CI count, and export the tool or CI list as CSV. |
| Findings | Findings Register | Choose Open or Closed, filter by severity and open an SPI code to inspect affected CIs. The panel exports its filtered devices as CSV. The register exports matching findings and affected CIs to Excel. |
| Goverance Measures | Key Performance Indicators (KPIs) | Read the indicator definition, open the ICT Systems and Networks scope lists and generate a current or non-compliance-only PDF. |
| Goverance Measures | Security Posture Indicators (SPIs) | Open an outcome count for a CI type or the Total row to see the matching endpoints. Generate the report for the selected indicator. |
| Governance Insights | Installed Software Insights | Compare footprint, the top three named products and version variation. Follow an evidence gap into installations and generate a scoped PDF. |
| Governance Insights | End Point Insights | Follow a missing identity or freshness measure to its devices. Under Coverage context, open Shadow IT Explorer. Generate the endpoint briefing. |
| Governance Insights | Security Vulnerability Insights | Follow a severity or CVE to its observations. Follow discovery freshness links to End Point Explorer. Generate the vulnerability briefing. |
| Governance Insights | Discovery Compliance Insights | Compare missing inventory fields, CI assessments and required tool checks. Follow a tool’s confirmed gaps into the filtered compliance explorer and export the rows. |
| Governance Insights | Modelling Insights | Inspect network and ICT system membership gaps. Select an entity name to open Dependencies with that entity selected. |

For a repeatable check, choose **Aegis Mesh North** and **5 December 2026** with all security domains selected. The lab shows 178 endpoints, 721 software installations, 507 vulnerability observations and 213 open findings. Shadow IT shows 27 unmatched addresses, with 15 ARP observations and 12 IP scans. The KPI walkthrough uses **Defence Coalition Gateway Ring**. Each video identifies its starting network and date.

Apply a Managed Network, ICT System, Mission Services or Business Service selection in the header. Service scope resolves to its modelled ICT systems for the selected date and security domains. The browser adapters use the companion application's No-SQL loaders, calculations, screen components and report renderers against read-only sample evidence.

The browser launch rule is not authentication.

## Maintaining this edition

The guide repository defines the five practice personas in `practice-lab/personas.json`. The build uses this catalogue for the application's initial settings and embeds it in the lab's sample store. The **Persona** entry in the guide glossary lists the workspaces each persona can see.

The source is in `practice-lab/browser/`. `scripts/build_browser_lab.mjs` bundles the sibling `DSMR_TSAAT` source using its already-installed esbuild, React, Tailwind, PostCSS and PDF dependencies. It initializes a fresh temporary sample store using the application's supported initializer; it never reads `NoSQL/data`, credentials or database configuration. The build does not alter the sibling application. `source-manifest.json` records the source revision, input hashes and evidence hashes.

The adapters replace filesystem access with a compressed embedded store, Next navigation with hash navigation, and API transport with in-window calls to the original route handlers. NoSQL filtering and calculations remain in the original provider. Source compatibility substitutions fail the build when their expected source changes. A content security policy prevents network connections.

Run `python scripts/build_practice_lab.py` to regenerate both HTML files and `releases/TSAAT-Practice-Lab-Browser.zip`. Use `--app-source` for a different source checkout. Building requires Node and Python; using the finished HTML files does not.

The practice regression checks the sample catalogue, offline launch, all sidebar destinations, historical snapshot counts, each scope type, search, CMDB and topology navigation, independent sessions, popup retry, direct-launch protection, mobile navigation and generated Excel and PDF downloads.
