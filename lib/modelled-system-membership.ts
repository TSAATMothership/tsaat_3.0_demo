import type { ICTSystem } from "@/lib/types";

/** CIs explicitly linked to a selected system through a modelled environment. */
export function modelledSystemMembership(systems: Pick<ICTSystem, "id" | "environments">[], systemIds: readonly string[]): Set<string> {
  const selectedSystems = new Set(systemIds);
  const assetIds = new Set<string>();
  for (const system of systems) {
    if (selectedSystems.has(system.id)) {
      for (const environment of system.environments) {
        for (const assetId of environment.assetIds) assetIds.add(assetId);
      }
    }
  }
  return assetIds;
}
