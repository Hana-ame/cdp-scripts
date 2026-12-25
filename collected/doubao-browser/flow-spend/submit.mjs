import { connect, sleep } from './cdp-lib.mjs';
const prompt = process.argv[2];
const c = await connect();
// make sure no overlay: press Escape
for (let i=0;i<2;i++){ await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(200); }
const state0 = await c.evaluate(`(()=>{const el=document.querySelector('.ProseMirror[contenteditable="true"]'); const foot=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='设置触发器'); return JSON.stringify({promptText: el? el.innerText : null, footer: foot? foot.innerText.replace(/\\n+/g,' ') : null});})()`);
console.log('pre:', state0);
const b = JSON.parse(await c.evaluate(`(()=>{const el=document.querySelector('.ProseMirror[contenteditable="true"]'); el.focus(); const r=el.getBoundingClientRect(); return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`));
await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b.x + 30, y: b.y + b.h/2, button: 'left', clickCount: 1 });
await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.x + 30, y: b.y + b.h/2, button: 'left', clickCount: 1 });
await sleep(200);
await c.send('Input.insertText', { text: prompt });
await sleep(600);
const st = await c.evaluate(`(()=>{const el=document.querySelector('.ProseMirror'); const gen=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='开始生成'); const foot=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='设置触发器'); return JSON.stringify({text:el.innerText, genDisabled: gen.disabled, footer: foot? foot.innerText.replace(/\\n+/g,' ') : null});})()`);
console.log('filled:', st);
if (JSON.parse(st).text.trim() !== prompt.trim()) { console.log('TEXT MISMATCH — abort'); c.close(); process.exit(2); }
await c.evaluate(`(()=>{const g=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='开始生成'); g.click(); return 'ok';})()`);
await sleep(1500);
const after = await c.evaluate(`(()=>{return JSON.stringify({cards:[...document.querySelectorAll('play_circle')].length, txt: document.body.innerText.replace(/\\n+/g,' | ').slice(0,600)});})()`);
console.log('after:', after);
c.close();
