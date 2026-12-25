// Minimal CDP page client (page-level WebSocket).
// Set CDP_PAGE_WS to the page WebSocket URL, e.g.
//   ws://127.0.0.1:9222/devtools/page/<TARGET_ID>
export const PAGE_WS = process.env.CDP_PAGE_WS || 'ws://127.0.0.1:9222/devtools/page/<TARGET_ID>';
export async function connect(wsUrl = PAGE_WS) {
  const ws = new WebSocket(wsUrl);
  let seq = 0; const pend = new Map(); const listeners = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    else if (m.method) { for (const f of listeners) f(m); }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pend.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expr, opts = {}) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true, ...opts });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result?.value;
  };
  return { ws, send, evaluate, on: (f) => listeners.push(f), close: () => ws.close() };
}
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));