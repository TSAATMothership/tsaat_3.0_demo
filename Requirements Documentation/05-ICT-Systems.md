# ICT System Risk Profile

ICT System Risk Profile includes profile, ICT System Explorer and Compliance Heatmap tabs. A selected network includes systems assigned to it and systems whose CIs have a recorded association with that network. The calculated counts use CIs with the selected recorded ICT system association. Network, system and CI Security Domains use their own stored values.

The summary, critical and high finding trend, discovery coverage treatment and heatmap follow the [Network Risk Profile contract](03-Networks.md). The ICT System Explorer adds ATO, DIIS and APP-ID after its risk fields. APP-ID comes from the recorded ICT system model. Searching, filtering, review presets and ordering update the table and its CSV. CI, SPI, discovery and finding drill-throughs retain the active selection and snapshot.

Selecting a system name opens the [ICT System Details panel](06-ICT-System-Detail.md) in a new tab. The /systems bookmark redirects here with its scope. The remediation PDF uses the applied header and resolved date.

Sources include lib/risk-profile.ts, components/risk-profile.tsx and components/compliance-heatmap.tsx. The focused checks are in tests/risk-profile.test.ts and tests/compliance-heatmap.test.ts.
