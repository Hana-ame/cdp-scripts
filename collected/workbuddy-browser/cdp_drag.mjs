import fs from 'fs';

const pf = process.env.LOCALAPPDATA + '/Microsoft/Edge/User Data/DevToolsActivePort';
const [port, path] = fs.readFileSync(pf, 'utf8').trim().split(/\r?\n/);
const WSURL = `ws://127.0.0.1:${port}${path}`;

const ws = new WebSocket(WSURL);
let seq = 0;
const pending = new Map();

ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
  }
};

function send(method, params = {}, sessionId) {
  const id = ++seq;
  const msg = { id, method, params };
  if (sessionId) msg.sessionId = sessionId;
  ws.send(JSON.stringify(msg));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 20000);
  });
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

const arg = process.argv[2] || 'info';

if (arg === 'info') {
  const { targetInfos } = await send('Target.getTargets');
  for (const t of targetInfos) if (t.type === 'page') console.log(t.targetId, '|', t.title, '|', t.url);
  ws.close();
  process.exit(0);
}

// find the verification tab
const { targetInfos } = await send('Target.getTargets');
const tgt = targetInfos.find(t => t.type === 'page' && (t.url.includes('2296206') || /verif/i.test(t.title)));
if (!tgt) { console.log('no verification tab found'); process.exit(1); }
console.log('target:', tgt.title, tgt.url);
const { sessionId } = await send('Target.attachToTarget', { targetId: tgt.targetId, flatten: true });

async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
}

const geo = JSON.parse(await evalJs(`(function(){var e=document.getElementById('aliyunCaptcha-sliding-slider');if(!e)return 'null';var b=e.getBoundingClientRect();return JSON.stringify({x:b.left+b.width/2,y:b.top+b.height/2,w:b.width,bw:document.getElementById('aliyunCaptcha-sliding-body').getBoundingClientRect().width,sw:innerWidth,sh:innerHeight,sx:scrollX,sy:scrollY})})()`));
if (!geo) { console.log('slider element not found'); process.exit(1); }
console.log('geo:', geo);

const startX = geo.x, startY = geo.y;
const maxTravel = geo.bw - geo.w - 2; // reach the right end
const dist = maxTravel;

const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', {
  type, x, y, button: type === 'mouseMoved' ? (extra.button ?? 'left') : 'left',
  buttons: type === 'mouseMoved' ? 1 : (type === 'mousePressed' ? 1 : 0),
  clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'mouse', ...extra
}, sessionId);

// 1. move to slider
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: startX - 30, y: startY + 3 }, sessionId);
await sleep(120);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: startX - 6, y: startY + 1 }, sessionId);
await sleep(90);
await mouse('mouseMoved', startX, startY);
await sleep(80);
await mouse('mousePressed', startX, startY);
await sleep(60);

// 2. drag with easing + jitter
const dur = 1100; const steps = 46; const t0 = Date.now();
for (let i = 1; i <= steps; i++) {
  const p = i / steps;
  const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // easeInOutQuad
  const x = startX + dist * (0.985 * eased + 0.015 * p);
  const y = startY + Math.sin(p * Math.PI * 3) * 1.6 + (Math.random() - 0.5) * 0.8;
  await mouse('mouseMoved', +x.toFixed(2), +y.toFixed(2));
  await sleep(6 + Math.random() * 16);
}
// 3. settle near the end, tiny overshoot correction
await mouse('mouseMoved', startX + dist + 0.5, startY, {});
await sleep(140);
await mouse('mouseMoved', startX + dist - 0.3, startY + 0.2, {});
await sleep(180);
await mouse('mouseReleased', startX + dist, startY);
console.log('drag done in', Date.now() - t0, 'ms');

await sleep(2500);
console.log('after drag title:', await evalJs('document.title'));
console.log('state:', await evalJs(`(function(){
  var o={}; o.href=location.href; o.tip=(document.getElementById('aliyunCaptcha-sliding-text')||{}).textContent;
  o.fail=(document.getElementById('aliyunCaptcha-sliding-failTip')||{}).textContent;
  o.err=(document.getElementById('aliyunCaptcha-sliding-errorCode')||{}).textContent;
  o.sliderLeft=(document.getElementById('aliyunCaptcha-sliding-slider')||{style:{}}).style.left;
  o.left=(document.getElementById('aliyunCaptcha-sliding-left')||{style:{}}).style.width;
  return JSON.stringify(o)})()`));
ws.close();
process.exit(0);
