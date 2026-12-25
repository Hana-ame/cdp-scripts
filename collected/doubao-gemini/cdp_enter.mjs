const [,, wsUrl, targetId] = process.argv;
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
async function ev(expr, sid) {
  const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true }, sid);
  return r.result && r.result.result ? r.result.result.value : undefined;
}
ws.onopen = async () => {
  const a = await call('Target.attachToTarget', { targetId, flatten: true });
  const sid = a.result && a.result.sessionId;
  if (!sid) { console.error('attach failed', JSON.stringify(a)); process.exit(1); }
  console.log('focus', await ev(`(()=>{const ed=document.querySelector('div.ql-editor');ed.focus();const r=document.createRange();r.selectNodeContents(ed);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);return [ed.innerText.length,document.activeElement===ed]})()`, sid));
  for (const type of ['keyDown', 'char', 'keyUp']) {
    const p = { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    if (type === 'char') p.text = '\r';
    const r = await call('Input.dispatchKeyEvent', p, sid);
    console.log(type, JSON.stringify(r.error || 'ok'));
  }
  await new Promise(r => setTimeout(r, 2500));
  console.log('state', await ev(`JSON.stringify({uq:document.querySelectorAll('user-query').length,stop:!!document.querySelector('button[aria-label="Stop response"]'),ed:document.querySelector('div.ql-editor').innerText.trim().length})`, sid));
  clearTimeout(timer); ws.close(); process.exit(0);
};
ws.onerror = (e) => { console.error('WSERR', e.message || String(e)); process.exit(1); };