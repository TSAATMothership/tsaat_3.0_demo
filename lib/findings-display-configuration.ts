import "server-only";
import definitions from "@/Database Schema/data/finding-definitions.json";
import { normalizeFindingDisplayConfiguration } from "@/lib/findings-config";

export async function loadFindingDisplayConfiguration() {
  return normalizeFindingDisplayConfiguration(definitions);
}
