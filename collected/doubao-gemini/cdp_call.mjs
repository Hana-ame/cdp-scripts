const [,, wsUrl, method, paramsJson] = process.argv;
const ws = new WebSocket(wsUrl);
let id = 1;
const timer = setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 15000);
ws.onopen = () => {
  ws.send(JSON.stringify({ id, method, params: paramsJson ? JSON.parse(paramsJson) : {} }));
};
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id === id) {
    clearTimeout(timer);
    console.log(JSON.stringify(m));
    ws.close();
    process.exit(0);
  }
};
ws.onerror = (e) => { clearTimeout(timer); console.error('WSERR', e.message || String(e)); process.exit(1); };