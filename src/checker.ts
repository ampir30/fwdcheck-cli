import net from "node:net";

export type CheckStatus = "open" | "timeout" | "refused" | "unresolved";

export interface Target {
  host: string;
  port: number;
  label: string;
}

export interface CheckResult {
  target: Target;
  status: CheckStatus;
  rttMs: number | null;
  detail: string;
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

function classify(code: string): CheckStatus {
  if (code === "ECONNREFUSED") {
    return "refused";
  }
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return "unresolved";
  }
  return "timeout";
}

export function checkForward(target: Target, timeoutMs: number): Promise<CheckResult> {
  return new Promise((resolve) => {
    const started = performance.now();
    let settled = false;
    const socket = net.connect({ host: target.host, port: target.port });

    const finish = (status: CheckStatus, detail: string): void => {
      if (settled) {
        return;
      }
      settled = true;
      const elapsed = performance.now() - started;
      socket.destroy();
      resolve({
        target,
        status,
        rttMs: status === "open" ? Math.round(elapsed * 100) / 100 : null,
        detail,
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => {
      finish("open", `connected to ${target.host}:${target.port}`);
    });
    socket.once("timeout", () => {
      finish("timeout", `no answer within ${timeoutMs} ms`);
    });
    socket.once("error", (error: { code?: string; message?: string }) => {
      const code = error.code ?? "EUNKNOWN";
      finish(classify(code), `${code}: ${error.message ?? "connect failed"}`);
    });
  });
}

export async function checkTargets(
  targets: Target[],
  timeoutMs: number,
  attempts: number,
): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const target of targets) {
    let last: CheckResult | null = null;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      last = await checkForward(target, timeoutMs);
      if (last.status === "open") {
        break;
      }
    }
    if (last !== null) {
      results.push(last);
    }
  }
  return results;
}
