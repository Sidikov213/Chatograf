// The report is handed off only after closing the single-use account connection.
// Cleanup is idempotent even if the user taps Cancel and navigates away together.
function timed(task, ms) {
  let timer;
  return Promise.race([
    Promise.resolve().then(task),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

export function sessionFor(client, { timeout = 7000 } = {}) {
  const controller = new AbortController();
  const { signal } = controller;
  let closing, attempted = false;
  async function login(start) {
    signal.throwIfAborted();
    if (attempted) throw new Error('Already started');
    attempted = true;
    await start(client, signal);
    signal.throwIfAborted();
  }
  function close() {
    if (closing) return closing;
    closing = (async () => {
      controller.abort();
      let confirmed = !attempted;
      try {
        // A transport error can hide a successful sign-in on the server.
        if (attempted) {
          await timed(() => client.logOut(), timeout);
          confirmed = true;
        }
      } catch (e) {
        confirmed = ['AUTH_KEY_UNREGISTERED','SESSION_REVOKED','SESSION_EXPIRED'].includes(e?.text);
      } finally {
        try {
          await timed(() => client.destroy(), timeout);
        } catch { confirmed = false; }
        client = null;
      }
      return confirmed;
    })();
    return closing;
  }
  return { signal, login, close };
}
