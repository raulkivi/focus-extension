// One port per question: closing it is the cancel signal, and a closed tab closes its port by itself.

/** Client side: `connect()` opens a port to the side that runs `serveClassifyPort`. */
export const classifyOverPort = (connect) => (request, signal) => new Promise((resolve, reject) => {
  const port = connect();
  const cancel = () => {
    port.disconnect();
    reject(new Error('Cancelled'));
  };
  signal.addEventListener('abort', cancel, { once: true });
  port.onDisconnect.addListener(() => {
    signal.removeEventListener('abort', cancel);
    reject(new Error('Classifier went away'));
  });
  port.onMessage.addListener(({ answer, failed }) => {
    signal.removeEventListener('abort', cancel);
    port.disconnect();
    if (failed) reject(Object.assign(new Error('Classification failed'), { unavailable: failed === 'unavailable' }));
    else resolve(answer);
  });
  port.postMessage(request);
});

/** Server side: answers the one request on `port` with `classify(request, signal)`. */
export function serveClassifyPort(port, classify) {
  const abort = new AbortController();
  port.onDisconnect.addListener(() => abort.abort());
  port.onMessage.addListener(async (request) => {
    let reply;
    try {
      reply = { answer: await classify(request, abort.signal) };
    } catch (e) {
      reply = { failed: e?.unavailable ? 'unavailable' : 'error' };
    }
    if (!abort.signal.aborted) port.postMessage(reply);
  });
}

export const CLASSIFY_PORT = 'classify';
