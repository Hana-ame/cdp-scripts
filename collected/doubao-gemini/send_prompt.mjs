import fs from 'node:fs';
const [,, wsUrl, targetId, textFile] = process.argv;
const text = fs.readFileSync(textFile, 'utf8');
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
const timer = setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 40000);
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
async function ev(expr, sid) {
  const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sid);
  if (r.result && r.result.exceptionDetails) console.error('EVERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result && r.result.result ? r.result.result.value : undefined;
}
ws.onopen = async () => {
  const a = await call('Target.attachToTarget', { targetId, flatten: true });
  const sid = a.result && a.result.sessionId;
  if (!sid) { console.error('attach failed', JSON.stringify(a)); process.exit(1); }
  await ev(`(()=>{const ed=document.querySelector('div.ql-editor');ed.focus();document.execCommand('selectAll');document.execCommand('delete');return ed.innerText.length})()`, sid);
  await call('Input.insertText', { text }, sid);
  await new Promise(r => setTimeout(r, 1200));
  console.log('after insert', await ev(`JSON.stringify({len:document.querySelector('div.ql-editor').innerText.length,dis:document.querySelector('button[aria-label="Send message"]').disabled})`, sid));
  const [x, y] = await ev(`(()=>{const b=document.querySelector('button[aria-label="Send message"]');const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`, sid);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }, sid);
  }
  await new Promise(r => setTimeout(r, 3000));
  console.log('after click', await ev(`JSON.stringify({uq:document.querySelectorAll('user-query').length,stop:!!document.querySelector('button[aria-label="Stop response"]'),ed:document.querySelector('div.ql-editor').innerText.trim().length})`, sid));
  clearTimeout(timer);
  ws.close();
  process.exit(0);
};
ws.onerror = (e) => { console.error('WSERR', e.message || String(e)); process.exit(1); };