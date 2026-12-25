// Probe candidate CDP WebSocket paths against a CDP daemon/port.
// Usage: CDP_HOST=127.0.0.1 CDP_PORT=9222 node probe-ws-paths.mjs
const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = process.env.CDP_PORT || '9222';
const paths = ['/devtools/browser', '/devtools/browser/', '/devtools/page/', '/json/list'];
for (const p of paths) {
  await new Promise((resolve) => {
    const url = `ws://${HOST}:${PORT}` + p;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { console.log(p, 'CTOR ERR', e.message); return resolve(); }
    const t = setTimeout(() => { console.log(p, 'TIMEOUT'); try { ws.close(); } catch {} resolve(); }, 5000);
    ws.onopen = () => { ws.send(JSON.stringify({id:1, method:'Target.getTargets', params:{}})); };
    ws.onmessage = (ev) => { clearTimeout(t); console.log(p, 'MSG', String(ev.data).slice(0,300)); try { ws.close(); } catch {} resolve(); };
    ws.onerror = (e) => { clearTimeout(t); console.log(p, 'ERROR', e.message || ''); resolve(); };
    ws.onclose = (e) => { clearTimeout(t); console.log(p, 'CLOSE', e.code, e.reason); resolve(); };
  });
}