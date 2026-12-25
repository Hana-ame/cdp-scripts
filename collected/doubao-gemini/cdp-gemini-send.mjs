import fs from 'fs';
const PAGE_WS = process.env.PAGE_WS;
const promptPath = process.env.PROMPT_PATH;
const outPath = process.env.OUT_PATH;
const prompt = fs.readFileSync(promptPath, 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function conn(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 1; const pending = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) {
        const mid = id++;
        return new Promise((res, rej) => { pending.set(mid, {res, rej}); ws.send(JSON.stringify({id: mid, method, params})); });
      },
      close() { ws.close(); }
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(JSON.stringify(m.error))); else p.res(m.result); }
    };
    ws.onerror = () => reject(new Error('ws error'));
  });
}
async function evalJs(p, expr) {
  const r = await p.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
(async () => {
  const p = await conn(PAGE_WS);
  await p.send('Runtime.enable');
  const focused = await evalJs(p, `(() => { const el = document.querySelector('div[contenteditable="true"][role="textbox"], div[contenteditable="true"], textarea'); if(!el) return 'no-input'; el.focus(); return el.tagName + '|' + (el.getAttribute('aria-label')||''); })()`);
  console.log('input', focused);
  await p.send('Input.insertText', {text: prompt});
  await sleep(1500);
  const state = JSON.parse(await evalJs(p, `(() => { const el = document.querySelector('div[contenteditable="true"][role="textbox"], div[contenteditable="true"], textarea'); const txt = el ? (el.innerText || el.value || '') : ''; const btn = [...document.querySelectorAll('button')].find(b => /send|发送|提交/i.test((b.getAttribute('aria-label')||'') + ' ' + (b.title||''))); return JSON.stringify({len: txt.length, start: txt.slice(0,80), btn: btn ? {aria: btn.getAttribute('aria-label'), disabled: btn.disabled} : null}); })()`));
  console.log('after insert', JSON.stringify(state));
  let clicked = false;
  if (state.btn && !state.btn.disabled) {
    clicked = await evalJs(p, `(() => { const btn = [...document.querySelectorAll('button')].find(b => /send|发送|提交/i.test((b.getAttribute('aria-label')||'') + ' ' + (b.title||''))); if(btn){ btn.click(); return true; } return false; })()`);
  }
  if (!clicked) {
    await p.send('Input.dispatchKeyEvent', {type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13});
    await p.send('Input.dispatchKeyEvent', {type:'char', key:'Enter', code:'Enter', text:'\r', unmodifiedText:'\r', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13});
    await p.send('Input.dispatchKeyEvent', {type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, nativeVirtualKeyCode:13});
  }
  console.log('sent; clicked=', clicked);
  let lastText = '', stable = 0, result = null;
  for (let i = 0; i < 90; i++) {
    await sleep(2000);
    try {
      const raw = await evalJs(p, `(() => {
        const rs = [...document.querySelectorAll('model-response')];
        const last = rs.length ? rs[rs.length - 1].innerText.trim() : '';
        const stop = [...document.querySelectorAll('button')].some(b => /stop|停止/i.test((b.getAttribute('aria-label')||'') + ' ' + (b.title||'')));
        return JSON.stringify({n: rs.length, last, stop});
      })()`);
      const s = JSON.parse(raw);
      if (s.last && s.last === lastText && !s.stop) stable++; else stable = 0;
      if (s.last) lastText = s.last;
      if (i % 5 === 0) console.log('poll', i, 'responses', s.n, 'len', s.last.length, 'stop', s.stop, 'stable', stable);
      if (s.n > 0 && s.last && !s.stop && stable >= 2) { result = s.last; break; }
      if (s.n > 0 && s.last && s.stop) { result = s.last; }
    } catch(e) { console.log('poll err', e.message); }
  }
  if (!result) result = lastText;
  fs.writeFileSync(outPath, result, 'utf8');
  console.log('saved', outPath, 'len', result.length);
  p.close();
})();
