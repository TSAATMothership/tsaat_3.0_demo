# Modelling Insights

Open **Modelling Insights** under Governance Insights at `/governance/modelling-insights`. Apply a managed network, ICT system, mission service or business service scope, security domains and a snapshot in the header. The briefing uses the same scoped model as Topology Explorer and shows the resolved snapshot.

## Read the modelling evidence

The hero illustrates connected and incomplete model relationships. The animation plays once and respects reduced-motion preferences. Recorded Modelled and Not modelled counts appear in the Networks and ICT systems chapter.

- **CI membership.** The coverage graphic distinguishes CIs with recorded network and ICT system membership, network membership only, ICT system membership only and no visible membership. Each CI appears in one category. A network-only CI may be appropriate for its role. Review individual records before treating a missing link as a defect.
- **Managed networks and ICT systems.** Compare the saved Modelled and Not modelled statuses for networks and ICT systems. Each entry also shows its direct member CIs and visible hosting, hierarchy or service relationships. The saved status and the visible links are separate evidence. An ICT system selected without a real hosting network can still show its saved status, with no Topology drill-through when a node is unavailable. A network or system with no visible member CIs may still have a recorded model relationship.
- **CI gaps.** Use the gap inventory to identify CIs missing one or both membership types. Open an individual CI, network or system in Topology Explorer's Dependencies view to inspect its evidence. Links retain header scope, security domains and the resolved snapshot.

Membership can be recorded directly against a CI or through a recorded ICT system environment. The briefing uses model relationships already shown in Topology. ARP observations and endpoint-to-endpoint communication do not count as membership. An empty category or a missing link describes the evidence visible at the selected scope and snapshot. Check scope before assessing completeness, particularly when the security-domain filter hides a related network or system.

In the 5 December 2026 sample, select **Sample Print Service** under Business Service to see a printer with an ICT system link and missing managed network membership. Select **Disabled Reference Network** or **Sample Reserve Logistics System** to see a model with zero recorded CI memberships. Across the whole sample, 80 of 1,602 CIs (4.99%) have neither membership and fall outside entity-scoped views. Two of 100 managed network and ICT system records (2%) have zero linked CIs. Seventeen of 85 ICT systems (20%) have neither a mission service nor a business service association. [Shared sample evidence](../docs/sample-evidence.md)

## Workspace and data contract

The briefing shares the Governance masthead and workspace layout. Its page action opens Topology Explorer. All sections includes Modelling Insights. Saved persona selections retain their existing page access, and drill-throughs follow the active persona. The workspace shows the standard scope notice before selection, an empty state for a scope without evidence and a scoped Retry when evidence cannot load.

Both providers supply the existing Topology evidence through the shared data facade. The briefing summarizes that evidence using the same recorded membership and relationship definitions. See [Topology Explorer](20-Topology-Explorer.md) for relationship labels, scope and drill-through behavior.
