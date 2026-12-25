const uuid = process.argv[2] || '<UUID>';
const url = `ws://127.0.0.1:9222/devtools/browser/${uuid}`;
const ws = new WebSocket(url);
let id = 0;
const pending = new Map();
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
ws.onerror = e => { console.error('WS ERROR', e.message || e); process.exit(1); };
await new Promise((res, rej) => { ws.onopen = res; });
const send = (method, params={}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); });
const r = await send('Target.getTargets');
const targets = r.result?.targetInfos || [];
console.log('TOTAL', targets.length);
for (const t of targets) {
  if (t.type === 'page') console.log(JSON.stringify({id:t.targetId, url:t.url, title:t.title, attached:t.attached}));
}
ws.close();