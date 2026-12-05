/** ByteSize.java: 659 B, 271.3 KB, 4.2 MB, 1.5 GB. One decimal from KB up. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${Math.floor(bytes)} B`;
  let value = bytes / 1024;
  if (value < 1024) return `${one(value)} KB`;
  value /= 1024;
  if (value < 1024) return `${one(value)} MB`;
  return `${one(value / 1024)} GB`;
}

function one(value: number): string {
  return value.toFixed(1);
}
