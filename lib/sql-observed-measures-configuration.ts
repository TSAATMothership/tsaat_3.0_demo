import "server-only";
import { bundledObservedMeasuresConfiguration, normalizeObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import { executeSqlJson } from "@/lib/sql-server";

export async function loadObservedMeasuresConfiguration() {
  const payload = await executeSqlJson<unknown>(`
IF OBJECT_ID(N'tsaat.observed_measures_configuration', N'U') IS NULL
  SELECT N'null';
ELSE
  EXEC sp_executesql N'SELECT COALESCE(
    (SELECT TOP (1) [payload_json] FROM [tsaat].[observed_measures_configuration]
      ORDER BY [configuration_version] DESC), N''null'');';
`);
  return payload === null ? bundledObservedMeasuresConfiguration : normalizeObservedMeasuresConfiguration(payload);
}
