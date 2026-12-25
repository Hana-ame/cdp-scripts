// Clean-room attempt: detach all CDP sessions first (so Runtime.enable instrumentation is gone),
// then reload the challenge with a RAW session attached WITHOUT Runtime.enable/Page.enable,
// bring the tab to front, drag with trusted Input events, and observe.
const BASE = 'http://127.0.0.1:9222';
const TARGET = '<TARGET_ID>';

async function raw(body, timeoutMs = 40000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(BASE + '/cdp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
    return await r.json();
  } finally { clearTimeout(t); }
}
async function call(method, params = {}, extra = {}) {
  const j = await raw({ method, params, ...extra });
  if (!j.ok) return { err: j.cdpError || j.error };
  return j.result;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 1) detach every session we know about
const known = ['<TARGET_ID>', '<TARGET_ID>', '<TARGET_ID>', '<TARGET_ID>'];
// also enumerate attached sessions via Target.getTargets? not available; try detaching known ones
for (const s of known) {
  const r = await call('Target.detachFromTarget', { sessionId: s });
  console.log('detach', s.slice(0, 8), r && r.err ? ('ERR ' + JSON.stringify(r.err)) : 'ok');
}

// 2) look at stage1st cookies (names only)
const cks = await call('Storage.getCookies');
if (cks && cks.cookies) {
  const names = [...new Set(cks.cookies.filter(c => /stage1st/.test(c.domain)).map(c => c.domain + ' :: ' + c.name))];
  console.log('stage1st cookies:', names.join('\n  '));
} else console.log('getCookies:', JSON.stringify(cks).slice(0, 200));

// 3) fresh raw session (no Runtime.enable / Page.enable)
const att = await call('Target.attachToTarget', { targetId: TARGET, flatten: true });
const sid = att.sessionId;
console.log('raw session', sid);

const ev = async (expr) => {
  const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, { sessionId: sid });
  if (!r || r.err) return { err: r && r.err };
  return r.result?.value;
};

await call('Page.bringToFront', {}, { sessionId: sid });
await sleep(300);
console.log('focus:', await ev('JSON.stringify({focus:document.hasFocus(), vis:document.visibilityState})'));

// 4) reload the page
const nav = await call('Page.reload', { ignoreCache: false }, { sessionId: sid });
console.log('reload ->', JSON.stringify(nav).slice(0, 120));

// wait for new challenge to render its slider
let geo = null;
for (let i = 0; i < 60; i++) {
  await sleep(500);
  const s = await ev(`(function(){var s=document.getElementById('aliyunCaptcha-sliding-slider'),b=document.getElementById('aliyunCaptcha-sliding-body');
    if(!s||!b) return ''; var r=s.getBoundingClientRect(), br=b.getBoundingClientRect();
    if(r.width<1) return ''; return JSON.stringify({cx:r.left+r.width/2, cy:r.top+r.height/2, w:r.width, h:r.height, bw:br.width});})()`);
  if (s && String(s).startsWith('{')) { geo = JSON.parse(s); break; }
}
if (!geo) { console.log('slider never rendered'); process.exit(1); }
console.log('geo', geo);
console.log('env:', await ev('JSON.stringify({wd:navigator.webdriver,focus:document.hasFocus(),reqid:(document.body.innerText.match(/Request ID[^\\n]*/)||[])[0]})'));

// 5) human-like drag
const { cx, cy, bw, w } = geo;
const dist = bw - w;              // 320: full travel to the right stop
const M = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', {
  type, x: +x.toFixed(2), y: +y.toFixed(2),
  button: type === 'mouseMoved' ? (extra.dragging ? 'left' : 'none') : 'left',
  buttons: type === 'mouseMoved' ? (extra.dragging ? 1 : 0) : (type === 'mousePressed' ? 1 : 0),
  clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'mouse',
}, { sessionId: sid });

// hover in from slightly left/below like a real cursor
let hx = cx - 180, hy = cy + 55;
await M('mouseMoved', hx, hy); await sleep(90);
hx = cx - 74; hy = cy + 21; await M('mouseMoved', hx, hy); await sleep(70);
hx = cx - 26; hy = cy + 6; await M('mouseMoved', hx, hy); await sleep(90);
hx = cx - 6; hy = cy + 1.5; await M('mouseMoved', hx, hy); await sleep(120);
hx = cx; hy = cy; await M('mouseMoved', hx, hy); await sleep(140);
await M('mousePressed', cx, cy);
// human hesitation after press
await sleep(210 + Math.random() * 120);
// tiny start jitter (2 px) before real drag
await M('mouseMoved', cx + 1.2, cy + 0.6, { dragging: true }); await sleep(28);
await M('mouseMoved', cx - 0.8, cy + 0.2, { dragging: true }); await sleep(24);

// main drag: variable speed profile, micro backsteps, drifting y
let x = cx, y = cy, t = 0;
const total = dist - 1;           // 319 -> then nudge to 320
let backsteps = 0;
while (x - cx < total) {
  const prog = (x - cx) / total;
  // speed px/ms: accelerate quickly, cruise, decelerate to stop
  let v;
  if (prog < 0.12) v = 0.28 + prog * 2.2;
  else if (prog < 0.8) v = 0.62 + (Math.random() - 0.5) * 0.16;
  else v = 0.62 * (1 - (prog - 0.8) / 0.2 * 0.85) + 0.05;
  const dt = 8 + Math.random() * 13;         // ms between samples (~48-125Hz)
  let dx = v * dt * (0.85 + Math.random() * 0.3);
  if (prog > 0.15 && prog < 0.75 && Math.random() < 0.06 && backsteps < 2) { dx = -(1 + Math.random() * 2); backsteps++; }
  x = Math.min(cx + total, x + dx);
  y += (Math.random() - 0.5) * 1.4;          // random walk on y
  if (y < cy - 2.4) y = cy - 2.4; if (y > cy + 2.4) y = cy + 2.4;
  t += dt;
  await M('mouseMoved', x, y, { dragging: true });
  await sleep(Math.max(2, dt - 3));
}
// settle at the right stop
await M('mouseMoved', cx + dist - 0.2, cy + 0.4, { dragging: true }); await sleep(60);
await M('mouseMoved', cx + dist, cy - 0.3, { dragging: true }); await sleep(110);
await M('mouseMoved', cx + dist, cy + 0.1, { dragging: true }); await sleep(90);
await M('mouseReleased', cx + dist, cy);
console.log('released, elapsed ~', t, 'ms, backsteps', backsteps);

// 6) observe
for (let i = 1; i <= 14; i++) {
  await sleep(1000);
  const st = await ev(`JSON.stringify({title:document.title, href:location.href, chars:document.body.innerText.length,
    fail:(document.getElementById('aliyunCaptcha-sliding-failTip')||{}).textContent || '', slider:(document.getElementById('aliyunCaptcha-sliding-slider')||{style:{}}).style.left || null})`);
  console.log(i + 's', st);
  if (st && !/Verification/.test(st)) { console.log('PASSED?!'); break; }
}
