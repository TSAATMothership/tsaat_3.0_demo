# Network Risk Profile

The header network or ICT system selection, Security Domains and snapshot date constrain Network Risk Profile. The workspace includes Network Risk Profile, Network Explorer and Compliance Heatmap tabs. Under ICT system scope, the profile includes accepted network models that host matching CIs or have the selected system assigned. The unassigned network placeholder is excluded.

The summary covers recorded SPI compliance, discovery coverage, open finding severity and duration, and critical and high findings over time. The expanded trend includes 30-day, 90-day and 12-month windows. Days without open findings for a severity are gaps in that series. The time axis still covers the full selected window. Posture and coverage show doughnut charts with compliant, non-compliant and unknown counts and an explicit empty state. The discovery rate uses CIs with a required tool mapping. Missing evaluations count as unknown and CIs with no required tools are excluded from that rate. The same finding data supplies the linked register presets and remediation PDF.

Network Explorer is a searchable, scrollable and unpaginated table. Review presets and ordering expose severe findings, ageing findings, discovery gaps and missing SPI assessments. CSV includes all matching rows. Network names open the [Network Details panel](04-Network-Detail.md) in a new tab. CI, SPI, discovery and finding links preserve the date and Security Domains and open the matching filtered records in new tabs.

Compliance Heatmap displays enabled SPIs by device. It distinguishes compliant, non-compliant, unknown and inapplicable checks. It starts at 40-pixel squares and supports scaling, text search, result filters, keyboard cell navigation and CMDB drill-through. The configured severity order puts the highest applicable severity on the right.

The /networks bookmark redirects here with its header scope. The remediation PDF uses full header scope and includes prioritised findings, repeat actions and missing discovery tools for scoped servers.

Sources include lib/risk-profile.ts, components/risk-profile.tsx and components/compliance-heatmap.tsx. The focused model and scope checks are in tests/risk-profile.test.ts and tests/compliance-heatmap.test.ts.
