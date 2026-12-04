# ICT System Risk Profile

ICT System Risk Profile includes Profile, Remediation Priorities and Compliance Heatmap tabs. A selected network includes systems assigned to it and systems whose CIs have a recorded association with that network. The calculated counts use CIs with the selected recorded ICT system association. Network, system and CI Security Domains use their own stored values.

The profile uses the [Network Risk Profile layout and interactions](03-Networks.md), including the animated Quick Drill Throughs, posture doughnuts, findings charts, tool coverage radar, heatmap and remediation priority breakdown. Findings, SPI, Shadow IT and Discovery Compliance links retain the selected ICT systems, managed networks, Security Domains and snapshot.

Use ICT system details in the profile header to open the [ICT System Details panel](06-ICT-System-Detail.md) and switch between systems in scope. The panel shows ATO, DIIS and APP-ID for the selected system. The /systems bookmark redirects here with its scope. The remediation PDF uses the applied header and resolved date.

Sources include lib/risk-profile.ts, components/risk-profile.tsx and components/compliance-heatmap.tsx. The focused checks are in tests/risk-profile.test.ts and tests/compliance-heatmap.test.ts.
