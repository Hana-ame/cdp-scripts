// Minimal CDP client through edge-cdp-daemon on 9222.
// Usage: node cdp.mjs <command-file.json>
// command-file: { "steps": [ {"method": "...", "params": {...}, "sessionId": "..."} | {"eval": "js expr", "target": "match-substring"} ] }
import fs from 'node:fs';

const VERSION_URL = 'http://127.0.0.1:9222/json/version';
const BROWSER_WS = process.env.CDP_WS || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => resolve(ws));
    ws.addEventListener('error', (e) => reject(new Error('ws error ' + (e.message || ''))));
  });
}

class Client {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.sessions = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(JSON.stringify(m.error)));
        else resolve(m.result);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(msg));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout: ' + method)); }
      }, 60000);
    });
  }
}

const args = process.argv.slice(2);
const ws = await connect(BROWSER_WS);
const c = new Client(ws);

async function evalIn(sessionId, expression, awaitPromise = true) {
  const r = await c.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true }, sessionId);
  if (r.exceptionDetails) return { __error: r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '') };
  return r.result?.value;
}

if (args[0] === 'targets') {
  const r = await c.send('Target.getTargets');
  for (const t of r.targetInfos) {
    console.log(`${t.targetId}\t${t.type}\t${t.attached ? 'att' : '---'}\t${t.title}\t${t.url}`);
  }
} else if (args[0] === 'eval-all') {
  // eval-all <substr> <exprFile>
  const substr = args[1];
  const expr = fs.readFileSync(args[2], 'utf8');
  const r = await c.send('Target.getTargets');
  for (const t of r.targetInfos) {
    if (t.type !== 'page') continue;
    if (substr && !(t.url.includes(substr) || t.title.includes(substr))) continue;
    const { sessionId } = await c.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    const v = await evalIn(sessionId, expr);
    console.log(`=== ${t.title} | ${t.url}`);
    console.log(typeof v === 'string' ? v : JSON.stringify(v));
    await c.send('Target.detachFromTarget', { sessionId });
  }
} else if (args[0] === 'run') {
  const spec = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  let sessionId = spec.sessionId;
  for (const step of spec.steps) {
    if (step.target !== undefined) {
      const r = await c.send('Target.getTargets');
      const t = r.targetInfos.find(x => x.type === 'page' && (x.url.includes(step.target) || x.title.includes(step.target)));
      if (!t) { console.log('target not found:', step.target); continue; }
      const att = await c.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
      sessionId = att.sessionId;
    }
    if (step.eval !== undefined) {
      const v = await evalIn(sessionId, step.eval);
      console.log(typeof v === 'string' ? v : JSON.stringify(v));
    } else if (step.method) {
      const r = await c.send(step.method, step.params || {}, step.sessionId || sessionId);
      console.log(JSON.stringify(r).slice(0, 4000));
    }
  }
} else if (args[0] === 'eval-save') {
  const substr = args[1];
  const expr = fs.readFileSync(args[2], 'utf8');
  const out = args[3];
  const r = await c.send('Target.getTargets');
  const t = r.targetInfos.find(x => x.type === 'page' && (x.url.includes(substr) || x.title.includes(substr)));
  if (!t) { console.log('no target'); process.exit(1); }
  const { sessionId } = await c.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const v = await evalIn(sessionId, expr);
  fs.writeFileSync(out, typeof v === 'string' ? v : JSON.stringify(v), 'utf8');
  console.log('saved', out, 'len', (typeof v === 'string' ? v.length : JSON.stringify(v).length));
  await c.send('Target.detachFromTarget', { sessionId });
} else if (args[0] === 'newtab') {
  const r = await c.send('Target.createTarget', { url: args[1], background: true });
  console.log(JSON.stringify(r));
} else if (args[0] === 'nav') {
  // nav <targetSubstr> <url>
  const substr = args[1], url = args[2];
  const r = await c.send('Target.getTargets');
  const t = r.targetInfos.find(x => x.type === 'page' && (x.url.includes(substr) || x.title.includes(substr)));
  if (!t) { console.log('no target'); process.exit(1); }
  const { sessionId } = await c.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  await c.send('Page.enable', {}, sessionId);
  const res = await c.send('Page.navigate', { url }, sessionId);
  console.log(JSON.stringify(res));
}
ws.close();
process.exit(0);