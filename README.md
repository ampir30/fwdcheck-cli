# fwdcheck-cli

A small TypeScript CLI that opens a TCP connection to a forwarded port and
reports whether the tunnel actually reaches the remote service, together with
a round-trip time in milliseconds. Useful when an SSH local forward exists on
paper but the far side is refusing, timing out, or silently dropping packets.

## Quick start

```
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2
```

Sample output:

```
TARGET           STATUS  RTT      DETAIL
localhost:5432   open    1.42 ms  connected to localhost:5432
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--timeout <seconds>` | `2` | Connect deadline for each attempt. Fractional values are accepted. |
| `--attempts <count>` | `1` | Retries per target; a target stops retrying once it is open. |
| `--json` | off | Emit the machine-readable report instead of the table. |
| `-h`, `--help` | off | Print usage and exit 0. |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Every target connected. |
| `1` | At least one target connected and at least one did not. |
| `2` | No target connected, or the arguments were rejected. |

## Report format

`--json` writes a single object tagged with `schema` `fwdcheck.report/1`,
carrying the effective `timeoutMs` and `attempts`, a `reachable` boolean, and
an `entries` array whose items expose `target`, `status` (`open`, `timeout`,
`refused`, `unresolved`), `rttMs` (null unless open), and a `detail` string.

## Tests

```
node --experimental-strip-types --test tests/
```

The suite binds throwaway loopback sockets, so it needs no external network.
