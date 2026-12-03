export function csvCell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^[\x00-\x20]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
