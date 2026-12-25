// Attach to a page via the 9222 daemon and take a screenshot + read text
import fs from 'node:fs';

const LOG = 'C:/Users/<user>/DoubaoWork/chats/2026-12-17/new-chat-1/edge-cdp-daemon-cpp-v2-9222.log';
const logText = fs.readFileSync(LOG, 'utf8');
const m = logText.match(/ws:\/\/127\.0\.0\.1:(\d+)(\/devtools\/browser\/[0-9a-f-]+)/);
const wsUrl = `ws://127.0.0.1:9222${m[2]}`;
const TARGET_ID = process.argv[2];
const OUT = process.argv[3] || 'shot.png';

const ws = new WebSocket(wsUrl);
let id = 0;
const pending = new Map();
function send(method, params = {}, sessionId, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); reject(new Error('timeout ' + method)); }, timeoutMs);
    pending.set(i, { resolve, reject, t });
    const msg = { id: i, method, params };
    if (sessionId) msg.sessionId = sessionId;
    ws.send(JSON.stringify(msg));
  });
}
ws.onmessage = (ev) => {
  const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    clearTimeout(p.t);
    if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
    else p.resolve(msg.result);
  }
};
ws.onopen = async () => {
  try {
    const { sessionId } = await send('Target.attachToTarget', { targetId: TARGET_ID, flatten: true });
    await send('Page.enable', {}, sessionId);
    const info = await send('Runtime.evaluate', {
      expression: `JSON.stringify({title: document.title, url: location.href, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, viewH: innerHeight, h: [...document.querySelectorAll('h1,h2,h3')].filter(e=>e.getBoundingClientRect().top>-100&&e.getBoundingClientRect().top<innerHeight).map(e=>e.innerText.trim()).slice(0,12)})`,
      returnByValue: true,
    }, sessionId);
    console.log(info.result.value);
    const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId, 30000);
    fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
    console.log('saved', OUT);
  } catch (e) { console.error('ERR', e.message); }
  ws.close();
  process.exit(0);
};
setTimeout(() => { console.error('timeout'); process.exit(2); }, 40000);