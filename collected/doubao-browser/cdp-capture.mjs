import fs from 'node:fs';
const BROWSER_WS = process.env.CDP_WS || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const targetSubstr = process.argv[2];
const waitSec = Number(process.argv[3] || 25);
const outFile = process.argv[4];

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => resolve(ws));
    ws.addEventListener('error', (e) => reject(new Error('ws error')));
  });
}
class Client {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = [];
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.error) reject(new Error(JSON.stringify(m.error))); else resolve(m.result);
      } else if (m.method) {
        for (const h of this.handlers) h(m);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id; const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(msg));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout ' + method)); } }, 30000);
    });
  }
  on(fn) { this.handlers.push(fn); }
}

const ws = await connect(BROWSER_WS);
const c = new Client(ws);
const { targetInfos } = await c.send('Target.getTargets');
const t = targetInfos.find(x => x.type === 'page' && (x.url.includes(targetSubstr) || x.title.includes(targetSubstr)));
if (!t) { console.log('no target'); process.exit(1); }
const { sessionId } = await c.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });

const reqs = new Map();
const gqlBodies = [];
c.on(async (m) => {
  if (m.sessionId !== sessionId) return;
  if (m.method === 'Network.requestWillBeSent') {
    const { requestId, request } = m.params;
    if (/api\/v4\/graphql|analytics|rum|graphql/i.test(request.url)) {
      reqs.set(requestId, { url: request.url, method: request.method, postData: request.postData || '' });
    }
  } else if (m.method === 'Network.loadingFinished') {
    const info = reqs.get(m.params.requestId);
    if (info && /graphql/i.test(info.url)) {
      try {
        const b = await c.send('Network.getResponseBody', { requestId: m.params.requestId }, sessionId);
        gqlBodies.push({ url: info.url, postData: info.postData, body: b.body.slice(0, 200000) });
      } catch (e) { gqlBodies.push({ url: info.url, err: e.message }); }
    }
  }
});
await c.send('Network.enable', {}, sessionId);
await c.send('Page.enable', {}, sessionId);
await c.send('Page.reload', { ignoreCache: true }, sessionId);
await new Promise(r => setTimeout(r, waitSec * 1000));
const summary = [...reqs.values()].filter(x => /graphql/i.test(x.url)).map(x => ({ url: x.url, method: x.method, postData: x.postData.slice(0, 4000) }));
console.log('GRAPHQL REQUESTS:', summary.length);
for (const s of summary) console.log('---', s.method, s.url, '\nPOST:', s.postData.slice(0, 1500));
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ requests: summary, responses: gqlBodies.map(g => ({ ...g, body: g.body ? g.body.slice(0, 5000) : undefined, len: g.body ? g.body.length : 0 })) }, null, 2), 'utf8');
console.log('responses captured:', gqlBodies.length);
for (const g of gqlBodies.slice(0, 6)) console.log('RESP', (g.body || g.err || '').slice(0, 400));
ws.close(); process.exit(0);