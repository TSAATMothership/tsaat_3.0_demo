# Shared sample evidence

The committed `tsaat-aligned-evidence-v1` bundle contains eleven weekly snapshots from 19 September through 28 November 2026 and a supplemental capture on 3 December. `data/current.json` equals `week-12.json`. Fresh SQL and No-SQL setup use the same records and snapshot IDs. The audit requires at least four complete weeks, valid observation dates, applicable attributes and deliberate unknown or inapplicable states.

The latest Network Risk Profile reconstructs 90 daily points from 5 September through 3 December 2026. Synthetic critical and high findings open and close in overlapping groups based on their network and ICT system. Older published snapshots retain their recorded findings. The SPI-6 production workstation exercise runs from 19 September through 3 December. The bundle covers all ten SPIs on applicable CIs and supplies ATO and DIIS evidence for 12 modelled networks and 27 modelled ICT systems. ATO and DIIS gaps are intentional sample outcomes. See [restored analytics evidence](observed-analytics-storage.md).

Run `npm run evidence:check` to audit both providers' common source. Preview the four added captures with `node --import tsx scripts/extend-synthetic-findings.ts`. Pass `--apply` to generate the bundled files deterministically from the 7 November snapshot. The guard checks applicable SPIs, finding scopes and dates, and modelled KPI subjects.

For an existing demo store, preview and apply the additions with the paired commands below. JSON takes a full backup and publishes a new manifest. SQL takes and verifies a native backup before importing in a transaction. Both preserve existing snapshots. Stop writers before restoring either provider from its backup.

~~~powershell
node scripts/append-sample-evidence.mjs --target "C:/TSAAT/NoSQL/data"
node scripts/append-sample-evidence.mjs --target "C:/TSAAT/NoSQL/data" --apply --demo
powershell -File scripts/append-sample-evidence.ps1 -ServerInstance "tcp:localhost,14333" -DatabaseName "TSAAT_EvidenceParity_Demo"
powershell -File scripts/append-sample-evidence.ps1 -ServerInstance "tcp:localhost,14333" -DatabaseName "TSAAT_EvidenceParity_Demo" -Apply -SampleDatabaseAcknowledgement "TSAAT_EvidenceParity_Demo"
~~~

Use the append commands only for explicitly selected sample stores. See [paired upgrade and recovery](feature-retirement.md) for v1 stores and [data providers](data-providers.md) for storage contracts. Run `tests/observed-evidence-parity.test.ts` with an explicitly disposable SQL database and isolated absolute `TSAAT_JSON_DATA_DIR` to compare findings, risk trend points, KPIs, SPIs and Discovery Compliance across the same dates and scopes.
