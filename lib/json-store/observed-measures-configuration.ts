import "server-only";
import { bundledObservedMeasuresConfiguration, normalizeObservedMeasuresConfiguration } from "@/lib/observed-measures-configuration";
import { reference } from "@/lib/json-store/references";

export async function loadObservedMeasuresConfiguration() {
  try {
    return normalizeObservedMeasuresConfiguration(await reference("observed-measures-configuration"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return bundledObservedMeasuresConfiguration;
    throw error;
  }
}
