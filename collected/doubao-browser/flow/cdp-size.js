const WS_URL = process.argv[2] || 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const TARGET_URL = process.argv[3] || 'http://127.0.0.1:8787/';
const W = Number(process.argv[4] || 1920), H = Number(process.argv[5] || 1080);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(WS_URL);
let seq = 1; const pending = new Map(); const events = [];
function send(method, params = {}, sessionId) { const id = seq++; const m = { id, method, params }; if (sessionId) m.sessionId = sessionId; ws.send(JSON.stringify(m)); return new Promise((res, rej) => { pending.set(id, { res, rej }); setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej(new Error('timeout ' + method)); } }, 20000); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; } if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; events.push({ type: 'exception', text: d.text, desc: d.exception?.description, line: d.lineNumber }); } else if (m.method === 'Runtime.consoleAPICalled') { const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' '); if (m.params.type === 'error' || /error|Maximum|185|React|Warning/i.test(text)) events.push({ type: 'console.' + m.params.type, text }); } };
ws.onopen = async () => { try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sid); await send('Page.enable', {}, sid); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }, sid);
  await send('Page.navigate', { url: TARGET_URL }, sid);
  await sleep(8000);
  let ev = await send('Runtime.evaluate', { expression: `JSON.stringify({nodes:document.querySelectorAll('.react-flow__node').length, err:document.body.innerText.includes('画布渲染遇到异常'), title:document.title})`, returnByValue: true }, sid);
  console.log('LOAD', ev.result?.value);
  const cl = await send('Runtime.evaluate', { expression: `(() => { const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='保存到后端'); if(b){b.click();return 'clicked'} return 'none'; })()`, returnByValue: true }, sid);
  console.log('CLICK', cl.result?.value);
  await sleep(5000);
  ev = await send('Runtime.evaluate', { expression: `JSON.stringify({nodes:document.querySelectorAll('.react-flow__node').length, err:document.body.innerText.includes('画布渲染遇到异常'), sample: (document.body.innerText.match(/.{0,80}画布渲染.{0,120}/)||[])[0]||null})`, returnByValue: true }, sid);
  console.log('AFTER', ev.result?.value);
  console.log('EVENTS', JSON.stringify(events, null, 2));
  await send('Target.closeTarget', { targetId });
} catch (e) { console.error('FAIL', e); process.exitCode = 1; } ws.close(); process.exit(process.exitCode || 0); };