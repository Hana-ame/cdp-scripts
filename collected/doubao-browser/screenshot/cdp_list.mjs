// Minimal CDP client over the edge-cdp-daemon at 127.0.0.1:9222 (native Node WebSocket)
import fs from 'node:fs';

const LOG = 'C:/Users/<user>/DoubaoWork/chats/2026-12-17/new-chat-1/edge-cdp-daemon-cpp-v2-9222.log';
const logText = fs.readFileSync(LOG, 'utf8');
const m = logText.match(/ws:\/\/127\.0\.0\.1:(\d+)(\/devtools\/browser\/[0-9a-f-]+)/);
if (!m) { console.error('no ws path in log'); process.exit(1); }
const wsUrl = `ws://127.0.0.1:9222${m[2]}`;
console.log('connecting', wsUrl);

const ws = new WebSocket(wsUrl);
let id = 0;
const pending = new Map();
function send(method, params = {}, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); reject(new Error('timeout ' + method)); }, timeoutMs);
    pending.set(i, { resolve, reject, t });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
}
ws.onmessage = (ev) => {
  const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    clearTimeout(p.t);
    if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
    else p.resolve(msg.result);
  }
};
ws.onerror = (e) => { console.error('ws error', e?.message || e); };
ws.onopen = async () => {
  try {
    const r = await send('Target.getTargets');
    console.log('targets:', r.targetInfos.length);
    for (const t of r.targetInfos) {
      console.log('-', t.type, '|', JSON.stringify(t.title).slice(0, 80), '|', t.url.slice(0, 160), '|', t.targetId);
    }
  } catch (e) { console.error('ERR', e.message); }
  ws.close();
  process.exit(0);
};
setTimeout(() => { console.error('overall timeout'); process.exit(2); }, 20000);