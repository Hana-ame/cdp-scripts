import fs from 'node:fs';

// Resolve the browser-level WebSocket endpoint without hard-coding local paths or UUIDs.
// Prefer CDP_BROWSER_WS (full ws:// URL). Otherwise set CDP_DAEMON_LOG to a CDP daemon
// log that contains a {"kind":"browser","path":"/devtools/browser/..."} line; the port
// comes from CDP_PORT (default 9222). CDP_WS_PATH can supply the path directly.
const LOG = process.env.CDP_DAEMON_LOG || '';
const PORT = process.env.CDP_PORT || '9222';
let WS_PATH = process.env.CDP_WS_PATH || '';
if (!WS_PATH && LOG) {
  try {
    const lines = fs.readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean).reverse();
    for (const l of lines) {
      if (!l.includes('"kind":"browser"')) continue;
      try { const j = JSON.parse(l); if (j.path && j.path.startsWith('/devtools/browser/')) { WS_PATH = j.path; break; } } catch {}
    }
  } catch (e) { console.error('cannot read daemon log:', e.message); }
}
const BROWSER_WS = process.env.CDP_BROWSER_WS || (WS_PATH ? `ws://127.0.0.1:${PORT}${WS_PATH}` : '');

export async function connect() {
  if (!BROWSER_WS) {
    throw new Error('No browser-level CDP endpoint: set CDP_BROWSER_WS, or CDP_DAEMON_LOG / CDP_WS_PATH + CDP_PORT');
  }
  const ws = new WebSocket(BROWSER_WS);
  let seq = 0;
  const pending = new Map();
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = (e) => reject(new Error('ws error: ' + (e.message || 'unknown')));
  });
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result);
    }
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    ws.send(JSON.stringify(msg));
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout: ' + method)); } }, 30000);
  });
  return { ws, send };
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export async function openPage(url) {
  const b = await connect();
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank', background: true });
  const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  await b.send('Page.enable', {}, sessionId);
  await b.send('Runtime.enable', {}, sessionId);
  try { await b.send('Page.navigate', { url }, sessionId); } catch (e) { /* may navigate */ }
  let ready = false;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const r = await b.send('Runtime.evaluate', { expression: 'document.readyState + "|" + location.href + "|" + document.title', returnByValue: true }, sessionId);
      const v = r?.result?.value || '';
      if (v.startsWith('complete|') && !v.includes('about:blank')) { ready = true; break; }
    } catch {}
  }
  await sleep(800);
  const evalJs = async (expression, awaitPromise = true) => {
    const r = await b.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise }, sessionId);
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.text || 'eval failed');
    return r?.result?.value;
  };
  const close = async () => {
    try { await b.send('Target.closeTarget', { targetId }); } catch {}
    try { b.ws.close(); } catch {}
  };
  return { targetId, sessionId, ready, evalJs, close, send: b.send };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('kb-cdp.mjs')) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'targets') {
    const b = await connect();
    const r = await b.send('Target.getTargets', {});
    for (const t of r.targetInfos.filter(x => x.type === 'page')) console.log(t.targetId, '|', t.title, '|', t.url);
    b.ws.close();
  } else if (cmd === 'text') {
    const url = args[0];
    const page = await openPage(url);
    console.log('READY', page.ready, 'TITLE', await page.evalJs('document.title'), 'URL', await page.evalJs('location.href'));
    console.log((await page.evalJs('document.body.innerText'))?.slice(0, 12000));
    await page.close();
  }
}