// page-compare.mjs — direct browser page WS vs daemon page WS, same commands
const BROWSER = 65206, DAEMON = 9222;
const UUID = '/devtools/browser/<UUID>';

function easy(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0; const pend = new Map();
    const st = {
      send(method, params = {}, sessionId) {
        return new Promise((res) => {
          const i = ++id; pend.set(i, res);
          const m = { id: i, method, params }; if (sessionId) m.sessionId = sessionId;
          ws.send(JSON.stringify(m));
          setTimeout(() => { if (pend.has(i)) { pend.delete(i); res({ TIMEOUT: true }); } }, 4000);
        });
      },
      close() { ws.close(); },
    };
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    ws.onopen = () => resolve(st);
    ws.onerror = () => reject(new Error('ws error'));
    setTimeout(() => reject(new Error('open timeout')), 6000);
  });
}

const b = await easy(`ws://127.0.0.1:${BROWSER}${UUID}`);
const { result } = await b.send('Target.getTargets');
const page = result.targetInfos.find((t) => t.type === 'page' && t.url.includes('gemini.google.com/app/<CHAT_ID>'));
b.close();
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