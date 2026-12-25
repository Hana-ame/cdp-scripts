import fs from 'node:fs';
const [target, out, maxSecArg] = process.argv.slice(2);
const maxSec = Number(maxSecArg || 240);
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = () => process.exit(1);
const expr = `(() => {
  const t = document.body.innerText;
  const thinking = /Thinking it through|正在思考|思考中/.test(t);
  const i = t.lastIndexOf('Gemini said');
  let s = i >= 0 ? t.slice(i + 11) : '';
  const j = s.indexOf('\\nNeon\\n');
  if (j >= 0) s = s.slice(0, j);
  return JSON.stringify({ vis: document.visibilityState, thinking, len: s.length, text: s.trim(), tail: t.slice(-200) });
})()`;
ws.onopen = async () => {
  const t0 = Date.now();
  let lastLen = -1, stable = 0, sawThinking = false;
  while ((Date.now() - t0) / 1000 < maxSec) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (!r.result || !r.result.result) { await new Promise(r => setTimeout(r, 4000)); continue; }
    const o = JSON.parse(r.result.result.value);
    if (o.thinking) sawThinking = true;
    console.log(`[${Math.round((Date.now()-t0)/1000)}s] vis=${o.vis} thinking=${o.thinking} len=${o.len}`);
    if (!o.thinking && o.len > 200) {
      if (o.len === lastLen) stable++; else stable = 0;
      lastLen = o.len;
      if (stable >= 2 || (sawThinking && !o.thinking && stable >= 1)) {
        fs.writeFileSync(out, o.text + '\n', 'utf8');
        console.log('saved', out, 'len', o.len);
        ws.close(); process.exit(0);
      }
    }
    await new Promise(r => setTimeout(r, 5000));
  }
  console.error('timeout; last', lastLen);
  ws.close(); process.exit(2);
};
setTimeout(() => process.exit(3), (maxSec + 30) * 1000);