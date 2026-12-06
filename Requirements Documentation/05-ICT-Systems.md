# ICT system scope in Risk Profile

Select ICT systems in the header to use the system perspective on the shared Risk Profile page. Saved Compliance Heatmap links open the profile with the original scope and snapshot. A selected network includes systems assigned to it and systems whose CIs have a recorded association with that network. The calculated counts use CIs with the selected recorded ICT system association. Network, system and CI Security Domains use their own stored values.

The profile uses the [Risk Profile layout and interactions](03-Networks.md), including the animated Quick Drill Throughs, posture doughnuts, findings charts, tool coverage radar and remediation priority breakdown. Findings, SPI, Shadow IT and Discovery Compliance links retain the selected ICT systems, managed networks, Security Domains and snapshot.

Open the Scope tab and use ICT system details on a row in the ICT Systems table. The [ICT System Details panel](06-ICT-System-Detail.md) shows ATO, DIIS and APP-ID and lets you switch between systems in scope. The `/systems` and former `/ict-system-risk-profile` bookmarks redirect to Risk Profile with the applied scope retained. The remediation PDF uses the applied header scope and resolved date.

Sources include lib/risk-profile.ts and components/risk-profile.tsx. The focused checks are in tests/risk-profile.test.ts.
