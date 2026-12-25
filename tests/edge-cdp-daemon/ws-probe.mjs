// Probe a browser-level WebSocket through a local CDP endpoint.
// Env: DAEMON_PORT (default 9222), BROWSER_UUID (required)
const PORT = Number(process.env.DAEMON_PORT || 9222);
const browserUuid = process.env.BROWSER_UUID || '';
if (!browserUuid) {
  console.error('Set BROWSER_UUID (the id in /devtools/browser/<id>)');
  process.exit(2);
}
const uuidPath = '/devtools/browser/' + browserUuid;

function wsCall(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    const events = [];
    const api = {
      send(method, params = {}, sessionId) {
        return new Promise((res, rej) => {
          const i = ++id;
          pending.set(i, { res, rej });
          const msg = { id: i, method, params };
          if (sessionId) msg.sessionId = sessionId;
          ws.send(JSON.stringify(msg));
        });
      },
      events,
      close: () => ws.close(),
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
      } else if (m.method) {
        events.push(m);
      }
    };
    ws.onopen = () => resolve(api);
    ws.onerror = (e) => reject(new Error('ws error ' + (e.message || '')));
    ws.onclose = (e) => { for (const p of pending.values()) p.rej(new Error('closed ' + e.code)); };
    setTimeout(() => reject(new Error('open timeout')), 8000);
  });
}

const browser = await wsCall(`ws://127.0.0.1:${PORT}${uuidPath}`);
const ver = await browser.send('Browser.getVersion');
console.log('Browser.getVersion ->', ver.product);

const { targetInfos } = await browser.send('Target.getTargets');
const pages = targetInfos.filter((t) => t.type === 'page');
console.log(`targets: ${targetInfos.length}, pages: ${pages.length}`);
for (const p of pages) console.log('  page:', p.targetId.slice(0, 12), JSON.stringify(p.title).slice(0, 60), p.url.slice(0, 80));

const pg = pages[0];
if (pg) {
  const pageWs = await wsCall(`ws://127.0.0.1:${PORT}/devtools/page/${pg.targetId}`);
  try {
    const r = await pageWs.send('Runtime.evaluate', { expression: '1+1', returnByValue: true });
    console.log('page WS Runtime.evaluate 1+1 ->', JSON.stringify(r.result?.value ?? r));
  } catch (e) { console.log('page WS eval error:', e.message); }
  try {
    const ft = await pageWs.send('Page.getFrameTree');
    console.log('page WS Page.getFrameTree -> frame url:', ft.frameTree?.frame?.url?.slice(0, 80));
  } catch (e) { console.log('page WS getFrameTree error:', e.message); }
  pageWs.close();
}

for (const bad of ['/', '/devtools/page/nope', '/devtools/browser/wrong-uuid']) {
  await new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}${bad}`);
    ws.onopen = () => { console.log('UNEXPECTED open for', bad); ws.close(); resolve(); };
    ws.onerror = () => { console.log('rejected (as expected):', bad); resolve(); };
  });
}
browser.close();
process.exit(0);