import { connect, sleep } from './kb-cdp.mjs';

const targetId = process.argv[2] || process.env.S1_TARGET;
if (!targetId) { console.log('usage: node restore-cdp-window.mjs <targetId> (or set S1_TARGET)'); process.exit(1); }

const b = await connect();
const w = await b.send('Browser.getWindowForTarget', { targetId });
console.log('window', JSON.stringify(w));
try {
  if (w.bounds.windowState === 'minimized' || w.bounds.windowState === 'fullscreen') {
    await b.send('Browser.setWindowBounds', { windowId: w.windowId, bounds: { windowState: 'normal' } });
    console.log('set normal');
  }
  const wb = await b.send('Browser.getWindowBounds', { windowId: w.windowId });
  console.log('bounds now', JSON.stringify(wb));
} catch (e) { console.log('window err', String(e.message || e)); }
await b.send('Target.activateTarget', { targetId });
const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
for (let i=0;i<15;i++) {
  await b.send('Page.bringToFront', {}, sessionId).catch(()=>{});
  await sleep(300);
  const r = await b.send('Runtime.evaluate', { expression: 'JSON.stringify({focus:document.hasFocus(),vis:document.visibilityState,hidden:document.hidden,title:document.title})', returnByValue: true }, sessionId);
  console.log(i, r?.result?.value);
  const j = JSON.parse(r?.result?.value || '{}');
  if (j.vis === 'visible') break;
}
b.ws.close();