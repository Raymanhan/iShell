// Some macOS IMEs use keyCode 229 even for unmarked English text. xterm's
// delayed textarea diff can include several subsequent edits in each key.
// Consume the committed edit once and leave marked text to xterm.
export function attachMacIme(host: HTMLElement, field: HTMLTextAreaElement, send: (text: string) => void) {
  let pending = false;
  let composing = false;
  const reset = () => { pending = composing = false; };
  const start = () => {
    pending = false;
    composing = true;
  };
  function keydown(event: KeyboardEvent) {
    if (event.target !== field) return;
    pending = !composing && !event.isComposing && event.keyCode === 229;
    // Allow WebKit to edit the textarea, but don't schedule xterm's diff.
    if (pending) event.stopPropagation();
  }
  function keypress(event: KeyboardEvent) {
    if (event.target === field && pending) event.stopPropagation();
  }
  function input(event: Event) {
    if (!pending || event.target !== field) return;
    const edit = event as InputEvent;
    if (edit.isComposing || composing) return;
    let text = "";
    if (edit.inputType === "insertText") text = edit.data ?? "";
    else if (edit.inputType === "deleteContentBackward") text = "\x7f";
    if (!text) return;
    event.stopPropagation();
    pending = false;
    field.value = "";
    send(text);
  }
  host.addEventListener("keydown", keydown, true);
  host.addEventListener("keypress", keypress, true);
  host.addEventListener("input", input, true);
  field.addEventListener("compositionstart", start, true);
  field.addEventListener("compositionend", reset, true);
  field.addEventListener("blur", reset);
  return () => {
    host.removeEventListener("keydown", keydown, true);
    host.removeEventListener("keypress", keypress, true);
    host.removeEventListener("input", input, true);
    field.removeEventListener("compositionstart", start, true);
    field.removeEventListener("compositionend", reset, true);
    field.removeEventListener("blur", reset);
  };
}
