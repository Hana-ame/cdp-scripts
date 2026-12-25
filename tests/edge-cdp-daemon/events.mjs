// Check page-level WebSocket event routing through a local CDP daemon.
// Env: DAEMON_PORT (default 9222), BROWSER_UUID (required), TARGET_URL_PREFIX (optional)
const DAEMON = Number(process.env.DAEMON_PORT || 9222);
const BROWSER_UUID = process.env.BROWSER_UUID || '';
if (!BROWSER_UUID) {
  console.error('Set BROWSER_UUID (the id in /devtools/browser/<id>)');
  process.exit(2);
}
const UUID = '/devtools/browser/' + BROWSER_UUID;

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const st = { ws, msgs: [], pending: new Map(), id: 0 };
    st.send = (method, params = {}, sessionId) =>
      new Promise((res, rej) => {
        const i = ++st.id;
        st.pending.set(i, { res, rej });
        const m = { id: i, method, params };
        if (sessionId) m.sessionId = sessionId;
        ws.send(JSON.stringify(m));
      });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && st.pending.has(m.id)) {
        const { res, rej } = st.pending.get(m.id);
        st.pending.delete(m.id);
        m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
      } else {
        st.msgs.push(m);
      }
    };
    ws.onopen = () => resolve(st);
    ws.onerror = () => reject(new Error('ws error'));
    setTimeout(() => reject(new Error('timeout')), 8000);
  });
}

const b1 = await connect(`ws://127.0.0.1:${DAEMON}${UUID}`);
const { targetInfos } = await b1.send('Target.getTargets');
const urlPrefix = process.env.TARGET_URL_PREFIX || '';
const target = targetInfos.find((t) => t.type === 'page' && (!urlPrefix || t.url.startsWith(urlPrefix)));
if (!target) {
  console.error('No matching page target; set TARGET_URL_PREFIX');
  process.exit(2);
}

console.log('--- Case 1: one browser client + page client (daemon) ---');
const p = await connect(`ws://127.0.0.1:${DAEMON}/devtools/page/${target.targetId}`);
await p.send('Runtime.enable');
await p.send('Runtime.evaluate', { expression: "console.log('PROBE_EVT_1')", returnByValue: true });
await new Promise((r) => setTimeout(r, 800));
const pEvents = p.msgs.filter((m) => m.method);
console.log('page client got', pEvents.length, 'events; samples:', pEvents.slice(0, 6).map((m) => `${m.method}${m.sessionId ? ' [sessionId]' : ''}`));
console.log('page client events with sessionId:', pEvents.filter((m) => m.sessionId).length);
const b1After = b1.msgs.filter((m) => m.method);
console.log('browser client got', b1After.length, 'events; any Runtime events?', b1After.filter((m) => m.method.startsWith('Runtime.')).length);
console.log('browser client events sample:', b1After.slice(0, 8).map((m) => `${m.method}${m.sessionId ? ' [sid]' : ''}`));

console.log('--- Case 2: second browser client connected, then another page client ---');
const b2 = await connect(`ws://127.0.0.1:${DAEMON}${UUID}`);
const p2 = await connect(`ws://127.0.0.1:${DAEMON}/devtools/page/${target.targetId}`);
await p2.send('Runtime.enable');
await p2.send('Runtime.evaluate', { expression: "console.log('PROBE_EVT_2')" });
await new Promise((r) => setTimeout(r, 800));
const p2Events = p2.msgs.filter((m) => m.method);
console.log('page2 client got', p2Events.length, 'events; with sessionId:', p2Events.filter((m) => m.sessionId).length, 'sample:', p2Events.slice(0, 5).map((m) => m.method));
console.log('browser1 got', b1.msgs.filter((m) => m.method.startsWith('Runtime.')).length, 'Runtime events; browser2 got', b2.msgs.filter((m) => m.method.startsWith('Runtime.')).length, 'Runtime events');
console.log('b2 events:', b2.msgs.filter((m) => m.method).slice(0, 10).map((m) => `${m.method}${m.sessionId ? ' [sid]' : ''}`));

p.ws.close(); p2.ws.close(); b1.ws.close(); b2.ws.close();
setTimeout(() => process.exit(0), 500);