const WS_URL = process.argv[2] || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const TARGET_URL = process.argv[3] || 'http://127.0.0.1:8787/';
const BTN_TEXT = process.argv[4] || '保存到后端';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(WS_URL);
let seq = 1;
const pending = new Map();
const events = [];
function send(method, params = {}, sessionId) {
  const id = seq++;
  const msg = { id, method, params }; if (sessionId) msg.sessionId = sessionId;
  ws.send(JSON.stringify(msg));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 20000);
  });
}
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; events.push({ type: 'exception', text: d.text, desc: d.exception?.description, line: d.lineNumber }); }
  else if (m.method === 'Runtime.consoleAPICalled') { const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' '); if (m.params.type === 'error' || /error|Maximum|185|React|Warning/i.test(text)) events.push({ type: 'console.' + m.params.type, text }); }
};
ws.onopen = async () => {
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Runtime.enable', {}, sid); await send('Page.enable', {}, sid); await send('Log.enable', {}, sid);
    await send('Page.navigate', { url: TARGET_URL }, sid);
    await sleep(5000);
    const clickRes = await send('Runtime.evaluate', { expression: `(() => {
      const btns = [...document.querySelectorAll('button')].filter(b => b.innerText.trim() === ${JSON.stringify(BTN_TEXT)});
      if (!btns.length) return 'NO_BUTTON';
      btns[0].click();
      return 'CLICKED ' + btns.length;
    })()`, returnByValue: true }, sid);
    console.log('CLICK', clickRes.result?.value);
    await sleep(4000);
    const evalRes = await send('Runtime.evaluate', { expression: `(() => {
      const txt = document.body ? document.body.innerText : '';
      return JSON.stringify({ widgetNodes: document.querySelectorAll('.react-flow__node-widget').length, hasError: txt.includes('画布渲染遇到异常'), errSample: txt.match(/.{0,100}画布渲染.{0,150}/)?.[0] || null });
    })()`, returnByValue: true }, sid);
    console.log('EVAL', evalRes.result?.value);
    console.log('EVENTS', JSON.stringify(events, null, 2));
    await send('Target.closeTarget', { targetId });
  } catch (e) { console.error('FAIL', e); process.exitCode = 1; }
  ws.close(); process.exit(process.exitCode || 0);
};