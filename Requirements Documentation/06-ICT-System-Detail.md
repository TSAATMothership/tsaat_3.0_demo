# ICT System Details panel

An ICT System Explorer name opens ICT System Risk Profile in a new tab with the selected system, the current Security Domains and the resolved snapshot. The details panel opens automatically and the originating explorer keeps its review state. Legacy /systems/[systemId] bookmarks take the same path.

The panel shows the description, owner, support email, service catalogue, ATO, DIIS, APP-ID, linked networks and a footprint grouped by canonical CI type. APP-ID is backed by the stored ICT system APM number. Linked networks are deduplicated from assigned, declared and recorded environment or CI relationships. Scoped member CIs supply the asset footprint. Selecting a related network opens its details in a new tab with the same Security Domains and snapshot.

The native dialog supports Close and Escape. Closing returns focus to the Explorer tab. Detail access follows the existing persona popup preference. Both providers use the same resolved-snapshot projection.

Sources include lib/risk-profile.ts and components/risk-entity-details-panel.tsx.
