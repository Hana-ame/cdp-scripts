import fs from 'node:fs';
const targetId = process.argv[2];
const out = process.argv[3];
const ws = new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = e => { console.error('WS ERROR', e.message || e); process.exit(1); };
await new Promise((res) => { ws.onopen = res; });
const send = (method, params={}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); });
await send('Page.bringToFront');
const r = await send('Page.captureScreenshot', {format:'png'});
if (!r.result?.data) { console.error(JSON.stringify(r)); process.exit(1); }
fs.writeFileSync(out, Buffer.from(r.result.data, 'base64'));
console.log('saved', out, fs.statSync(out).size);
ws.close();