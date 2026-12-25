import fs from 'fs';
const target = process.argv[2];
const text = fs.readFileSync(process.argv[3], 'utf8');
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
let id = 0; const pending = new Map();
function call(method, params={}) { return new Promise((resolve, reject) => { const i=++id; pending.set(i,{resolve,reject}); ws.send(JSON.stringify({id:i,method,params})); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); } };
ws.onopen = async () => {
  try {
    const r = await call('Runtime.evaluate', {expression: `(() => { const el=document.querySelector('[contenteditable="true"]'); if(!el) return 'no-input'; el.focus(); const sel=window.getSelection(); sel.selectAllChildren(el); sel.collapseToEnd(); return 'ok'; })()`, returnByValue: true});
    console.log('focus:', r.result.value);
    await call('Input.insertText', {text});
    await new Promise(r => setTimeout(r, 300));
    const before = await call('Runtime.evaluate', {expression: `document.querySelector('[contenteditable="true"]').innerText.slice(0,120)`, returnByValue: true});
    console.log('inserted head:', JSON.stringify(before.result.value));
    await call('Input.dispatchKeyEvent', {type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13});
    await call('Input.dispatchKeyEvent', {type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13});
    console.log('sent');
    setTimeout(()=>process.exit(0), 500);
  } catch(e) { console.error('ERR', e); process.exit(1); }
};
setTimeout(()=>process.exit(3), 15000);