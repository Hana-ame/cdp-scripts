import fs from 'node:fs';
const [target, promptFile] = process.argv.slice(2);
const text = fs.readFileSync(promptFile, 'utf8');
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/' + target);
let seq = 1; const pending = new Map();
function send(method, params = {}) { return new Promise((res) => { const i = seq++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); }); }
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
ws.onerror = (e) => { console.error('ws error', e.message || e); process.exit(1); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
ws.onopen = async () => {
  try {
    await send('Page.bringToFront'); await sleep(800);
    const sel = await send('Runtime.evaluate', { expression: `(() => { const el = document.querySelector('.ql-editor[contenteditable="true"]'); if(!el) return 'no-editor'; el.focus(); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return 'selected'; })()`, returnByValue: true });
    console.log('select', sel.result?.result?.value);
    await send('Input.insertText', { text });
    await sleep(1800);
    const infoRes = await send('Runtime.evaluate', { expression: `(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); const btns=[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||'')); const chip=[...document.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&/hana-ame|atlas-hybrid-canvas/i.test(e.getAttribute?.('aria-label')||'')}); return JSON.stringify({len:(el?.innerText||'').length, head:(el?.innerText||'').slice(0,160), tail:(el?.innerText||'').slice(-160), chips:chip.length, btn:btns.map(b=>({dis:b.disabled,aria:b.getAttribute('aria-label')||'',cls:(b.className||'').toString().slice(0,60)}))});})()`, returnByValue: true });
    console.log('afterInsert', infoRes.result?.result?.value);
    const clickRes = await send('Runtime.evaluate', { expression: `(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>/send message|发送消息|发送/i.test(b.getAttribute('aria-label')||b.innerText||'')); const b=bs.find(x=>!x.disabled); if(!b)return 'no-enabled-send'; b.click(); return 'clicked:'+(b.getAttribute('aria-label')||b.innerText);})()`, returnByValue: true });
    console.log('send', clickRes.result?.result?.value);
    await sleep(4000);
    const st = await send('Runtime.evaluate', { expression: `(()=>{const el=document.querySelector('.ql-editor[contenteditable="true"]'); return JSON.stringify({len:(el?.innerText||'').length, tail:document.body.innerText.slice(-1200)});})()`, returnByValue: true });
    console.log('afterSend', (st.result?.result?.value||'').slice(0,1800));
    ws.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
};
setTimeout(() => { console.error('timeout'); process.exit(4); }, 45000);