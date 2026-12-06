# Shared sample evidence

The committed `tsaat-aligned-evidence-v1` bundle contains twelve weekly snapshots from 19 September through 5 December 2026 and a supplemental capture on 3 December. `data/current.json` equals `week-13.json`. Fresh SQL and No-SQL setup use the same records and snapshot IDs. The audit requires at least four complete weeks, valid observation dates, applicable attributes and deliberate unknown or inapplicable states.

The 5 December capture includes these modelling gaps across the whole snapshot.

- **CIs with neither model link.** 80 of 1,602 CIs (4.99%, the nearest whole-CI count to 5%) have neither a managed network nor an ICT system link. They include `prd-demo-no-model` and additional sample printers, storage appliances and consoles. They use the `net-unassigned` storage placeholder and remain outside entity-scoped views until they have a matching model link. The capture also retains CIs with network membership only and `prd-demo-no-network`, which links to `sys-21` and is visible in the **Sample Print Service** business service scope.
- **Models with zero CI memberships.** Two of 100 records (2%) have zero recorded CI memberships across 15 real managed networks and 85 ICT systems. The examples are **Disabled Reference Network** (`net-disabled-reference`) and **Sample Reserve Logistics System** (`sys-demo-ratios-18`). Network membership can be recorded on the CI or in the managed network's declared membership. ICT system membership can be recorded on the CI or through a system environment.
- **ICT systems with neither service association.** 17 of 85 ICT systems (20%) have neither a mission service nor a business service association. The other 68 have both. Seven of the systems without service associations are marked Modelled and assigned to managed networks, including `sys-demo-kpi-net-new-1`.

The original Risk Profile trend exercise reconstructs 90 daily points from 5 September through 3 December 2026 in network scope. Synthetic critical and high findings open and close in overlapping groups based on their network and ICT system. Older published snapshots retain their recorded findings. The SPI-6 production workstation exercise runs from 19 September through 5 December. The 5 December capture covers all ten SPIs on applicable CIs and supplies evidence for 14 networks and 45 ICT systems marked Modelled. ATO and DIIS gaps are intentional sample outcomes. [Restored analytics evidence](observed-analytics-storage.md)

Run `npm run evidence:check` to audit both providers' common source. Preview the earlier synthetic risk captures through 3 December with `node --import tsx scripts/extend-synthetic-findings.ts`. Its `--apply` option regenerates those captures and preserves a later `data/current.json`. Preview the 5 December modelling fixture with `node --import tsx scripts/add-sample-modelling-gaps.ts`. Pass `--apply` to write the latest snapshot and its `data/current.json` copy. The audit checks the three latest modelling gap proportions, applicable SPIs, finding scopes and dates, and modelled KPI subjects.

For an existing demo store, preview and append the 5 December capture with the paired commands below. JSON takes a full backup and publishes a new manifest. SQL takes and verifies a native backup before importing in a transaction. Both preserve existing snapshots and settings. Stop writers before restoring either provider from its backup.

~~~powershell
node scripts/append-sample-evidence.mjs --target "C:/TSAAT/NoSQL/data"
node scripts/append-sample-evidence.mjs --target "C:/TSAAT/NoSQL/data" --apply --demo
powershell -File scripts/append-sample-evidence.ps1 -ServerInstance "tcp:localhost,14333" -DatabaseName "TSAAT_EvidenceParity_Demo"
powershell -File scripts/append-sample-evidence.ps1 -ServerInstance "tcp:localhost,14333" -DatabaseName "TSAAT_EvidenceParity_Demo" -Apply -SampleDatabaseAcknowledgement "TSAAT_EvidenceParity_Demo"
~~~

Use the append commands only for explicitly selected sample stores. See [paired upgrade and recovery](feature-retirement.md) for v1 stores and [data providers](data-providers.md) for storage contracts. Run `tests/observed-evidence-parity.test.ts` with an explicitly disposable SQL database and isolated absolute `TSAAT_JSON_DATA_DIR` to compare findings, risk trend points, KPIs, SPIs and Discovery Compliance across the same dates and scopes.

For a paired demo update, save the SQL append result with `-ReportPath <file>` and pass that file to the No-SQL preview and apply commands with `--sql-catalogue <file>`. The JSON append uses the SQL snapshot IDs and checks the IDs of dates already present in both stores.

The paired append publishes dates that are missing from a demo store. If the store already contains the 5 December capture, initialize a separate disposable demo store from the current bundle to inspect the expanded sample.
