# Personas

All sections includes Risk Profile, measures, discovery coverage and compliance, and Findings Register. Existing persona selections and saved permissions remain authoritative. A saved persona only shows restored pages and popup actions if its definition includes their IDs.

Personas are shared navigation preferences, not authentication or authorization. The header Persona selector uses the active SQL or JSON catalogue; Menu and the Settings configuration viewers are retired. All sections enables every active workspace; direct page/API/export access remains available. Scope, security domain and selected snapshot are independent.

The browser stores only the selected stable persona ID. Stored names and ordering drive the selector. Removal of a selected ID resets to All sections. Refresh/focus reload settings except during a modal; failed loads preserve the last configuration, expose Retry and allow recovery. Empty catalogues and explicit empty permissions stay empty.

## Storage and permissions

Payload schema version 3 contains updatedAt and ordered personas with id, label, sections, pages and popups. IDs, unique labels, supported permissions and duplicates are validated. Unicode/literal punctuation round-trip through both providers. The shared bootstrap catalogue retains five named roles, including Life Cycle Management and Business Reporting as role labels, with retained permissions and the inactive compatibility value described below.

Installed Software Dashboard is absent from the active page catalogue. Its old `discovery-software-insights` value remains accepted and preserved as inactive SQL/JSON compatibility data, with no page or navigation permission. This avoids rewriting existing settings or changing legacy upgrade results; no replacement permission is granted. The catalogue includes CMDB and restored analytics popup permissions. The parser filters IDs for features that remain retired; unrelated unknown IDs and duplicates still fail validation. Risk Profile uses the existing `network-risk-profile` page ID. A saved grant to either former risk profile becomes a grant to the shared page when settings are read. A persona with neither grant stays without that page. Network and ICT system details keep their separate popup permissions. Discovery Compliance Insights and Modelling Insights use the page IDs `governance-discovery-compliance-insights` and `governance-modelling-insights` under Governance Insights. All sections includes both briefings. Saved page selections retain their existing entries.

SQL stores complete revisions in tsaat.persona_settings_version; JSON storage v2 uses settings/personas.json and history. Maintenance writes retain optimistic timestamps, transaction/writer-lock protection and atomic publication. Public PUT returns 405 with Allow: GET before parsing or writing. GET uses the provider facade and sanitized errors, with no caching.

## Upgrade and recovery

Follow [inventory v2 upgrade](feature-retirement.md): SQL 033 and the JSON migration prune retired IDs from every saved revision while preserving IDs, labels, order, timestamps and retained selections. The parser still supports valid legacy payload versions in memory. Reads and builds do not publish settings revisions. Controlled later changes must validate the whole payload, use backup/revision safeguards and a new UTC updatedAt; changing bootstrap JSON does not update installed settings.

Restore the matching pre-upgrade application and complete database/store backup for rollback. Browser selection is separate and can be reset to All sections. See [Menu/Settings removal](adr/0033-remove-menu-and-settings.md), [read-only decision](adr/0028-read-only-settings.md) and [retirement decision](adr/0029-retire-analytics-features.md).

## Validation

Parser/provider tests cover dynamic catalogues, legacy permissions, empty selections, errors, concurrency, UTF-8 and revision history. Compiled smoke checks exercise header keyboard/mobile selection, reload, empty/deleted catalogues, error/retry recovery and read-only API behavior. Real SQL persona parity requires an explicitly disposable TSAAT_PersonaParity_* or TSAAT_EvidenceParity_* database; select TSAAT_PERSONA_PARITY_SERVER and TSAAT_PERSONA_PARITY_DATABASE before running tests/personas-sql-parity.test.ts. Strict TLS is default. Test-only trust/SSL overrides require explicit selection and never modify saved application policy. A skip is not parity evidence.
