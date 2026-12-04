# Network Details panel

Select Network details in the Network Risk Profile header to open the panel. When several networks are in scope, the Network selector lists them alphabetically and shows one network at a time. Switching networks keeps the header scope and snapshot. Opening the panel from the header starts with the first network in the list. A link from ICT system details opens the panel with the linked network, Security Domains and snapshot. Legacy /networks/[networkId] bookmarks open the same details panel.

The panel shows the description, owner, support email, service catalogue, ATO, DIIS, related ICT systems and a footprint grouped by canonical CI type. Missing contact and identifier values are shown explicitly. Related systems come from declared, assigned and recorded CI relationships within scope. Selecting a related system opens its details in a new tab with the same Security Domains and snapshot.

The native dialog supports Close and Escape. Closing returns focus to the Network details button, or to the profile tab if that button is unavailable. Detail access follows the existing persona popup preference. The report and CI calculations use the existing snapshot provider facades.

Sources include lib/risk-profile.ts and components/risk-entity-details-panel.tsx.
