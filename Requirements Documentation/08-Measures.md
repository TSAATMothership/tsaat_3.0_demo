# Goverance Measures

Risk profile SPI Compliance links open Security Posture Indicators with the selected assessment count filtered to at least one. This includes indicators with mixed outcomes. The selected network or ICT system, security domains and snapshot carry through.

Goverance Measures contains Key Performance Indicators (KPIs) and Security Posture Indicators (SPIs). These views use /measures with measuresTab=measures-kpi or measuresTab=measures-spi. The KPI explorer is the default. Existing measuresTab=summary bookmarks redirect to the KPI explorer with the same scope and snapshot.
## KPI and SPI explorers

KPI-1 checks for a recorded ICT system ATO number. KPI-2 checks the ICT system's recorded DIIS registration flag. Each system contributes one assessment per KPI. A direct system scope retains selected systems without assigned infrastructure. Network scope resolves systems through infrastructure in the selected networks, including shared system environment membership.

SPI definitions specify applicable CI types, configurable rules, parameters and result messages. Assessment results are compliant, non-compliant or unknown. A missing observation produces the configured evidence outcome. For example, OS currency remains unknown when a snapshot has no N-minus evidence for an applicable CI. CI type, scope and configured rule outcomes distinguish unavailable assessments from non-compliance.

The explorer tables show the ID and measure name together in the Indicator column. The tables support search, column filters and numeric sorting. Every measure starts expanded to show its definition, success measure, remediation actions, contacts and available CI breakdown. Select the indicator to collapse or reopen its details. ICT system and network counts open keyboard-accessible tables of the relevant scope.

The KPI and SPI tables scroll vertically inside the workspace with search and pagination visible where space permits. Short viewports use a scrollable section that keeps the controls and table reachable.

Both tables show Indicator, ICT Systems, Networks, Observed result, Compliance, Assessed and Reports. Assessed counts ICT system checks for KPIs and applicable CI assessments for SPIs. Saved outcome-count filters and risk-profile links still filter the indicators. Each active filter can be cleared in the table.

Each expanded SPI stacks Description, Remediation actions, Success measure and Who to contact on the left. The CI type breakdown appears on the right, moving below the contacts when the row is too narrow for two columns.

The breakdown shows Compliant, Non-compliant and Unknown counts. The Total row sums each outcome across all CI types. Select a count in a type row to open End Point Explorer for that CI type and outcome. Select a Total count to see the same outcome across all CI types. Both links open a new browser window or tab with the selected indicator, scope and snapshot. Existing KPI assessment links open in-scope endpoints associated with the matching systems. Export uses the same endpoint selection.

The KPI and SPI tables offer current and non-compliance-only reports using the selected scope and snapshot. The report endpoint returns an uncached JSON document job and the browser generates the PDF. Saved report links, including older trend report links, open the document-generation page with their scope and date. See the [document generation contract](../docs/client-document-generation.md).

## Configuration and snapshot evidence

Both builds use the same bundled catalogue under `Database Schema/data` through the application data facade. A deployment can supply a complete version 1 configuration with the fields `kpiDefinitions`, `spiDefinitions`, `severityDefinitions`, `priorityDefinitions` and `measuresSettings`. To print a starting payload from an installed source checkout, run:

~~~powershell
node --import tsx -e "const config = require('./lib/observed-measures-configuration.ts'); process.stdout.write(JSON.stringify(config.bundledObservedMeasuresPayload(), null, 2))"
~~~

SQL selects the latest revision inserted into `tsaat.observed_measures_configuration`. No-SQL reads `references/observed-measures-configuration.json` from the selected store. The app validates the structure before using either override. The same reviewed payload can be applied to both providers. Restore the previous SQL revision as a new row or restore the approved prior JSON file to roll back a configuration change. Current settings controls and the application access model still apply.

The eight bundled snapshots include their dated findings and OS currency evidence. For an existing installation, these observations come from the matching provider snapshot evidence. The current date and bundled sample observations cannot substitute for missing operational history. See [SQL and No-SQL data providers](../docs/data-providers.md) for the storage contract.
