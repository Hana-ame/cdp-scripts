import fs from 'node:fs';
const [target, promptFile] = process.argv.slice(2);
const text = fs.readFileSync(promptFile, 'utf8');
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.CDP_PORT || 9222) + '/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
ws.onopen = async () => {
  try {
    await send('Page.bringToFront'); await sleep(800);
    await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); if(!el) return 'no-editor'; el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 'ok'; })()`, returnByValue: true });
    await send('Input.insertText', { text });
    await sleep(1500);
    const btnInfo = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, btn:[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||'')).map(b=>({dis:b.disabled,x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}))})`, returnByValue: true });
    console.log('afterInsert', btnInfo.result.result.value.slice(0, 500));
    const info = JSON.parse(btnInfo.result.result.value);
    const btn = info.btn.find(b => !b.dis && b.x > 0) || info.btn[0];
    if (!btn) { console.error('no send button'); process.exit(3); }
    const { x, y } = btn;
    const clickRes = await send('Runtime.evaluate', { expression: `(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||''));const b=bs.find(x=>!x.disabled)||bs[0];b.click();return 'clicked'})()`, returnByValue: true });
    console.log('clicked send', x, y, clickRes.result && clickRes.result.result && clickRes.result.result.value); await sleep(3000);
    const st2 = await send('Runtime.evaluate', { expression: `JSON.stringify({editorLen:(document.querySelector('.ql-editor[contenteditable="true"]')||{}).innerText.length, tail:document.body.innerText.slice(-400)})`, returnByValue: true });
    console.log('afterSend', st2.result.result.value.slice(0, 700));
    ws.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
};
setTimeout(() => process.exit(4), 30000);