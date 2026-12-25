const WS_URL = process.argv[2] || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const method = process.argv[3] || 'Target.getTargets';
const params = process.argv[4] ? JSON.parse(process.argv[4]) : {};
const ws = new WebSocket(WS_URL);
let id = 1;
const timer = setTimeout(() => { console.error('timeout'); process.exit(2); }, 15000);
ws.onopen = () => ws.send(JSON.stringify({ id, method, params }));
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id === id) {
    clearTimeout(timer);
    console.log(JSON.stringify(msg.result ?? msg.error, null, 2));
    ws.close();
    process.exit(msg.error ? 1 : 0);
  }
};
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };