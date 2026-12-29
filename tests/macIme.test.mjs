import assert from "node:assert/strict";
import test from "node:test";
import { attachMacIme } from "../src/features/shell/macIme.ts";

function setup() {
  // Node 22 requires an options object to remove a capture listener.
  class Field extends EventTarget {
    removeEventListener(name, listener, options) {
      super.removeEventListener(name, listener, options === true ? { capture: true } : options);
    }
  }
  const field = new Field();
  const sent = [];
  const detach = attachMacIme(field, field, (data) => sent.push(data));
  function emit(type, props = {}) {
    const event = Object.assign(new Event(type), props);
    let stopped = false;
    event.stopPropagation = () => { stopped = true; };
    field.dispatchEvent(event);
    return stopped;
  }
  return { emit, sent, detach };
}

test("rapid IME English commits are sent once per edit", () => {
  const { emit, sent } = setup();
  for (const data of "wdwdwdwd") {
    assert.equal(emit("keydown", { keyCode: 229 }), true);
    assert.equal(emit("input", { inputType: "insertText", data }), true);
  }
  assert.equal(sent.join(""), "wdwdwdwd");
});

test("normal keys and Chinese composition stay with xterm", () => {
  const { emit, sent, detach } = setup();
  assert.equal(emit("keydown", { keyCode: 87 }), false);
  emit("keydown", { keyCode: 229 });
  emit("compositionstart");
  assert.equal(emit("keydown", { keyCode: 229, isComposing: true }), false);
  emit("input", { inputType: "insertCompositionText", data: "中", isComposing: true });
  emit("compositionend");
  assert.equal(emit("input", { inputType: "insertText", data: "中文" }), false);
  detach();
  assert.equal(emit("keydown", { keyCode: 229 }), false);
  assert.deepEqual(sent, []);
});
