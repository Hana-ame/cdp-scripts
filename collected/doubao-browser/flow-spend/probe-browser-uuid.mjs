// Try the browser-level WebSocket path with a known endpoint UUID.
// Usage: CDP_HOST=127.0.0.1 CDP_PORT=9222 BROWSER_UUID=<uuid> node probe-browser-uuid.mjs
const HOST = process.env.CDP_HOST || '127.0.0.1';
const PORT = process.env.CDP_PORT || '9222';
const uuid = process.env.BROWSER_UUID || '<BROWSER_UUID>';
const ws = new WebSocket(`ws://${HOST}:${PORT}/devtools/browser/${uuid}`);
const t = setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 6000);
ws.onopen = () => { ws.send(JSON.stringify({id:1, method:'Target.getTargets', params:{}})); };
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id === 1) {
    clearTimeout(t);
    const ts = m.result?.targetInfos || [];
    console.log('OK targets:', ts.length);
    for (const x of ts) console.log(x.type, '|', x.targetId, '|', (x.title||'').slice(0,40), '|', (x.url||'').slice(0,120));
    ws.close(); process.exit(0);
  }
};
ws.onerror = (e) => { clearTimeout(t); console.log('ERROR', e.message || ''); process.exit(1); };
ws.onclose = (e) => { console.log('CLOSE', e.code, e.reason); };