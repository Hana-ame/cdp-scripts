// 调试：node dbg.mjs <siteIndex.html> <exprFile>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const [src, exprFile] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(src, 'utf8');
const dbgHtml = html.replace(/\}\)\(\);\s*<\/script>\s*<\/body>/, 'window.__dbg={scene:scene,camera:camera,renderer:renderer,ctx:ctx,SCENE:SCENE};\n})();\n</script>\n</body>');
const dbgPath = path.join(here, 'dbg.html');
fs.writeFileSync(dbgPath, dbgHtml, 'utf8');
const fileUrl = 'file:///' + dbgPath.replace(/\\/g, '/').replace(/ /g, '%20');
const BROWSER = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const PORT = 9361;
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-dbg-'));
const edge = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDir}`, '--window-size=1600,900', '--no-first-run', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getWs() { for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const list = await r.json(); const page = list.find((t) => t.type === 'page'); if (page) return page.webSocketDebuggerUrl; } catch (e) { } await sleep(250); } throw new Error('no target'); }
const ws = new WebSocket(await getWs());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1; const pending = new Map(); const errors = [];
ws.onmessage = (ev) => { const msg = JSON.parse(ev.data); if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result); return; } if (msg.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text)); if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('ERR: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')); };
function send(method, params = {}) { return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); }); }
try {
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
  await send('Page.navigate', { url: fileUrl });
  for (let i = 0; i < 90; i++) { await sleep(400); const r = await send('Runtime.evaluate', { expression: "(document.readyState === 'complete' && !!window.__taaInfo)", returnByValue: true }); if (r.result && r.result.value === true) break; }
  await sleep(1500);
  const expr = fs.readFileSync(exprFile, 'utf8');
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) console.log('EVAL EXC', JSON.stringify(r.exceptionDetails, null, 1));
  console.log(JSON.stringify(r.result?.value, null, 1));
  console.log('errors:', JSON.stringify(errors));
} catch (e) { console.log('FATAL', e); } finally { try { edge.kill(); } catch (e) { } setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) { } process.exit(0); }, 400); }