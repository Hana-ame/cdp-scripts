const PAGE_WS = 'ws://127.0.0.1:9222/devtools/page/<TARGET_ID>';
const ws = new WebSocket(PAGE_WS);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const fnReqs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Network.requestWillBeSent' && /\/fn\//.test(m.params.request.url)) {
    fnReqs.push({ id: m.params.requestId, url: m.params.request.url, method: m.params.request.method, bytes: (m.params.request.postData || '').length });
  }
  if (m.method === 'Network.responseReceived') {
    const r = fnReqs.find(x => x.id === m.params.requestId);
    if (r) r.status = m.params.response.status;
  }
  if (!m.id) return;
  const p = pending.get(m.id); if (p) { pending.delete(m.id); p(m); }
};
const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const evalv = async (expr) => { const r = await Promise.race([send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }), new Promise(res => setTimeout(() => res(null), 6000))]); return r?.result?.result?.value; };
await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
await send('Page.reload', { ignoreCache: true });
await sleep(4200);
const bundle = await evalv(`([...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-'))`);
const panelBefore = await evalv(`document.body.innerText.includes('运行日志')`);
if (!panelBefore) {
  await evalv(`(() => { const b=document.querySelector('[data-id="node-lore-north"] button[title="编辑属性 / 组件 / 端口 / 按钮"]'); if(b) b.click(); return Boolean(b); })()`);
  await sleep(900);
}
const tab = await evalv(`(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim().startsWith('高级')); if(!b) return false; b.click(); return true; })()`);
await sleep(500);
const readLog = async () => evalv(`(() => { const t=document.body.innerText; const i=t.indexOf('运行日志'); return i>=0 ? t.slice(i, i+500).split('复制 JSON')[0] : null; })()`);
console.log('BEFORE', JSON.stringify({ bundle, panelBefore, tab, log: await readLog() }));
const start = fnReqs.length;
const clicked = await evalv(`(() => { const bs=[...document.querySelectorAll('[data-id="node-lore-north"] button')].filter(x=>(x.textContent||'').trim()==='新按钮'); if(!bs[0]) return false; bs[0].click(); return true; })()`);
await sleep(1600);
console.log('AFTER', JSON.stringify({ clicked, reqs: fnReqs.slice(start), log: await readLog(), status: await evalv(`([...document.querySelectorAll('[role=status]')].map(e=>e.innerText).filter(Boolean))`) }, null, 2));
ws.close();
process.exit(0);