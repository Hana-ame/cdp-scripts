// Use the daemon's /cdp generic passthrough (same authorized WebSocket) to dispatch
// TRUSTED Input.* events and solve the Aliyun slider. No extra WebSocket, no popup.
const BASE = 'http://127.0.0.1:9222';
const TARGET = '<TARGET_ID>';

async function cdp(method, params = {}, extra = {}) {
  const r = await fetch(BASE + '/cdp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, params, target: TARGET, ...extra }),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(method + ' -> ' + JSON.stringify(j));
  return j.result;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function evalSession(sid, expr) {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, { target: undefined, sessionId: sid });
  return r.result?.value;
}

const { sessionId: sid } = await cdp('Target.attachToTarget', { targetId: TARGET, flatten: true });
console.log('session', sid);

const geo = JSON.parse(await evalSession(sid, `(function(){
  var s=document.getElementById('aliyunCaptcha-sliding-slider'), b=document.getElementById('aliyunCaptcha-sliding-body');
  if(!s||!b) return 'null';
  var r=s.getBoundingClientRect(), br=b.getBoundingClientRect();
  return JSON.stringify({cx:r.left+r.width/2, cy:r.top+r.height/2, w:r.width, h:r.height, bx:br.left, bw:br.width, by:br.top, bh:br.height});
})()`));
console.log('geo', geo);
if (!geo) process.exit(1);

const { cx, cy, bw, w } = geo;
const dist = bw - w - 1;

const mouse = (type, x, y, extra = {}) => cdp('Input.dispatchMouseEvent', {
  type, x: +x.toFixed(2), y: +y.toFixed(2), button: type === 'mouseMoved' ? (extra.button ?? 'left') : 'left',
  buttons: type === 'mouseReleased' ? 0 : 1, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'mouse', ...extra,
}, { target: undefined, sessionId: sid });

// hover approach (no button -> buttons 0)
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx - 120, y: cy + 26, button: 'none', buttons: 0, pointerType: 'mouse' }, { target: undefined, sessionId: sid });
await sleep(140);
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx - 41, y: cy + 9, button: 'none', buttons: 0, pointerType: 'mouse' }, { target: undefined, sessionId: sid });
await sleep(120);
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx - 17, y: cy + 3, button: 'none', buttons: 0, pointerType: 'mouse' }, { target: undefined, sessionId: sid });
await sleep(110);
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx - 4, y: cy + 1, button: 'none', buttons: 0, pointerType: 'mouse' }, { target: undefined, sessionId: sid });
await sleep(130);
await mouse('mousePressed', cx, cy);
console.log('pressed at', cx, cy);
await sleep(70);

// drag: slow start, fast middle, easing tail, human jitter
const steps = 52, t0 = Date.now();
let last = 0;
for (let i = 1; i <= steps; i++) {
  const p = i / steps;
  // easeInOut: start slow, accelerate, decelerate at end (not perfectly symmetric)
  const e = p < 0.35 ? 0.55 * Math.pow(p / 0.35, 1.7) * 0.35 : 0.35 * 0.55 + (1 - Math.pow(1 - (p - 0.35) / 0.65, 1.9)) * 0.65 * 0.99;
  const x = cx + dist * Math.min(1, e * 0.996);
  const y = cy + Math.sin(p * Math.PI * 2.6) * 1.3 + (Math.random() - 0.5) * 0.9;
  await mouse('mouseMoved', x, y);
  await sleep(7 + Math.random() * 17);
}
console.log('dragged in', Date.now() - t0, 'ms');
// tiny settle wiggle + hold before release
await mouse('mouseMoved', cx + dist + 0.8, cy + 0.3);
await sleep(90);
await mouse('mouseMoved', cx + dist - 0.4, cy - 0.2);
await sleep(130);
await mouse('mouseReleased', cx + dist, cy);
console.log('released at', cx + dist, cy);

await sleep(2600);
const after = await evalSession(sid, `(function(){var g=function(id){var n=document.getElementById(id);return n?n.textContent.trim():null};
 return JSON.stringify({href:location.href,title:document.title,chars:document.body?document.body.innerText.length:0,text:document.body?document.body.innerText.replace(/\\s+/g,' ').slice(0,200):''})})()`);
console.log('after:', after);
