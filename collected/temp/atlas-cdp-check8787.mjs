const BROWSER_WS = (await (await fetch('http://127.0.0.1:9342/json/version')).json()).webSocketDebuggerUrl;
const bws = new WebSocket(BROWSER_WS);
await new Promise((res, rej) => { bws.onopen = res; bws.onerror = rej; });
let bseq = 0; const bpending = new Map();
bws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (!m.id) return; const p = bpending.get(m.id); if (p) { bpending.delete(m.id); p(m); } };
const bsend = (method, params = {}) => new Promise((res) => { const id = ++bseq; bpending.set(id, res); bws.send(JSON.stringify({ id, method, params })); });
const ctxRes = await bsend('Target.createBrowserContext', { disposeOnDetach: true });
const browserContextId = ctxRes.result.browserContextId;
const targetRes = await bsend('Target.createTarget', { url: 'http://127.0.0.1:8787/', browserContextId });
const targetId = targetRes.result.targetId;
await new Promise(r => setTimeout(r, 500));
const targets = await (await fetch('http://127.0.0.1:9342/json')).json();
const target = targets.find(t => t.id === targetId);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const fnReqs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Network.requestWillBeSent' && /\/fn\//.test(m.params.request.url)) {
    fnReqs.push({ url: m.params.request.url.split('8787')[1], method: m.params.request.method, bytes: (m.params.request.postData || '').length });
  }
  if (m.method === 'Network.responseReceived' && /\/fn\//.test(m.params.response.url)) {
    const r = [...fnReqs].reverse().find(x => !x.status && m.params.response.url.endsWith(x.url));
    if (r) r.status = m.params.response.status;
  }
  if (!m.id) return;

  const p = pending.get(m.id); if (p) { pending.delete(m.id); p(m); }
};
const send = (method, params = {}) => new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const evalv = async (expr) => { const r = await Promise.race([send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }), new Promise(res => setTimeout(() => res(null), 5000))]); return r?.result?.result?.value; };
await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable'); await send('Page.bringToFront', {});
await sleep(4000);
const bundle = await evalv(`([...document.scripts].map(s=>s.src).find(s=>s.includes('/assets/index-'))`);
const open = await evalv(`(() => { const b=document.querySelector('[data-id="node-lore-north"] button[title="编辑属性 / 组件 / 端口 / 按钮"]'); if(!b) return false; b.click(); return true; })()`);
await sleep(1000);
const panelOpen = await evalv(`document.body.innerText.includes('复制 JSON')`);
const tab = await evalv(`(() => { const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim().startsWith('高级')); if(!b) return false; b.click(); return true; })()`);
await sleep(500);
const readLog = async () => evalv(`(() => { const t=document.body.innerText; const i=t.indexOf('运行日志'); return i>=0 ? t.slice(i, i+420).split('复制 JSON')[0] : null; })()`);
console.log('INIT', JSON.stringify({ bundle, open, panelOpen, tab, log: await readLog() }));
const clicked1 = await evalv(`(() => { const bs=[...document.querySelectorAll('[data-id="node-lore-north"] button')].filter(x=>(x.textContent||'').trim()==='新按钮'); if(!bs[0]) return false; bs[0].click(); return true; })()`);
await sleep(1600);
console.log('CLICK1', clicked1, JSON.stringify(fnReqs.slice(0)), 'LOG', JSON.stringify(await readLog()), 'STATUS', JSON.stringify(await evalv(`([...document.querySelectorAll('[role=status]')].map(e=>e.innerText).filter(Boolean))`)));
const start = fnReqs.length;
const clicked2 = await evalv(`(() => { const bs=[...document.querySelectorAll('[data-id="node-lore-north"] button')].filter(x=>(x.textContent||'').trim()==='新按钮'); if(!bs[1]) return false; bs[1].click(); return true; })()`);
await sleep(1600);
console.log('CLICK2', clicked2, JSON.stringify(fnReqs.slice(start)), 'LOG', JSON.stringify(await readLog()), 'STATUS', JSON.stringify(await evalv(`([...document.querySelectorAll('[role=status]')].map(e=>e.innerText).filter(Boolean))`)));
await bsend('Target.closeTarget', { targetId }).catch(() => {});
await bsend('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
process.exit(0);