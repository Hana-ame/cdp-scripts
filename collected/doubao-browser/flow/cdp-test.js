const WS_URL = process.argv[2] || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const TARGET_URL = process.argv[3] || 'http://127.0.0.1:8787/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(WS_URL);
let seq = 1;
const pending = new Map();
const events = [];
function send(method, params = {}, sessionId) {
  const id = seq++;
  const msg = { id, method, params };
  if (sessionId) msg.sessionId = sessionId;
  ws.send(JSON.stringify(msg));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 20000);
  });
}
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    events.push({ type: 'exception', text: d.text, desc: d.exception?.description, url: d.url, line: d.lineNumber, col: d.columnNumber });
  } else if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
    if (/error|Maximum|185|React|Warning/i.test(text) || m.params.type === 'error') events.push({ type: 'console.' + m.params.type, text });
  } else if (m.method === 'Log.entryAdded') {
    events.push({ type: 'log.' + m.params.entry.level, text: m.params.entry.text, url: m.params.entry.url });
  }
};
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };
ws.onopen = async () => {
  try {
    const created = await send('Target.createTarget', { url: 'about:blank' });
    const targetId = created.targetId;
    const att = await send('Target.attachToTarget', { targetId, flatten: true });
    const sid = att.sessionId;
    await send('Runtime.enable', {}, sid);
    await send('Log.enable', {}, sid);
    await send('Page.enable', {}, sid);
    await send('Page.navigate', { url: TARGET_URL }, sid);
    await sleep(8000);
    const evalRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const txt = document.body ? document.body.innerText.slice(0, 1200) : '';
        return JSON.stringify({
          href: location.href,
          title: document.title,
          widgetNodes: document.querySelectorAll('.react-flow__node-widget').length,
          allFlowNodes: document.querySelectorAll('.react-flow__node').length,
          hasErrorBoundary: !!document.querySelector('[class*=error], [data-testid*=error]') || txt.includes('画布渲染'),
          textSample: txt,
        });
      })()`,
      returnByValue: true,
    }, sid);
    console.log('EVAL', evalRes.result?.value);
    console.log('EVENTS', JSON.stringify(events, null, 2));
    await send('Target.closeTarget', { targetId });
  } catch (e) {
    console.error('FAIL', e);
    process.exitCode = 1;
  }
  ws.close();
  process.exit(process.exitCode || 0);
};