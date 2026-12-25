import fs from 'node:fs';
const [target, zipPath, promptFile] = process.argv.slice(2);
const text = fs.readFileSync(promptFile, 'utf8');
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
ws.onopen = async () => {
  try {
    await send('Page.bringToFront'); await sleep(1000);
    await send('DOM.enable');
    const st = await send('Runtime.evaluate', { expression: `JSON.stringify({title:document.title, inputs:[...document.querySelectorAll('input[type=file]')].map(i=>({accept:i.accept, hidden:i.hidden}))})`, returnByValue: true });
    console.log('state', st.result.result.value.slice(0, 500));
    const inp = await send('Runtime.evaluate', { expression: `document.querySelector('input[type=file][accept*=".zip"]') || document.querySelector('input[type=file]')` });
    const objectId = inp.result && inp.result.result && inp.result.result.objectId;
    if (!objectId) { console.error('no file input'); process.exit(2); }
    const fname = zipPath.split(/[\\/]/).pop();
    const setRes = await send('DOM.setFileInputFiles', { files: [zipPath], objectId });
    console.log('setFileInputFiles', JSON.stringify(setRes).slice(0, 120));
    let uploaded = false;
    for (let i = 0; i < 18; i++) {
      await sleep(2000);
      const chk = await send('Runtime.evaluate', { expression: `JSON.stringify({has:document.body.innerText.includes(${JSON.stringify(fname)}), tail:document.body.innerText.slice(-240)})`, returnByValue: true });
      const o = JSON.parse(chk.result.result.value);
      console.log('upload wait', i, o.has);
      if (o.has) { uploaded = true; break; }
    }
    if (!uploaded) console.error('warning: filename chip not seen, continuing');
    await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); if(!el) return 'no-editor'; el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 'ok'; })()`, returnByValue: true });
    await send('Input.insertText', { text });
    await sleep(1800);
    const btnInfo = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, btn:[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||'')).map(b=>({dis:b.disabled,x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}))})`, returnByValue: true });
    console.log('afterInsert', btnInfo.result.result.value.slice(0, 500));
    const info = JSON.parse(btnInfo.result.result.value);
    const btn = info.btn.find(b => !b.dis && b.x > 0) || info.btn[0];
    if (!btn) { console.error('no send button'); process.exit(3); }
    const { x, y } = btn;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    console.log('clicked send at', x, y); await sleep(3500);
    const st2 = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, tail:document.body.innerText.slice(-500)})`, returnByValue: true });
    console.log('afterSend', st2.result.result.value.slice(0, 900));
    ws.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
};
setTimeout(() => process.exit(4), 90000);