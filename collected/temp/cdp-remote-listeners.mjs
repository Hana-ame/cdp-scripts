const targetId = process.argv[2];
const ws = new WebSocket(`ws://127.0.0.1:9222/devtools/page/${targetId}`);
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = e => { console.error('WS ERROR', e.message || e); process.exit(1); };
await new Promise((res) => { ws.onopen = res; });
const send = (method, params={}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({id:i, method, params})); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Page.bringToFront');
// close native dialog with Escape
await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27, nativeVirtualKeyCode:27 });
await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27, nativeVirtualKeyCode:27 });
await sleep(500);
await send('Runtime.enable');
const r = await send('Runtime.evaluate', { expression: `(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='导入 GitHub'); return b;})()` });
const objectId = r.result?.result?.objectId;
console.log('button objectId', objectId);
if (objectId) {
  const l = await send('DOMDebugger.getEventListeners', { objectId });
  console.log(JSON.stringify(l.result?.listeners?.map(x=>({type:x.type, line:x.lineNumber, col:x.columnNumber, scriptId:x.scriptId, obj:x.handler?.objectId})), null, 1));
  for (const x of l.result?.listeners || []) {
    if (x.handler?.objectId) {
      const src = await send('Runtime.callFunctionOn', { objectId: x.handler.objectId, functionDeclaration: 'function(){return this.toString()}', returnByValue: true });
      console.log('SRC', x.type, (src.result?.result?.value || '').slice(0, 6000));
    }
  }
}
ws.close();