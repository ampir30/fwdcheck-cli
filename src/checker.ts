export type CheckStatus = "open" | "timeout" | "refused" | "unresolved";

export interface Target {
  host: string;
  port: number;
  label: string;
}

const TARGET_PATTERN = /^(?:\[([0-9a-fA-F:]+)\]|([^:\s]+)):(\d{1,5})$/;

export function parseTarget(raw: string): Target {
  const text = raw.trim();
  const match = TARGET_PATTERN.exec(text);
  if (match === null) {
    throw new Error(`expected host:port, received "${raw}"`);
  }
  const host = match[1] ?? match[2] ?? "";
  const port = Number(match[3]);
  if (host.length === 0) {
    throw new Error(`missing host in "${raw}"`);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`port out of range in "${raw}"`);
  }
  return { host, port, label: text };
}

export function parseTargets(raw: string[]): Target[] {
  if (raw.length === 0) {
    throw new Error("at least one host:port target is required");
  }
  return raw.map(parseTarget);
}
