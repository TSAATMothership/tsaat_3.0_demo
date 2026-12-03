function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseSnapshotObservedEvidence(value, snapshotDate) {
  if (!isObject(value) || value.version !== 1 || !isDateKey(value.snapshotDate) ||
      (snapshotDate && snapshotDate !== value.snapshotDate) || !Array.isArray(value.findings) ||
      !isObject(value.operatingSystems)) throw new Error("Invalid observed evidence snapshot.");
  const ids = new Set();
  for (const item of value.findings) {
    const opened = Date.parse(item?.timestamp);
    const closed = Date.parse(item?.closedTimestamp);
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        !Number.isSafeInteger(item.spiId) || item.spiId < 1 ||
        !Number.isSafeInteger(item.priorityRank) || item.priorityRank < 1 ||
        typeof item.severity !== "string" || typeof item.title !== "string" ||
        typeof item.recommendedAction !== "string" ||
        !["Compliant", "Non-compliant", "Unknown"].includes(item.complianceStatus) ||
        !isObject(item.scope) || typeof item.scope.assetId !== "string" || typeof item.scope.networkId !== "string" ||
        !(item.scope.systemId === null || typeof item.scope.systemId === "string") ||
        ![null, "Production", "Development", "UAT", "Test"].includes(item.scope.environmentType) ||
        !isObject(item.evidence) || !Object.values(item.evidence).every(entry =>
          entry === null || ["string", "number", "boolean"].includes(typeof entry)) ||
        !["open", "closed"].includes(item.status) || !Number.isFinite(opened) ||
        new Date(opened).toISOString().slice(0, 10) > value.snapshotDate ||
        (item.closedTimestamp != null &&
          (!Number.isFinite(closed) || closed < opened || new Date(closed).toISOString().slice(0, 10) > value.snapshotDate)) ||
        (item.status === "closed") !== (item.closedTimestamp != null)) {
      throw new Error("Invalid finding evidence in snapshot " + value.snapshotDate + ".");
    }
    ids.add(item.id);
  }
  for (const evidence of Object.values(value.operatingSystems)) {
    if (!isObject(evidence) || ![evidence.nMinus, evidence.currentSupportedMajor].every(field =>
      field === null || Number.isSafeInteger(field))) throw new Error("Invalid operating system measure evidence.");
  }
  return value;
}

export function auditSnapshotObservedEvidence(value, dataset) {
  const evidence = parseSnapshotObservedEvidence(value, dataset.snapshotDate);
  const assets = new Map(dataset.assets.map(asset => [asset.id, asset]));
  for (const { scope } of evidence.findings) {
    const asset = assets.get(scope.assetId);
    if (!asset || scope.networkId !== asset.networkId || scope.systemId !== (asset.systemContext?.systemId ?? null) ||
        scope.environmentType !== (asset.systemContext?.environmentType ?? null)) {
      throw new Error("Finding scope differs from inventory for CI " + scope.assetId + ".");
    }
  }
  for (const id of Object.keys(evidence.operatingSystems)) {
    if (!assets.get(id)?.operatingSystem) throw new Error("Operating system evidence has no matching operating system for CI " + id + ".");
  }
  return evidence;
}
