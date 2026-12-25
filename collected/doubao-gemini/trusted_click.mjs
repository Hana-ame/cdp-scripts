const [,, wsUrl, targetId, xStr, yStr] = process.argv;
let x = Number(xStr), y = Number(yStr);
const ws = new WebSocket(wsUrl);
let nextId = 1;
const pending = new Map();
function call(method, params, sessionId) {
  const id = nextId++;
  const msg = { id, method, params: params || {} };
  if (sessionId) msg.sessionId = sessionId;
  ws.send(JSON.stringify(msg));
  return new Promise((res) => pending.set(id, res));
}
const timer = setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 15000);
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
ws.onopen = async () => {
  const a = await call('Target.attachToTarget', { targetId, flatten: true });
  const sid = a.result && a.result.sessionId;
  if (!sid) { console.error('attach failed', JSON.stringify(a)); process.exit(1); }
  await call('Runtime.evaluate', { expression: `(()=>{const b=document.querySelector('button[aria-label="Send message"]');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`, returnByValue: true }, sid).then((r) => {
    if (r.result && r.result.result && r.result.result.value) { x = r.result.result.value[0]; y = r.result.result.value[1]; }
  });
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    const r = await call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }, sid);
    console.log(type, JSON.stringify(r.result || r.error || r));
  }
  clearTimeout(timer);
  ws.close();
  process.exit(0);
};
ws.onerror = (e) => { console.error('WSERR', e.message || String(e)); process.exit(1); };