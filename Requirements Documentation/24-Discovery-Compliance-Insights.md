# Discovery Compliance Insights

Open **Discovery Compliance Insights** under Governance Insights at `/governance/discovery-compliance-insights`. Choose a managed network or ICT system in the header. The briefing uses the applied security domains and the resolved snapshot throughout. The former `/governance/discovery-insights` bookmark still shows the retirement notice.

## Reading the briefing

The hero illustration shows discovery tools sending evidence to a CI record, including an incomplete check. The animation plays once and respects reduced-motion preferences. Actual detected and missing check counts appear in the Discovery tool gaps chapter.

- **Missing inventory evidence.** Review gaps in discovery source and date, IP address, environment and ICT system assignment. These counts use the matching Discovery Compliance Explorer column filters. A CI can appear in several gaps, so each count describes one field.
- **CI assessment.** The same status values as Discovery Compliance Explorer distinguish CIs meeting requirements, CIs with coverage gaps, CIs with unknown evidence, and CIs with no required tool mapping. Unknown means a tool applies and assessment evidence is unavailable. Not applicable means no tool is required for that CI.
- **Discovery tool checks.** Read the detected and missing required checks together with the applicable total. A CI can contribute one check per required tool. Coverage is N/A with no applicable checks. The missing-check total includes required checks for which assessment evidence is missing. Each tool shows missing detections and has a separate link for confirmed gaps when matching assessed CIs exist.

## Drill-through and workspace behavior

Evidence links retain the applied network or system, security domains and resolved snapshot. Follow the related Explorer or Discovery Tool Coverage link for detailed records and their existing exports. Links respect active persona preferences. All sections includes the briefing. Existing explicit persona selections keep their saved page list.

The briefing shares the Governance masthead, narrow layouts and workspace height. A selected scope with no records shows explicit empty evidence. An unavailable read shows Retry with the selected scope retained. With no applied network or system, the workspace uses the standard scope notice.

## Data contract

The briefing reads the existing scoped discovery projections and configurable tool-applicability rules through the shared data facade. SQL and No-SQL use the same briefing and links. Existing stores require no change. See [Discovery Compliance and Tool Coverage](07-Discovery.md).
