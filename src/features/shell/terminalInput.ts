// Acknowledge each local IPC write before sending the next one. Keys typed
// during a write can share the next request without waiting for SSH echo.
export function createTerminalInputQueue(
  write: (data: string) => Promise<void>,
  onError: (error: unknown) => void,
) {
  let pending = "";
  let writing = false;
  let stopped = false;

  function stop() {
    stopped = true;
    pending = "";
  }

  async function send(data: string) {
    if (stopped) return;
    pending += data;
    if (writing) return;
    writing = true;
    try {
      while (pending) {
        const batch = pending;
        pending = "";
        await write(batch);
      }
    } catch (error) {
      if (stopped) return;
      stop();
      onError(error);
    } finally {
      writing = false;
    }
  }

  return { send, stop };
}
