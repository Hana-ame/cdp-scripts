const WS_URL = 'ws://127.0.0.1:9222/devtools/browser/<BROWSER_UUID>';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ws = new WebSocket(WS_URL); let seq = 1; const pending = new Map(); const errs = [];
function send(method, params = {}, sessionId) { const id = seq++; const m = { id, method, params }; if (sessionId) m.sessionId = sessionId; ws.send(JSON.stringify(m)); return new Promise((res, rej) => { pending.set(id, { res, rej }); setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej(new Error('timeout ' + method)); } }, 20000); }); }
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; } if (m.method === 'Runtime.exceptionThrown') errs.push({ type: 'exception', text: m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text, line: m.params.exceptionDetails.lineNumber }); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push({ type: 'console.error', text: m.params.args.map(a => a.value ?? a.description ?? '').join(' ') }); };
ws.onopen = async () => { try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sid); await send('Page.enable', {}, sid); await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sid);
  await send('Page.navigate', { url: 'http://127.0.0.1:8787/' }, sid);
  await sleep(5000);
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sid)).result?.value;
  const snap = async label => console.log(label, await ev(`JSON.stringify({nodes:document.querySelectorAll('.react-flow__node').length, err:document.body.innerText.includes('画布渲染遇到异常'), url:location.href})`));
  await snap('LOAD');
  console.log('save click:', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='保存到后端'); if(!b) return 'none'; b.click(); return 'ok'; })()`));
  await sleep(5000); await snap('AFTER_SAVE');
  console.log('inspector click:', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('title')||'').includes('编辑属性')); if(!b) return 'none'; b.click(); return 'ok'; })()`));
  await sleep(3000); await snap('AFTER_INSPECTOR');
  console.log('close inspector:', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(b=>/关闭/.test(b.innerText||b.getAttribute('aria-label')||'')); if(b) b.click(); return !!b; })()`));
  await sleep(2000); await snap('FINAL');
  console.log('ERRORS', JSON.stringify(errs));
  await send('Target.closeTarget', { targetId });
} catch (e) { console.error('FAIL', e); process.exitCode = 1; } ws.close(); process.exit(process.exitCode || 0); };