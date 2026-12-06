# ICT System Details panel

Open the Scope tab in Risk Profile and use ICT system details on an ICT Systems row to open that system. When several systems are in scope, the ICT System selector lists them alphabetically and shows one system at a time. Switching systems keeps the header scope and snapshot. Related system links from Network Details and legacy /systems/[systemId] bookmarks open the same panel for the selected system, Security Domains and snapshot.

The panel shows the description, owner, support email, service catalogue, ATO, DIIS, APP-ID, linked networks and a footprint grouped by canonical CI type. APP-ID is backed by the stored ICT system APM number. Linked networks are deduplicated from assigned, declared and recorded environment or CI relationships. Scoped member CIs supply the asset footprint. Selecting a related network opens its details in a new tab with the same Security Domains and snapshot.

The native dialog supports Close and Escape. Closing returns focus to the ICT system details button on the row. If the dialog opened from a bookmark or the button is unavailable, focus returns to the Scope tab. Detail access follows the existing persona popup preference. Both providers use the same resolved-snapshot projection.

Sources include lib/risk-profile.ts and components/risk-entity-details-panel.tsx.
