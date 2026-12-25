// 多视角手机竖屏 QA：node qa.mjs <fileUrl> <outDir>
// 环境变量：ONLY（逗号分隔名字子串过滤）、PORT（默认 9351）、VIEWS_JSON
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [url, outArg] = process.argv.slice(2);
if (!url || !outArg) { console.error('usage: node qa.mjs <url> <outDir>'); process.exit(1); }
const OUT = path.resolve(outArg);
fs.mkdirSync(OUT, { recursive: true });

const CANDIDATES = [
  process.env.BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
].filter(Boolean);
const BROWSER = CANDIDATES.find((p) => fs.existsSync(p));
if (!BROWSER) { console.error('no browser'); process.exit(1); }
const PORT = Number(process.env.PORT || 9354);
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-d9-qa-'));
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
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push('CONSOLE ERROR: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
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
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(data, 'base64'));
  console.log('shot', name);
}
const DEFAULT_VIEWS = [
  ['01-front', 0, 100], ['02-front-up', 0, 120], ['03-front-left', 20, 100], ['04-front-right', -22, 100],
  ['05-left', 55, 100], ['06-left-up', 55, 116], ['07-left-far', 88, 100], ['08-back-left', 130, 100],
  ['09-back', 180, 100], ['10-back-right', -130, 100], ['11-right-far', -88, 100], ['12-right', -55, 100],
  ['13-right-up', -40, 114], ['14-up-high', 0, 134], ['15-down', 0, 78], ['16-close-left', 8, 92]
];
const VIEWS = process.env.VIEWS_JSON ? JSON.parse(process.env.VIEWS_JSON) : DEFAULT_VIEWS;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);

try {
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 90; i++) {
    await sleep(400);
    const r = await send('Runtime.evaluate', {
      expression: `(document.readyState === 'complete' && !!window.__taaInfo && document.title.indexOf('拉斯维加斯') >= 0)`,
      returnByValue: true
    });
    if (r.result && r.result.value === true) { ready = true; break; }
  }
  if (!ready) errors.push('TIMEOUT: 页面未就绪');
  await sleep(1500);
  const btnClicked = await evalJs(`(()=>{const el=document.getElementById('btn-gyro');if(!el)return false;el.click();return true;})()`);
  if (!btnClicked) errors.push('找不到 #btn-gyro');
  await sleep(300);
  await evalJs(`(()=>{['hud','toast','start'].forEach(id=>{const e=document.getElementById(id); if(e) e.style.display='none';}); return 1;})()`);
  await evalJs(`window.__sceneGyro(0, 90, 0)`);   // 基线校准
  await sleep(3200);
  async function waitFrames(n, timeoutMs) {
    const t0 = Date.now(); let start = null;
    while (Date.now() - t0 < timeoutMs) {
      const f = await evalJs(`(window.__taaInfo ? window.__taaInfo().frame : 0)`);
      if (start === null) start = f;
      if (f - start >= n) return true;
      await sleep(200);
    }
    return false;
  }
  for (const [name, a, b] of VIEWS) {
    if (ONLY.length && !ONLY.some((k) => name.indexOf(k) >= 0)) continue;
    await evalJs(`window.__sceneGyro(${a}, ${b}, 0)`);
    await waitFrames(42, 12000);
    await sleep(350);
    await shot(name);
  }
  const sceneInfo = await evalJs('window.__sceneInfo ? window.__sceneInfo() : null');
  const taa = await evalJs('window.__taaInfo ? window.__taaInfo() : null');
  console.log('sceneInfo:', JSON.stringify(sceneInfo));
  console.log('taa:', JSON.stringify(taa));
  console.log('errors:', JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'qa-report.json'), JSON.stringify({ url, sceneInfo, taa, errors }, null, 2));
  console.log('QA_DONE');
} catch (err) {
  errors.push('FATAL: ' + (err && err.stack || err));
  console.log('errors:', JSON.stringify(errors));
} finally {
  try { edge.kill(); } catch (e) { /* ignore */ }
  setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) { /* ignore */ } process.exit(errors.length ? 1 : 0); }, 400);
}
