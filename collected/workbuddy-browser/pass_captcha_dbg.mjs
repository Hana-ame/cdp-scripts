// Pass an Aliyun FeiLin slider on a given tab: clean raw session (no Runtime.enable) + noisy human drag.
const BASE = 'http://127.0.0.1:9222';
const TARGET = process.argv[2];
if (!TARGET) { console.log('usage: node pass_captcha.mjs <targetId>'); process.exit(1); }

async function raw(body, timeoutMs = 40000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(BASE + '/cdp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
    return await r.json();
  } finally { clearTimeout(t); }
}
async function call(method, params = {}, extra = {}) {
  if (method === 'Input.dispatchMouseEvent') dbg('in', params.type, Math.round(params.x), Math.round(params.y));
  const j = await raw({ method, params, ...extra });
  if (!j.ok) { dbg('cdp-err', method, JSON.stringify(j.cdpError || j.error)); return { err: j.cdpError || j.error }; }
  return j.result;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dbg = (...a) => console.error(new Date().toISOString().slice(11, 23), ...a);

// first: is it even a verification page? (attach raw, inspect without enabling anything)
let att = await call('Target.attachToTarget', { targetId: TARGET, flatten: true });
let sid = att.sessionId;
let ev = async (expr) => {
  dbg('eval', String(expr).replace(/\s+/g, ' ').slice(0, 50));
  const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, { sessionId: sid });
  return (!r || r.err) ? null : r.result?.value;
};
console.log('pre:', await ev(`JSON.stringify({t:document.title,u:location.href,n:document.body.innerText.length})`));

// detach all sessions on the daemon side for this target is not possible to enumerate; just detach ours and reattach clean after reload
await call('Target.detachFromTarget', { sessionId: sid });

att = await call('Target.attachToTarget', { targetId: TARGET, flatten: true });
sid = att.sessionId;

const M = (type, x, y, opt = {}) => call('Input.dispatchMouseEvent', Object.assign({
  type, x: +x.toFixed(2), y: +y.toFixed(2), button: 'none', buttons: 0, clickCount: 0, pointerType: 'mouse',
}, opt), { sessionId: sid });

