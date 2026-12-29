import assert from "node:assert/strict";
import test from "node:test";
import { createTerminalInputQueue } from "../src/features/shell/terminalInput.ts";

test("rapid typing, paste and Enter stay ordered during a slow IPC write", async () => {
  const first = Promise.withResolvers();
  const writes = [];
  const queue = createTerminalInputQueue(async (data) => {
    writes.push(data);
    if (writes.length === 1) await first.promise;
  }, assert.fail);

  const sending = queue.send("w");
  for (const key of [..."dwdwdwd", "\x7f", "粘贴", "\r"]) queue.send(key);
  assert.deepEqual(writes, ["w"]);
  first.resolve();
  await sending;
  assert.equal(writes.join(""), "wdwdwdwd\x7f粘贴\r");
});

test("a disconnected session drops pending input and ignores late errors", async () => {
  const first = Promise.withResolvers();
  const writes = [];
  const queue = createTerminalInputQueue((data) => {
    writes.push(data);
    return first.promise;
  }, assert.fail);

  const sending = queue.send("w");
  queue.send("d");
  queue.stop();
  first.reject(new Error("closed"));
  await sending;
  assert.deepEqual(writes, ["w"]);
});

test("a failed write prevents a queued Enter from submitting partial input", async () => {
  const errors = [];
  const writes = [];
  const queue = createTerminalInputQueue(async (data) => {
    writes.push(data);
    throw new Error("failed");
  }, (error) => errors.push(error.message));

  await Promise.all([queue.send("wd"), queue.send("\r")]);
  assert.deepEqual(errors, ["failed"]);
  assert.deepEqual(writes, ["wd"]);
});
