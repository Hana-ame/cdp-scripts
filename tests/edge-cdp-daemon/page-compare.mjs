// Compare direct browser page WebSocket vs daemon page WebSocket with the same commands.
// Env: BROWSER_PORT, DAEMON_PORT, BROWSER_UUID (required), TARGET_URL_PREFIX (optional)
const BROWSER = Number(process.env.BROWSER_PORT || 65206);
const DAEMON = Number(process.env.DAEMON_PORT || 9222);
const UUID = process.env.BROWSER_UUID ? '/devtools/browser/' + process.env.BROWSER_UUID : '';
if (!UUID) {
  console.error('Set BROWSER_UUID (the id in /devtools/browser/<id>)');
  process.exit(2);
}

function easy(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pend = new Map();
    const st = {
      send(method, params = {}, sessionId) {
        return new Promise((res) => {
          const i = ++id;
          pend.set(i, res);
          const m = { id: i, method, params };
          if (sessionId) m.sessionId = sessionId;
          ws.send(JSON.stringify(m));
          setTimeout(() => { if (pend.has(i)) { pend.delete(i); res({ TIMEOUT: true }); } }, 4000);
        });
      },
      close() { ws.close(); },
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    };
    ws.onopen = () => resolve(st);
    ws.onerror = () => reject(new Error('ws error'));
    setTimeout(() => reject(new Error('open timeout')), 6000);
  });
}

const b = await easy(`ws://127.0.0.1:${BROWSER}${UUID}`);
const { result } = await b.send('Target.getTargets');
const urlPrefix = process.env.TARGET_URL_PREFIX || '';
const page = result.targetInfos.find((t) => t.type === 'page' && (!urlPrefix || t.url.startsWith(urlPrefix)));
b.close();
if (!page) {
  console.error('No matching page target; set TARGET_URL_PREFIX');
  process.exit(2);
}
console.log('target:', page.targetId);

const cmds = [
  ['Runtime.evaluate', { expression: '1+1', returnByValue: true }],
  ['Browser.getVersion', {}],
  ['Target.getTargets', {}],
  ['Page.getFrameTree', {}],
  ['Runtime.getHeapUsage', {}],
];
const direct = await easy(`ws://127.0.0.1:${BROWSER}/devtools/page/${page.targetId}`);
const via = await easy(`ws://127.0.0.1:${DAEMON}/devtools/page/${page.targetId}`);
for (const [method, params] of cmds) {
  const d = await direct.send(method, params);
  const v = await via.send(method, params);
  const fmt = (m) => m.error ? 'ERR ' + JSON.stringify(m.error).slice(0, 100) : `OK ${JSON.stringify(m.result).slice(0, 120)}`;
  console.log(`\n${method}\n  direct: ${fmt(d)}\n  daemon: ${fmt(v)}`);
}
direct.close(); via.close();
setTimeout(() => process.exit(0), 300);