async function glide(x0, y0, x1, y1, steps) {
  for (let i = 1; i <= steps; i++) {
    const p = i / steps;
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    await M('mouseMoved', x0 + (x1 - x0) * e + gauss() * 0.9, y0 + (y1 - y0) * e + gauss() * 1.0);
    await sleep(rnd(9, 24));
  }
}
async function clickAt(x, y) {
  await sleep(rnd(60, 160));
  await M('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 });
  await sleep(rnd(45, 95));
  await M('mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: 1 });
  await sleep(rnd(80, 200));
}

await call('Page.bringToFront', {}, { sessionId: sid });
await sleep(200);
await call('Page.reload', {}, { sessionId: sid });

let geo = null;
for (let i = 0; i < 60; i++) {
  await sleep(500);
  const s = await ev(`(function(){var s=document.getElementById('aliyunCaptcha-sliding-slider'),b=document.getElementById('aliyunCaptcha-sliding-body');
    if(!s||!b) return ''; var r=s.getBoundingClientRect(), br=b.getBoundingClientRect();
    if(r.width<1) return ''; return JSON.stringify({cx:r.left+r.width/2, cy:r.top+r.height/2, w:r.width, h:r.height, bw:br.width});})()`);
  if (s && String(s).startsWith('{')) { geo = JSON.parse(s); break; }
}
if (!geo) { console.log('no slider after reload:', await ev('document.title + " | " + document.body.innerText.slice(0,120)')); process.exit(1); }
console.log('geo', geo, 'reqid', await ev(`(document.body.innerText.match(/Request ID[^\\n]*/)||[])[0] || ''`));
const { cx, cy, bw, w } = geo;
const dist = bw - w;

// noise phase
await glide(500, 400, 220, 180, 14); await sleep(rnd(180, 340));
await glide(220, 180, 860, 140, 16); await sleep(rnd(150, 300));
await glide(860, 140, 760, 470, 14); await sleep(rnd(200, 350));
await sleep(rnd(220, 420));
await glide(760, 470, 420, 380, 12); await clickAt(420, 380); await sleep(rnd(250, 450));
await glide(420, 380, 300, 430, 10); await clickAt(300, 430); await sleep(rnd(200, 380));
// approach slider with overshoot & return
await glide(300, 430, cx - 60, cy + 26, 16); await sleep(rnd(120, 240));
await glide(cx - 60, cy + 26, cx - 8, cy + 2, 8); await sleep(rnd(130, 240));
await glide(cx - 8, cy + 2, cx + 2, cy, 3); await sleep(rnd(80, 140));
await M('mouseMoved', cx, cy); await sleep(rnd(110, 200));

// press + hesitation
await M('mousePressed', cx, cy, { button: 'left', buttons: 1, clickCount: 1 });
await sleep(rnd(160, 300));
await M('mouseMoved', cx + 1.4, cy + 0.5, { button: 'left', buttons: 1 }); await sleep(rnd(22, 40));
await M('mouseMoved', cx - 0.6, cy, { button: 'left', buttons: 1 }); await sleep(rnd(20, 34));

// noisy drag
let x = cx, y = cy, t = 0, backs = 0, sent = 0, outliers = 0, pauses = 0;
const total = dist - 1;
while (x - cx < total) {
  const prog = (x - cx) / total; let v;
  if (prog < 0.1) v = 0.12 + prog * 1.6;
  else if (prog < 0.82) v = 0.30 + rnd(-0.07, 0.07);
  else v = Math.max(0.035, 0.30 * (1 - (prog - 0.82) / 0.18 * 0.9));
  let dt = rnd(8, 20) * Math.exp(gauss() * 0.25);
  if (Math.random() < 0.04) { dt *= rnd(2.2, 3.4); pauses++; }
  dt = clamp(dt, 5, 70);
  let dx = v * dt * (0.8 + Math.random() * 0.45);
  if (prog > 0.18 && prog < 0.8 && Math.random() < 0.05 && backs < 3) { dx = -rnd(0.8, 2.4); backs++; }
  x = Math.min(cx + total, x + dx);
  y += gauss() * 0.45 - (y - cy) * 0.05; y = clamp(y, cy - 2.6, cy + 2.6);
  t += dt;
  let nx = x + gauss() * 0.9, ny = y + gauss() * 0.9 * 1.15;
  if (Math.random() < 0.07) { nx += gauss() * 2.2; ny += gauss() * 2.2; outliers++; }
  await M('mouseMoved', nx, ny, { button: 'left', buttons: 1 }); sent++;
  if (Math.random() < 0.15) { await sleep(rnd(1, 4)); await M('mouseMoved', nx + gauss() * 0.8, ny + gauss() * 0.8, { button: 'left', buttons: 1 }); sent++; }
  await sleep(clamp(dt - 3, 1, 60));
}
console.log(`noise: samples=${sent} ms=${Math.round(t)} backs=${backs} outliers=${outliers} pauses=${pauses}`);
await M('mouseMoved', cx + dist - 0.5 + gauss() * 0.7, cy + 0.5 + gauss() * 0.7, { button: 'left', buttons: 1 }); await sleep(rnd(50, 90));
await M('mouseMoved', cx + dist + gauss() * 0.4, cy - 0.4 + gauss() * 0.6, { button: 'left', buttons: 1 }); await sleep(rnd(90, 150));
await M('mouseMoved', cx + dist + gauss() * 0.4, cy + 0.3 + gauss() * 0.6, { button: 'left', buttons: 1 }); await sleep(rnd(70, 120));
await M('mouseReleased', cx + dist, cy, { button: 'left', buttons: 0, clickCount: 1 });
await glide(cx + dist, cy, cx + dist - 30, cy + 40, 6);

for (let i = 1; i <= 15; i++) {
  await sleep(1000);
  const st = await ev(`JSON.stringify({title:document.title, href:location.href, chars:document.body.innerText.length,
    fail:((document.getElementById('aliyunCaptcha-sliding-failTip')||{}).textContent||'').trim(), slider:(document.getElementById('aliyunCaptcha-sliding-slider')||{style:{}}).style.left||null})`);
  console.log(i + 's', st);
  if (st && !/"title":"Verification"/.test(st)) { console.log('PASSED'); break; }
}
