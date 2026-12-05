import type { CheckResult, CheckStatus } from "./checker.ts";

export interface ReportEntry {
  target: string;
  status: CheckStatus;
  rttMs: number | null;
  detail: string;
}

export interface Report {
  schema: "fwdcheck.report/1";
  generatedAt: string;
  timeoutMs: number;
  attempts: number;
  reachable: boolean;
  entries: ReportEntry[];
}

export interface ReportOptions {
  timeoutMs: number;
  attempts: number;
  now?: Date;
}

export function buildReport(results: CheckResult[], options: ReportOptions): Report {
  const entries: ReportEntry[] = results.map((result) => ({
    target: result.target.label,
    status: result.status,
    rttMs: result.rttMs,
    detail: result.detail,
  }));
  return {
    schema: "fwdcheck.report/1",
    generatedAt: (options.now ?? new Date()).toISOString(),
    timeoutMs: options.timeoutMs,
    attempts: options.attempts,
    reachable: entries.every((entry) => entry.status === "open"),
    entries,
  };
}

export function exitCodeFor(report: Report): number {
  if (report.entries.length === 0) {
    return 2;
  }
  const open = report.entries.filter((entry) => entry.status === "open").length;
  if (open === report.entries.length) {
    return 0;
  }
  return open === 0 ? 2 : 1;
}

function pad(value: string, width: number): string {
  return value.length >= width ? value : value + " ".repeat(width - value.length);
}

export function renderTable(report: Report): string {
  const header = ["TARGET", "STATUS", "RTT", "DETAIL"];
  const rows = report.entries.map((entry) => [
    entry.target,
    entry.status,
    entry.rttMs === null ? "-" : `${entry.rttMs.toFixed(2)} ms`,
    entry.detail,
  ]);
  const widths = header.map((cell, index) =>
    Math.max(cell.length, ...rows.map((row) => row[index].length)),
  );
  const line = (cells: string[]): string =>
    cells
      .map((cell, index) => pad(cell, widths[index]))
      .join("  ")
      .trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}
