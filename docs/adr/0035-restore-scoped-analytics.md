# ADR 0035 - Restore selected analytics through shared evidence

Accepted 2026-12-03. Amends the active feature scope of [ADR 0029](0029-retire-analytics-features.md).

Inventory v2 removed the old analytics schema and snapshot fields. Replaying the historical schema would reintroduce unrelated retired features and require rebuilding existing stores. Restoring screens from inventory alone would lose historical findings and leave applicable OS evidence unavailable even in the sample workspace.

Restore the selected risk, measures, findings and discovery views on the current inventory. Keep analytics inputs additive and versioned in both providers. Preserve the original findings and OS measurement values for the eight matching sample snapshots. The shared evaluator computes applicable indicators from the selected snapshot and measure catalogue. The shared provider facade owns storage selection. Existing v2 data stays readable and analytics with missing source observations show unknown or empty results.

Coverage remains part of the Discovery route for bookmarks and moves to Observed Measures in the sidebar. Existing persona permissions keep their meaning. The standard worker and local packages handle documents without expanding the offline dependency set.

See [analytics storage](../observed-analytics-storage.md) and the [solution design index](../../Requirements%20Documentation/TSAAT-Solution-Design-Index.md).
