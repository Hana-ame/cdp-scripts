import { connect, sleep } from './cdp-lib.mjs';
const c = await connect();
// close any overlay with Escape
await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await sleep(500);
// focus the ProseMirror
const box = await c.evaluate(`(()=>{const el=document.querySelector('.ProseMirror[contenteditable="true"]'); if(!el) return null; el.focus(); const r=el.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`);
console.log('box', box);
const b = JSON.parse(box);
await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b.x + 30, y: b.y + b.h/2, button: 'left', clickCount: 1 });
await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.x + 30, y: b.y + b.h/2, button: 'left', clickCount: 1 });
await sleep(300);
await c.send('Input.insertText', { text: '清晨的海边，阳光洒在浪花上，镜头缓慢推进，电影感' });
await sleep(700);
const st = await c.evaluate(`(()=>{const el=document.querySelector('.ProseMirror'); const gen=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='开始生成'); return JSON.stringify({text:el.innerText, html:el.innerHTML.slice(0,400), btnClass: gen? gen.className : 'none', btnDisabled: gen? gen.disabled : null, footer:[...document.querySelectorAll('button')].filter(b=>b.innerText.includes('Omni')).map(b=>b.innerText.replace(/\\n/g,' '))});})()`);
console.log(st);
c.close();
