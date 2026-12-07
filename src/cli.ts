import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { checkTargets, parseTargets } from "./checker.ts";
import type { Target } from "./checker.ts";
import { buildReport, exitCodeFor, renderTable } from "./report.ts";

const USAGE = `fwdcheck - verify that a local forward reaches a remote service

usage: fwdcheck host:port [host:port ...] [options]

options:
  --timeout <seconds>   connect deadline per attempt (default: 2)
  --attempts <count>    retries per target before giving up (default: 1)
  --json                print the report as JSON
  -h, --help            show this message
`;

export interface CliOptions {
  targets: string[];
  timeoutMs: number;
  attempts: number;
  json: boolean;
  help: boolean;
}

export function parseCli(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      timeout: { type: "string", default: "2" },
      attempts: { type: "string", default: "1" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const timeout = Number(values.timeout);
  const attempts = Number(values.attempts);
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new Error("--timeout must be a positive number of seconds");
  }
  if (!Number.isInteger(attempts) || attempts < 1) {
    throw new Error("--attempts must be a positive integer");
  }
  return {
    targets: positionals,
    timeoutMs: Math.round(timeout * 1000),
    attempts,
    json: Boolean(values.json),
    help: Boolean(values.help),
  };
}

export async function run(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseCli(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }
  if (options.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  let targets: Target[];
  try {
    targets = parseTargets(options.targets);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }
  const results = await checkTargets(targets, options.timeoutMs, options.attempts);
  const report = buildReport(results, {
    timeoutMs: options.timeoutMs,
    attempts: options.attempts,
  });
  const text = options.json
    ? `${JSON.stringify(report, null, 2)}\n`
    : `${renderTable(report)}\n`;
  process.stdout.write(text);
  return exitCodeFor(report);
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
