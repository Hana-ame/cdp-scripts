// Minimal CDP driver over Node's native WebSocket. No automation flags.
const BASE = process.env.CDP_BASE || 'http://127.0.0.1:9222';

async function http(path, method) {
  const r = await fetch(BASE + path, { method });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
}

export async function listTargets() {
  const t = await http('/json/list');
  return t.filter(t => t.type === 'page');
}

export async function newTab(url) {
  return await http('/json/new?' + url, 'PUT');
}

export async function closeTab(id) {
  return await http('/json/close/' + id);
}

// Attach to a target's ws and return a send helper.
export function attach(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  const waiters = [];
  const opened = new Promise((res, rej) => { ws.onopen = res; ws.onerror = (e) => rej(new Error('ws error')); });

  ws.onmessage = async (ev) => {
    let data = ev.data;
    if (typeof data !== 'string') {
      try { data = await data.text(); } catch { return; }
    }
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
      const w = waiters.shift();
      if (w) w(msg);
    }
  };

  return {
    ws,
    opened,
    on(event, cb) { events.push({ __listen: true, event, cb }); return this; },
    send(method, params = {}) {
      const mid = ++id;
      return new Promise((resolve, reject) => {
        pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params }));
      });
    },
    nextEvent(timeout = 60000) {
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('event timeout')), timeout);
        waiters.push((msg) => { clearTimeout(t); resolve(msg); });
      });
    },
    close() { try { ws.close(); } catch {} },
  };
}

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));