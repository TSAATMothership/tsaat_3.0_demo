# Restored analytics storage

The Network and ICT System Risk Profiles, Observed Measures and Findings Register use inventory storage v2 plus optional versioned analytics data. Discovery Tool Coverage and Discovery Compliance Explorer use the existing discovery rules and dated inventory. Both builds use the shared data facade. The shared TypeScript measure evaluator uses the selected snapshot, independent security-domain filter and the configured KPI/SPI catalogue.

Fresh setup consumes the same eight reviewed snapshots from 19 September through 7 November 2026. Each source snapshot contains an `observedEvidence` object with version 1, the snapshot date, the original scoped findings and per-CI OS evidence (`nMinus` and `currentSupportedMajor`). The source finding records retain IDs, evidence, raw classifications, workflow and opening/closure dates. The [synthetic sample exercise](sample-evidence.md) contributes dated workstation findings, modelled systems and corresponding KPI evidence. A fresh guarded SQL demo database and a separate JSON sample directory consume this bundle. The SQL sample import preserves absent ICT system ATO numbers and DIIS IDs, matching the JSON fixture. This allows explicit registration gaps to remain visible in the KPI results. Existing stores retain their own inventory and settings. The audit verifies dated rows, distinct IDs and matching asset/network/system/environment references. Retained inventory fields and their observation dates are preserved. An applicable control with missing OS evidence remains Unknown.

## SQL upgrade

An existing inventory-v2 database can operate with the bundled measure configuration and empty findings. To add support for stored configuration and recovered records, stop writers, select the exact database, take a native `COPY_ONLY, CHECKSUM` backup and run `RESTORE VERIFYONLY`. Keep the pre-upgrade app and backup available. Confirm the selected database is at storage version 2 before applying the additive [034 migration](../Database%20Schema/migrations/034_restore_observed_analytics.sql). Use existing credentials and transport options.

For example, with Windows authentication and the selected server's configured transport options:

~~~powershell
sqlcmd -S "YourSelectedServer" -d "YourSelectedDatabase" -E -b -Q "SELECT DB_NAME(), [version] FROM tsaat.storage_schema_version;"
sqlcmd -S "YourSelectedServer" -d "YourSelectedDatabase" -E -b -i "Database Schema/migrations/034_restore_observed_analytics.sql"
~~~

034 is transactional and repeat-safe. It adds `tsaat.observed_measures_configuration` and `tsaat.snapshot_analytics_evidence`, with the latter keyed to `tsaat.dataset_snapshot.snapshot_id`. Verify the table permissions for the application login using the existing grant model. Review a version-1 payload against the exact selected inventory snapshot before inserting it in a transaction as `payload_json`. Recover historical evidence from a verified source such as the pre-retirement backup. Use the published type and audit helper in [snapshot observed evidence](../lib/snapshot-observed-evidence.mjs). Leave missing historical records absent. The [sample loader](../Database%20Schema/loaders/load-data.sql) supplies these rows only during guarded fresh setup; the [sample append command](sample-evidence.md) adds evidence only for new sample dates.

## JSON upgrade

Stop all processes using the selected v2 store and take a complete backup to a new directory outside it. Existing JSON stores continue to load without edits. To recover history explicitly, resolve the matching snapshot ID and file through `store.json`. Use the same version-1 payload as SQL, validate it against that exact snapshot, and publish it as `analytics/<snapshot-id>.json`. Use a staged same-volume file and rename it into the selected store. When the manifest contains `observedEvidenceFile`, that file is the current revision; preserve it and publish a reviewed replacement through a backed-up manifest update.

The following preview validates a candidate against the matching inventory JSON without making changes:

~~~powershell
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {auditSnapshotObservedEvidence} from './lib/snapshot-observed-evidence.mjs'; const read=p=>JSON.parse(readFileSync(p,'utf8').replace(/^?/,'')); const evidence=auditSnapshotObservedEvidence(read(process.argv[1]),read(process.argv[2])); console.log(evidence.snapshotDate,evidence.findings.length,Object.keys(evidence.operatingSystems).length);" "D:VerifiedBackupobserved-evidence.json" "D:TSAATstoresnapshotsweek-08.json"
~~~

Fresh setup writes paired sidecars from the bundled source. The guarded population workflow can also import `snapshot_analytics_evidence` from a reviewed SQL export alongside the required inventory tables. It validates the asset and date mappings, takes a backup, stages the new files and publishes one manifest revision. Existing dates remain unchanged during sample append. Builds do not initialize reserved data for an existing store.

## Configurable definitions and recovery

The Findings Register projects Open Timestamp and Close Timestamp from the version-1 `timestamp` and `closedTimestamp` fields. Its duration calculation is shared by both providers. Existing SQL and JSON stores already contain those fields and continue to use the same payload version.

Use the [measure configuration contract](../Requirements%20Documentation/08-Measures.md) to prepare and validate equivalent overrides. SQL adds a new configuration revision; No-SQL uses `references/observed-measures-configuration.json` in the selected store. A missing override uses the common catalogue. An invalid published override produces a load error so it can be corrected explicitly.

After any upgrade, compare the same network/system/domain selections on several historical dates. Verify KPI/SPI values, discovery compliance, and open/closed finding IDs, classifications and affected CIs. If recovery is needed, stop writers and restore the complete verified backup and matching pre-upgrade app. Keep any staged JSON data or failed database copy for diagnosis. See the [SDLC gate](sdlc.md) and [historical retirement recovery](feature-retirement.md).
