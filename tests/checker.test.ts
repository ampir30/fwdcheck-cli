import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { checkForward, parseTarget, parseTargets } from "../src/checker.ts";

test("parses a host and port pair", () => {
  const target = parseTarget(" localhost:5432 ");
  assert.equal(target.host, "localhost");
  assert.equal(target.port, 5432);
  assert.equal(target.label, "localhost:5432");
});

test("parses a bracketed ipv6 literal", () => {
  const target = parseTarget("[::1]:5432");
  assert.equal(target.host, "::1");
  assert.equal(target.port, 5432);
});

test("rejects a target without a port", () => {
  assert.throws(() => parseTarget("localhost"), /expected host:port/);
});

test("rejects an out of range port", () => {
  assert.throws(() => parseTarget("localhost:70000"), /port out of range/);
});

test("rejects an empty target list", () => {
  assert.throws(() => parseTargets([]), /at least one host:port/);
});

test("measures rtt against a listening socket", async () => {
  const server = net.createServer((socket) => socket.end());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object");
  const result = await checkForward(parseTarget(`127.0.0.1:${address.port}`), 2000);
  assert.equal(result.status, "open");
  assert.ok(result.rttMs !== null && result.rttMs >= 0);
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("reports refusal for a closed port", async () => {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object");
  const port = address.port;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const result = await checkForward(parseTarget(`127.0.0.1:${port}`), 500);
  assert.equal(result.status, "refused");
  assert.equal(result.rttMs, null);
});
