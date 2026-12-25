// Check which browser-level methods work over a daemon page WebSocket.
// Env: DAEMON_PORT (default 9222), BROWSER_UUID (required), TARGET_URL_PREFIX (optional)
const DAEMON = Number(process.env.DAEMON_PORT || 9222);
const BROWSER_UUID = process.env.BROWSER_UUID || '';
if (!BROWSER_UUID) {
  console.error('Set BROWSER_UUID (the id in /devtools/browser/<id>)');
  process.exit(2);
}
const UUID = '/devtools/browser/' + BROWSER_UUID;

function connect(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pend = new Map();
    const st = {
      send(m, p = {}) {
        return new Promise((r) => {
          const i = ++id;
          pend.set(i, r);
          ws.send(JSON.stringify({ id: i, method: m, params: p }));
          setTimeout(() => { if (pend.has(i)) { pend.delete(i); r({ TIMEOUT: 1 }); } }, 4000);
        });
      },
      close() { ws.close(); },
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    };
    ws.onopen = () => res(st);
    ws.onerror = () => rej(new Error('ws err'));
  });
}

const b = await connect(`ws://127.0.0.1:${DAEMON}${UUID}`);
const urlPrefix = process.env.TARGET_URL_PREFIX || '';
const t = (await b.send('Target.getTargets')).result.targetInfos.find((x) => x.type === 'page' && (!urlPrefix || x.url.startsWith(urlPrefix)));
if (!t) {
  console.error('No matching page target; set TARGET_URL_PREFIX');
  process.exit(2);
}
const p = await connect(`ws://127.0.0.1:${DAEMON}/devtools/page/${t.targetId}`);
for (const m of ['Browser.getVersion', 'Target.getTargets', 'Target.createBrowserContext', 'SystemInfo.getInfo']) {
  const r = await p.send(m, {});
  console.log(m, '->', r.error ? 'ERR ' + JSON.stringify(r.error).slice(0, 120) : 'OK ' + JSON.stringify(r.result).slice(0, 100));
}
p.close(); b.close(); setTimeout(() => process.exit(0), 200);