import fs from 'node:fs';
const [target, textFile] = process.argv.slice(2);
const text = fs.readFileSync(textFile, 'utf8');
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };
ws.onopen = async () => {
  try {
    await send('Page.bringToFront');
    await new Promise(r => setTimeout(r, 1200));
    const st0 = await send('Runtime.evaluate', { expression: `JSON.stringify({title:document.title,url:location.href,vis:document.visibilityState,editors:[...document.querySelectorAll('.ql-editor[contenteditable="true"], textarea')].map(e=>({tag:e.tagName,len:(e.innerText||e.value||'').length}))})`, returnByValue: true });
    console.log('state', st0.result.result.value);
    const focusExpr = `(() => { const el = document.querySelector('.ql-editor[contenteditable="true"], textarea'); if(!el) return 'no-editor'; el.focus(); if (el.tagName === 'TEXTAREA') { el.value=''; el.dispatchEvent(new Event('input', {bubbles:true})); return 'textarea-cleared'; } const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 'ok'; })()`;
    const f = await send('Runtime.evaluate', { expression: focusExpr, returnByValue: true });
    console.log('focus', f.result.result.value);
    if (f.result.result.value === 'no-editor') process.exit(2);
    await send('Input.insertText', { text });
    await new Promise(r => setTimeout(r, 1500));
    const st = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"], textarea')||{}).innerText?.length, btn:[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||'')).map(b=>({aria:b.getAttribute('aria-label'),dis:b.disabled,x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}))})`, returnByValue: true });
    console.log('afterInsert', st.result.result.value.slice(0, 800));
    const info = JSON.parse(st.result.result.value);
    const btn = info.btn.find(b => !b.dis && b.x > 0) || info.btn[0];
    if (!btn) { console.error('no send button'); process.exit(3); }
    const { x, y } = btn;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    console.log('clicked send at', x, y);
    await new Promise(r => setTimeout(r, 4000));
    const st2 = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"], textarea')||{}).innerText?.length, tail: document.body.innerText.slice(-600)})`, returnByValue: true });
    console.log('afterSend', st2.result.result.value.slice(0, 1200));
    ws.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
};
setTimeout(() => process.exit(4), 60000);