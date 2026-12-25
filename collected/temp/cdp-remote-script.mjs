const targetId = process.argv[2];
const scriptId = process.argv[3];
const ws = new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = e => { console.error('WS ERROR', e.message || e); process.exit(1); };
await new Promise((res) => { ws.onopen = res; });
const send = (method, params={}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); });
const r = await send('Debugger.getScriptSource', {scriptId});
const src = r.result?.scriptSource || '';
console.log('len', src.length);
const lines = src.split('\n');
for (let i=0; i<lines.length; i++) {
  if (/导入 GitHub|一键导入|tm-opt-github-panel|github.*import|导入代码/i.test(lines[i])) {
    console.log('--- line', i+1);
    console.log(lines.slice(Math.max(0,i-20), Math.min(lines.length,i+45)).map((l,j)=>`${Math.max(0,i-20)+j+1}: ${l}`).join('\n').slice(0,8000));
  }
}
ws.close();