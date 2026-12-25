import { connect, sleep } from './kb-cdp.mjs';
const targetId = process.argv[2];
const b = await connect();
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
const ev = async expr => { const r = await b.send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId); return r.result?.value; };
console.log('before', await ev('JSON.stringify({focus:document.hasFocus(),vis:document.visibilityState,hidden:document.hidden})'));
for (const [m, p] of [['Page.bringToFront', {}], ['Target.activateTarget', { targetId }]]) {
  try { const r = await b.send(m, p, m === 'Target.activateTarget' ? undefined : sessionId); console.log(m, '->', JSON.stringify(r)); } catch (e) { console.log(m, 'ERR', String(e.message || e)); }
  await sleep(500);
  console.log('after', m, await ev('JSON.stringify({focus:document.hasFocus(),vis:document.visibilityState,hidden:document.hidden})'));
}
try { b.ws.close(); } catch {}