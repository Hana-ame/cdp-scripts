// 模板 v2 通用 QA 探针：无头浏览器按手机竖屏 390×844@2x 跑一遍姿态序列，输出截图 + qa-report.json。
// 用法：node qa-views.mjs <url> <outDir> [titleKeyword]
//   例：node qa-views.mjs https://hana-ame.github.io/3d-demos/xxx/ ./qa/xxx TITLE
//       node qa-views.mjs file:///C:/path/to/index.html ./qa/tpl "模板 v2"
// 依赖：本机 Edge（或 Chrome），Node 18+（内置 fetch / WebSocket）。
// 环境变量：PORT（默认 9343）、BROWSER（浏览器可执行文件路径，覆盖默认查找）。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [url, outArg, keyword = ''] = process.argv.slice(2);
if (!url || !outArg) {
  console.error('usage: node qa-views.mjs <url> <outDir> [titleKeyword]');
  process.exit(1);
}
const OUT = path.resolve(outArg);
fs.mkdirSync(OUT, { recursive: true });

const CANDIDATES = [
  process.env.BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium'
].filter(Boolean);
const BROWSER = CANDIDATES.find((p) => fs.existsSync(p));
if (!BROWSER) { console.error('找不到 Edge / Chrome，可用 BROWSER 环境变量指定'); process.exit(1); }

const PORT = Number(process.env.PORT || 9343);
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-tpl2-qa-'));
const edge = spawn(BROWSER, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDir}`,
  '--window-size=1600,900', '--no-first-run', '--disable-extensions', '--hide-scrollbars',
  '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getWs() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* retry */ }
    await sleep(250);
  }
  throw new Error('no devtools target');
}

const ws = new WebSocket(await getWs());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
const errors = [];
const warnings = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === 'Runtime.consoleAPICalled') {
    const t = msg.params.type;
    const txt = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (t === 'error') errors.push('CONSOLE ERROR: ' + txt);
    else if (t === 'warning') warnings.push('WARN: ' + txt);
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('LOG: ' + msg.params.entry.text);
};
function send(method, params = {}) {
  return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) errors.push('EVAL EXC: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result?.value;
}
async function shot(name, clip) {
  const p = { format: 'png' };
  if (clip) p.clip = clip;
  const { data } = await send('Page.captureScreenshot', p);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('shot', name);
}
const poses = [];   // 记录每步姿态与关键状态，写入 report

try {
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url });

  let ready = false;
  for (let i = 0; i < 90; i++) {
    await sleep(400);
    const kw = JSON.stringify(keyword);
    const r = await send('Runtime.evaluate', {
      expression: `(document.readyState === 'complete' && !!window.__taaInfo && document.title.indexOf(${kw}) >= 0)`,
      returnByValue: true
    });
    if (r.result && r.result.value === true) { ready = true; break; }
  }
  if (!ready) errors.push('TIMEOUT: 页面未在 36s 内就绪（检查标题关键字 / CDN / 脚本报错）');
  await sleep(1500);
  const infoA = await evalJs('window.__taaInfo && window.__taaInfo()');
  await sleep(800);
  const infoB = await evalJs('window.__taaInfo && window.__taaInfo()');

  // 合成陀螺仪事件（等价真实 deviceorientation；v2 自带 __sceneGyro，v1 场景用这里的兜底）
  await evalJs(`window.__qaFire = window.__sceneGyro || function(a,b,g){ var ev=new Event('deviceorientation'); Object.defineProperty(ev,'alpha',{value:a}); Object.defineProperty(ev,'beta',{value:b}); Object.defineProperty(ev,'gamma',{value:g===undefined?0:g}); Object.defineProperty(ev,'absolute',{value:false}); window.dispatchEvent(ev); }; 1`);
  const btn = await evalJs(`(()=>{const el=document.getElementById('btn-gyro');if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  if (!btn) { errors.push('找不到 #btn-gyro'); }
  else {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: btn.x, y: btn.y, button: 'left', clickCount: 1 });
    await sleep(40);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: btn.x, y: btn.y, button: 'left', clickCount: 1 });
  }
  await sleep(250);
  const fire = async (a, b, g = 0, settle = 1400) => {
    await evalJs(`window.__qaFire(${a}, ${b}, ${g})`);
    await sleep(settle);
  };

  await fire(0, 90, 0, 5200);
  const infoC = await evalJs('window.__taaInfo && window.__taaInfo()');
  await shot('taa-01-upright.png');
  await shot('taa-crop-center.png', { x: 30, y: 300, width: 330, height: 330, scale: 3 });
  await shot('taa-crop-sky.png', { x: 20, y: 40, width: 330, height: 330, scale: 3 });

  // 快速转动：检查动态鬼影
  await evalJs('window.__qaFire(25, 90, 0)'); await sleep(120);
  await evalJs('window.__qaFire(50, 90, 0)'); await sleep(120);
  await evalJs('window.__qaFire(60, 90, 0)'); await sleep(1200);
  await shot('taa-02-turned.png');
  await sleep(1500);
  await shot('taa-03-turned-settled.png');

  await fire(-30, 90); await shot('taa-04-right.png');
  await fire(-75, 90); await shot('taa-05-right-more.png');
  await fire(30, 90);  await shot('taa-04b-left-front.png');
  await fire(45, 90);  await shot('taa-04c-left-arch.png');
  await fire(180, 90); await shot('taa-06-back.png');
  await fire(0, 75);   await shot('taa-07-lookup.png');

  const infoD = await evalJs('window.__taaInfo && window.__taaInfo()');
  const sceneInfo = await evalJs('window.__sceneInfo ? window.__sceneInfo() : null');
  const meta = await evalJs('({title: document.title, mode: (window.__sceneInfo&&window.__sceneInfo().mode)||null})');
  const report = {
    url, keyword, ready, browser: BROWSER,
    taaInfo: { a: infoA, b: infoB, c: infoC, d: infoD },
    sceneInfo, meta, errors, warnings,
    shots: fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).sort()
  };
  fs.writeFileSync(path.join(OUT, 'qa-report.json'), JSON.stringify(report, null, 2));
  console.log('taa info A:', JSON.stringify(infoA));
  console.log('taa info C:', JSON.stringify(infoC));
  console.log('taa info D:', JSON.stringify(infoD));
  console.log('scene info:', JSON.stringify(sceneInfo));
  console.log('errors:', JSON.stringify(errors));
  console.log('warnings:', JSON.stringify(warnings));
  console.log('QA_DONE');
} catch (err) {
  errors.push('FATAL: ' + (err && err.stack || err));
  fs.writeFileSync(path.join(OUT, 'qa-report.json'), JSON.stringify({ url, keyword, errors, warnings }, null, 2));
  console.log('errors:', JSON.stringify(errors));
} finally {
  try { edge.kill(); } catch (e) { /* ignore */ }
  setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) { /* ignore */ } process.exit(errors.length ? 1 : 0); }, 400);
}