# Observed Measures

Risk profile SPI Compliance links open Security Posture Indicators with the selected assessment count filtered to at least one. This includes indicators with mixed outcomes. The selected network or ICT system, security domains and snapshot carry through.

Observed Measures contains Measures Summary, Key Performance Indicators (KPIs), Security Posture Indicators (SPIs) and Discovery Tool Coverage. The first three use `/measures` with `measuresTab=summary`, `measuresTab=measures-kpi` or `measuresTab=measures-spi`. Discovery Tool Coverage uses the preserved `/discovery-coverage` route. All four use the network or ICT system, security domain and snapshot selected in the header.

## Measures Summary

The summary shows KPI performance, SPI security posture, open findings by severity, findings by duration and configured priority focus. The overall compliance bars include every applicable assessment. A scope without assessments shows N/A. Review tables surface indicators with non-compliant or unknown results and link to the corresponding filtered indicator lists. Finding links open the register with the same scope and snapshot.

## KPI and SPI explorers

KPI-1 checks for a recorded ICT system ATO number. KPI-2 checks the ICT system's recorded DIIS registration flag. Each system contributes one assessment per KPI. A direct system scope retains selected systems without assigned infrastructure. Network scope resolves systems through infrastructure in the selected networks, including shared system environment membership.

SPI definitions specify applicable CI types, configurable rules, parameters and result messages. Assessment results are compliant, non-compliant or unknown. A missing observation produces the configured evidence outcome. For example, OS currency remains unknown when a snapshot has no N-minus evidence for an applicable CI. CI type, scope and configured rule outcomes distinguish unavailable assessments from non-compliance.

The explorer tables support search, column filters and numeric sorting. Expanding a measure shows its definition, success measure, remediation actions, contacts and available CI breakdown. ICT system and network counts open keyboard-accessible tables of the relevant scope.

Current reports, non-compliance-only reports and report trends use the same source data and definitions. Trend reports include available snapshots through the selected date. The report endpoint returns an uncached JSON document job and the browser generates the PDF. Opening a saved report endpoint navigates to the document-generation page with its scope and date. See the [document generation contract](../docs/client-document-generation.md).

## Configuration and snapshot evidence

Both builds use the same bundled catalogue under `Database Schema/data` through the application data facade. A deployment can supply a complete version 1 configuration with the fields `kpiDefinitions`, `spiDefinitions`, `severityDefinitions`, `priorityDefinitions` and `measuresSettings`. To print a starting payload from an installed source checkout, run:

~~~powershell
node --import tsx -e "const config = require('./lib/observed-measures-configuration.ts'); process.stdout.write(JSON.stringify(config.bundledObservedMeasuresPayload(), null, 2))"
~~~

SQL selects the latest revision inserted into `tsaat.observed_measures_configuration`. No-SQL reads `references/observed-measures-configuration.json` from the selected store. The app validates the structure before using either override. The same reviewed payload can be applied to both providers. Restore the previous SQL revision as a new row or restore the approved prior JSON file to roll back a configuration change. Current settings controls and the application access model still apply.

The eight bundled snapshots include their dated findings and OS currency evidence. For an existing installation, these observations come from the matching provider snapshot evidence. The current date and bundled sample observations cannot substitute for missing operational history. See [SQL and No-SQL data providers](../docs/data-providers.md) for the storage contract.
